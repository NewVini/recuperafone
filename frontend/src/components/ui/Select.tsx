import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

/**
 * Select no estilo Material: um botão com o valor escolhido e uma seta; ao abrir, um menu próprio (não a lista branca do
 * sistema) com a opção marcada, rolagem e busca pela primeira letra. Troca direta do <select> nativo: aceita os mesmos
 * filhos (<option value>texto</option>), `value`/`defaultValue`, `onChange(e)` com `e.target.value` (texto, como no
 * nativo), `disabled`, `className`, `style`, `aria-label`, `id` e `name` (campo escondido para formulários).
 *
 * Acessibilidade (padrão "combobox + listbox" do WAI-ARIA): o foco fica no botão; setas, Home/End, Enter/Espaço,
 * Esc e Tab funcionam como no select nativo; a opção ativa é anunciada por aria-activedescendant.
 */
type Opt = { value: string; label: ReactNode; text: string; disabled: boolean };
type ChangeEvent = { target: { value: string; name?: string }; currentTarget: { value: string; name?: string } };
export interface SelectProps {
  value?: string | number | null; defaultValue?: string | number;
  onChange?: (e: ChangeEvent) => void; children?: ReactNode;
  disabled?: boolean; className?: string; style?: CSSProperties; id?: string; name?: string; title?: string;
  'aria-label'?: string; 'aria-labelledby'?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false';
  /** texto quando nada está escolhido */
  placeholder?: string;
}

const textOf = (n: ReactNode): string => {
  if (n == null || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return n.map(textOf).join('');
  if (React.isValidElement(n)) return textOf((n.props as any).children);
  return '';
};

function readOptions(children: ReactNode): Opt[] {
  const out: Opt[] = [];
  const walk = (nodes: ReactNode) => React.Children.forEach(nodes, (c: any) => {
    if (!React.isValidElement(c)) return;
    const p = c.props as any;
    if (c.type === 'option') {
      const text = textOf(p.children);
      out.push({ value: p.value === undefined ? text : String(p.value), label: p.children, text, disabled: !!p.disabled });
    } else if (c.type === React.Fragment || c.type === 'optgroup') walk(p.children);
  });
  walk(children);
  return out;
}

const Chevron = () => (
  <svg className="ui-sel-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
);
const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
);

