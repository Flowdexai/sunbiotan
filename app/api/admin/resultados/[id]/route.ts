// POST /api/admin/resultados/[id]
// Acciones sobre un ítem (acción en el body, como /api/admin/contactos/[id]):
//   · visible  { visible: boolean }  mostrar / ocultar
//   · subir / bajar                   intercambia position con el vecino del mismo kind
//   · poster   { poster }             solo vídeo: nuevo póster ya subido; borra el anterior
//   · borrar                          primero el bucket (archivo + póster), después la fila
// Todas revalidan la página pública.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/require-admin';
import { createAdminClient } from '@/lib/supabase/admin';
import { ValidationError, readBoolean, readJsonObject, readString } from '@/lib/http/validate';
import { RESULTS_FILE_PATTERNS } from '@/lib/results/config';
import { UUID_RE, objectExists, removeObjects } from '@/lib/results/admin';
import { revalidateResults } from '@/lib/results/revalidate';

export const runtime = 'nodejs';

const ACTIONS = ['visible', 'subir', 'bajar', 'poster', 'borrar'] as const;
type Action = (typeof ACTIONS)[number];

type Parsed =
  | { action: 'visible'; visible: boolean }
  | { action: 'subir' | 'bajar' | 'borrar' }
  | { action: 'poster'; poster: string };

function parse(body: Record<string, unknown>): Parsed {
  const a = readString(body, 'action', { required: true, max: 20 });
  if (!(ACTIONS as readonly string[]).includes(a)) throw new ValidationError('action', 'invalid');
  const action = a as Action;
  if (action === 'visible') return { action, visible: readBoolean(body, 'visible') };
  if (action === 'poster') {
    const poster = readString(body, 'poster', { required: true, max: 80 });
    if (!RESULTS_FILE_PATTERNS.poster.test(poster)) throw new ValidationError('poster', 'invalid');
    return { action, poster };
  }
  return { action };
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });

  let input: Parsed;
  try {
    input = parse(await readJsonObject(req));
  } catch (err) {
    const field = err instanceof ValidationError ? err.field : undefined;
    return NextResponse.json({ error: 'invalid', field }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: item, error: loadErr } = await admin
    .from('results_items')
    .select('id, kind, file, poster, position')
    .eq('id', id)
    .maybeSingle();
  if (loadErr) return NextResponse.json({ error: 'load_failed' }, { status: 500 });
  if (!item) {
    // Póster recién subido para un ítem que ya no existe: no dejarlo huérfano.
    if (input.action === 'poster') await removeObjects(admin, [input.poster]);
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  if (input.action === 'visible') {
    const { error } = await admin.from('results_items').update({ visible: input.visible }).eq('id', id);
    if (error) return NextResponse.json({ error: 'update_failed' }, { status: 500 });
    revalidateResults();
    return NextResponse.json({ ok: true });
  }

  if (input.action === 'subir' || input.action === 'bajar') {
    const up = input.action === 'subir';
    const query = admin.from('results_items').select('id, position').eq('kind', item.kind);
    const { data: neighbor, error: nErr } = await (up
      ? query.lt('position', item.position).order('position', { ascending: false })
      : query.gt('position', item.position).order('position', { ascending: true })
    )
      .limit(1)
      .maybeSingle();
    if (nErr) return NextResponse.json({ error: 'load_failed' }, { status: 500 });
    if (!neighbor) return NextResponse.json({ error: 'no_neighbor' }, { status: 409 });

    // Intercambio con dos updates (un solo admin; sin restricción unique en position).
    const first = await admin.from('results_items').update({ position: neighbor.position }).eq('id', item.id);
    if (first.error) return NextResponse.json({ error: 'update_failed' }, { status: 500 });
    const second = await admin.from('results_items').update({ position: item.position }).eq('id', neighbor.id);
    if (second.error) {
      await admin.from('results_items').update({ position: item.position }).eq('id', item.id);
      return NextResponse.json({ error: 'update_failed' }, { status: 500 });
    }
    revalidateResults();
    return NextResponse.json({ ok: true });
  }

  if (input.action === 'poster') {
    if (item.kind !== 'video') {
      await removeObjects(admin, [input.poster]);
      return NextResponse.json({ error: 'invalid', field: 'kind' }, { status: 400 });
    }
    const exists = await objectExists(admin, input.poster);
    if (exists === null) return NextResponse.json({ error: 'storage_failed' }, { status: 500 });
    if (!exists) return NextResponse.json({ error: 'file_missing' }, { status: 400 });

    const { error } = await admin.from('results_items').update({ poster: input.poster }).eq('id', id);
    if (error) {
      await removeObjects(admin, [input.poster]);
      return NextResponse.json({ error: 'update_failed' }, { status: 500 });
    }
    // La fila ya apunta al nuevo: si el borrado del anterior falla, queda huérfano (se registra).
    if (item.poster && item.poster !== input.poster) await removeObjects(admin, [item.poster]);
    revalidateResults();
    return NextResponse.json({ ok: true });
  }

  // borrar: primero el bucket; si falla, la fila queda para reintentar.
  const removed = await removeObjects(admin, [item.file, item.poster]);
  if (!removed) return NextResponse.json({ error: 'storage_failed' }, { status: 500 });
  const { error } = await admin.from('results_items').delete().eq('id', id);
  if (error) return NextResponse.json({ error: 'delete_failed' }, { status: 500 });
  revalidateResults();
  return NextResponse.json({ ok: true });
}
