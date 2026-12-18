import React, { useId, useRef, useState } from 'react';

/**
 * Peças de formulário reutilizáveis no estilo Material (label flutuante, foco com realce,
 * acordeão com transição). Sem dependência externa: o projeto roda sem node_modules local.
 */

export function Accordion({ title, summary, children, defaultOpen = false, badge }: {
  title: string; summary?: any; children: any; defaultOpen?: boolean; badge?: any;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const body = useRef<HTMLDivElement | null>(null);
  const id = useId();
  return (
    <section className={`acc${open ? ' open' : ''}`}>
      <button type="button" className="acc-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <svg className="acc-caret" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        <b className="acc-title">{title}</b>
        {summary ? <span className="acc-sum">{summary}</span> : null}
        {badge ? <span className="acc-badge num">{badge}</span> : null}
      </button>
      <div className="acc-body" id={id} ref={body} hidden={!open}>
        <div className="acc-inner">{children}</div>
      </div>
    </section>
  );
}

export function Field({ label, value, onChange, placeholder, type = 'text', icon }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; icon?: any;
}) {
  const id = useId();
  const filled = value.length > 0;
  return (
    <div className={`mf${filled ? ' filled' : ''}${icon ? ' has-icon' : ''}`}>
      {icon ? <span className="mf-icon" aria-hidden="true">{icon}</span> : null}
      <input id={id} className="mf-input" type={type} value={value} placeholder={placeholder ?? ' '} onChange={(e: any) => onChange(e.target.value)} />
      <label className="mf-label" htmlFor={id}>{label}</label>
      {filled ? <button type="button" className="mf-clear" aria-label={`Limpar ${label}`} onClick={() => onChange('')}>×</button> : null}
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <label className="mtg" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e: any) => onChange(e.target.checked)} />
      <span className="mtg-track" aria-hidden="true"><span className="mtg-knob" /></span>
      <span className="mtg-txt"><b>{label}</b>{hint ? <small>{hint}</small> : null}</span>
    </label>
  );
}

/** Caixas de seleção em pílula: usada para escolher quais colunas aparecem. */
export function PillPicker({ label, items, value, onToggle, onAll }: {
  label: string; items: { id: string; name: string; color?: string }[]; value: string[]; onToggle: (id: string) => void; onAll?: () => void;
}) {
  return (
    <div className="mpk">
      <div className="mpk-head"><span className="mpk-label">{label}</span>{onAll ? <button type="button" className="mpk-all" onClick={onAll}>{value.length === items.length ? 'Limpar' : 'Marcar todas'}</button> : null}</div>
      <div className="mpk-list">
        {items.map((it) => {
          const on = value.includes(it.id);
          return (
            <button key={it.id} type="button" className={`mpk-pill${on ? ' on' : ''}`} aria-pressed={on} style={{ ['--pk-c' as any]: it.color ?? 'var(--ac)' }} onClick={() => onToggle(it.id)}>
              <span className="mpk-dot" aria-hidden="true" />
              {it.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
