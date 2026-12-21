// lib/results/config.ts
// Página de resultados (vídeos + fotos). Sin 'server-only': la usan los
// componentes de cliente (página pública y dashboard). El contenido vive en la
// tabla public.results_items (supabase/fase5_results.sql) y se lee con
// lib/results/data.ts; aquí solo quedan tipos, rutas y límites.

/**
 * Ruta base (sin prefijo de idioma). Si cambia, actualizar también el destino
 * de la redirección temporal de la ruta de prueba en next.config.mjs y ROUTES
 * en app/sitemap.ts.
 */
export const RESULTS_BASE = '/resultados';

/** Bucket público de Supabase Storage con los archivos. */
export const RESULTS_BUCKET = 'results';

// NEXT_PUBLIC_*: Next la incrusta en el bundle del cliente al compilar.
const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');

/** URL pública de un archivo del bucket. */
export function resultsMediaUrl(file: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${RESULTS_BUCKET}/${encodeURIComponent(file)}`;
}

export type ResultKind = 'video' | 'photo';

export interface ResultVideo {
  id: string;
  file: string;
  /** Portada (jpg) del mismo bucket. */
  poster: string;
  width: number;
  height: number;
  /** Duración en segundos (solo para mostrarla en la miniatura). */
  duration: number;
}

export interface ResultPhoto {
  id: string;
  file: string;
  /** Tamaño real en px: el visor nunca la muestra más grande que esto. */
  width: number;
  height: number;
}

/** Fila completa de public.results_items (dashboard). */
export interface ResultItemRow {
  id: string;
  kind: ResultKind;
  file: string;
  poster: string | null;
  width: number;
  height: number;
  duration: number | null;
  position: number;
  visible: boolean;
  created_at: string;
}

export const RESULT_ITEM_COLUMNS = 'id, kind, file, poster, width, height, duration, position, visible, created_at';

// ---------------------------------------------------------------------------
// Límites de subida (panel + API). El bucket tiene además su propio tope
// (supabase/fase5_results.sql, sección 5).
// ---------------------------------------------------------------------------

export const RESULTS_VIDEO_MAX_MB = 50;
export const RESULTS_PHOTO_MAX_MB = 10;
/** Pósters generados en el navegador (un fotograma en JPEG): margen amplio. */
export const RESULTS_POSTER_MAX_MB = 5;

/** Tipo de subida → MIME permitidos → extensión del nombre generado. */
export const RESULTS_UPLOAD_TYPES = {
  video: { 'video/mp4': 'mp4' },
  poster: { 'image/jpeg': 'jpg' },
  photo: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' },
} as const satisfies Record<string, Record<string, string>>;

export type ResultUploadKind = keyof typeof RESULTS_UPLOAD_TYPES;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** Nombres que genera el servidor (upload-url): sin carpetas, prefijo + uuid + extensión. */
export const RESULTS_FILE_PATTERNS: Record<ResultUploadKind, RegExp> = {
  video: new RegExp(`^video-${UUID}\\.mp4$`),
  poster: new RegExp(`^poster-${UUID}\\.jpg$`),
  photo: new RegExp(`^foto-${UUID}\\.(?:jpg|png|webp)$`),
};

/** Topes de los metadatos que manda el panel. */
export const RESULTS_MAX_DIMENSION = 10000;
export const RESULTS_MAX_DURATION = 3600;

/** 11 → "0:11", 36 → "0:36", 75 → "1:15". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 1 → "01". */
export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