export function Select(props: SelectProps) {
  const { value, defaultValue, onChange, children, disabled, className = '', style, id, name, title, placeholder } = props;
  const opts = useMemo(() => readOptions(children), [children]);
  const controlled = value !== undefined;
  const [inner, setInner] = useState<string>(defaultValue !== undefined ? String(defaultValue) : opts[0]?.value ?? '');
  const current = controlled ? (value == null ? '' : String(value)) : inner;
  const selIdx = opts.findIndex((o) => o.value === current);
  const selected = selIdx >= 0 ? opts[selIdx] : null;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number; up: boolean } | null>(null);
  const [autoLabel, setAutoLabel] = useState<string | undefined>(undefined);
  const btn = useRef<HTMLButtonElement | null>(null);
  const list = useRef<HTMLUListElement | null>(null);
  const typed = useRef({ s: '', t: 0 });
  const uid = useId().replace(/:/g, '');
  const listId = `ui-sel-${uid}`;
  const optId = (i: number) => `${listId}-o${i}`;

  // nome acessível: aria-label/labelledby de quem usa; senão o texto do <label> em volta (como o select nativo)
  useLayoutEffect(() => {
    if (props['aria-label'] || props['aria-labelledby']) return;
    const l = btn.current?.closest('label');
    if (!l) return;
    const clone = l.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-ui-select]').forEach((n) => n.remove());
    const t = (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (t) setAutoLabel(t);
  }, [props['aria-label'], props['aria-labelledby']]);

  const commit = useCallback((i: number) => {
    const o = opts[i];
    if (!o || o.disabled) return;
    if (!controlled) setInner(o.value);
    if (o.value !== current) onChange?.({ target: { value: o.value, name }, currentTarget: { value: o.value, name } });
  }, [opts, controlled, current, onChange, name]);

  const place = useCallback(() => {
    const b = btn.current; if (!b) return;
    const r = b.getBoundingClientRect();
    const vh = window.innerHeight; const vw = window.innerWidth;
    const below = vh - r.bottom - 12; const above = r.top - 12;
    const want = Math.min(320, opts.length * 42 + 12);
    const up = below < Math.min(want, 200) && above > below;
    const width = Math.min(Math.max(r.width, 200), vw - 16);
    const left = Math.min(Math.max(8, r.left), vw - width - 8);
    setPos({ left, width, up, top: up ? r.top - 6 : r.bottom + 6, maxH: Math.max(140, Math.min(320, up ? above : below)) });
  }, [opts.length]);

  const show = (start?: number) => {
    if (disabled || !opts.length) return;
    place();
    const first = opts.findIndex((o) => !o.disabled);
    setActive(start ?? (selIdx >= 0 ? selIdx : first));
    setOpen(true);
  };
  const hide = (focus = true) => { setOpen(false); if (focus) btn.current?.focus(); };

  // fecha ao clicar fora; reposiciona ao rolar ou mudar o tamanho da janela
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!btn.current?.contains(t) && !list.current?.contains(t)) setOpen(false); };
    const move = () => place();
    document.addEventListener('mousedown', down, true);
    window.addEventListener('resize', move); window.addEventListener('scroll', move, true);
    return () => { document.removeEventListener('mousedown', down, true); window.removeEventListener('resize', move); window.removeEventListener('scroll', move, true); };
  }, [open, place]);
  // a opção ativa sempre visível na lista
  useEffect(() => { if (open && active >= 0) document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < opts.length; i += dir) if (!opts[i].disabled) return i;
    return from;
  };
  const find = (ch: string) => {
    const now = Date.now();
    typed.current = { s: now - typed.current.t < 700 ? typed.current.s + ch : ch, t: now };
    // a mesma letra repetida percorre as opções que começam com ela (como no select do sistema)
    const s = typed.current.s.toLocaleLowerCase('pt-BR');
    const q = /^(.)\1*$/u.test(s) ? s[0] : s;
    const from = open ? active : selIdx;
    const order = [...opts.keys()].map((k) => (k + Math.max(0, from) + (q.length === 1 ? 1 : 0)) % opts.length);
    return order.find((i) => !opts[i].disabled && opts[i].text.toLocaleLowerCase('pt-BR').trimStart().startsWith(q)) ?? -1;
  };

  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    if (!open) {
      if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ' || (k === 'ArrowDown' && e.altKey)) { e.preventDefault(); e.stopPropagation(); show(); return; }
      if (k === 'Home' || k === 'End') { e.preventDefault(); commit(k === 'Home' ? step(-1, 1) : step(opts.length, -1)); return; }
      if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { const i = find(k); if (i >= 0) commit(i); }
      return;
    }
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); return; }
    if (k === 'Tab') { setOpen(false); return; }
    if (k === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setActive((a) => step(a, 1)); return; }
    if (k === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (e.altKey) { commit(active); hide(); } else setActive((a) => step(a, -1)); return; }
    if (k === 'Home') { e.preventDefault(); setActive(step(-1, 1)); return; }
    if (k === 'End') { e.preventDefault(); setActive(step(opts.length, -1)); return; }
    if (k === 'PageDown') { e.preventDefault(); setActive((a) => Math.min(opts.length - 1, a + 8)); return; }
    if (k === 'PageUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 8)); return; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); commit(active); hide(); return; }
    if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { const i = find(k); if (i >= 0) setActive(i); }
  };

  const target = typeof document !== 'undefined' ? ((document.querySelector('#root > .rf') as HTMLElement | null) ?? document.body) : null;
  const label = props['aria-label'] ?? autoLabel;

  return (
    <>
      <button
        ref={btn} type="button" id={id} title={title} data-ui-select="" data-value={current}
        className={`ui-select ${className}${open ? ' open' : ''}${selected ? '' : ' empty'}`.trim()} style={style}
        role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optId(active) : undefined}
        aria-label={label} aria-labelledby={props['aria-labelledby']} aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']}
        disabled={disabled}
        onClick={() => (open ? hide() : show())}
        onKeyDown={onKey}
      >
        <span className="ui-sel-val">{selected ? selected.label : (placeholder ?? 'Escolha…')}</span>
        <Chevron />
      </button>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      {open && pos && target ? createPortal(
        <ul
          ref={list} id={listId} role="listbox" aria-label={label} tabIndex={-1}
          className={`ui-menu${pos.up ? ' up' : ''}`}
          style={{ left: pos.left, width: pos.width, maxHeight: pos.maxH, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}
          onMouseDown={(e: any) => e.preventDefault() /* o foco fica no botão */}
        >
          {opts.map((o, i) => (
            <li
              key={`${o.value}-${i}`} id={optId(i)} role="option" aria-selected={i === selIdx} aria-disabled={o.disabled || undefined}
              className={`ui-opt${i === active ? ' active' : ''}${i === selIdx ? ' sel' : ''}${o.disabled ? ' dis' : ''}`}
              onMouseEnter={() => !o.disabled && setActive(i)}
              onClick={() => { if (o.disabled) return; commit(i); hide(); }}
            >
              <span className="ui-opt-t">{o.label}</span>
              {i === selIdx ? <Check /> : null}
            </li>
          ))}
        </ul>, target,
      ) : null}
    </>
  );
}
