// POST /api/admin/resultados
// Crea un ítem con archivos ya subidos (upload-url → uploadToSignedUrl).
// Body: { kind: 'video' | 'photo', file, poster?, width, height, duration? }.
// Queda al final de su lista (position = máximo del kind + 1). Si el insert
// falla, borra del bucket lo que se acaba de subir antes de responder.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/require-admin';
import { createAdminClient } from '@/lib/supabase/admin';
import { ValidationError, readInt, readJsonObject, readString } from '@/lib/http/validate';
import {
  RESULTS_FILE_PATTERNS,
  RESULTS_MAX_DIMENSION,
  RESULTS_MAX_DURATION,
  type ResultKind,
} from '@/lib/results/config';
import { objectExists, removeObjects } from '@/lib/results/admin';
import { revalidateResults } from '@/lib/results/revalidate';

export const runtime = 'nodejs';

interface NewItem {
  kind: ResultKind;
  file: string;
  poster: string | null;
  width: number;
  height: number;
  duration: number | null;
}

function parse(body: Record<string, unknown>): NewItem {
  const kind = readString(body, 'kind', { required: true, max: 10 });
  if (kind !== 'video' && kind !== 'photo') throw new ValidationError('kind', 'invalid');

  const file = readString(body, 'file', { required: true, max: 80 });
  if (!RESULTS_FILE_PATTERNS[kind].test(file)) throw new ValidationError('file', 'invalid');

  const width = readInt(body, 'width', { required: true, min: 1, max: RESULTS_MAX_DIMENSION })!;
  const height = readInt(body, 'height', { required: true, min: 1, max: RESULTS_MAX_DIMENSION })!;

  if (kind === 'video') {
    const poster = readString(body, 'poster', { required: true, max: 80 });
    if (!RESULTS_FILE_PATTERNS.poster.test(poster)) throw new ValidationError('poster', 'invalid');
    const duration = readInt(body, 'duration', { required: true, min: 1, max: RESULTS_MAX_DURATION })!;
    return { kind, file, poster, width, height, duration };
  }

  // Foto: póster y duración no aplican.
  if (body.poster !== undefined && body.poster !== null) throw new ValidationError('poster', 'not_allowed');
  if (body.duration !== undefined && body.duration !== null) throw new ValidationError('duration', 'not_allowed');
  return { kind, file, poster: null, width, height, duration: null };
}

export async function POST(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  let item: NewItem;
  try {
    item = parse(await readJsonObject(req));
  } catch (err) {
    const field = err instanceof ValidationError ? err.field : undefined;
    return NextResponse.json({ error: 'invalid', field }, { status: 400 });
  }

  const admin = createAdminClient();
  const uploaded = [item.file, item.poster];

  // Los archivos tienen que estar en el bucket (subidos con la URL firmada).
  for (const path of uploaded) {
    if (!path) continue;
    const exists = await objectExists(admin, path);
    if (exists === null) return NextResponse.json({ error: 'storage_failed' }, { status: 500 });
    if (!exists) {
      await removeObjects(admin, uploaded);
      return NextResponse.json({ error: 'file_missing' }, { status: 400 });
    }
  }

  const { data: last, error: lastErr } = await admin
    .from('results_items')
    .select('position')
    .eq('kind', item.kind)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastErr) {
    await removeObjects(admin, uploaded);
    return NextResponse.json({ error: 'load_failed' }, { status: 500 });
  }
  const position = (last?.position ?? 0) + 1;

  const { data, error } = await admin
    .from('results_items')
    .insert({ ...item, position })
    .select('id')
    .single();
  if (error || !data) {
    // 23505 = el archivo ya está registrado (reenvío del mismo alta): no se borra,
    // porque pertenece a la fila existente.
    if (error?.code === '23505') return NextResponse.json({ error: 'duplicate' }, { status: 409 });
    await removeObjects(admin, uploaded);
    return NextResponse.json({ error: 'insert_failed' }, { status: 500 });
  }

  revalidateResults();
  return NextResponse.json({ ok: true, id: data.id });
}
