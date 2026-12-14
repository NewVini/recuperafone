import React, { useEffect, useState } from 'react';
import { get, put, post, del } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';
import { Select } from './ui/Select';

/**
 * Agenda e reuniões (Assistente de IA): regras da reunião (duração, dias, horários, pausa, antecedência), as agendas
 * ligadas (Google Agenda e Calendly) e as próximas reuniões. A IA só oferece os horários livres que aparecem na prévia.
 */
const DUR: [number, string][] = [[30, '30 min'], [45, '45 min'], [60, '1h'], [90, '1h30'], [120, '2h']];
const BUF: [number, string][] = [[0, 'Sem'], [10, '10 min'], [15, '15 min'], [30, '30 min']];
const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const NOTICE: [number, string][] = [[30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [1440, '1 dia']];
const SRC: Record<string, string> = { google: 'Google Agenda', calendly: 'Calendly', ics: 'Google Agenda (leitura)', local: 'Agenda da loja' };

function Sw({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="sw" role="switch" aria-checked={on ? 'true' : 'false'} aria-label={label} onClick={() => onChange(!on)} style={{ background: on ? 'var(--ac)' : 'var(--line)' }}><span style={{ left: on ? 21 : 3 }} /></button>;
}
function Seg({ label, items, value, onChange }: { label: string; items: [number, string][]; value: number; onChange: (v: number) => void }) {
  return (
    <div className="ag-f"><span className="ag-l">{label}</span>
      <div className="ag-seg" role="radiogroup" aria-label={label}>{items.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={value === v ? 'true' : 'false'} onClick={() => onChange(v)}>{l}</button>)}</div>
    </div>
  );
}

export function AgendaPanel({ owner }: { owner: boolean }) {
  const { toast } = useSession();
  const [a, setA] = useState<any>(null);
  const [r, setR] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [gid, setGid] = useState(''); const [ics, setIcs] = useState(''); const [tok, setTok] = useState('');
  const apply = (x: any) => { setA(x); setR(x.rules); };
  const load = async () => { try { apply(await get('/agenda')); } catch (e: any) { toast(e.message, true); } };
  useEffect(() => { void load(); }, []);
  if (!owner) return <span className="hint">Somente a dona da loja altera a agenda.</span>;
  if (!a || !r) return <span className="hint">Carregando a agenda…</span>;
  const set = (patch: any) => setR({ ...r, ...patch });
  const run = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    try { apply(await fn()); toast(ok); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const save = () => run(() => put('/agenda', { rules: r }), 'Agenda salva');
  const p = a.preview ?? {};
  const g = a.google; const k = a.calendly;
  return (
    <div className="ag" data-testid="agenda">
      <div className="row"><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>A IA marca reuniões<span className="hint">Ela oferece só horários livres de verdade, com o dia da semana e a data, e marca o que o cliente escolher.</span></span><Sw on={!!r.enabled} onChange={(v) => { set({ enabled: v }); void run(() => put('/agenda', { rules: { ...r, enabled: v } }), v ? 'A IA passou a marcar reuniões pela agenda' : 'A IA parou de marcar reuniões'); }} label="A IA marca reuniões" /></div>
      {!r.enabled && (g.status === 'ok' || k.connected) ? <p className="ag-warn" role="status">{'A agenda está conectada, mas a IA não está marcando reuniões: ligue "A IA marca reuniões" para ela oferecer só os horários livres.'}</p> : null}

      <Seg label="Cada reunião dura" items={DUR} value={r.durationMin} onChange={(v) => set({ durationMin: v })} />
      <Seg label="Intervalo entre compromissos" items={BUF} value={r.bufferMin} onChange={(v) => set({ bufferMin: v })} />
      <div className="ag-f"><span className="ag-l">Dias com reunião</span>
        <div className="ag-days" role="group" aria-label="Dias com reunião">{DAYS.map((d, i) => <button key={d} type="button" aria-pressed={r.days.includes(i) ? 'true' : 'false'} onClick={() => set({ days: r.days.includes(i) ? r.days.filter((x: number) => x !== i) : [...r.days, i].sort() })}>{d}</button>)}</div>
      </div>
      <div className="aip-grid">
        <label className="f">Das<input className="in" type="time" value={r.start} onChange={(e: any) => set({ start: e.target.value })} /></label>
        <label className="f">Até<input className="in" type="time" value={r.end} onChange={(e: any) => set({ end: e.target.value })} /></label>
        <label className="f">Antecedência mínima<Select className="in" value={r.minNoticeMin} onChange={(e: any) => set({ minNoticeMin: Number(e.target.value) })}>{NOTICE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></label>
        <label className="f">Oferecer até<Select className="in" value={r.horizonDays} onChange={(e: any) => set({ horizonDays: Number(e.target.value) })}>{[7, 14, 21, 30].map((n) => <option key={n} value={n}>{`${n} dias à frente`}</option>)}</Select></label>
        <label className="f">Opções por vez<Select className="in" value={r.offer} onChange={(e: any) => set({ offer: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n === 1 ? '1 horário' : `${n} horários`}</option>)}</Select></label>
        <label className="f">Máximo por dia<Select className="in" value={r.maxPerDay ?? ''} onChange={(e: any) => set({ maxPerDay: e.target.value ? Number(e.target.value) : null })}><option value="">Sem limite</option>{[1, 2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{`${n} por dia`}</option>)}</Select></label>
      </div>
      <div className="row"><span>Pausa (almoço)</span><Sw on={!!r.lunch} onChange={(v) => set({ lunch: v ? { start: '12:00', end: '13:00' } : null })} label="Pausa (almoço)" /></div>
      {r.lunch ? <div className="aip-grid">
        <label className="f">Pausa das<input className="in" type="time" value={r.lunch.start} onChange={(e: any) => set({ lunch: { ...r.lunch, start: e.target.value } })} /></label>
        <label className="f">Até<input className="in" type="time" value={r.lunch.end} onChange={(e: any) => set({ lunch: { ...r.lunch, end: e.target.value } })} /></label>
      </div> : null}
      <div className="aip-grid">
        <label className="f">Ao marcar, pôr a etiqueta<Select className="in" value={r.tagOnBook ?? ''} onChange={(e: any) => set({ tagOnBook: e.target.value || null })}><option value="">Nenhuma</option>{(a.tags ?? []).map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></label>
        <label className="f">Link fixo da reunião (opcional)<input className="in" value={r.link} onChange={(e: any) => set({ link: e.target.value })} placeholder="https://meet.google.com/…" /></label>
        <label className="f">Nome do evento<input className="in" value={r.title} maxLength={80} onChange={(e: any) => set({ title: e.target.value })} /></label>
      </div>
      <label className="f">Orientação para a IA ao marcar (opcional)<textarea className="in" rows={2} maxLength={280} value={r.notes} onChange={(e: any) => set({ notes: e.target.value })} placeholder="ex.: antes de marcar, pergunte quantos caminhões a empresa tem" /></label>
      <button type="button" className="btn2 pri" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void save()}>{busy ? 'Salvando…' : 'Salvar agenda'}</button>

      <section className="ag-card" aria-label="Como a IA vai oferecer agora" data-testid="agenda-preview">
        <b>Como a IA vai oferecer agora</b>
        {!p.enabled ? <span className="hint">A agenda está desligada: a IA não oferece horários.</span>
          : !p.ok ? <span className="ag-err" role="alert">{`Não consegui ler a agenda: ${p.error}. Enquanto isso, a IA não oferece horário e chama a equipe.`}</span>
          : p.offer?.length ? <>
            <span className="ag-offer">{`“Tenho ${p.offer.join(' ou ')}. Qual fica melhor?”`}</span>
            <span className="hint">{`Cada reunião: ${p.duration} · horários livres (${SRC[p.source] ?? 'agenda'}):`}</span>
            <ul className="ag-days-l">{(p.days ?? []).map((x: string) => <li key={x}>{x}</li>)}</ul>
          </> : <span className="hint">Nenhum horário livre no período: a IA avisa que a equipe vai propor uma data.</span>}
      </section>

      <section className="ag-card" aria-label="Google Agenda">
        <b>Google Agenda</b>
        {g.mode ? <>
          <span className={g.status === 'error' ? 'ag-err' : 'ag-ok'}>{g.mode === 'service' ? `Ligada: ${g.calendarId} (lê os ocupados e marca as reuniões)` : `Ligada pelo endereço secreto: ${g.ics} (lê os ocupados)`}</span>
          <button type="button" className="btn2" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void run(() => put('/agenda/google', { mode: null }), 'Google Agenda desligada')}>Desligar</button>
        </> : <>
          {g.serviceEmail ? <div className="ag-opt">
            <span className="ag-l">Ler e marcar na sua agenda</span>
            <ol className="ag-steps"><li>No Google Agenda, abra Configurações da sua agenda → Compartilhar com pessoas específicas.</li><li>Adicione <code>{g.serviceEmail}</code> com a permissão “Fazer alterações nos eventos”.</li><li>Informe abaixo o e-mail da agenda (o seu Gmail).</li></ol>
            <div className="ag-inline"><input className="in" value={gid} onChange={(e: any) => setGid(e.target.value)} placeholder="voce@gmail.com" aria-label="E-mail da agenda" /><button type="button" className="btn2 pri" disabled={busy || !gid.trim()} onClick={() => void run(() => put('/agenda/google', { mode: 'service', calendarId: gid.trim() }), 'Google Agenda ligada: a IA já oferece só os horários livres')}>Conectar</button></div>
          </div> : null}
          <div className="ag-opt">
            <span className="ag-l">{g.serviceEmail ? 'Ou só ler os horários ocupados' : 'Ler os horários ocupados'}</span>
            <ol className="ag-steps"><li>No Google Agenda (no computador), abra Configurações da sua agenda → Integrar agenda.</li><li>Copie o “Endereço secreto no formato iCal” e cole abaixo.</li></ol>
            <div className="ag-inline"><input className="in" type="password" autoComplete="off" value={ics} onChange={(e: any) => setIcs(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" aria-label="Endereço secreto iCal" /><button type="button" className="btn2 pri" disabled={busy || !ics.trim()} onClick={() => void run(() => put('/agenda/google', { mode: 'ics', icsUrl: ics.trim() }), 'Agenda ligada: a IA já oferece só os horários livres')}>Conectar</button></div>
            <span className="hint">Também funciona com o endereço iCal do Outlook e do iCloud. Ele fica cifrado e nunca é exibido de novo.</span>
          </div>
        </>}
      </section>

      <section className="ag-card" aria-label="Calendly">
        <b>Calendly</b>
        {k.connected ? <>
          <span className="ag-ok">{`Ligado: ${k.user ?? 'conta'} (${k.token})`}</span>
          <label className="f">Tipo de evento usado nas reuniões<Select className="in" value={k.eventType?.uri ?? ''} onChange={(e: any) => void run(() => put('/agenda/calendly', { eventType: e.target.value || null }), 'Tipo de evento salvo')}><option value="">Nenhum (só ler os ocupados)</option>{k.eventTypes.map((t: any) => <option key={t.uri} value={t.uri}>{`${t.name} · ${t.duration}`}</option>)}</Select></label>
          <span className="hint">{k.eventType ? `Com o tipo escolhido, dias, horários e duração vêm do Calendly (${k.eventType.duration}); a IA manda o link do horário para o cliente confirmar.` : 'Sem tipo de evento, o Calendly só informa os horários ocupados; valem as regras acima.'}</span>
          <button type="button" className="btn2" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void run(() => put('/agenda/calendly', { token: null }), 'Calendly desligado')}>Desligar</button>
        </> : <>
          <ol className="ag-steps"><li>No Calendly, abra Integrações → API e webhooks → Gerar token pessoal.</li><li>Cole o token abaixo.</li></ol>
          <div className="ag-inline"><input className="in" type="password" autoComplete="off" value={tok} onChange={(e: any) => setTok(e.target.value)} placeholder="Token pessoal do Calendly" aria-label="Token do Calendly" /><button type="button" className="btn2 pri" disabled={busy || tok.trim().length < 20} onClick={() => void run(() => put('/agenda/calendly', { token: tok.trim() }), 'Calendly ligado: a IA já oferece só os horários livres')}>Conectar</button></div>
        </>}
      </section>

      <section className="ag-card" aria-label="Próximas reuniões">
        <b>Próximas reuniões</b>
        {(a.upcoming ?? []).length ? <ul className="ag-up">{a.upcoming.map((x: any) => (
          <li key={x.id}><span><b>{`${x.day} · ${x.time}`}</b><em>{`${x.customer ?? x.title} · ${x.duration} · ${SRC[x.provider] ?? ''}`}</em></span>
            <button type="button" className="btn2" disabled={busy} onClick={() => { if (confirm('Cancelar esta reunião?')) void run(async () => { await del(`/appointments/${x.id}`); return get('/agenda'); }, 'Reunião cancelada'); }}>Cancelar</button></li>
        ))}</ul> : <span className="hint">Nenhuma reunião marcada.</span>}
      </section>
    </div>
  );
}

/** Ficha da conversa: reuniões marcadas (cancelar) e marcar uma reunião num horário livre. */
export function MeetingSection({ conv, onChanged }: { conv: any; onChanged: () => void }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false);
  const list: any[] = conv.appointments ?? [];
  if (!conv.agendaOn && !list.length) return null;
  const cancel = async (id: string) => {
    if (!confirm('Cancelar esta reunião?')) return;
    try { await del(`/appointments/${id}`); toast('Reunião cancelada'); onChanged(); } catch (e: any) { toast(e.message, true); }
  };
  return (
    <div className="mt" data-testid="meetings">
      {list.map((x) => (
        <div key={x.id} className="mt-card">
          <span><b>{`${x.day} · ${x.time}`}</b><em>{`${x.duration} · ${SRC[x.provider] ?? ''}${x.source === 'ai' ? ' · marcada pela IA' : ''}`}</em>{x.link ? <a href={x.link} target="_blank" rel="noreferrer">{x.provider === 'calendly' ? 'Link de confirmação' : 'Link da reunião'}</a> : null}</span>
          {!x.past ? <button type="button" className="mt-x" onClick={() => void cancel(x.id)}>Cancelar</button> : null}
        </div>
      ))}
      {conv.agendaOn ? <button type="button" className="fl-send" onClick={() => setOpen(true)}>{'Marcar reunião'}</button> : null}
      {open ? <BookModal conv={conv} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} /> : null}
    </div>
  );
}

function BookModal({ conv, onClose, onDone }: { conv: any; onClose: () => void; onDone: () => void }) {
  const { toast } = useSession();
  const [p, setP] = useState<any>(null); const [pick, setPick] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { get('/agenda/slots').then((x: any) => { setP(x); setPick(x.next?.[0]?.start ?? ''); }).catch((e: any) => toast(e.message, true)); }, []);
  const go = async () => {
    setBusy(true);
    try { const r: any = await post(`/conversations/${conv.id}/appointments`, { start: pick }); toast(`Reunião marcada: ${r.when}`); onDone(); }
    catch (e: any) { toast(e.message, true); setBusy(false); }
  };
  return (
    <Modal title="Marcar reunião" onClose={onClose}>
      {!p ? <p className="fl-help">Lendo a agenda…</p> : !p.ok ? <p className="merr" role="alert">{`Não consegui ler a agenda: ${p.error}`}</p> : !p.next?.length ? <p className="fl-help">Nenhum horário livre no período configurado.</p> : <>
        <p className="fl-help">{`Horários livres (cada reunião: ${p.duration}).`}</p>
        <label>Horário<Select className="mfld" value={pick} onChange={(e: any) => setPick(e.target.value)}>{p.next.map((x: any) => <option key={x.start} value={x.start}>{x.label}</option>)}</Select></label>
      </>}
      <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button type="button" className="mbtn pri" disabled={busy || !pick} onClick={() => void go()}>{busy ? 'Marcando…' : 'Marcar'}</button></div>
    </Modal>
  );
}
