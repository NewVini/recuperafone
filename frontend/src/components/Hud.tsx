import React, { useEffect, useRef, useState } from 'react';

/**
 * Painel de comando (dashboard). Ao abrir, uma apresentação de ~30 s: abertura, cada bloco entra em sequência com a
 * página rolando até ele e uma legenda com o destaque dos números; depois fica o painel inteiro.
 * Paleta sóbria: uma cor de destaque (verde da marca) + tons neutros. Respeita "reduzir movimento".
 */
const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const automated = () => typeof navigator !== 'undefined' && !!(navigator as any).webdriver;
const brl = (cents: number) => `R$ ${Math.round(cents / 100).toLocaleString('pt-BR')}`;
const int = (n: number) => Math.round(n).toLocaleString('pt-BR');
const pctTxt = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('pt-BR')}%`;
const SHOW_KEY = 'rf.hud.show';
const wantShow = () => { let seen = false; try { seen = sessionStorage.getItem(SHOW_KEY) === '1'; } catch { /* sem storage */ } return !seen && !reduceMotion() && !automated(); };
const toTop = () => document.querySelector('.hud')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Roteiro da apresentação (30 s): passo → blocos em destaque. */
const STEPS: { key: string; ms: number; secs?: string[] }[] = [
  { key: 'intro', ms: 3000 },
  { key: 'reactor', ms: 3000, secs: ['reactor'] },
  { key: 'kpis', ms: 3500, secs: ['kpis'] },
  { key: 'strip', ms: 2500, secs: ['strip'] },
  { key: 'chart', ms: 3500, secs: ['chart'] },
  { key: 'funnel', ms: 3000, secs: ['funnel'] },
  { key: 'models', ms: 2500, secs: ['models'] },
  { key: 'hours', ms: 2500, secs: ['hours'] },
  { key: 'donuts', ms: 2000, secs: ['donuts'] },
  { key: 'ops', ms: 2500, secs: ['queues', 'feed', 'stock'] },
  { key: 'outro', ms: 2000 },
];
const SEC_STEP: Record<string, number> = Object.fromEntries(STEPS.flatMap((s, i) => (s.secs ?? []).map((k) => [k, i])));

function caption(step: string, d: any, userName: string, periodLabel: string): string {
  if (!d) return '';
  const k = d.kpis;
  const best = [...(d.series ?? [])].sort((a: any, b: any) => b.revenueCents - a.revenueCents)[0];
  const ai = d.byOrigin?.find((o: any) => o.label === 'IA');
  const pix = d.byPayment?.find((o: any) => o.label === 'Pix');
  switch (step) {
    case 'reactor': return `${pctTxt(k.recoveryRate.value)} das conversas em recuperação viraram venda`;
    case 'kpis': return `${k.recoveredRevenue.label} recuperados ${periodLabel}`;
    case 'strip': return `A IA respondeu ${pctTxt(k.aiRate.value)} das mensagens${k.firstResponse.value ? ` · 1ª resposta em ${k.firstResponse.label}` : ''}`;
    case 'chart': return best?.revenueCents ? `Melhor dia: ${best.label}, com ${brl(best.revenueCents)} em vendas` : 'Receita e mensagens dia a dia';
    case 'funnel': return `${int(d.funnel[0].value)} conversas → ${int(d.funnel[3].value)} compras`;
    case 'models': return d.topModels[0] ? `${d.topModels[0].name} lidera, com ${d.topModels[0].revenue}` : 'Modelos mais vendidos';
    case 'hours': return `Seus clientes compram mais às ${d.peakHour}h`;
    case 'donuts': return `${ai ? `A IA fechou ${pctTxt(ai.pct)} das vendas` : 'Quem vendeu e como pagou'}${pix ? ` · Pix em ${pctTxt(pix.pct)}` : ''}`;
    case 'ops': return `${d.stock.out ? `${d.stock.out} modelo(s) esgotado(s)` : 'Estoque em dia'}${d.team?.[0] ? ` · ${d.team[0].name} lidera a equipe` : ''}`;
    case 'outro': return `Tudo pronto${userName ? `, ${userName}` : ''}. Bom trabalho!`;
    default: return '';
  }
}

function useCount(target: number, ms = 1200) {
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
function Num({ value, format, final }: { value: number; format: (v: number) => string; final?: string }) {
  const v = useCount(value);
  return <span className="num">{Math.abs(v - value) < 0.5 && final && value ? final : format(v)}</span>;
}
/** Cartão que inclina em 3D seguindo o mouse, com reflexo de luz. */
function Tilt({ className = '', children, label, sec }: { className?: string; children: any; label?: string; sec?: string }) {
  const ref = useRef<any>(null);
  const raf = useRef(0); const pt = useRef({ x: 0, y: 0 });
  // fora da tela: pausa as animações do cartão (data-off), economizando CPU/GPU numa página longa
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) el.removeAttribute('data-off'); else el.setAttribute('data-off', ''); }, { rootMargin: '60px' });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf.current); };
  }, []);
  const move = (e: any) => {
    if (reduceMotion() || !ref.current) return;
    pt.current = { x: e.clientX, y: e.clientY };
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const el = ref.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (pt.current.x - r.left) / r.width - 0.5, y = (pt.current.y - r.top) / r.height - 0.5;
      el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`); el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`);
      el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`); el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
  };
  const leave = () => { cancelAnimationFrame(raf.current); raf.current = 0; ref.current?.style.setProperty('--rx', '0deg'); ref.current?.style.setProperty('--ry', '0deg'); };
  return <section ref={ref} data-sec={sec} className={`g hud-card hud-tilt ${className}`} onMouseMove={move} onMouseLeave={leave} aria-label={label}>{children}</section>;
}
const Delta = ({ v, invert = false, suffix = '' }: { v: number; invert?: boolean; suffix?: string }) => {
  const good = invert ? v <= 0 : v >= 0;
  return <span className={`hud-delta ${good ? 'up' : 'down'}`}>{v >= 0 ? '▲' : '▼'} {pctTxt(Math.abs(v))}{suffix}</span>;
};
/** Minigráfico holográfico: fita 3D (linha da frente + linha de trás deslocada), cortina de luz e ponto pulsando. */
function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values), n = Math.max(1, values.length - 1);
  const DX = 2.4, DY = -3.4;
  const y = (v: number) => 30 - (v / max) * 21;
  const P = values.map((v, i) => [(i / n) * 94, y(v)] as const);
  const front = P.map(([x, yy]) => `${x},${yy}`).join(' ');
  const back = P.map(([x, yy]) => `${x + DX},${yy + DY}`).join(' ');
  const ribbon = `${front} ${[...P].reverse().map(([x, yy]) => `${x + DX},${yy + DY}`).join(' ')}`;
  const last = P.length ? P[P.length - 1][1] : 30;
  return (
    <div className="hud-spark" aria-hidden="true">
      <svg viewBox="0 0 100 32" preserveAspectRatio="none">
        <polygon className="sk-curtain" points={`0,32 ${front} 94,32`} />
        <polygon className="sk-ribbon" points={ribbon} />
        <polyline className="sk-back" points={back} />
        <polyline className="sk-front hud-draw" points={front} pathLength={1} />
      </svg>
      <i className="hud-spark-dot" style={{ left: '94%', top: `${(last / 32) * 100}%` }} />
    </div>
  );
}

