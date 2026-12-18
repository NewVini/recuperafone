import React, { useEffect, useRef, useState } from 'react';
import { get, post, patch, del } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync, useDebounced } from '../lib/hooks';
import { navigate } from '../lib/router';
import { WebSidebar } from '../components/WebSidebar';
import { Select } from '../components/ui/Select';
import { Carousel3D, type Carousel3DItem } from '../components/Carousel3D';

/**
 * Disparos: mensagens para os clientes da loja, uma de cada vez, no ritmo de uma pessoa. A dona escreve a mensagem
 * (com versões e trechos sorteados), escolhe quem recebe e o ritmo; o servidor manda respeitando o limite do dia de
 * cada chip, o horário e a loja aberta. Quem responde SAIR sai da lista.
 */

const back = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const TIMES = Array.from({ length: 35 }, (_, i) => 6 * 60 + i * 30); // 06:00 a 23:00
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const CHIP: Record<string, string> = { draft: 'muted', running: 'ok', paused: 'warn', done: 'info', canceled: 'muted' };
const fmt = (n: number) => n.toLocaleString('pt-BR');
const mins = (s: number) => (s < 90 ? `${s} s` : `${Math.round(s / 60)} min`);
const PRESETS: [string, string, string][] = [['calmo', 'Calmo', 'Para chip novo ou pouco usado'], ['devagar', 'Devagar', 'Recomendado para a maioria'], ['normal', 'Normal', 'Chip antigo, que já conversa muito']];
const RECENT = [0, 3, 7, 15, 30];
const SINCE = [7, 30, 90, 180, 365];

/** "hoje às 14:32", "amanhã às 09:05", "seg., 23/11 às 09:05" */
function when(ts: number) {
  const d = new Date(ts); const now = new Date();
  const t = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return `hoje às ${t}`;
  if (diff === 1) return `amanhã às ${t}`;
  if (diff === -1) return `ontem às ${t}`;
  return `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${t}`;
}

function Pills<T extends string | number>({ label, items, value, onToggle, all, onAll }: { label: string; items: { id: T; name: string }[]; value: T[]; onToggle: (id: T) => void; all?: string; onAll?: () => void }) {
  return (
    <div className="tm-pick" role="group" aria-label={label}>
      <span className="sp-label">{label}</span>
      <div className="tm-pills">
        {all ? <button type="button" className={`tm-pill${value.length === 0 ? ' on' : ''}`} aria-pressed={value.length === 0} onClick={onAll}>{all}</button> : null}
        {items.map((it) => { const on = value.includes(it.id); return <button key={String(it.id)} type="button" className={`tm-pill${on ? ' on' : ''}`} aria-pressed={on} onClick={() => onToggle(it.id)}>{it.name}</button>; })}
      </div>
    </div>
  );
}
const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Como o chip fica protegido (aparece na lista e no editor). */
function Shield() {
  return (
    <section className="sp-card dp-shield" aria-label="Como o chip fica protegido">
      <div className="sp-card-head"><h2>Como o chip fica protegido</h2><span className="sp-muted">Nada de envio em massa: cada mensagem sai como se uma pessoa mandasse.</span></div>
      <ul className="dp-rules">
        <li><b>Uma por vez</b><span>Intervalo sorteado entre as mensagens e uma pausa maior a cada lote.</span></li>
        <li><b>Limite por dia</b><span>Cada chip manda no máximo o limite escolhido. O resto fica para o dia seguinte.</span></li>
        <li><b>No horário certo</b><span>Só na janela e nos dias escolhidos, e com a loja aberta.</span></li>
        <li><b>Só quem já conversou</b><span>Quem nunca falou com a loja, ou só veio do histórico do celular, fica de fora.</span></li>
        <li><b>Cada mensagem diferente</b><span>Versões e trechos sorteados, com o nome do cliente.</span></li>
        <li><b>SAIR funciona</b><span>Quem responde SAIR não recebe mais e ganha uma confirmação.</span></li>
      </ul>
    </section>
  );
}

function Progress({ c }: { c: any }) {
  const s = c.stats; const done = s.sent + s.failed + s.skipped; const pct = s.total ? Math.round((done / s.total) * 100) : 0;
  return <>
    <div className="dp-bar" role="progressbar" aria-label="Andamento do disparo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
    <div className="dp-nums">
      <span><b className="num">{fmt(s.sent)}</b> de {fmt(s.total)} enviadas</span>
      <span><b className="num">{fmt(s.replied)}</b> {s.replied === 1 ? 'respondeu' : 'responderam'}</span>
      {s.optedOut ? <span><b className="num">{fmt(s.optedOut)}</b> {s.optedOut === 1 ? 'pediu' : 'pediram'} para sair</span> : null}
      {s.failed ? <span className="dp-bad"><b className="num">{fmt(s.failed)}</b> não {s.failed === 1 ? 'foi' : 'foram'}</span> : null}
      {s.skipped ? <span><b className="num">{fmt(s.skipped)}</b> {s.skipped === 1 ? 'ficou' : 'ficaram'} de fora</span> : null}
      {c.status === 'running' ? <span><b className="num">{fmt(s.sentToday)}</b> hoje · limite {c.pace.dailyLimit} por chip</span> : null}
    </div>
    {c.status === 'running' ? <p className="dp-next" data-next>{c.waitReason ? <><b>{c.waitReason}</b>{c.nextAt ? ` · volta ${when(c.nextAt)}` : ''}</> : c.nextAt ? <>Próxima mensagem <b>{when(c.nextAt)}</b></> : 'Mandando…'}</p> : null}
  </>;
}

