import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { get, post } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { Face } from './Face';
import { TagChips, TagEditor } from './Tags';
import { FlowSection } from './Flow';
import { TransferMenu } from './Transfer';
import { SummarySection, NotesSection } from './Notes';
import { Kpi, Kpis } from './charts';
import { Accordion, Field, Toggle, PillPicker } from './Form';

/**
 * Filas e regras → Visualizar: o fluxograma como funil horizontal (CRM). Cada fila é uma coluna, na ordem de
 * prioridade; dentro dela, as etapas com quantos clientes estão em cada uma e o card de cada lead (número, resumo da IA,
 * etiquetas e quem atende). Clicar no card abre a ficha com as ações: conversar, anotar, etiquetar, mover de fluxo.
 */
export function FlowBoard() {
  const { me } = useSession();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const cols = useRef<HTMLDivElement | null>(null);
  const load = async () => { try { setData(await get('/flow/board')); setErr(null); } catch (e: any) { setErr(e.message); } };
  useEffect(() => { void load(); }, []);
  useEventReload((e) => ['MessageReceived', 'ConversationAssigned', 'ConversationStatusChanged', 'MessageSent', 'ConversationsSynced'].includes(e.type), () => { void load(); });

  const filtered = useMemo(() => {
    if (!data) return null;
    const term = q.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    const keep = (c: any) => (!onlyMine || c.mine) && (!term || c.name.toLowerCase().includes(term) || (digits.length >= 3 && c.phone.replace(/\D/g, '').includes(digits)) || (c.tags ?? []).some((t: any) => t.name.toLowerCase().includes(term)));
    return data.columns.map((col: any) => {
      const stages = col.stages.map((s: any) => ({ ...s, shown: s.cards.filter(keep) }));
      return { ...col, stages, shown: stages.reduce((n: number, s: any) => n + s.shown.length, 0) };
    });
  }, [data, q, onlyMine]);

  if (err && !data) return <p role="alert" style={{ color: 'var(--rd)', fontWeight: "var(--w2)" }}>{err}</p>;
  if (!filtered) return <p style={{ color: 'var(--mu)', fontWeight: "var(--w2)" }}>Carregando o funil…</p>;

  const shownCols = filtered.filter((c: any) => !hidden.includes(c.key || 'none'));
  const max = Math.max(1, ...filtered.map((c: any) => c.total));
  const jump = (key: string) => {
    const i = shownCols.findIndex((c: any) => (c.key || 'none') === key);
    (cols.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };
  const resumo = filtered.map((c: any) => ({
    key: c.key || 'none',
    label: c.name,
    value: c.total,
    hint: `${Math.round((c.total / max) * 100)}% do maior`,
    spark: (c.stages ?? []).slice(0, 7).map((st: any) => st.count),
  }));
  const colItems = filtered.map((c: any) => ({ id: c.key || 'none', name: c.name, color: c.color }));
  const visibleKeys = colItems.filter((c: any) => !hidden.includes(c.id)).map((c: any) => c.id);
  const activeFilters = (q ? 1 : 0) + (onlyMine ? 1 : 0) + (hidden.length ? 1 : 0);

  return (
    <div className="fbd" data-testid="flow-board">
      <div className="hud-scope" aria-label="Clientes por fila">
        <Kpis cols={Math.min(4, Math.max(1, resumo.length))}>
          {resumo.map((r: any) => (
            <button key={r.key} type="button" className="fbd-kpi-hit" onClick={() => jump(r.key)}>
              <Kpi label={r.label} value={r.value} sub={r.hint} spark={r.spark} />
            </button>
          ))}
        </Kpis>
      </div>

      <Accordion
        title="Filtrar e organizar"
        summary={`${shownCols.reduce((n: number, c: any) => n + c.shown, 0)} de ${data.total} conversas`}
        badge={activeFilters ? activeFilters : undefined}
        defaultOpen={false}
      >
        <div className="fbd-filters">
          <Field
            label="Buscar por nome, número ou etiqueta"
            value={q}
            onChange={setQ}
            icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>}
          />
          <Toggle label="Só as minhas" checked={onlyMine} onChange={setOnlyMine} hint="Conversas atribuídas a você" />
          <PillPicker
            label="Colunas visíveis"
            items={colItems}
            value={visibleKeys}
            onToggle={(id) => setHidden(hidden.includes(id) ? hidden.filter((k) => k !== id) : [...hidden, id])}
            onAll={() => setHidden(hidden.length ? colItems.map((c: any) => c.id) : [])}
          />
          <div className="fbd-filters-foot">
            <button type="button" className="mbtn" onClick={() => { setQ(''); setOnlyMine(false); setHidden([]); }}>Limpar filtros</button>
            <button type="button" className="mbtn pri" onClick={() => void load()}>Atualizar</button>
          </div>
        </div>
      </Accordion>

      <div className="fbd-cols app-scroll" ref={cols}>
        {shownCols.map((col: any) => (
          <section key={col.key || 'none'} className="fbd-col" aria-label={`Fila ${col.name}`} style={{ ['--col-c' as any]: col.color }}>
            <header className="fbd-col-h">
              <span className="fbd-dot" style={{ background: col.color }} />
              <b>{col.name}</b>
              <span className="fbd-cnt num">{col.total}</span>
            </header>
            <div className="fbd-stages app-scroll">
              {col.stages.map((st: any, si: number) => (
                <div key={st.key} className="fbd-stage">
                  <div className="fbd-st-h">
                    <span className="fbd-step num">{si === 0 ? '•' : si}</span>
                    <span className="fbd-st-l"><b>{st.label}</b>{st.hint ? <span>{st.hint}</span> : null}</span>
                    <span className="fbd-cnt num">{st.count}</span>
                  </div>
                  {st.shown.map((c: any) => (
                    <button key={c.id} type="button" className={`fbd-card${c.unread ? ' unread' : ''}`} onClick={() => setOpen(c.id)} aria-label={`Abrir ${c.name}`}>
                      <span className="fbd-card-top">
                        <span className="fbd-av"><Face src={c.avatar} initials={c.initials} /></span>
                        <span className="fbd-id"><b>{c.name}</b><span className="num">{c.phone}</span></span>
                        <span className="fbd-time num">{c.time}</span>
                      </span>
                      <span className="fbd-sum">{c.summary ?? c.lastMessage ?? ''}</span>
                      <span className="fbd-tags">{c.tags?.length ? <TagChips tags={c.tags} /> : null}</span>
                      <span className="fbd-foot">
                        <span className={`fbd-who ${c.who.kind}`}>{c.who.kind === 'person' ? `Com ${c.who.label}` : c.who.label}</span>
                        {c.next ? <span className="fbd-next">{`Próxima: ${c.next.what} · ${c.next.when}`}</span> : null}
                        {c.unread ? <span className="fbd-unread num" aria-label={`${c.unread} não lidas`}>{c.unread}</span> : null}
                      </span>
                    </button>
                  ))}
                  {st.count > st.cards.length ? <span className="fbd-more">{`+ ${st.count - st.cards.length} nesta etapa`}</span> : null}
                  {!st.shown.length && st.count === 0 ? <span className="fbd-empty">{'Ninguém nesta etapa'}</span> : null}
                </div>
              ))}
            </div>
          </section>
        ))}
        {!shownCols.length ? <p className="fbd-empty">{filtered.length ? 'Todas as colunas estão escondidas. Marque alguma em "Filtrar e organizar".' : 'Nenhuma fila ativa. Monte o fluxograma na aba Fluxograma.'}</p> : null}
      </div>
      {open ? <LeadDrawer id={open} onClose={() => setOpen(null)} onChanged={() => void load()} me={me} /> : null}
    </div>
  );
}

