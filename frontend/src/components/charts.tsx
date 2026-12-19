import React, { useEffect, useRef, useState } from 'react';

/**
 * Biblioteca de gráficos do painel. Vive aqui, e não dentro do Hud, porque TODA tela usa as mesmas
 * peças: o mesmo cartão, o mesmo número que conta, o mesmo minigráfico, o mesmo funil e o mesmo anel.
 * Antes isto era privado do Hud.tsx e por isso Disparos e Filas desenhavam gráficos próprios — era o
 * motivo de as duas telas não parecerem do mesmo produto que o painel.
 */

export const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const brl = (cents: number) => `R$ ${Math.round(cents / 100).toLocaleString('pt-BR')}`;
export const int = (n: number) => Math.round(n).toLocaleString('pt-BR');
export const pctTxt = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('pt-BR')}%`;

export function useCount(target: number, ms = 1200) {
  const [v, setV] = useState(() => (reduceMotion() ? target : 0));
  const from = useRef(0);
  useEffect(() => {
    if (reduceMotion()) { setV(target); from.current = target; return; }
    const a = from.current, start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3);
      setV(a + (target - a) * e);
      if (k < 1) raf = requestAnimationFrame(step); else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
/** Número que conta até o valor; ao terminar mostra o texto exato do servidor. */
export function Num({ value, format, final }: { value: number; format: (v: number) => string; final?: string }) {
  const v = useCount(value);
  return <span className="num">{Math.abs(v - value) < 0.5 && final && value ? final : format(v)}</span>;
}
/** Cartão do painel. Fora da tela, para as animações de dentro (data-off) e poupa CPU. */
export function Tilt({ className = '', children, label, sec }: { className?: string; children: any; label?: string; sec?: string }) {
  const ref = useRef<any>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) el.removeAttribute('data-off'); else el.setAttribute('data-off', ''); }, { rootMargin: '60px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <section ref={ref} data-sec={sec} className={`g hud-card ${className}`} aria-label={label}>{children}</section>;
}
export const Delta = ({ v, invert = false, suffix = '' }: { v: number; invert?: boolean; suffix?: string }) => {
  const good = invert ? v <= 0 : v >= 0;
  return <span className={`hud-delta ${good ? 'up' : 'down'}`}>{v >= 0 ? '▲' : '▼'} {pctTxt(Math.abs(v))}{suffix}</span>;
};
/** Minigráfico: área preenchida, linha por cima e um ponto no último valor. */
export function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values), n = Math.max(1, values.length - 1);
  const y = (v: number) => 30 - (v / max) * 22;
  const P = values.map((v, i) => [(i / n) * 98, y(v)] as const);
  const line = P.map(([x, yy]) => `${x},${yy}`).join(' ');
  const last = P.length ? P[P.length - 1][1] : 30;
  return (
    <div className="hud-spark" aria-hidden="true">
      <svg viewBox="0 0 100 32" preserveAspectRatio="none">
        <polygon className="sk-fill" points={`0,32 ${line} 98,32`} />
        <polyline className="sk-front hud-draw" points={line} pathLength={1} />
      </svg>
      <i className="hud-spark-dot" style={{ left: '98%', top: `${(last / 32) * 100}%` }} />
    </div>
  );
}


/** Receita por dia em colunas, com as mensagens numa linha por cima e a dica do dia sob o mouse. */
export function Chart({ series }: { series: any[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 224, B = H - 26, T = 16, P = 10;
  const n = Math.max(1, series.length);
  const maxR = Math.max(1, ...series.map((s) => s.revenueCents)), maxM = Math.max(1, ...series.map((s) => s.messages));
  const slot = (W - 2 * P) / n;
  const bw = Math.max(5, Math.min(40, slot * 0.52));
  const cx = (i: number) => P + slot * i + slot / 2;
  const hR = (v: number) => Math.max(v > 0 ? 3 : 0, (v / maxR) * (B - T));
  const yM = (v: number) => B - 8 - (v / maxM) * (B - T - 14);
  const best = series.reduce((bi: number, s: any, i: number) => (s.revenueCents > (series[bi]?.revenueCents ?? -1) ? i : bi), 0);
  const pts = series.map((s, i) => [cx(i), yM(s.messages)] as const);
  const mline = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const step = Math.ceil(series.length / 8);
  const h = hover != null ? series[hover] : null;
  const onMove = (e: any) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left) / r.width) * n); setHover(Math.max(0, Math.min(series.length - 1, i))); };
  return (
    <div className="hud-chart" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Receita e mensagens por dia">
        {[0, 0.25, 0.5, 0.75, 1].map((g) => { const y = B - g * (B - T); return <line key={g} className={g ? 'ch-lvl' : 'ch-base'} x1={P} x2={W - P} y1={y} y2={y} />; })}
        {series.map((s, i) => {
          const hh = hR(s.revenueCents);
          return <rect key={s.day} className={`ch-col${i === best ? ' best' : ''}${hover === i ? ' on' : ''}${hover != null && hover !== i ? ' dim' : ''}`} x={cx(i) - bw / 2} y={B - hh} width={bw} height={hh} rx="2" style={{ animationDelay: `${i * (600 / n)}ms` }} />;
        })}
        <path d={mline} className="ch-line" fill="none" />
        {series.map((s, i) => (i % step === 0 || i === series.length - 1 ? <text key={s.day} x={cx(i)} y={H - 6} textAnchor="middle" className="hud-axis">{s.label}</text> : null))}
      </svg>
      <div className="ch-dots" aria-hidden="true">{pts.map(([x, y], i) => <i key={i} style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }} />)}</div>
      {h ? <div className="hud-tip" style={cx(hover!) > W * 0.6 ? { left: `${((cx(hover!) - bw / 2) / W) * 100}%`, top: '24px', transform: 'translateX(calc(-100% - 10px))' } : { left: `${((cx(hover!) + bw / 2) / W) * 100}%`, top: '24px', transform: 'translateX(10px)' }}><b>{h.label}</b><span>{brl(h.revenueCents)} em vendas</span><span>{int(h.messages)} mensagens · {int(h.recovered)} recuperadas</span></div> : null}
      <div className="hud-legend"><span><i className="lg-a" />Receita</span><span><i className="lg-n" />Mensagens</span></div>
    </div>
  );
}

/** Funil: uma barra deitada por etapa, largura pela quantidade, a etapa de compra acesa. */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="hf" aria-label={steps.map((s) => `${s.label}: ${int(s.value)}`).join(', ')}>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={s.label} className={`hf-step${last ? ' last' : ''}`}>
            <span className="hf-track"><i style={{ width: `${(s.value / max) * 100}%` }} /><b className="num">{int(s.value)}</b></span>
            <span className="hf-l">
              <b>{s.label}</b>
              <em>{i > 0 && steps[i - 1].value ? `${pctTxt((s.value / steps[i - 1].value) * 100)} da etapa anterior` : 'entrada'}</em>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Anel: um arco por fatia, maior fatia na cor de destaque. */
export function Donut({ items }: { items: { label: string; count: number; pct: number; revenue: string }[] }) {
  const R = 36, C = 2 * Math.PI * R;
  const shades = ['var(--hud-a)', 'var(--hud-o2)', 'var(--hud-o3)', 'var(--hud-o4)'];
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  let acc = 0;
  return (
    <div className="hud-donut">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--hud-n-base)" strokeWidth="13" />
        {items.map((it, i) => {
          const len = (it.pct / 100) * C;
          const el = <circle key={it.label} cx="50" cy="50" r={R} fill="none" stroke={shades[i % shades.length]} strokeWidth="13" strokeDasharray={`${on ? Math.max(0, len - 1.4) : 0} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(.2,.8,.2,1)' }} />;
          acc += len;
          return el;
        })}
      </svg>
      <ul>{items.map((it, i) => <li key={it.label}><i style={{ background: shades[i % shades.length] }} /><span>{it.label}</span><b className="num">{pctTxt(it.pct)}</b><em>{it.revenue}</em></li>)}</ul>
    </div>
  );
}