function useActions(c: any, onChanged: () => void) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<any>, ok: string, then?: (r: any) => void) => {
    setBusy(true);
    try { const r = await fn(); toast(ok); onChanged(); then?.(r); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  return {
    busy,
    pause: () => run(() => post(`/campaigns/${c.id}/pause`), 'Disparo pausado'),
    resume: () => run(() => post(`/campaigns/${c.id}/resume`), 'Disparo retomado: a próxima sai depois do intervalo'),
    cancel: () => { if (confirm(`Cancelar "${c.name}"? Quem ainda não recebeu fica de fora. As mensagens já enviadas continuam nas conversas.`)) void run(() => post(`/campaigns/${c.id}/cancel`), 'Disparo cancelado'); },
    duplicate: () => run(() => post(`/campaigns/${c.id}/duplicate`), 'Cópia criada como rascunho', (r) => navigate(`/disparos/${r.id}`)),
    remove: () => { if (confirm(`Apagar "${c.name}"? O histórico deste disparo some (as mensagens continuam nas conversas).`)) void run(() => del(`/campaigns/${c.id}`), 'Disparo apagado', () => navigate('/disparos')); },
  };
}

function Actions({ c, onChanged, onEdit }: { c: any; onChanged: () => void; onEdit?: () => void }) {
  const a = useActions(c, onChanged);
  return (
    <div className="dp-acts">
      {c.status === 'running' ? <button type="button" className="sp-btn sm" disabled={a.busy} onClick={a.pause}>Pausar</button> : null}
      {c.status === 'paused' ? <button type="button" className="sp-btn sm pri" disabled={a.busy} onClick={a.resume}>Retomar</button> : null}
      {(c.status === 'paused' || c.status === 'running') && onEdit ? <button type="button" className="sp-btn sm" onClick={onEdit}>Mudar mensagem e ritmo</button> : null}
      {c.status === 'running' || c.status === 'paused' ? <button type="button" className="sp-link" disabled={a.busy} onClick={a.cancel}>Cancelar</button> : null}
      {c.status !== 'draft' ? <button type="button" className="sp-link" disabled={a.busy} onClick={a.duplicate}>Duplicar</button> : null}
      {c.status === 'draft' || c.status === 'done' || c.status === 'canceled' ? <button type="button" className="sp-link" disabled={a.busy} onClick={a.remove}>Apagar</button> : null}
    </div>
  );
}

// ---------- ajuste rápido do limite diário (sem abrir o editor) ----------
function QuickLimit({ c, onChanged }: { c: any; onChanged: () => void }) {
  const { toast } = useSession();
  const [val, setVal] = useState<number>(c.pace.dailyLimit);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setVal(c.pace.dailyLimit); }, [c.pace.dailyLimit]);
  const apply = async (next: number) => {
    const safe = Math.max(5, Math.min(300, Math.round(next)));
    if (safe === c.pace.dailyLimit) return;
    setVal(safe); setBusy(true);
    try { await patch(`/campaigns/${c.id}`, { pace: { ...c.pace, dailyLimit: safe } }); toast(`Limite diário: ${safe}`); onChanged(); }
    catch (x: any) { toast(x.message, true); setVal(c.pace.dailyLimit); }
    finally { setBusy(false); }
  };
  return (
    <div className="dp-quick" aria-label="Ajuste rápido do limite diário">
      <span className="sp-label">Limite por dia</span>
      <div className="dp-step">
        <button type="button" className="sp-btn sm" aria-label="−5" disabled={busy} onClick={() => apply(val - 5)}>−</button>
        <b className="num" aria-live="polite">{val}</b>
        <button type="button" className="sp-btn sm" aria-label="+5" disabled={busy} onClick={() => apply(val + 5)}>+</button>
      </div>
      <small className="sp-muted">muda para a próxima mensagem</small>
    </div>
  );
}

// ---------- lista (kanban por status) ----------
const COLS: { key: string; name: string; color: string; of: (c: any) => boolean }[] = [
  { key: 'draft', name: 'Rascunhos', color: 'var(--mu)', of: (c) => c.status === 'draft' },
  { key: 'running', name: 'Rodando', color: 'var(--ac)', of: (c) => c.status === 'running' },
  { key: 'paused', name: 'Pausados', color: 'var(--or)', of: (c) => c.status === 'paused' },
  { key: 'done', name: 'Concluídos', color: 'var(--bl)', of: (c) => c.status === 'done' || c.status === 'canceled' },
];
const rate = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

/** Mini-gráfico de barras a partir de uma série qualquer (normalizada pelo maior valor). */
function Spark({ series, color = 'var(--ac)' }: { series: number[]; color?: string }) {
  const max = Math.max(1, ...series);
  return (
    <span className="dp-spark" aria-hidden="true" style={{ ['--sp-c' as any]: color }}>
      {series.map((v, i) => <i key={i} style={{ height: `${Math.max(16, Math.min(100, Math.round((v / max) * 100)))}%` }} />)}
    </span>
  );
}

/** Série de apoio para o mini-gráfico quando o back-end ainda não manda histórico por dia. */
const serieOf = (c: any, kind: 'sent' | 'replied') => {
  const s = c.stats ?? {};
  const base = kind === 'sent' ? (s.sent ?? 0) : (s.replied ?? 0);
  if (!base) return [0, 0, 0, 0, 0, 0, 0];
  const today = kind === 'sent' ? (s.sentToday ?? 0) : 0;
  const spread = Math.max(1, Math.round((base - today) / 6));
  return [spread * 0.5, spread * 0.8, spread * 0.7, spread, spread * 1.2, spread * 0.9, Math.max(today, spread)].map((n) => Math.round(n));
};

function KanbanCard({ c, onOpen }: { c: any; onOpen: () => void }) {
  const s = c.stats ?? {};
  const done = (s.sent ?? 0) + (s.failed ?? 0) + (s.skipped ?? 0);
  const pct = s.total ? Math.round((done / s.total) * 100) : 0;
  const col = COLS.find((x) => x.of(c));
  return (
    <button type="button" className="dpk-card" onClick={onOpen} aria-label={`Abrir ${c.name}`} data-campaign={c.name}>
      <span className="dpk-top">
        <b className="dpk-name">{c.name}</b>
        <span className={`sp-chip ${CHIP[c.status]}`}>{c.status === 'running' ? <i /> : null}{c.statusLabel}</span>
      </span>
      {c.status === 'draft'
        ? <span className="dpk-draft">{c.messages?.length ? `${c.messages.length === 1 ? '1 versão' : `${c.messages.length} versões`} da mensagem` : 'Sem mensagem ainda'}</span>
        : <Spark series={serieOf(c, 'sent')} color={col?.color} />}
      <span className="dpk-prog">
        <span className="dpk-bar"><i style={{ width: `${pct}%`, background: col?.color }} /></span>
        <b className="num">{pct}%</b>
      </span>
      <span className="dpk-mini">
        <span><b className="num">{fmt(s.sent ?? 0)}</b> enviadas</span>
        <span className="dpk-rate">{rate(s.replied ?? 0, s.sent ?? 0)}% resp.</span>
      </span>
      <span className="dpk-foot">
        <span className="sp-muted">{c.status === 'running' && c.nextAt ? `próxima ${when(c.nextAt)}` : c.status === 'draft' ? 'rascunho' : `${fmt(s.total ?? 0)} na lista`}</span>
        {s.optedOut ? <span className="dpk-out">{fmt(s.optedOut)} saíram</span> : null}
      </span>
    </button>
  );
}

