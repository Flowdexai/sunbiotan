// components/dashboard/row-menu.tsx
'use client';

// Menú "⋯" de una fila del dashboard. Accesible: botón con aria-haspopup/expanded,
// role="menu"/"menuitem", foco al primer ítem al abrir, flechas/Home/End, Escape
// (devuelve el foco al botón), Tab y clic fuera cierran. Se alinea al borde
// derecho del botón y abre hacia arriba si abajo no hay espacio.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface RowMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  /** Acción destructiva (rojo). */
  danger?: boolean;
}

interface RowMenuProps {
  items: RowMenuItem[];
  /** Nombre accesible del botón (p. ej. "Acciones: Vídeo 01"). */
  label: string;
  disabled?: boolean;
}

export function RowMenu({ items, label, disabled = false }: RowMenuProps) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<'down' | 'up'>('down');
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const enabledItems = useCallback(
    () => Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? []),
    []
  );

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  // Al abrir: decide arriba/abajo según el espacio real y enfoca el primer ítem.
  useLayoutEffect(() => {
    if (!open) return;
    const button = buttonRef.current?.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight ?? 0;
    if (button) {
      const below = window.innerHeight - button.bottom;
      const above = button.top;
      setPlacement(below < menuHeight + 8 && above > below ? 'up' : 'down');
    }
    enabledItems()[0]?.focus();
  }, [open, enabledItems]);

  // Clic/toque fuera cierra (sin robar el foco a lo que se tocó).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, close]);

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const list = enabledItems();
    const index = list.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') {
      close(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      list[(index + 1) % list.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      list[(index - 1 + list.length) % list.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      list[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      list[list.length - 1]?.focus();
    }
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-sunbiotan-700 hover:bg-sunbiotan-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sunbiotan-500"
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className={`absolute right-0 z-20 min-w-48 max-w-[calc(100vw-2rem)] rounded-xl border border-sunbiotan-100 bg-white py-1.5 shadow-lg ${
            placement === 'up' ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                close(true);
                item.onSelect();
              }}
              className={`flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none ${
                item.danger
                  ? 'text-red-600 hover:bg-red-50 focus-visible:bg-red-50'
                  : 'text-sunbiotan-700 hover:bg-sunbiotan-50 focus-visible:bg-sunbiotan-50'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
