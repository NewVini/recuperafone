import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/** Modal acessível (role=dialog, foco inicial, Esc fecha). Renderizado dentro da tela para herdar os tokens. */
export function Modal({ title, onClose, children, labelledBy = 'modal-title' }: { title: string; onClose: () => void; children: any; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);
  // portal para a raiz da tela (.rf): herda os tokens e escapa de ancestrais com backdrop-filter
  const target = (document.querySelector('#root > .rf') as HTMLElement | null) ?? document.body;
  return createPortal(
    <div className="modal-back" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy} ref={ref}>
        <h2 id={labelledBy}>{title}</h2>
        {children}
      </div>
    </div>, target,
  );
}