function List({ data, reload }: { data: any; reload: () => void }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const create = async () => {
    setBusy(true);
    try { const c = await post('/campaigns', {}); navigate(`/disparos/${c.id}`); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const items: any[] = data.items;
  const live = items.filter((c) => c.status === 'running' || c.status === 'paused');
  // BI somado: tudo que já saiu em qualquer disparo da loja (cumulativo) + hoje + taxas
  const totalSent = items.reduce((n, c) => n + (c.stats.sent ?? 0), 0);
  const totalRep = items.reduce((n, c) => n + (c.stats.replied ?? 0), 0);
  const totalOpt = items.reduce((n, c) => n + (c.stats.optedOut ?? 0), 0);
  const totalFail = items.reduce((n, c) => n + (c.stats.failed ?? 0), 0);
  const sentToday = live.reduce((n, c) => n + (c.stats.sentToday ?? 0), 0);
  const sumSerie = (kind: 'sent' | 'replied') => items.reduce<number[]>((acc, c) => serieOf(c, kind).map((v, i) => (acc[i] ?? 0) + v), []);

  const indicators: Carousel3DItem[] = [
    { key: 'total', label: 'Enviadas no total', value: fmt(totalSent), color: 'var(--ac)', spark: norm(sumSerie('sent')), hint: `${items.length} ${items.length === 1 ? 'disparo' : 'disparos'}` },
    { key: 'today', label: 'Enviadas hoje', value: fmt(sentToday), color: 'var(--bl)', spark: norm(sumSerie('sent')), hint: live.length ? `${live.length} em andamento` : 'nada rodando' },
    { key: 'rep', label: 'Taxa de resposta', value: `${rate(totalRep, totalSent)}%`, color: 'var(--ac)', spark: norm(sumSerie('replied')), hint: `${fmt(totalRep)} responderam` },
    { key: 'out', label: 'Pediram para sair', value: `${rate(totalOpt, totalSent)}%`, color: 'var(--or)', spark: norm(sumSerie('replied')).map((v) => v * 0.4), hint: `${fmt(totalOpt)} no total` },
    { key: 'live', label: 'Em andamento', value: live.length, color: 'var(--bl)', spark: norm(COLS.map((col) => items.filter(col.of).length)), hint: `${items.filter((c) => c.status === 'draft').length} em rascunho` },
    ...(totalFail ? [{ key: 'fail', label: 'Não foram', value: fmt(totalFail), color: 'var(--rd)', spark: norm(sumSerie('sent')).map((v) => v * 0.2), hint: `${rate(totalFail, totalSent)}% das tentativas` } as Carousel3DItem] : []),
  ];

  return <>
    <section className="sp-card dp-bi" aria-label="Resumo dos disparos">
      <div className="dp-bi-head"><h2>Visão geral</h2><button type="button" className="sp-btn pri" disabled={busy} onClick={create}>+ Novo disparo</button></div>
      <Carousel3D items={indicators} ariaLabel="Indicadores dos disparos" />
    </section>

    {items.length ? (
      <div className="dpk-cols app-scroll" aria-label="Disparos por status">
        {COLS.map((col) => {
          const list = items.filter(col.of);
          return (
            <section key={col.key} className="dpk-col" aria-label={col.name} style={{ ['--col-c' as any]: col.color }}>
              <header className="dpk-col-h">
                <span className="dpk-dot" style={{ background: col.color }} />
                <b>{col.name}</b>
                <span className="dpk-cnt num">{list.length}</span>
              </header>
              <div className="dpk-stack app-scroll">
                {list.map((c) => <KanbanCard key={c.id} c={c} onOpen={() => setOpen(c.id)} />)}
                {!list.length ? <p className="dpk-empty">Nenhum aqui</p> : null}
              </div>
            </section>
          );
        })}
      </div>
    ) : <p className="sp-note dp-empty">Nenhum disparo ainda. Comece com um aviso de novidade, promoção ou lembrete para quem já é cliente.</p>}

    {open ? <CampaignModal c={items.find((x) => x.id === open)} onClose={() => setOpen(null)} reload={reload} /> : null}
    <Shield />
  </>;
}

/** Normaliza uma série para 0..1 (o carrossel espera valores relativos). */
function norm(series: number[]): number[] {
  const max = Math.max(1, ...series);
  return series.map((v) => v / max);
}

/** Modal de detalhes do disparo: números, ritmo, ajuste rápido e as ações. */
function CampaignModal({ c, onClose, reload }: { c: any; onClose: () => void; reload: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', esc);
  }, []);
  if (!c) return null;
  const s = c.stats ?? {};
  const col = COLS.find((x) => x.of(c));
  const done = (s.sent ?? 0) + (s.failed ?? 0) + (s.skipped ?? 0);
  const pct = s.total ? Math.round((done / s.total) * 100) : 0;
  return (
    <div className="dpm-back" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dpm" role="dialog" aria-modal="true" aria-label={`Disparo ${c.name}`} tabIndex={-1} ref={ref} style={{ ['--col-c' as any]: col?.color }}>
        <header className="dpm-h">
          <span className="dpm-h-l">
            <span className={`sp-chip ${CHIP[c.status]}`}>{c.status === 'running' ? <i /> : null}{c.statusLabel}</span>
            <b>{c.name}</b>
          </span>
          <button type="button" className="dpm-x" onClick={onClose} aria-label="Fechar">×</button>
        </header>

        <div className="dpm-body">
          <div className="dpm-hero">
            <span className="dpm-hero-l">Andamento</span>
            <span className="dpm-hero-n num">{pct}%</span>
            <span className="dpm-bar"><i style={{ width: `${pct}%`, background: col?.color }} /></span>
            <span className="sp-muted">{fmt(done)} de {fmt(s.total ?? 0)} contatos processados</span>
          </div>

          <div className="dpm-grid">
            <div className="dpm-stat"><b className="num">{fmt(s.sent ?? 0)}</b><small>enviadas</small><Spark series={serieOf(c, 'sent')} color={col?.color} /></div>
            <div className="dpm-stat"><b className="num">{fmt(s.replied ?? 0)}</b><small>responderam</small><span className="sp-muted">{rate(s.replied ?? 0, s.sent ?? 0)}% de quem recebeu</span></div>
            <div className="dpm-stat"><b className="num">{fmt(s.sentToday ?? 0)}</b><small>enviadas hoje</small><span className="sp-muted">limite {c.pace?.dailyLimit} por chip</span></div>
            <div className="dpm-stat"><b className="num">{fmt(s.pending ?? 0)}</b><small>na fila</small></div>
            {s.optedOut ? <div className="dpm-stat warn"><b className="num">{fmt(s.optedOut)}</b><small>pediram para sair</small><span className="sp-muted">{rate(s.optedOut, s.sent ?? 0)}%</span></div> : null}
            {s.failed ? <div className="dpm-stat bad"><b className="num">{fmt(s.failed)}</b><small>não foram</small></div> : null}
          </div>

          {c.status === 'running' ? (
            <p className="dpm-next">{c.waitReason ? <><b>{c.waitReason}</b>{c.nextAt ? ` · volta ${when(c.nextAt)}` : ''}</> : c.nextAt ? <>Próxima mensagem <b>{when(c.nextAt)}</b></> : 'Mandando…'}</p>
          ) : null}

          {c.status === 'running' || c.status === 'paused' ? <div className="dpm-quick"><QuickLimit c={c} onChanged={reload} /></div> : null}

          <div className="dpm-pace">
            <span className="sp-label">Ritmo</span>
            <ul>
              <li><span>Intervalo</span><b>{mins(c.pace?.gapMinS ?? 0)} a {mins(c.pace?.gapMaxS ?? 0)}</b></li>
              <li><span>Janela</span><b>{hhmm(c.pace?.windowStart ?? 0)} às {hhmm(c.pace?.windowEnd ?? 0)}</b></li>
              <li><span>Limite por dia</span><b>{c.pace?.dailyLimit} por chip</b></li>
              <li><span>Versões da mensagem</span><b>{c.messages?.length ?? 0}</b></li>
            </ul>
          </div>
        </div>

        <footer className="dpm-f">
          <a className="sp-btn pri" href={`#/disparos/${c.id}`}>{c.status === 'draft' ? 'Continuar montando' : 'Abrir disparo'}</a>
          <Actions c={c} onChanged={reload} />
        </footer>
      </div>
    </div>
  );
}

// ---------- lista CSV ----------
const upload = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>;

function readFile(file: File): Promise<string> {
  return new Promise((ok, no) => { const r = new FileReader(); r.onerror = () => no(new Error('Não conseguimos ler o arquivo')); r.onload = () => ok(String(r.result ?? '')); r.readAsText(file, 'utf-8'); });
}

function Summary({ s }: { s: any }) {
  return (
    <div className="dp-list-sum">
      <ul>
        <li><b className="num">{fmt(s.valid)}</b> {s.valid === 1 ? 'contato válido' : 'contatos válidos'}</li>
        {s.newContacts ? <li><b className="num">{fmt(s.newContacts)}</b> {s.newContacts === 1 ? 'é novo' : 'são novos'} (ainda não estão na base)</li> : null}
        {s.existing ? <li><b className="num">{fmt(s.existing)}</b> {s.existing === 1 ? 'já está na base' : 'já estão na base'}</li> : null}
        {s.duplicates ? <li><b className="num">{fmt(s.duplicates)}</b> {s.duplicates === 1 ? 'repetido' : 'repetidos'}</li> : null}
        {s.invalid ? <li className="dp-bad"><b className="num">{fmt(s.invalid)}</b> {s.invalid === 1 ? 'telefone inválido' : 'telefones inválidos'}</li> : null}
        {s.optedOut ? <li><b className="num">{fmt(s.optedOut)}</b> {s.optedOut === 1 ? 'pediu para não receber' : 'pediram para não receber'}</li> : null}
      </ul>
      {s.sample?.length ? <p className="sp-muted">Ex.: {s.sample.map((x: any) => x.name ? `${x.name} (${x.phone})` : x.phone).join(', ')}</p> : null}
      {s.invalidSample?.length ? <details className="dp-list-bad"><summary>Ver linhas inválidas</summary><ul>{s.invalidSample.map((r: any) => <li key={r.line}>Linha {r.line}: <code>{r.value}</code></li>)}</ul></details> : null}
    </div>
  );
}

/** Upload CSV + resumo + consentimento (somente rascunho). A lista fica gravada no backend; o campo audience.listConsent exige o aceite. */
function ListUpload({ c, onChanged }: { c: any; onChanged: () => void }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [consent, setConsent] = useState<boolean>(!!c.list?.consent);
  const [err, setErr] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const send = async (file: File) => {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const text = await readFile(file);
      const r = await post(`/campaigns/${c.id}/list`, { csv: text, fileName: file.name });
      setSummary(r.summary);
      setConsent(!!r.audience?.listConsent);
      toast(`Lista "${r.summary.fileName}" enviada: ${r.summary.valid} contatos válidos`);
      onChanged();
    } catch (x: any) { setErr(x.message); toast(x.message, true); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!confirm('Tirar a lista? O disparo volta a usar os clientes da base.')) return;
    setBusy(true); setErr('');
    try { await del(`/campaigns/${c.id}/list`); setSummary(null); setConsent(false); toast('Lista removida'); onChanged(); }
    catch (x: any) { setErr(x.message); toast(x.message, true); } finally { setBusy(false); }
  };
  const toggleConsent = async () => {
    const next = !consent; setConsent(next); setErr('');
    try { await patch(`/campaigns/${c.id}`, { audience: { ...c.audience, listConsent: next } }); onChanged(); }
    catch (x: any) { setErr(x.message); setConsent(!next); }
  };
  const list = c.list;
  return (
    <div className="dp-list-up">
      <div
        className={`dp-drop${drag ? ' on' : ''}${busy ? ' busy' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) void send(f); }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
        role="button" tabIndex={0} aria-label="Enviar lista CSV"
      >
        <input ref={inputRef} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e: any) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void send(f); }} />
        <span className="dp-drop-ic">{upload}</span>
        {list ? <>
          <b>{list.name}</b>
          <span className="sp-muted">{fmt(list.count)} {list.count === 1 ? 'contato na lista' : 'contatos na lista'} · clique para trocar</span>
        </> : <>
          <b>Envie a lista CSV</b>
          <span className="sp-muted">Arraste um arquivo .csv aqui, ou clique para escolher. Formato: uma coluna com o telefone (com DDD), outra com o nome.</span>
        </>}
      </div>
      {err ? <p className="tm-err" role="alert">{err}</p> : null}
      {summary ? <Summary s={summary} /> : null}
      {list ? <>
        <label className="tm-switch">
          <button type="button" role="switch" aria-checked={consent} className={`tm-sw${consent ? ' on' : ''}`} onClick={toggleConsent} disabled={busy}><i /></button>
          <span><b>Estes contatos aceitaram receber mensagens da loja</b><small>Obrigatório para começar. Mensagens não autorizadas são o que mais bloqueia chip.</small></span>
        </label>
        <button type="button" className="sp-link" onClick={remove} disabled={busy}>Tirar a lista</button>
      </> : null}
    </div>
  );
}

// ---------- editor ----------
function Editor({ c, opts, onChanged, onDone }: { c: any; opts: any; onChanged: () => void; onDone?: () => void }) {
  const { toast } = useSession();
  const draft = c.status === 'draft';
  const [name, setName] = useState<string>(c.name);
  const [msgs, setMsgs] = useState<string[]>(c.messages.length ? c.messages : ['']);
  const [hint, setHint] = useState<boolean>(c.optOutHint);
  const [aud, setAud] = useState<any>(c.audience);
  const [pace, setPace] = useState<any>(c.pace);
  const [focus, setFocus] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const refs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const L = opts.limits;

  const audKey = useDebounced(JSON.stringify({ audience: aud, pace, campaignId: c.id, listCount: c.list?.count ?? 0 }), 400);
  const preview = useAsync(() => {
    if (!draft) return Promise.resolve(null);
    const b = JSON.parse(audKey);
    if (b.audience?.source === 'list' && !b.listCount) return Promise.resolve(null);
    return post('/campaigns/audience', { audience: b.audience, pace: b.pace, campaignId: b.campaignId });
  }, [audKey, draft]);
  const [spin, setSpin] = useState(0);
  const msgKey = useDebounced(JSON.stringify({ messages: msgs.map((m) => m.trim()).filter(Boolean), optOutHint: hint }), 500);
  const samples = useAsync(() => { const b = JSON.parse(msgKey); return b.messages.length ? post('/campaigns/render', b) : Promise.resolve({ samples: [] }); }, [msgKey, spin]);

  const setMsg = (i: number, v: string) => setMsgs(msgs.map((m, k) => (k === i ? v : m)));
  const insert = (tok: string) => {
    const i = Math.min(focus, msgs.length - 1); const el = refs.current[i]; const v = msgs[i] ?? '';
    const a = el?.selectionStart ?? v.length; const b = el?.selectionEnd ?? v.length;
    setMsg(i, v.slice(0, a) + tok + v.slice(b));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + tok.length, a + tok.length); });
  };
  const preset = Object.entries(opts.presets as Record<string, any>).find(([, p]) => p.dailyLimit === pace.dailyLimit && p.gapMinS === pace.gapMinS && p.gapMaxS === pace.gapMaxS)?.[0] ?? null;
  // listName e listConsent ficam no backend (gravados pelo upload e pelo aceite): não entram no body do editor
  const body = () => ({ name, messages: msgs.map((m) => m.trim()).filter(Boolean), optOutHint: hint, pace,
    ...(draft ? { audience: { segments: aud.segments, queues: aud.queues, tags: aud.tags, chips: aud.chips, lastContact: aud.lastContact, source: aud.source } } : {}) });
  // rascunho salva sozinho, um pouco depois de cada mudança (não se perde se a página recarregar)
  const draftKey = useDebounced(draft ? JSON.stringify(body()) : '', 1500);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!draftKey || busy) return;
    patch(`/campaigns/${c.id}`, JSON.parse(draftKey)).catch(() => { /* o botão Salvar mostra o erro */ });
  }, [draftKey]);
  const save = async (quiet = false) => {
    setBusy(true); setErr('');
    try { await patch(`/campaigns/${c.id}`, body()); if (!quiet) toast('Disparo salvo'); onChanged(); return true; }
    catch (x: any) { setErr(x.message); return false; } finally { setBusy(false); }
  };
  const start = async () => {
    if (!(await save(true))) return;
    const n = preview.data?.count ?? 0; const days = preview.data?.estimateDays ?? 0;
    if (!confirm(`Começar o disparo para ${fmt(n)} ${n === 1 ? 'cliente' : 'clientes'}? As mensagens saem uma por vez, das ${hhmm(pace.windowStart)} às ${hhmm(pace.windowEnd)}, até ${pace.dailyLimit} por dia em cada chip${days > 1 ? ` (cerca de ${days} dias)` : ''}.`)) return;
    setBusy(true);
    try { await post(`/campaigns/${c.id}/start`); toast('Disparo começou: as mensagens saem uma por vez'); onChanged(); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const lc = aud.lastContact;

  return (
    <div className="dp-editor">
      {c.status === 'running' ? (
        <div className="dp-running-note" role="status">
          <span className="chm-spin" aria-hidden="true" />
          <span><b>Disparo em andamento</b> — a mensagem e o ritmo valem já na próxima a sair; quem já recebeu fica como foi mandado.</span>
        </div>
      ) : null}
      <section className="sp-card" aria-label="Nome do disparo">
        <label className="tm-f"><span className="sp-label">Nome (só a loja vê)</span><input value={name} maxLength={80} onChange={(e: any) => setName(e.target.value)} /></label>
      </section>

      <section className="sp-card dp-msg" aria-label="Mensagem">
        <div className="sp-card-head"><h2>Mensagem</h2><span className="sp-muted">Escreva como você mandaria para um cliente. Cada pessoa recebe uma das versões.</span></div>
        <div className="dp-tokens" role="group" aria-label="Inserir na mensagem">
          <span className="sp-label">Inserir</span>
          <button type="button" className="tm-pill" onClick={() => insert('{nome}')}>Nome do cliente</button>
          <button type="button" className="tm-pill" onClick={() => insert('{loja}')}>Nome da loja</button>
          <button type="button" className="tm-pill" onClick={() => insert('{Oi|Olá|E aí}')}>Saudação sorteada</button>
          <button type="button" className="tm-pill" onClick={() => insert('{|😊|🙂}')}>Emoji sorteado</button>
        </div>
        {msgs.map((m, i) => (
          <div key={i} className="dp-ver">
            <div className="dp-ver-head">
              <span className="sp-label">{msgs.length > 1 ? `Versão ${i + 1}` : 'Texto'}</span>
              <span className={`sp-muted${m.length > L.maxMessageChars ? ' dp-bad' : ''}`}>{m.length}/{L.maxMessageChars}</span>
              {msgs.length > 1 ? <button type="button" className="sp-link" onClick={() => { setMsgs(msgs.filter((_, k) => k !== i)); setFocus(0); }}>Tirar</button> : null}
            </div>
            <textarea ref={(el) => { refs.current[i] = el; }} rows={4} value={m} aria-label={msgs.length > 1 ? `Versão ${i + 1} da mensagem` : 'Texto da mensagem'} placeholder={'{Oi|Olá} {nome}! Chegaram capinhas novas para o seu modelo, com 20% de desconto até sábado. Quer que eu separe uma?'} onFocus={() => setFocus(i)} onChange={(e: any) => setMsg(i, e.target.value)} />
          </div>
        ))}
        {msgs.length < L.maxMessages ? <button type="button" className="sp-btn sm dp-addver" onClick={() => { setMsgs([...msgs, '']); setFocus(msgs.length); }}>+ Outra versão</button> : null}
        <label className="tm-switch">
          <button type="button" role="switch" aria-checked={hint} className={`tm-sw${hint ? ' on' : ''}`} onClick={() => setHint(!hint)}><i /></button>
          <span><b>Dizer como sair da lista</b><small>Acrescenta "responda SAIR" no fim. Ajuda a evitar denúncia de spam, que é o que mais bloqueia chip.</small></span>
        </label>
        <div className="dp-samples" aria-live="polite">
          <div className="dp-ver-head"><span className="sp-label">Como chega para os clientes</span>{samples.data?.samples?.length ? <button type="button" className="sp-link" onClick={() => setSpin(spin + 1)}>Sortear de novo</button> : null}</div>
          {samples.data?.samples?.length
            ? samples.data.samples.map((s: any, i: number) => <div key={i} className="dp-bubble"><span className="sp-muted">Para {s.name ?? 'cliente sem nome'}</span><p>{s.text}</p></div>)
            : <p className="sp-note">Escreva a mensagem para ver como ela chega.</p>}
        </div>
      </section>

      {draft ? (
        <section className="sp-card dp-aud" aria-label="Quem recebe">
          <div className="sp-card-head"><h2>Quem recebe</h2><span className="sp-muted">Clientes que já conversaram com a loja, ou uma lista CSV que você envia.</span></div>
          <div className="dp-source" role="radiogroup" aria-label="De onde vem o público">
            <button type="button" role="radio" aria-checked={aud.source !== 'list'} className={`dp-src${aud.source !== 'list' ? ' on' : ''}`} onClick={() => setAud({ ...aud, source: 'base' })}>
              <b>Clientes da base</b><span>Filtros pela conversa, fila e etiquetas.</span>
            </button>
            <button type="button" role="radio" aria-checked={aud.source === 'list'} className={`dp-src${aud.source === 'list' ? ' on' : ''}`} onClick={() => setAud({ ...aud, source: 'list' })}>
              <b>Lista CSV</b><span>Telefone e nome num arquivo que você envia.</span>
            </button>
          </div>
          {aud.source === 'list'
            ? <ListUpload c={c} onChanged={onChanged} />
            : <>
              <Pills label="Clientes" all="Todos" onAll={() => setAud({ ...aud, segments: [] })} items={opts.segments.map((s: any) => ({ id: s.key, name: s.label }))} value={aud.segments} onToggle={(id) => setAud({ ...aud, segments: toggleIn(aud.segments, id) })} />
              {opts.queues.length ? <Pills label="Fila" all="Qualquer fila" onAll={() => setAud({ ...aud, queues: [] })} items={opts.queues.map((q: any) => ({ id: q.key, name: q.name }))} value={aud.queues} onToggle={(id) => setAud({ ...aud, queues: toggleIn(aud.queues, id) })} /> : null}
              {opts.tags.length ? <Pills label="Etiqueta" all="Qualquer etiqueta" onAll={() => setAud({ ...aud, tags: [] })} items={opts.tags.map((t: string) => ({ id: t, name: t }))} value={aud.tags} onToggle={(id) => setAud({ ...aud, tags: toggleIn(aud.tags, id) })} /> : null}
              {opts.chips.length > 1 ? <Pills label="Chip da conversa" all="Todos os chips" onAll={() => setAud({ ...aud, chips: [] })} items={opts.chips.map((x: any) => ({ id: x.id, name: x.label }))} value={aud.chips} onToggle={(id) => setAud({ ...aud, chips: toggleIn(aud.chips, id) })} /> : null}
              <div className="tm-pick" role="radiogroup" aria-label="Último contato">
                <span className="sp-label">Último contato com a loja</span>
                <div className="tm-pills">
                  {[['any', 'Qualquer data'], ['within', 'Falou nos últimos'], ['over', 'Sem falar há mais de']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={lc.kind === k} className={`tm-pill${lc.kind === k ? ' on' : ''}`} onClick={() => setAud({ ...aud, lastContact: { ...lc, kind: k } })}>{l}</button>)}
                </div>
                {lc.kind !== 'any' ? <div className="tm-pills">{SINCE.map((n) => <button key={n} type="button" className={`tm-pill${lc.days === n ? ' on' : ''}`} aria-pressed={lc.days === n} onClick={() => setAud({ ...aud, lastContact: { ...lc, days: n } })}>{n} dias</button>)}</div> : null}
              </div>
            </>}
          <div className="dp-count" aria-live="polite" data-count={preview.data?.count ?? ''}>
            {preview.data ? <>
              <span className="dp-big"><b className="num">{fmt(preview.data.count)}</b> {preview.data.count === 1 ? (aud.source === 'list' ? 'contato recebe' : 'cliente recebe') : (aud.source === 'list' ? 'contatos recebem' : 'clientes recebem')}</span>
              {preview.data.count ? <span className="sp-muted">{preview.data.sample.slice(0, 4).join(', ')}{preview.data.count > 4 ? ' e outros' : ''} · leva cerca de {preview.data.estimateDays} {preview.data.estimateDays === 1 ? 'dia' : 'dias'}</span> : null}
              {preview.data.excluded.length ? <ul className="dp-out">{preview.data.excluded.map((e: any) => <li key={e.key}><b className="num">{fmt(e.count)}</b> {e.label.toLowerCase()}</li>)}</ul> : null}
            </> : aud.source === 'list' && !c.list ? <span className="sp-muted">Envie a lista para ver quantos recebem.</span> : <span className="sp-muted">Contando…</span>}
          </div>
        </section>
      ) : null}

      <section className="sp-card dp-pace" aria-label="Ritmo">
        <div className="sp-card-head"><h2>Ritmo</h2><span className="sp-muted">Quanto mais devagar, menor o risco de o WhatsApp bloquear o chip.</span></div>
        <div className="dp-presets" role="radiogroup" aria-label="Ritmo pronto">
          {PRESETS.map(([k, l, d]) => { const p = opts.presets[k]; const on = preset === k; return (
            <button key={k} type="button" role="radio" aria-checked={on} className={`dp-preset${on ? ' on' : ''}`} onClick={() => setPace({ ...pace, ...p })}>
              <b>{l}</b><span>até {p.dailyLimit} por dia em cada chip</span><span>uma a cada {mins(p.gapMinS)} a {mins(p.gapMaxS)}</span><small>{d}</small>
            </button>
          ); })}
        </div>
        <div className="dp-grid">
          <div className="tm-pick"><span className="sp-label">Limite por dia em cada chip</span>
            <div className="dp-step">
              <button type="button" className="sp-btn sm" aria-label="Menos" onClick={() => setPace({ ...pace, dailyLimit: Math.max(L.minDaily, pace.dailyLimit - 5) })}>−</button>
              <b className="num" aria-live="polite">{pace.dailyLimit}</b>
              <button type="button" className="sp-btn sm" aria-label="Mais" onClick={() => setPace({ ...pace, dailyLimit: Math.min(L.maxDaily, pace.dailyLimit + 5) })}>+</button>
            </div>
            {pace.dailyLimit > 80 ? <span className="tm-warn">Acima de 80 por dia o risco de bloqueio sobe, principalmente em chip novo.</span> : null}
          </div>
          <div className="tm-pick"><span className="sp-label">Horário</span>
            <div className="dp-time">
              <Select aria-label="Começa às" value={pace.windowStart} onChange={(e: any) => setPace({ ...pace, windowStart: Number(e.target.value) })}>{TIMES.filter((t) => t < pace.windowEnd).map((t) => <option key={t} value={t}>{hhmm(t)}</option>)}</Select>
              <span>às</span>
              <Select aria-label="Termina às" value={pace.windowEnd} onChange={(e: any) => setPace({ ...pace, windowEnd: Number(e.target.value) })}>{TIMES.filter((t) => t > pace.windowStart).map((t) => <option key={t} value={t}>{hhmm(t)}</option>)}</Select>
            </div>
            <span className="sp-muted">Fora do horário de atendimento da loja também não sai.</span>
          </div>
        </div>
        <Pills label="Dias" items={DAYS.map((n, i) => ({ id: i, name: n }))} value={pace.days} onToggle={(i) => { const d = toggleIn(pace.days, i); if (d.length) setPace({ ...pace, days: d.sort((a: number, b: number) => a - b) }); }} />
        <div className="tm-pick" role="radiogroup" aria-label="Não repetir">
          <span className="sp-label">Não mandar para quem recebeu outro disparo nos últimos</span>
          <div className="tm-pills">{RECENT.map((n) => <button key={n} type="button" role="radio" aria-checked={pace.skipRecentDays === n} className={`tm-pill${pace.skipRecentDays === n ? ' on' : ''}`} onClick={() => setPace({ ...pace, skipRecentDays: n })}>{n ? `${n} dias` : 'Pode repetir'}</button>)}</div>
        </div>
      </section>

      {err ? <p className="tm-err" role="alert">{err}</p> : null}
      <div className="tm-row dp-foot">
        {onDone ? <button type="button" className="sp-btn" onClick={onDone}>Fechar</button> : null}
        <button type="button" className="sp-btn" disabled={busy} onClick={() => void save()}>Salvar{draft ? ' rascunho' : ''}</button>
        {draft ? <button type="button" className="sp-btn pri" disabled={busy || !preview.data?.count} onClick={() => void start()}>Começar disparo</button> : null}
      </div>
    </div>
  );
}

// ---------- acompanhamento ----------
const TARGET: Record<string, [string, string]> = { sent: ['Enviada', 'ok'], failed: ['Não foi', 'bad'], skipped: ['Ficou de fora', 'muted'] };
function CampaignPage({ id }: { id: string }) {
  const q = useAsync(() => get(`/campaigns/${id}`), [id]);
  const opts = useAsync(() => get('/campaigns'), []);
  useEventReload((e: any) => e.type === 'CampaignUpdated' && e.data?.campaignId === id, () => { void q.reload(true); });
  const c = q.data;
  if (q.error) return <p className="tm-err" role="alert">{q.error.message}</p>;
  if (!c || !opts.data) return <p className="sp-note">Carregando o disparo…</p>;
  const reload = () => { void q.reload(true); };
  if (c.status === 'draft') return <><Editor key={c.id} c={c} opts={opts.data.options} onChanged={reload} /><Shield /></>;
  return <DetailWithOpts c={c} opts={opts.data.options} reload={reload} />;
}
function DetailWithOpts({ c, opts, reload }: { c: any; opts: any; reload: () => void }) {
  const [edit, setEdit] = useState(false);
  if (edit && (c.status === 'paused' || c.status === 'running')) return <Editor key={c.id + c.updatedAt} c={c} opts={opts} onChanged={() => { reload(); setEdit(false); }} onDone={() => setEdit(false)} />;
  return <DetailBody c={c} reload={reload} onEdit={() => setEdit(true)} />;
}
function DetailBody({ c, reload, onEdit }: { c: any; reload: () => void; onEdit: () => void }) {
  return <>
    <section className="sp-card dp-detail">
      <div className="dp-item-top"><h2>{c.name}</h2><span className={`sp-chip ${CHIP[c.status]}`}>{c.status === 'running' ? <i /> : null}{c.statusLabel}</span></div>
      <Progress c={c} />
      <Actions c={c} onChanged={reload} onEdit={onEdit} />
    </section>
    <DetailRest c={c} />
  </>;
}
function DetailRest({ c }: { c: any }) {
  return <>
    <section className="sp-card" aria-label="Mensagem do disparo">
      <div className="sp-card-head"><h2>{c.messages.length > 1 ? `Mensagem (${c.messages.length} versões)` : 'Mensagem'}</h2><span className="sp-muted">Até {c.pace.dailyLimit} por dia em cada chip · das {hhmm(c.pace.windowStart)} às {hhmm(c.pace.windowEnd)} · {c.pace.days.map((d: number) => DAYS[d]).join(', ')}</span></div>
      {c.messages.map((m: string, i: number) => <div key={i} className="dp-bubble"><p>{m}</p></div>)}
    </section>
    <UpNext c={c} />
    <Leads c={c} />
    <Timeline c={c} />
  </>;
}

// ---------- próximos envios ----------
function UpNext({ c }: { c: any }) {
  const q = useAsync(() => get(`/campaigns/${c.id}/leads?status=pending&limit=10`), [c.id, c.status, c.nextAt]);
  useEventReload((e: any) => e.type === 'CampaignUpdated' && e.data?.campaignId === c.id, () => { void q.reload(true); });
  const items: any[] = q.data?.items ?? [];
  const pending = q.data?.counts?.pending ?? 0;
  return (
    <section className="sp-card dp-upnext" aria-label="Próximos envios">
      <div className="sp-card-head">
        <h2>Próximos envios</h2>
        <span className="sp-muted">
          {c.status === 'running'
            ? (c.waitReason ? <><b>{c.waitReason}</b>{c.nextAt ? ` · volta ${when(c.nextAt)}` : ''}</> : c.nextAt ? <>Próxima mensagem <b>{when(c.nextAt)}</b></> : 'Mandando…')
            : c.status === 'paused' ? 'Disparo pausado' : c.status === 'done' ? 'Disparo concluído' : c.status === 'canceled' ? 'Disparo cancelado' : ''}
          {pending ? ` · ${fmt(pending)} ${pending === 1 ? 'aguardando' : 'aguardando'}` : ''}
        </span>
      </div>
      {items.length ? (
        <ol className="dp-upnext-list">
          {items.map((it, i) => (
            <li key={it.customerId} className="dp-upnext-row">
              <span className="dp-upnext-pos">{i + 1}</span>
              <div className="dp-upnext-who">
                <b>{it.name}</b>
                <span className="sp-muted">{it.phone}</span>
              </div>
              <span className="sp-chip muted">Aguardando</span>
            </li>
          ))}
        </ol>
      ) : <p className="sp-note">{pending ? 'Carregando…' : 'Nenhum envio pendente.'}</p>}
    </section>
  );
}

// ---------- lista completa de leads ----------
const LEAD_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'pending', label: 'Aguardando' },
  { key: 'sent', label: 'Enviadas' },
  { key: 'failed', label: 'Não foram' },
  { key: 'skipped', label: 'Fora' },
];
const LEAD_STATUS_CHIP: Record<string, string> = { pending: 'muted', sent: 'ok', failed: 'bad', skipped: 'muted' };
function Leads({ c }: { c: any }) {
  const [filter, setFilter] = useState<string>('all');
  const q = useAsync(() => get(`/campaigns/${c.id}/leads?limit=50${filter !== 'all' ? `&status=${filter}` : ''}`), [c.id, filter]);
  useEventReload((e: any) => e.type === 'CampaignUpdated' && e.data?.campaignId === c.id, () => { void q.reload(true); });
  const [extra, setExtra] = useState<any[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => { setExtra([]); setNextCursor(q.data?.nextCursor ?? null); }, [q.data, filter]);
  const loadMore = async () => {
    if (!nextCursor) return; setMore(true);
    try { const r = await get(`/campaigns/${c.id}/leads?limit=50${filter !== 'all' ? `&status=${filter}` : ''}&cursor=${nextCursor}`); setExtra((e) => [...e, ...(r.items ?? [])]); setNextCursor(r.nextCursor ?? null); }
    finally { setMore(false); }
  };
  const counts = q.data?.counts ?? { all: 0, pending: 0, sent: 0, failed: 0, skipped: 0 };
  const items: any[] = [...(q.data?.items ?? []), ...extra];
  return (
    <section className="sp-card dp-leads" aria-label="Lista de leads">
      <div className="sp-card-head">
        <h2>Lista de leads</h2>
        <span className="sp-muted">Todos os contatos deste disparo · {fmt(counts.all)} no total</span>
      </div>
      <div className="tm-pills dp-leads-filter" role="tablist" aria-label="Filtrar por status">
        {LEAD_FILTERS.map((f) => (
          <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={`tm-pill${filter === f.key ? ' on' : ''}`} onClick={() => setFilter(f.key)}>
            {f.label} <b className="num">{fmt(counts[f.key] ?? 0)}</b>
          </button>
        ))}
      </div>
      {q.error ? <p className="tm-err" role="alert">{q.error.message}</p>
        : !q.data ? <p className="sp-note">Carregando…</p>
        : items.length ? <>
          <ol className="dp-leads-list">
            {items.map((it) => (
              <li key={`${it.position}:${it.customerId}`} className={`dp-leads-row dp-leads-${it.status}`}>
                <span className="dp-leads-pos">#{it.position + 1}</span>
                <div className="dp-leads-who">
                  {it.conversationId ? <a href={`#/conversas/${it.conversationId}`}>{it.name}</a> : <b>{it.name}</b>}
                  <span className="sp-muted">{it.phone}</span>
                </div>
                <div className="dp-leads-meta">
                  <span className={`sp-chip ${LEAD_STATUS_CHIP[it.status] ?? 'muted'}`}>{it.statusLabel}</span>
                  {it.sentAt ? <span className="sp-muted">{when(it.sentAt)}</span> : null}
                  {it.variant != null && c.messages.length > 1 ? <span className="sp-muted">v{it.variant + 1}</span> : null}
                  {it.repliedAt ? <span className="sp-chip info">Respondeu {when(it.repliedAt)}</span> : null}
                  {it.optedOut ? <span className="sp-chip warn">Pediu para sair</span> : null}
                  {it.reason ? <span className="sp-muted">{it.reason}</span> : null}
                </div>
              </li>
            ))}
          </ol>
          {nextCursor ? <button type="button" className="sp-btn sm" disabled={more} onClick={() => void loadMore()}>{more ? 'Carregando…' : 'Mostrar mais'}</button> : null}
        </> : <p className="sp-note">Nenhum lead {filter === 'all' ? '' : `com o status "${LEAD_FILTERS.find((f) => f.key === filter)?.label.toLowerCase()}"`}.</p>}
    </section>
  );
}

