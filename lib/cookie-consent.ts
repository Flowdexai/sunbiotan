// lib/cookie-consent.ts
// Consentimiento de cookies de análisis y publicidad (Google). Fuente única de la
// clave de almacenamiento y de los eventos de ventana que usan el banner, el botón
// de la Política de Cookies y la carga de Google (components/analytics/google-tags.tsx).
//
// Se guarda en localStorage (no es un cookie). La clave lleva versión: la vieja
// 'cookie-consent' se ignora a propósito para que todos los visitantes decidan de nuevo.

export const CONSENT_STORAGE_KEY = 'cookie-consent-v2';

export type ConsentValue = 'accepted' | 'rejected';

/** Se emite al elegir o retirar: detail = 'accepted' | 'rejected' | null. */
export const CONSENT_CHANGE_EVENT = 'cookie-consent-change';

/** Pide al banner que vuelva a mostrarse (botón «Alterar preferências de cookies»). */
export const OPEN_PREFERENCES_EVENT = 'open-cookie-preferences';

export function readConsent(): ConsentValue | null {
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === 'accepted' || value === 'rejected' ? value : null;
  } catch {
    return null; // localStorage no disponible (modo privado estricto, etc.)
  }
}

/** Guarda (o borra, con null) la elección y avisa al resto de la página. */
export function writeConsent(value: ConsentValue | null): void {
  try {
    if (value) window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
    else window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    /* sin almacenamiento: la elección vale solo para esta página */
  }
  window.dispatchEvent(new CustomEvent<ConsentValue | null>(CONSENT_CHANGE_EVENT, { detail: value }));
}