/** Ficha do lead aberta a partir do card: resumo, etiquetas, anotações, fluxo e as ações. */
function LeadDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void; me: any }) {
  const { toast } = useSession();
  const [c, setC] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const load = async () => { try { setC(await get(`/conversations/${id}`)); } catch (e: any) { toast(e.message, true); onClose(); } };
  useEffect(() => { void load(); }, [id]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', esc);
  }, []);
  const changed = () => { void load(); onChanged(); };
  const assume = async () => {
    setBusy(true);
    try { await post(`/conversations/${id}/${c.mine ? 'release' : 'assume'}`); toast(c.mine ? 'Conversa devolvida para a IA' : 'Você assumiu a conversa'); changed(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const target = (document.querySelector('#root > .rf') as HTMLElement | null) ?? document.body;
  return createPortal(
    <div className="fbd-back" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="fbd-drawer app-scroll" role="dialog" aria-modal="true" aria-label="Ficha do lead" tabIndex={-1} ref={ref}>
        {!c ? <p className="cv-mu">Carregando…</p> : (
          <>
            <header className="fbd-d-h">
              <span className="fbd-av lg"><Face src={c.customer.avatar} initials={c.customer.initials} /></span>
              <span className="fbd-id"><b>{c.customer.name}</b><span className="num">{c.customer.phone}</span><span className="fbd-d-st">{c.status ?? ''}</span></span>
              <button type="button" className="fbd-x" onClick={onClose} aria-label="Fechar">×</button>
            </header>
            <div className="fbd-d-acts">
              <a className="rf-btn pri" href={`#/conversas/${c.id}`}>Conversar</a>
              <button type="button" className="rf-btn" onClick={() => void assume()} disabled={busy}>{c.mine ? 'Devolver para IA' : c.waiting ? 'Puxar para mim' : 'Assumir'}</button>
              <TransferMenu conv={c} onDone={changed} className="rf-btn" />
            </div>
            <section className="fbd-d-sec"><h3>Etiquetas</h3><TagEditor conversationId={c.id} tags={c.tags ?? []} onChanged={changed} /></section>
            <section className="fbd-d-sec"><h3>Resumo da IA</h3><SummarySection conv={c} onChanged={changed} /></section>
            <section className="fbd-d-sec"><h3>Anotações internas</h3><NotesSection conv={c} onChanged={changed} /></section>
            <section className="fbd-d-sec"><h3>Fluxo</h3><FlowSection conv={c} onChanged={changed} /></section>
            <section className="fbd-d-sec">
              <h3>Últimas mensagens</h3>
              <ol className="fbd-msgs">
                {(c.messages ?? []).filter((m: any) => m.direction !== 'system').slice(-6).map((m: any) => (
                  <li key={m.id} className={m.direction === 'in' ? 'in' : 'out'}><span>{m.deleted ? m.text : String(m.text).slice(0, 220)}</span><em className="num">{`${m.day} ${m.time}`}</em></li>
                ))}
              </ol>
            </section>
          </>
        )}
      </aside>
    </div>, target,
  );
}
