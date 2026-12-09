// POST /api/admin/resultados/upload-url
// Body: { kind: 'video' | 'poster' | 'photo', contentType }.
// El SERVIDOR genera el nombre (video-<uuid>.mp4, poster-<uuid>.jpg,
// foto-<uuid>.<ext>, sin carpetas) y devuelve path + token de
// createSignedUploadUrl; el navegador sube con uploadToSignedUrl.
// Nunca se acepta un path del cliente.
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/require-admin';
import { createAdminClient } from '@/lib/supabase/admin';
import { ValidationError, readJsonObject, readString } from '@/lib/http/validate';
import { RESULTS_BUCKET, RESULTS_UPLOAD_TYPES, type ResultUploadKind } from '@/lib/results/config';

export const runtime = 'nodejs';

const PREFIX: Record<ResultUploadKind, string> = { video: 'video', poster: 'poster', photo: 'foto' };

export async function POST(req: Request) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return gate.response;

  let kind: ResultUploadKind;
  let ext: string;
  try {
    const body = await readJsonObject(req);
    const k = readString(body, 'kind', { required: true, max: 10 });
    if (!Object.hasOwn(RESULTS_UPLOAD_TYPES, k)) throw new ValidationError('kind', 'invalid');
    kind = k as ResultUploadKind;
    const contentType = readString(body, 'contentType', { required: true, max: 50 }).toLowerCase();
    const types: Record<string, string> = RESULTS_UPLOAD_TYPES[kind];
    if (!Object.hasOwn(types, contentType)) throw new ValidationError('contentType', 'invalid');
    ext = types[contentType];
  } catch (err) {
    const field = err instanceof ValidationError ? err.field : undefined;
    return NextResponse.json({ error: 'invalid', field }, { status: 400 });
  }

  const path = `${PREFIX[kind]}-${randomUUID()}.${ext}`;
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(RESULTS_BUCKET).createSignedUploadUrl(path, { upsert: false });
  if (error || !data) return NextResponse.json({ error: 'sign_failed' }, { status: 500 });

  return NextResponse.json({ ok: true, path: data.path, token: data.token });
}