/** Marcas do mostrador do reator (fixas: criadas uma vez). */
const TICKS = Array.from({ length: 72 }, (_, i) => <line key={i} x1="120" y1="6" x2="120" y2={i % 6 === 0 ? 17 : 11} stroke="var(--hud-n)" strokeOpacity={i % 6 === 0 ? 0.55 : 0.22} strokeWidth="1.2" transform={`rotate(${i * 5} 120 120)`} />);
/** "Reator": taxa de recuperação em anéis concêntricos (uma cor + neutros). */
function Reactor({ rate, sales, entered }: { rate: number; sales: number; entered: number }) {
  const v = useCount(rate, 1600);
  const R = 92, C = 2 * Math.PI * R;
  const ang = ((Math.min(100, v) / 100) * 360 - 90) * (Math.PI / 180);
  return (
    <div className="hud-reactor" role="img" aria-label={`Taxa de recuperação ${pctTxt(rate)}`}>
      <div className="hr-3d">
        <svg className="hr-layer hr-ticks" viewBox="0 0 240 240" aria-hidden="true">{TICKS}</svg>
        <svg className="hr-layer" viewBox="0 0 240 240" aria-hidden="true">
          <circle cx="120" cy="120" r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
          <circle cx="120" cy="120" r={R} fill="none" stroke="var(--hud-a)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(Math.min(100, v) / 100) * C} ${C}`} transform="rotate(-90 120 120)" />
          <circle cx="120" cy="120" r="64" fill="var(--hud-core)" />
          {v > 0.5 ? <circle className="hud-arc-dot" cx={120 + R * Math.cos(ang)} cy={120 + R * Math.sin(ang)} r="7" fill="var(--hud-a)" stroke="var(--hud-core)" strokeWidth="3" /> : null}
        </svg>
        <svg className="hr-layer hr-ring" viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="72" fill="none" stroke="var(--hud-n)" strokeOpacity=".3" strokeWidth="1.5" strokeDasharray="3 9" /></svg>
        <svg className="hr-layer hr-core" viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="64" fill="none" stroke="var(--hud-a)" strokeOpacity=".4" strokeWidth="1" strokeDasharray="60 30 10 30" /></svg>
        <div className="hud-reactor-c">
          <span className="hud-reactor-v num">{pctTxt(v)}</span>
          <span className="hud-reactor-l">recuperação</span>
        </div>
      </div>
      <p className="hud-reactor-s"><b className="num">{int(sales)}</b> vendas de <b className="num">{int(entered)}</b> conversas em recuperação</p>
    </div>
  );
}

