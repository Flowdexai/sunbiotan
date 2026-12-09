// lib/results/admin.ts
// Utilidades de servidor para /api/admin/resultados/*: siempre DESPUÉS de
// requireAdmin, con el cliente service role (createAdminClient).
import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RESULTS_BUCKET } from './config';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ¿El objeto existe en el bucket? null = no se pudo comprobar. */
export async function objectExists(admin: SupabaseClient, path: string): Promise<boolean | null> {
  // storage-js: 400/404 → { data: false, error }; cualquier otro fallo lanza.
  try {
    const { data } = await admin.storage.from(RESULTS_BUCKET).exists(path);
    return data === true;
  } catch (err) {
    console.error('[results] exists falló:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** Borra objetos del bucket. Devuelve false si Storage respondió con error. */
export async function removeObjects(admin: SupabaseClient, paths: (string | null | undefined)[]): Promise<boolean> {
  const list = paths.filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (!list.length) return true;
  const { error } = await admin.storage.from(RESULTS_BUCKET).remove(list);
  if (error) {
    console.error('[results] remove falló:', error.message);
    return false;
  }
  return true;
}
