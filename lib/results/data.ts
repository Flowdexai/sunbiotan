// lib/results/data.ts
// Lectura del contenido público de la página de resultados (public.results_items).
// Cliente anon de supabase-js SIN cookies: no usa cookies()/headers(), así la
// página puede seguir prerenderizándose (ISR). RLS solo devuelve filas visibles.
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { ResultPhoto, ResultVideo } from './config';

export interface ResultsContent {
  videos: ResultVideo[];
  photos: ResultPhoto[];
}

interface Row {
  id: string;
  kind: string;
  file: string;
  poster: string | null;
  width: number;
  height: number;
  duration: number | null;
}

const EMPTY: ResultsContent = { videos: [], photos: [] };

/**
 * Ítems visibles ordenados por position (y created_at). Si falla (p. ej. la
 * tabla todavía no existe o faltan variables), registra el error y devuelve
 * listas vacías: el build y la página no se caen.
 */
export async function getResultsContent(): Promise<ResultsContent> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error('[results] Supabase no configurado: la página sale sin vídeos ni fotos');
    return EMPTY;
  }

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from('results_items')
      .select('id, kind, file, poster, width, height, duration')
      .eq('visible', true)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;

    const rows = (data ?? []) as Row[];
    return {
      videos: rows
        .filter((r) => r.kind === 'video' && r.poster && r.duration)
        .map((r) => ({ id: r.id, file: r.file, poster: r.poster!, width: r.width, height: r.height, duration: r.duration! })),
      photos: rows
        .filter((r) => r.kind === 'photo')
        .map((r) => ({ id: r.id, file: r.file, width: r.width, height: r.height })),
    };
  } catch (err) {
    // PostgrestError es un objeto plano (no Error): se registra su message.
    const message = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err);
    console.error('[results] no se pudo leer results_items:', message);
    return EMPTY;
  }
}
