import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Carrossel 3D de indicadores: cada item ganha perspectiva conforme a distância do centro.
 * Arrasta com o mouse (clicar e puxar), roda com a roda do mouse e tem pontinhos de posição.
 * Serve para qualquer lista curta de números — filas, status de disparo, chips.
 */
export interface Carousel3DItem {
  key: string;
  label: string;
  value: any;
  hint?: string;
  color?: string;
  /** série para o mini-gráfico (0..1 relativo ao maior da própria série) */
  spark?: number[];
}

export function Carousel3D({ items, onPick, ariaLabel }: { items: Carousel3DItem[]; onPick?: (key: string, index: number) => void; ariaLabel: string }) {
  const track = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const [flat, setFlat] = useState(false);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const paint = useCallback(() => {
    const el = track.current;
    if (!el) return;
    // tudo cabendo na tela: sem perspectiva nem item em destaque (viraria "selecionado" sem querer)
    const scrolls = el.scrollWidth > el.clientWidth + 4;
    setFlat(!scrolls);
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0; let bestD = Infinity;
    Array.from(el.children).forEach((node, i) => {
      const c = node as HTMLElement;
      if (!scrolls) { c.style.transform = ''; c.style.opacity = ''; c.style.zIndex = ''; return; }
      const center = c.offsetLeft + c.offsetWidth / 2;
      const d = (center - mid) / (c.offsetWidth || 1);
      const clamped = Math.max(-2.4, Math.min(2.4, d));
      const abs = Math.abs(clamped);
      c.style.transform = `rotateY(${clamped * -9}deg) scale(${1 - abs * 0.045}) translateZ(${-abs * 26}px)`;
      c.style.opacity = String(Math.max(0.62, 1 - abs * 0.17));
      c.style.zIndex = String(100 - Math.round(abs * 10));
      if (abs < bestD) { bestD = abs; best = i; }
    });
    setActive(scrolls ? best : -1);
  }, []);

  useEffect(() => {
    paint();
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(paint);
    ro.observe(el);
    return () => ro.disconnect();
  }, [paint, items.length]);

  const down = (e: any) => {
    const el = track.current; if (!el) return;
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false };
    el.classList.add('c3-grabbing');
  };
  const move = (e: any) => {
    const el = track.current; const d = drag.current;
    if (!el || !d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 3) d.moved = true;
    el.scrollLeft = d.left - dx;
  };
  const up = () => {
    const el = track.current;
    el?.classList.remove('c3-grabbing');
    // guarda "moved" por um tick para o onClick do item saber que foi arrasto
    setTimeout(() => { drag.current = null; }, 0);
  };
  const wheel = (e: any) => {
    const el = track.current; if (!el) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    el.scrollLeft += e.deltaY;
  };
  const jump = (i: number) => {
    const el = track.current;
    const c = el?.children[i] as HTMLElement | undefined;
    if (!el || !c) return;
    el.scrollTo({ left: c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' });
  };

  if (!items.length) return null;
  return (
    <div className={`c3${flat ? ' flat' : ''}`} aria-label={ariaLabel}>
      <div
        className="c3-track"
        ref={track}
        role="list"
        onScroll={paint}
        onMouseDown={down}
        onMouseMove={move}
        onMouseUp={up}
        onMouseLeave={up}
        onWheel={wheel}
      >
        {items.map((it, i) => (
          <button
            key={it.key}
            type="button"
            role="listitem"
            className={`c3-item${i === active ? ' on' : ''}`}
            style={{ ['--c3-c' as any]: it.color ?? 'var(--ac)' }}
            onClick={() => { if (drag.current?.moved) return; jump(i); onPick?.(it.key, i); }}
          >
            <span className="c3-lbl">{it.label}</span>
            <b className="c3-val num">{it.value}</b>
            {it.spark?.length ? (
              <span className="c3-spark" aria-hidden="true">
                {it.spark.map((v, k) => <i key={k} style={{ height: `${Math.max(16, Math.min(100, Math.round(v * 100)))}%` }} />)}
              </span>
            ) : null}
            {it.hint ? <span className="c3-hint">{it.hint}</span> : null}
          </button>
        ))}
      </div>
      <div className="c3-dots" role="tablist" aria-label="Posição no carrossel">
        {items.map((it, i) => (
          <button key={it.key} type="button" role="tab" aria-selected={i === active} aria-label={it.label} className={`c3-dot${i === active ? ' on' : ''}`} onClick={() => jump(i)} />
        ))}
      </div>
    </div>
  );
}
