import React, { useEffect, useRef, useState } from 'react';

/**
 * Seletor da listagem de conversas (Todas, cada fila do fluxo, Em recuperação, Recuperadas), no lugar das abas.
 * Botão com a listagem atual + lista agrupada; teclado: ↑ ↓ Home End para navegar, Enter/Espaço escolhe, Esc fecha.
 */
export type ListOption = { key: string; label: string; count: number | string; group: string; color: string };

export function ListPicker({ options, value, onPick }: { options: ListOption[]; value: string; onPick: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<any>(null), btn = useRef<any>(null), listEl = useRef<any>(null);
  const cur = options.find((o) => o.key === value) ?? options[0];
  const openAt = () => { setActive(Math.max(0, options.findIndex((o) => o.key === value))); setOpen(true); };
  const choose = (i: number) => { const o = options[i]; if (!o) return; setOpen(false); onPick(o.key); btn.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    listEl.current?.focus();
    const out = (e: any) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);
  useEffect(() => { if (open) listEl.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active, open]);
  const onListKey = (e: any) => {
    const last = options.length - 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(last, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(last); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); setOpen(false); if (e.key === 'Escape') btn.current?.focus(); }
  };
  let lastGroup = '';
  return (
    <div className="lp" ref={box}>
      <button ref={btn} type="button" className="lp-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`Listagem: ${cur?.label ?? ''}`}
        onClick={() => (open ? setOpen(false) : openAt())}
        onKeyDown={(e: any) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openAt(); } }}>
        <span className="lp-k">{'Listagem'}</span>
        <span className="lp-cur">
          <i className="lp-dot" style={{ background: cur?.color }} />
          <b>{cur?.label}</b>
          <span className="lp-n num">{cur?.count}</span>
        </span>
        <svg className="lp-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open ? (
        <div ref={listEl} className="lp-pop" role="listbox" tabIndex={-1} aria-label="Listagens de conversa" aria-activedescendant={`lp-o-${active}`} onKeyDown={onListKey}>
          {options.map((o, i) => {
            const head = o.group !== lastGroup ? o.group : null;
            lastGroup = o.group;
            return (
              <React.Fragment key={o.key}>
                {head ? <span className="lp-g" role="presentation">{head}</span> : null}
                <div id={`lp-o-${i}`} data-i={i} role="option" aria-selected={o.key === value} className={`lp-o${i === active ? ' act' : ''}`}
                  onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
                  <i className="lp-dot" style={{ background: o.color }} />
                  <span className="lp-l">{o.label}</span>
                  <span className="lp-n num">{o.count}</span>
                  <svg className="lp-ck" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