/**
 * Receita por dia em holograma: prismas de vidro (faces translúcidas, arestas acesas) sobre uma grade de projeção, num
 * plano inclinado que flutua. Mensagens numa fita 3D com pinos de dados. Varredura de luz e linhas de scan.
 */
function Chart3D({ series }: { series: any[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 224, B = H - 26, T = 16, P = 10, DX = 8, DY = -6; // B = chão; DX/DY = profundidade isométrica
  const n = Math.max(1, series.length);
  const maxR = Math.max(1, ...series.map((s) => s.revenueCents)), maxM = Math.max(1, ...series.map((s) => s.messages));
  const slot = (W - 2 * P - DX) / n;
  const bw = Math.max(5, Math.min(48, slot * 0.56));
  const cx = (i: number) => P + slot * i + slot / 2;
  const hR = (v: number) => Math.max(v > 0 ? 3 : 0, (v / maxR) * (B - T + DY));
  const yM = (v: number) => B - 8 - (v / maxM) * (B - T - 14);
  const best = series.reduce((bi: number, s: any, i: number) => (s.revenueCents > (series[bi]?.revenueCents ?? -1) ? i : bi), 0);
  const pts = series.map((s, i) => [cx(i) + DX / 2, yM(s.messages)] as const);
  const mline = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const mribbon = pts.length ? `M${pts.map(([x, y]) => `${x},${y}`).join(' L')} L${[...pts].reverse().map(([x, y]) => `${x + DX},${y + DY}`).join(' L')} Z` : '';
  const step = Math.ceil(series.length / 8);
  const h = hover != null ? series[hover] : null;
  const onMove = (e: any) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left) / r.width) * n); setHover(Math.max(0, Math.min(series.length - 1, i))); };
  return (
    <div className="hud-chart holo" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <div className="holo-stage">
        <div className="holo-pad" aria-hidden="true" />
        <div className="holo-plane">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Receita e mensagens por dia">
            <defs>
              <linearGradient id="holo-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--hud-a)" stopOpacity=".42" /><stop offset="1" stopColor="var(--hud-a)" stopOpacity=".06" /></linearGradient>
              <linearGradient id="holo-fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--hud-a)" stopOpacity=".85" /><stop offset="1" stopColor="var(--hud-a)" stopOpacity=".25" /></linearGradient>
            </defs>
            <polygon className="holo-floor" points={`${P},${B} ${W - P - DX},${B} ${W - P},${B + DY} ${P + DX},${B + DY}`} />
            {Array.from({ length: n + 1 }, (_, i) => P + slot * i).map((x) => <line key={x} className="holo-ftick" x1={x} y1={B} x2={x + DX} y2={B + DY} />)}
            {[0.25, 0.5, 0.75, 1].map((g) => { const y = B + DY - g * (B - T + DY); return <line key={g} className="holo-lvl" x1={P + DX} x2={W - P} y1={y} y2={y} />; })}
            <g className="holo-cols">
              {series.map((s, i) => {
                const x0 = cx(i) - bw / 2, hh = hR(s.revenueCents), y = B - hh;
                return (
                  <g key={s.day} className={`hud-col${i === best ? ' best' : ''}${hover === i ? ' on' : ''}${hover != null && hover !== i ? ' dim' : ''}`} style={{ animationDelay: `${i * (600 / n)}ms` }}>
                    <polygon className="s" points={`${x0 + bw},${y} ${x0 + bw + DX},${y + DY} ${x0 + bw + DX},${B + DY} ${x0 + bw},${B}`} />
                    <rect className="f" x={x0} y={y} width={bw} height={hh} />
                    <polygon className="t" points={`${x0},${y} ${x0 + DX},${y + DY} ${x0 + bw + DX},${y + DY} ${x0 + bw},${y}`} />
                  </g>
                );
              })}
            </g>
            {pts.map(([x, y], i) => <line key={i} className="holo-pin" x1={x} y1={y} x2={x} y2={B - 1} />)}
            <path d={mribbon} className="holo-mribbon" />
            <path d={mline} className="holo-mline" fill="none" />
            {series.map((s, i) => (i % step === 0 || i === series.length - 1 ? <text key={s.day} x={cx(i)} y={H - 6} textAnchor="middle" className="hud-axis">{s.label}</text> : null))}
          </svg>
          <i className="holo-sweep" aria-hidden="true" />
          <div className="holo-dots" aria-hidden="true">{pts.map(([x, y], i) => <i key={i} style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, animationDelay: `${i * 180}ms` }} />)}</div>
        </div>
      </div>
      {h ? <div className="hud-tip" style={cx(hover!) > W * 0.6 ? { left: `${((cx(hover!) - bw / 2) / W) * 100}%`, top: '24px', transform: 'translateX(calc(-100% - 10px))' } : { left: `${((cx(hover!) + bw / 2 + DX) / W) * 100}%`, top: '24px', transform: 'translateX(10px)' }}><b>{h.label}</b><span>{brl(h.revenueCents)} em vendas</span><span>{int(h.messages)} mensagens · {int(h.recovered)} recuperadas</span></div> : null}
      <div className="hud-legend"><span><i className="lg-a" />Receita</span><span><i className="lg-n" />Mensagens</span></div>
    </div>
  );
}

