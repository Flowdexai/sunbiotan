// lib/results/revalidate.ts
// Revalidación inmediata de la página pública de resultados tras un cambio en
// el panel. Se revalida el PATRÓN de ruta (con el segmento dinámico [locale] y
// type 'page'): cubre los 5 idiomas de una vez, incluido pt sin prefijo
// (localePrefix 'as-needed' lo reescribe internamente a /pt/...).
import 'server-only';
import { revalidatePath } from 'next/cache';
import { RESULTS_BASE } from './config';

export function revalidateResults(): void {
  try {
    revalidatePath(`/[locale]${RESULTS_BASE}`, 'page');
  } catch (err) {
    // No debe tumbar la acción ya guardada: el ISR (revalidate = 60) lo cubre.
    console.error('[results] revalidatePath falló:', err instanceof Error ? err.message : err);
  }
}