/**
 * Cartão de indicador: exatamente o do painel — rótulo pequeno, número grande que conta, variação
 * ao lado e minigráfico no rodapé. Quem usa precisa de .hud-scope (ou .hud) num ancestral, que é
 * onde moram os tokens --hud-*. Sem isso o minigráfico e a variação ficam sem cor.
 */
export function Kpi({ label, value, format = int, final, delta, deltaInvert, sub, spark, accent }: {
  label: string; value?: number | null; format?: (v: number) => string; final?: string;
  delta?: number | null; deltaInvert?: boolean; sub?: string; spark?: number[]; accent?: boolean;
}) {
  return (
    <Tilt className={`hud-kpi${accent ? ' accent' : ''}`} label={label}>
      <span className="hud-l">{label}</span>
      <span className="hud-v">{value == null ? '—' : <Num value={value} format={format} final={final} />}</span>
      {delta != null ? <Delta v={delta} invert={deltaInvert} /> : sub ? <span className="hud-sub">{sub}</span> : null}
      {spark && spark.length > 1 ? <Spark values={spark} /> : null}
    </Tilt>
  );
}

/** Grade de cartões de indicador. Duas colunas por padrão, como no painel. */
export function Kpis({ children, cols }: { children: any; cols?: number }) {
  return <div className="hud-kpis" style={cols ? { gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` } : undefined}>{children}</div>;
}