/**
 * Funil holográfico: discos de vidro empilhados (largura = quantidade de conversas), com aro girando e flutuando,
 * atravessados por um feixe de luz; a etapa final (compras) acesa. Rótulos em HTML ao lado, alinhados a cada disco.
 */
function HoloFunnel({ steps }: { steps: { label: string; value: number }[] }) {
  const W = 200, CX = 96, MAXRX = 88, GAP = 60, TOP = 26, TH = 13;
  const H = TOP + GAP * Math.max(0, steps.length - 1) + 46;
  const max = Math.max(1, ...steps.map((s) => s.value));
  const geo = steps.map((s, i) => { const rx = Math.max(0.24, s.value / max) * MAXRX; return { rx, ry: Math.max(5, rx * 0.21), cy: TOP + i * GAP }; });
  return (
    <div className="hf holo">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={steps.map((s) => `${s.label}: ${int(s.value)}`).join(', ')}>
        <defs>
          <linearGradient id="hf-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--hud-a)" stopOpacity="0" /><stop offset=".45" stopColor="var(--hud-a)" stopOpacity=".55" /><stop offset="1" stopColor="var(--hud-a)" stopOpacity="0" /></linearGradient>
          <linearGradient id="hf-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="var(--hud-a)" stopOpacity=".08" /><stop offset=".5" stopColor="var(--hud-a)" stopOpacity=".34" /><stop offset="1" stopColor="var(--hud-a)" stopOpacity=".08" /></linearGradient>
          <linearGradient id="hf-side-hi" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="var(--hud-a)" stopOpacity=".35" /><stop offset=".5" stopColor="var(--hud-a)" stopOpacity=".85" /><stop offset="1" stopColor="var(--hud-a)" stopOpacity=".35" /></linearGradient>
        </defs>
        <ellipse className="hf-pad" cx={CX} cy={H - 12} rx={MAXRX * 0.7} ry="9" />
        <rect className="hf-beam" x={CX - 2} y="4" width="4" height={H - 18} fill="url(#hf-beam)" />
        {steps.map((s, i) => {
          const { rx, ry, cy } = geo[i];
          const last = i === steps.length - 1;
          const band = `M${CX - rx},${cy} L${CX - rx},${cy + TH} A${rx},${ry} 0 0 0 ${CX + rx},${cy + TH} L${CX + rx},${cy} A${rx},${ry} 0 0 1 ${CX - rx},${cy} Z`;
          return (
            <g key={s.label} className={`hf-disc${last ? ' last' : ''}`} style={{ animationDelay: `${i * 170}ms` }}>
              <g>
                <path className="hf-band" d={band} fill={last ? 'url(#hf-side-hi)' : 'url(#hf-side)'} />
                <ellipse className="hf-top" cx={CX} cy={cy} rx={rx} ry={ry} />
                <ellipse className="hf-rim" cx={CX} cy={cy} rx={rx} ry={ry} />
                <text className="hf-val" x={CX} y={cy + 4} textAnchor="middle">{int(s.value)}</text>
              </g>
              <line className="hf-lead" x1={CX + rx + 5} y1={cy + TH / 2} x2={W} y2={cy + TH / 2} />
            </g>
          );
        })}
      </svg>
      {steps.map((s, i) => (
        <div key={s.label} className={`hf-l${i === steps.length - 1 ? ' last' : ''}`} style={{ top: `${((geo[i].cy + TH / 2) / H) * 100}%` }}>
          <b>{s.label}</b>
          {i > 0 && steps[i - 1].value ? <em>{`${pctTxt((s.value / steps[i - 1].value) * 100)} da etapa anterior`}</em> : <em>{'entrada'}</em>}
        </div>
      ))}
    </div>
  );
}

