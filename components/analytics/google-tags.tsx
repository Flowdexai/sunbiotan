'use client';

// Google Analytics 4 + Google Ads, SOLO con consentimiento.
//
// Sin 'cookie-consent-v2' = 'accepted' no se inyecta ningún script de Google ni se
// define window.gtag: no hay ninguna petición a Google. Al aceptar se carga gtag.js
// una sola vez por página (consent default 'denied' → update 'granted' → js → config).
// Al rechazar o retirar el consentimiento: consent update 'denied' (si gtag ya estaba
// cargado), opt-out de GA y borrado de las cookies _ga, _ga_*, _gcl_au y _gcl_aw (host
// actual y dominio padre; también limpia las que quedaran de antes de este cambio).
// Si gtag.js se había cargado en esta página, después se recarga para quitarlo.
// Volver a aceptar en la misma página reutiliza la librería ya cargada (sin recargar).

import { useEffect } from 'react';
import { CONSENT_CHANGE_EVENT, readConsent, type ConsentValue } from '@/lib/cookie-consent';

const GA_ID = 'G-C1R1VVSYX7';
const ADS_ID = 'AW-18244892935';
const GTAG_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;

const CONSENT_TYPES = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'] as const;
const consentState = (value: 'granted' | 'denied') =>
  Object.fromEntries(CONSENT_TYPES.map((type) => [type, value])) as Record<(typeof CONSENT_TYPES)[number], typeof value>;

type GtagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

// Una sola carga por página (sobrevive a la navegación cliente y a StrictMode).
let loaded = false;

function setOptOut(disabled: boolean) {
  // Opt-out oficial de gtag.js por id (window['ga-disable-<ID>']).
  const w = window as unknown as Record<string, unknown>;
  w[`ga-disable-${GA_ID}`] = disabled;
  w[`ga-disable-${ADS_ID}`] = disabled;
}

function grant() {
  const w = window as GtagWindow;
  setOptOut(false);
  if (loaded && typeof w.gtag === 'function') {
    w.gtag('consent', 'update', consentState('granted'));
    return;
  }
  loaded = true;
  const dataLayer = (w.dataLayer = w.dataLayer || []);
  // gtag.js espera el objeto `arguments`, no un array.
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  w.gtag('consent', 'default', consentState('denied'));
  w.gtag('consent', 'update', consentState('granted'));
  w.gtag('js', new Date());
  w.gtag('config', GA_ID);
  w.gtag('config', ADS_ID);

  const script = document.createElement('script');
  script.async = true;
  script.src = GTAG_SRC;
  document.head.appendChild(script);
}

/** Dominios donde Google puede haber escrito sus cookies: host actual y padres (sin el TLD). */
function cookieDomains(): string[] {
  const parts = window.location.hostname.split('.');
  const domains: string[] = [];
  for (let i = 0; i < parts.length - 1; i++) domains.push(parts.slice(i).join('.'));
  return domains;
}

function deleteGoogleCookies() {
  const names = document.cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim())
    .filter((name): name is string => !!name && (name === '_ga' || name.startsWith('_ga_') || name === '_gcl_au' || name === '_gcl_aw'));
  const expired = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  for (const name of new Set(names)) {
    document.cookie = `${name}=; ${expired}`; // cookie sin Domain (solo host)
    for (const domain of cookieDomains()) {
      document.cookie = `${name}=; ${expired}; domain=${domain}`;
      document.cookie = `${name}=; ${expired}; domain=.${domain}`;
    }
  }
}

function revoke() {
  const w = window as GtagWindow;
  if (loaded && typeof w.gtag === 'function') {
    w.gtag('consent', 'update', consentState('denied'));
  }
  setOptOut(true);
  deleteGoogleCookies();
}

export function GoogleTags() {
  useEffect(() => {
    if (readConsent() === 'accepted') grant();

    const onChange = (event: Event) => {
      const value = (event as CustomEvent<ConsentValue | null>).detail;
      if (value === 'accepted') {
        grant();
        return;
      }
      revoke();
      // gtag.js ya cargado en esta página no se puede descargar: se recarga para
      // quitarlo. Solo desde este evento, nunca en el montaje (sin riesgo de bucle).
      if (loaded) window.location.reload();
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
  }, []);

  return null;
}
