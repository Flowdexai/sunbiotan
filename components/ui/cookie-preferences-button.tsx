'use client';

// Botón «Alterar preferências de cookies» de la Política de Cookies: solo vuelve a
// abrir el banner. No toca la elección guardada; el cambio (y la retirada, con
// recarga si Google estaba cargado: google-tags.tsx) ocurre al pulsar un botón del banner.

import { OPEN_PREFERENCES_EVENT } from '@/lib/cookie-consent';

export function CookiePreferencesButton({ label }: { label: string }) {
  const handleClick = () => {
    window.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center justify-center px-5 py-2.5 rounded-full border border-sunbiotan-700/70 text-sunbiotan-300 text-[11px] tracking-[0.18em] uppercase font-medium transition-colors duration-300 hover:border-sunbiotan-500 hover:text-sunbiotan-200 hover:bg-white/5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sunbiotan-400"
    >
      {label}
    </button>
  );
}
