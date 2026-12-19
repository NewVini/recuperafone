import React, { useEffect, useRef, useState } from 'react';
import { reduceMotion, brl, int, pctTxt, useCount, Num, Tilt, Delta, Spark, Chart, Funnel, Donut } from './charts';

/**
 * Painel de comando (dashboard). Ao abrir, uma apresentação de ~30 s: abertura, cada bloco entra em sequência com a
 * página rolando até ele e uma legenda com o destaque dos números; depois fica o painel inteiro.
 * Paleta sóbria: uma cor de destaque (verde da marca) + tons neutros. Respeita "reduzir movimento".
 */
const automated = () => typeof navigator !== 'undefined' && !!(navigator as any).webdriver;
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
          {on('chart') ? <Chart series={series} /> : <div className="hud-chart-ph" />}
        </Tilt>
        <Tilt sec="funnel" className={cls('funnel')} label="Funil de recuperação">
          <div className="hud-title"><h2>Funil</h2></div>
          {data && on('funnel') ? <Funnel steps={data.funnel} /> : <div className="hud-chart-ph" />}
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