/**
 * Anel 3D inclinado (tons de uma cor só, destaque no maior pedaço): camadas empilhadas dão a espessura. Parado de
 * propósito: girar redesenhava todas as camadas a cada quadro.
 */
function Donut({ items }: { items: { label: string; count: number; pct: number; revenue: string }[] }) {
  const R = 34, C = 2 * Math.PI * R, LAYERS = 9;
  const shades = ['var(--hud-a)', 'var(--hud-o2)', 'var(--hud-o3)', 'var(--hud-o4)'];
  const sides = ['var(--hud-a-side)', 'var(--hud-n-side)', 'var(--hud-n-side)', 'var(--hud-n-side)'];
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  const ring = (colors: string[], key: string) => {
    let acc = 0;
    return (
      <g key={key}>
        {key === 'top' ? <circle cx="50" cy="50" r={R} fill="none" stroke="var(--hud-n-base)" strokeWidth="12" /> : null}
        {items.map((it, i) => { const len = (it.pct / 100) * C; const el = <circle key={it.label} cx="50" cy="50" r={R} fill="none" stroke={colors[i % colors.length]} strokeWidth="12" strokeDasharray={`${on ? Math.max(0, len - 1.2) : 0} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(.2,.8,.2,1)' }} />; acc += len; return el; })}
      </g>
    );
  };
  return (
    <div className="hud-donut">
      <svg viewBox="0 0 100 74" aria-hidden="true">
        <ellipse cx="50" cy="50" rx="45" ry="19" className="hud-donut-shadow" />
        {/* espessura: cópias mais escuras empilhadas para baixo; por cima, o anel com as cores */}
        {Array.from({ length: LAYERS }, (_, k) => LAYERS - k).map((k) => (
          <g key={k} className="hd-side" transform={`translate(0 ${k * 0.86 - 13}) translate(50 50) scale(1 .52) translate(-50 -50)`}>{ring(sides, `s${k}`)}</g>
        ))}
        <g className="hd-top" transform="translate(0 -13) translate(50 50) scale(1 .52) translate(-50 -50)">{ring(shades, 'top')}</g>
      </svg>
      <ul>{items.map((it, i) => <li key={it.label}><i style={{ background: shades[i % shades.length] }} /><span>{it.label}</span><b className="num">{pctTxt(it.pct)}</b><em>{it.revenue}</em></li>)}</ul>
    </div>
  );
}

/** Relógio isolado: só ele renderiza a cada segundo. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return <span className="hud-clock num" aria-label="Agora">{now.toLocaleTimeString('pt-BR')}</span>;
}

export function Hud({ data, period, setPeriod, userName, storeName, onExport }: { data: any; period: string; setPeriod: (p: string) => void; userName: string; storeName: string; onExport: () => void }) {
  const [grown, setGrown] = useState(false);
  // apresentação: uma vez por sessão do navegador (e quando a pessoa pede), nunca em automação nem com "reduzir movimento"
  const [show, setShow] = useState(wantShow);
  const [step, setStep] = useState(() => (wantShow() ? 0 : STEPS.length));
  useEffect(() => { setGrown(false); const t = setTimeout(() => setGrown(true), 80); return () => clearTimeout(t); }, [data?.period?.key, data?.period?.to]);
  const play = () => { setStep(0); setShow(true); toTop(); };
  const finish = () => { setShow(false); setStep(STEPS.length); toTop(); };
  useEffect(() => { if (show) { try { sessionStorage.setItem(SHOW_KEY, '1'); } catch { /* sem storage */ } } }, [show]);
  useEffect(() => {
    if (!show || !data) return; // a abertura fica na tela até os dados chegarem
    if (step >= STEPS.length) { finish(); return; }
    const t = setTimeout(() => setStep((s) => s + 1), STEPS[step].ms);
    const first = STEPS[step].secs?.[0];
    const el = first ? document.querySelector(`[data-sec="${first}"]`) : null;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else if (STEPS[step].key === 'outro') toTop();
    return () => clearTimeout(t);
  }, [show, step, !data]);
  useEffect(() => {
    if (!show) return;
    const esc = (e: any) => { if (e.key === 'Escape') finish(); };
    document.body.classList.add('hud-showing');
    window.addEventListener('keydown', esc);
    return () => { document.body.classList.remove('hud-showing'); window.removeEventListener('keydown', esc); };
  }, [show]);

  const on = (sec: string) => !show || step >= SEC_STEP[sec];
  const focus = (sec: string) => show && !!STEPS[step]?.secs?.includes(sec);
  const cls = (sec: string) => `sec ${on(sec) ? 'sec-on' : 'sec-off'}${show && on(sec) && !focus(sec) && STEPS[step]?.key !== 'outro' ? ' sec-dim' : ''}${focus(sec) ? ' sec-focus' : ''}`;
  const val = (sec: string, v: number) => (on(sec) ? v : 0);

  const k = data?.kpis;
  const series: any[] = data?.series ?? [];
  const spark = (f: (s: any) => number) => series.map(f);
  const modelMax = Math.max(1, ...(data?.topModels ?? []).map((m: any) => m.revenueCents));
  const hourMax = Math.max(1, ...(data?.hours ?? [0]));
  const teamMax = Math.max(1, ...(data?.team ?? []).map((t: any) => t.sales));
  const queueMax = Math.max(1, ...(data?.queues ?? []).map((q: any) => Math.max(q.open, q.month)));
  const periods: [string, string][] = [['today', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias']];
  const periodLabel = period === 'today' ? 'hoje' : period === '30d' ? 'nos últimos 30 dias' : 'nos últimos 7 dias';
  const cur = STEPS[Math.min(step, STEPS.length - 1)];
  const grow = (sec: string) => grown && on(sec);
  const total = STEPS.reduce((a, s) => a + s.ms, 0);
  const done = data ? STEPS.slice(0, step + 1).reduce((a, s) => a + s.ms, 0) : 0;

  return (
    <div className={`hud${!data ? ' loading' : ''}${show ? ' show' : ''}`}>
      <div className="hud-grid-floor" aria-hidden="true" />
      {show ? (
        <>
          <div className={`hud-intro${cur.key === 'intro' ? ' in' : ''}${data ? ' ready' : ''}`} aria-hidden={cur.key !== 'intro'}>
            <div className="hud-intro-ring" aria-hidden="true"><span /><span /><span /></div>
            <span className="hud-intro-k">Iniciando</span>
            <h2 className="hud-intro-t">Centro de comando</h2>
            <span className="hud-intro-s">{storeName} · sincronizando {data?.period?.days ?? 7} dias de dados</span>
            <span className="hud-intro-bar"><i /></span>
          </div>
          <div className="hud-progress" aria-hidden="true"><i style={{ width: `${(done / total) * 100}%`, transitionDuration: `${data ? STEPS[Math.min(step, STEPS.length - 1)].ms : 0}ms` }} /></div>
          {cur.key !== 'intro' ? <div className="hud-caption" role="status" aria-live="polite" key={cur.key}><span>{caption(cur.key, data, userName, periodLabel)}</span></div> : null}
          <button type="button" className="hud-skip" onClick={finish}>Pular apresentação <kbd>Esc</kbd></button>
        </>
      ) : null}
      <header className="hud-head">
        <div>
          <span className="hud-kicker">{`Olá, ${userName} · ${storeName}`}</span>
          <h1>Centro de comando</h1>
        </div>
        <div className="hud-status">
          <span className={`hud-chip ${data?.system?.chip === 'online' ? 'ok' : 'warn'}`}><i />WhatsApp {data?.system?.chip === 'online' ? 'online' : 'offline'}</span>
          <span className="hud-chip"><i />{data?.system?.ai ?? 'IA'}</span>
          <Clock />
          <div className="g hud-seg" role="group" aria-label="Período">
            {periods.map(([key, label]) => <button key={key} type="button" aria-pressed={period === key} className={period === key ? 'on' : ''} onClick={() => setPeriod(key)}>{label}</button>)}
          </div>
          <button type="button" className="g hud-btn" onClick={play} disabled={show || !data} title="Rever a apresentação do painel">▶ Apresentação</button>
          <button type="button" className="g hud-btn" onClick={onExport}>Exportar</button>
        </div>
      </header>

      <div className="hud-hero">
        <Tilt sec="reactor" className={`hud-reactor-card ${cls('reactor')}`} label="Taxa de recuperação">
          <span className="hud-scan" aria-hidden="true" />
          <Reactor rate={val('reactor', k?.recoveryRate.value ?? 0)} sales={k?.recoveredSales.value ?? 0} entered={data?.funnel?.[1]?.value ?? 0} />
          {k ? <Delta v={k.recoveryRate.delta} suffix=" p.p." /> : null}
        </Tilt>
        <div className={`hud-kpis ${cls('kpis')}`} data-sec="kpis">
          {[
            ['Receita recuperada', k?.recoveredRevenue, brl, (s: any) => s.revenueCents, true],
            ['Vendas recuperadas', k?.recoveredSales, int, (s: any) => s.recovered, false],
            ['Faturamento total', k?.totalRevenue, brl, (s: any) => s.revenueCents, false],
            ['Ticket médio', k?.ticket, brl, (s: any) => s.conversations, false],
          ].map(([label, kp, fmt, sp, accent]: any, i) => (
            <Tilt key={label} className={`hud-kpi${accent ? ' accent' : ''}`} label={label}>
              <span className="hud-l" style={{ ['--i' as any]: i }}>{label}</span>
              <span className="hud-v">{kp ? <Num value={val('kpis', kp.value)} format={fmt} final={kp.label} /> : '—'}</span>
              {kp && kp.delta != null && label !== 'Ticket médio' ? <Delta v={kp.delta} /> : <span className="hud-sub">por venda no período</span>}
              {on('kpis') ? <Spark values={spark(sp)} /> : null}
            </Tilt>
          ))}
        </div>
      </div>

      <div className={`hud-strip ${cls('strip')}`} data-sec="strip">
        {[
          ['Conversas', k ? <Num value={val('strip', k.conversations.value)} format={int} /> : '—', k ? <Delta v={k.conversations.delta} /> : null],
          ['Mensagens', k ? <Num value={val('strip', k.messages.value)} format={int} /> : '—', k ? <Delta v={k.messages.delta} /> : null],
          ['Respondidas pela IA', k ? <Num value={val('strip', k.aiRate.value)} format={pctTxt} /> : '—', <span className="hud-bar"><i style={{ width: grow('strip') ? `${k?.aiRate.value ?? 0}%` : 0 }} /></span>],
          ['1ª resposta', k?.firstResponse.label ?? '—', k ? <Delta v={k.firstResponse.delta} invert /> : null],
          ['Passadas à equipe', k ? <Num value={val('strip', k.handoffs.value)} format={int} /> : '—', null],
          ['Leads do mês', k ? `${int(k.leads.used)}${k.leads.cap ? ` / ${int(k.leads.cap)}` : ''}` : '—', <span className="hud-bar"><i style={{ width: grow('strip') ? `${Math.min(100, k?.leads.pct ?? 0)}%` : 0 }} /></span>],
        ].map(([label, value, extra]: any) => (
          <div key={label} className="g hud-mini"><span className="hud-l">{label}</span><span className="hud-mv">{value}</span>{extra}</div>
        ))}
      </div>

      <div className="hud-row r2">
        <Tilt sec="chart" className={`hud-wide ${cls('chart')}`} label="Receita por dia">
          <div className="hud-title"><h2>Receita e mensagens por dia</h2><span className="hud-tag">ao vivo</span></div>
          {on('chart') ? <Chart3D series={series} /> : <div className="hud-chart-ph" />}
        </Tilt>
        <Tilt sec="funnel" className={cls('funnel')} label="Funil de recuperação">
          <div className="hud-title"><h2>Funil</h2></div>
          {data && on('funnel') ? <HoloFunnel steps={data.funnel} /> : <div className="hud-chart-ph" />}
        </Tilt>
      </div>

      <div className="hud-row r3">
        <Tilt sec="models" className={cls('models')} label="Modelos mais vendidos">
          <div className="hud-title"><h2>Modelos mais vendidos</h2></div>
          <ol className="hud-models">
            {(data?.topModels ?? []).map((m: any, i: number) => (
              <li key={m.name} className={i === 0 ? 'lead' : ''}><span className="hud-rank num">{String(i + 1).padStart(2, '0')}</span><span className="hud-mname">{m.name}<em>{m.units} un.</em></span>
                <span className="hud-mbar"><i style={{ width: grow('models') ? `${(m.revenueCents / modelMax) * 100}%` : 0, transitionDelay: `${i * 110}ms` }} /></span><b className="num">{m.revenue}</b></li>
            ))}
            {data && !data.topModels.length ? <li className="hud-empty">Sem vendas no período</li> : null}
          </ol>
        </Tilt>
        <Tilt sec="hours" className={cls('hours')} label="Horários de pico">
          <div className="hud-title"><h2>Horários de pico</h2>{data ? <span className="hud-tag">pico às {data.peakHour}h</span> : null}</div>
          <div className="hud-hours" role="img" aria-label={data ? `Mais movimento às ${data.peakHour} horas` : 'Horários'}>
            {(data?.hours ?? Array(24).fill(0)).map((v: number, h: number) => (
              <span key={h} className={h === data?.peakHour ? 'peak' : ''} style={{ ['--h' as any]: grow('hours') ? `${Math.max(4, (v / hourMax) * 100)}%` : '4%', ['--i' as any]: h, transitionDelay: `${h * 30}ms` }} title={`${h}h`} />
            ))}
          </div>
          <div className="hud-hlabels"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
        </Tilt>
        <Tilt sec="donuts" className={cls('donuts')} label="Origem e pagamento">
          <div className="hud-title"><h2>Quem vendeu · como pagou</h2></div>
          <div className="hud-donuts">
            {data && on('donuts') ? <Donut key={`o${period}`} items={data.byOrigin} /> : null}
            {data && on('donuts') ? <Donut key={`p${period}`} items={data.byPayment} /> : null}
          </div>
        </Tilt>
      </div>

      <div className="hud-row r4">
        <Tilt sec="queues" className={cls('queues')} label="Filas">
          <div className="hud-title"><h2>Filas do fluxo</h2><a href="#/filas">Editar</a></div>
          <ul className="hud-queues">
            {(data?.queues ?? []).map((q: any) => (
              <li key={q.key}><i style={{ background: q.color }} /><span>{q.name}</span>
                <span className="hud-qbar"><b style={{ width: grow('queues') ? `${(q.month / queueMax) * 100}%` : 0 }} /></span>
                <em className="num" title="Conversas agora · entradas no mês">{q.open} · {q.month}</em></li>
            ))}
            {data && !data.queues.length ? <li className="hud-empty">Nenhuma fila. <a href="#/filas">Monte no flow builder</a></li> : null}
          </ul>
        </Tilt>
        <Tilt sec="feed" className={`hud-feed-card ${cls('feed')}`} label="Feed ao vivo">
          <div className="hud-title"><h2>Feed ao vivo</h2><span className="hud-live"><i />ao vivo</span></div>
          {on('feed') ? (
            <ul className="hud-feed">
              {(data?.feed ?? []).map((f: any, i: number) => (
                <li key={`${f.kind}${f.at}${i}`} className={`k-${f.kind}`} style={{ animationDelay: `${i * 80}ms` }}>
                  <span className="hud-ficon" aria-hidden="true">{f.kind === 'message' ? '✉' : f.kind === 'recovered' ? '↺' : '✓'}</span>
                  <span className="hud-ftext"><b>{f.title}</b><em>{f.detail}</em></span><time>{f.time}</time>
                </li>
              ))}
            </ul>
          ) : null}
        </Tilt>
        <Tilt sec="stock" className={cls('stock')} label="Estoque e equipe">
          <div className="hud-title"><h2>Estoque</h2><a href="#/estoque">Abrir</a></div>
          <div className="hud-stock">
            <span><b className="num">{data ? int(data.stock.units) : '—'}</b>aparelhos</span>
            <span><b className="num">{data?.stock.value ?? '—'}</b>em estoque</span>
            <span className={data?.stock.out ? 'warn' : ''}><b className="num">{data ? data.stock.out : '—'}</b>esgotados</span>
          </div>
          {(data?.stock.low ?? []).length ? <ul className="hud-low">{data.stock.low.map((p: any) => <li key={p.name}><span>{p.name}</span><b>{p.stock} un.</b></li>)}</ul> : null}
          <div className="hud-title sm"><h2>Equipe no mês</h2></div>
          <ul className="hud-team">
            {(data?.team ?? []).map((t: any) => <li key={t.name}><span>{t.name}</span><span className="hud-qbar"><b style={{ width: grow('stock') ? `${(t.sales / teamMax) * 100}%` : 0 }} /></span><em className="num">{t.sales} vendas</em></li>)}
          </ul>
        </Tilt>
      </div>
    </div>
  );
}