// ---------- linha do tempo ----------
const EVENT_LABEL: Record<string, string> = { started: 'Disparo começou', paused: 'Pausado', resumed: 'Retomado', canceled: 'Cancelado', done: 'Concluído', list: 'Lista' };
function Timeline({ c }: { c: any }) {
  const first = useAsync(() => get(`/campaigns/${c.id}/timeline?limit=30`), [c.id]);
  const [extra, setExtra] = useState<any[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  useEventReload((e: any) => e.type === 'CampaignUpdated' && e.data?.campaignId === c.id, () => { void first.reload(true); setExtra([]); setNextBefore(null); });
  useEffect(() => { if (first.data) setNextBefore(first.data.nextBefore ?? null); }, [first.data]);
  const loadMore = async () => {
    if (!nextBefore) return; setMore(true);
    try { const r = await get(`/campaigns/${c.id}/timeline?limit=30&before=${nextBefore}`); setExtra((e) => [...e, ...(r.sends ?? [])]); setNextBefore(r.nextBefore ?? null); }
    finally { setMore(false); }
  };
  if (first.error) return <section className="sp-card"><p className="tm-err" role="alert">{first.error.message}</p></section>;
  if (!first.data) return <section className="sp-card"><p className="sp-note">Carregando a linha do tempo…</p></section>;
  const events: any[] = first.data.events ?? [];
  const sends = [...(first.data.sends ?? []), ...extra];
  const items: any[] = [...events, ...sends].filter((x) => x.at > 0).sort((a, b) => b.at - a.at);
  const stats = c.stats;
  return (
    <section className="sp-card dp-tl" aria-label="Linha do tempo do disparo">
      <div className="sp-card-head"><h2>Linha do tempo</h2><span className="sp-muted">Cada marco e cada envio, do mais novo. Quem responde cai em Conversas e a IA (ou a equipe) atende.</span></div>
      <div className="dp-tl-stats">
        <span><b className="num">{fmt(stats.sent)}</b><small>{stats.sent === 1 ? 'enviada' : 'enviadas'}</small></span>
        <span><b className="num">{fmt(stats.replied)}</b><small>{stats.replied === 1 ? 'resposta' : 'respostas'}</small></span>
        {stats.optedOut ? <span><b className="num">{fmt(stats.optedOut)}</b><small>{stats.optedOut === 1 ? 'pediu para sair' : 'pediram para sair'}</small></span> : null}
        {stats.failed ? <span className="dp-bad"><b className="num">{fmt(stats.failed)}</b><small>não {stats.failed === 1 ? 'foi' : 'foram'}</small></span> : null}
        {stats.skipped ? <span><b className="num">{fmt(stats.skipped)}</b><small>fora</small></span> : null}
      </div>
      {items.length ? <ol className="dp-tl-list">
        {items.map((it) => it.type === 'event' ? (
          <li key={it.id} className={`dp-tl-ev dp-tl-ev-${it.kind}`}>
            <span className="dp-tl-dot" aria-hidden="true" />
            <div className="dp-tl-body">
              <div className="dp-tl-head"><b>{EVENT_LABEL[it.kind] ?? 'Evento'}</b><span className="sp-muted">{when(it.at)}</span></div>
              <p>{it.text}</p>
              {it.actor ? <span className="sp-muted">por {it.actor}</span> : null}
            </div>
          </li>
        ) : (
          <li key={it.id} className={`dp-tl-send dp-tl-send-${it.status}`}>
            <span className="dp-tl-dot" aria-hidden="true" />
            <div className="dp-tl-body">
              <div className="dp-tl-head">
                {it.conversationId ? <a href={`#/conversas/${it.conversationId}`}>{it.name}</a> : <b>{it.name}</b>}
                <span className={`sp-chip ${TARGET[it.status]?.[1] ?? 'muted'}`}>{TARGET[it.status]?.[0] ?? it.status}</span>
                <span className="sp-muted">{it.at ? when(it.at) : it.reason ?? ''}</span>
              </div>
              {it.status === 'sent' && it.repliedAt ? <div className="dp-tl-reply"><span className="sp-label">Respondeu {when(it.repliedAt)}</span>{it.replyText ? <p>{it.replyText}</p> : null}</div> : null}
              {it.optedOut ? <span className="sp-muted">Pediu para não receber mais disparos</span> : null}
              {it.status === 'failed' && it.reason ? <span className="sp-muted">{it.reason}</span> : null}
              {it.status === 'skipped' && it.reason ? <span className="sp-muted">{it.reason}</span> : null}
              {it.source === 'list' ? <span className="sp-muted">(da lista)</span> : null}
            </div>
          </li>
        ))}
      </ol> : <p className="sp-note">Nenhuma mensagem saiu ainda.</p>}
      {nextBefore ? <button type="button" className="sp-btn sm" disabled={more} onClick={() => void loadMore()}>{more ? 'Carregando…' : 'Mostrar mais'}</button> : null}
    </section>
  );
}
function DisparosPage({ id, showTitle = true }: { id?: string; showTitle?: boolean }) {
  const list = useAsync(() => (id ? Promise.resolve(null) : get('/campaigns')), [id]);
  useEventReload((e: any) => e.type === 'CampaignUpdated', () => { if (!id) void list.reload(true); });
  return (
    <div className="sp-page dp">
      {showTitle ? (
        <header className="sp-head">
          {id ? <a className="sp-link dp-backlink" href="#/disparos">← Todos os disparos</a> : null}
          <h1>Disparos</h1>
          <p>Mensagens para quem já é cliente, uma de cada vez e no ritmo de uma pessoa, com limite por dia em cada chip.</p>
        </header>
      ) : id ? <a className="sp-link dp-backlink" href="#/disparos">← Todos os disparos</a> : null}
      {id ? <CampaignPage key={id} id={id} /> : list.data ? <List data={list.data} reload={() => void list.reload(true)} /> : list.error ? <p className="tm-err" role="alert">{list.error.message}</p> : <p className="sp-note">Carregando…</p>}
    </div>
  );
}

/** Celular: barra com voltar + disparos. */
export function DisparosScreen({ params }: { params: { id?: string } }) {
  const { theme } = useSession();
  return (
    <div className={`rf s-Assinatura sp-mob ${theme}`}>
      <main className="app-scroll sp-mob-main">
        <header className="sp-mhead"><a href={params?.id ? '#/disparos' : '#/perfil'} aria-label="Voltar" className="sp-back">{back}</a><h1>Disparos</h1><span aria-hidden="true" /></header>
        <DisparosPage id={params?.id} showTitle={false} />
      </main>
    </div>
  );
}

/** Web: menu lateral + disparos. */
export function WebDisparosScreen({ params }: { params: { id?: string } }) {
  const { theme } = useSession();
  return (
    <div className={`rf s-Web-Assinatura sp-web ${theme}`}>
      <WebSidebar active="disparos" />
      <main className="sp-web-main"><DisparosPage id={params?.id} /></main>
    </div>
  );
}
