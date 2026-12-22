// lib/pro/config.ts
// Configuración del flujo profesional (formulario → presentación reservada).
// Sin 'server-only': lo usan también los componentes de cliente.

/**
 * Minutos que dura el acceso a la presentación desde el envío (sin renovación).
 * Fuente única para el exp de la cookie pro_access.
 */
export const PRO_SESSION_MINUTES = 30;

/** Versión de los textos de consentimiento que se guarda con cada lead. Cambiarla al editar los textos. */
export const PRO_CONSENT_VERSION = '2026-12-21';

/**
 * Flujo del lead. Solo existe 'live'; 'test' queda en el tipo para reconocer (y
 * rechazar) las cookies y los leads de la fase de prueba (is_test = true).
 */
export type ProFlow = 'test' | 'live';

/**
 * Ruta base (sin prefijo de idioma). La presentación vive en
 * `${PRO_BASE}/apresentacao`. Si cambian, actualizar también PRO_BASE y
 * PRO_PRESENTATION en next.config.mjs (headers de noindex / no-store).
 */
export const PRO_BASE = '/profissionais';

export const PRO_PRESENTATION_SEGMENT = '/apresentacao';

export function proBase(): string {
  return PRO_BASE;
}

export function proPresentationPath(): string {
  return `${PRO_BASE}${PRO_PRESENTATION_SEGMENT}`;
}

/** Envíos del formulario por hora y por IP (hash). */
export const PRO_RATE_LIMIT_PER_HOUR = 3;

/** Tiempo mínimo con el formulario abierto antes de enviar (anti-bots). */
export const PRO_MIN_ELAPSED_MS = 3_000;

/** Tamaño máximo del body del formulario. */
export const PRO_MAX_BODY_BYTES = 10 * 1024;

/** Un lead que vuelve solo genera aviso si el último fue hace más de esto. */
export const PRO_RENOTIFY_DAYS = 7;

/** Una visita a la presentación cuenta solo si la anterior fue hace más de esto. */
export const PRO_VIEW_MIN_INTERVAL_MINUTES = 5;

/** Clics de WhatsApp registrados por lead y por hora (tope contra inflado). */
export const PRO_WHATSAPP_CLICKS_PER_HOUR = 30;

/**
 * Conversión de Google Ads propia del formulario profesional (acción separada).
 * El formulario de contacto usa su propia etiqueta en components/sections/contact.tsx.
 */
export const PRO_ADS_SEND_TO = 'AW-18244892935/nakTCPjP49EdEIfy6_tD';

/** Evento de GA4 del envío del formulario profesional. */
export const PRO_GA4_EVENT = 'pro_form_submit';
