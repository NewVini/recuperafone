import React, { useState } from 'react';
import { post } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';

/**
 * Fluxo da conversa na ficha: em que fluxo (fila criada em Filas e regras) ela está e a próxima etapa, o botão para
 * enviar a conversa para o fluxo escolhido e a linha do tempo dos fluxos por onde o cliente já passou.
 */
export function FlowSection({ conv, onChanged }: { conv: any; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const f = conv.flow;
  if (!f) return null;
  const journey: any[] = f.journey ?? [];
  const shown = all ? journey : journey.slice(0, 5);
  return (
    <div className="fl" data-testid="flow">
      <div className="fl-cur">
        <i aria-hidden="true" style={{ background: f.current?.color ?? 'var(--mu)' }} />
        <span>
          <b>{f.current ? f.current.name : 'Sem fluxo'}</b>
          <em>{f.next ? `Próximo: ${f.next.label} · ${f.next.when}` : f.current ? 'Sem etapas pendentes' : 'A conversa ainda não entrou em nenhum fluxo'}</em>
        </span>
      </div>
      {f.can && (f.options ?? []).length ? <button type="button" className="fl-send" onClick={() => setOpen(true)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
        {'Enviar para um fluxo'}
      </button> : null}
      <span className="fl-t">{'Fluxos que passou'}</span>
      {journey.length ? (
        <ol className="fl-tl" aria-label="Fluxos por onde o cliente passou">
          {shown.map((j) => (
            <li key={j.id} className={j.current ? 'on' : ''}>
              <i aria-hidden="true" style={{ background: j.color }} />
              <span>
                <b>{j.name}{j.current ? <small>{'Atual'}</small> : null}</b>
                <em>{j.detail ? `${j.when} · ${j.detail}` : j.when}</em>
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="cv-mu fl-empty">{'O cliente ainda não passou por nenhum fluxo.'}</p>}
      {journey.length > 5 ? <button type="button" className="fl-more" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver todos (${journey.length})`}</button> : null}
      {open ? <FlowModal conv={conv} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onChanged(); }} /> : null}
    </div>
  );
}

/** Escolha do fluxo: cada opção mostra o que acontece ao entrar e as etapas; um recado opcional fica na conversa. */
function FlowModal({ conv, onClose, onDone }: { conv: any; onClose: () => void; onDone: () => void }) {
  const { toast } = useSession();
  const options: any[] = conv.flow?.options ?? [];
  const [pick, setPick] = useState<string>(options.find((o) => o.can && !o.current)?.key ?? options.find((o) => o.can)?.key ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const sel = options.find((o) => o.key === pick);
  const first = conv.customer?.name?.split(' ')[0] ?? 'o cliente';
  const toAi = sel && !/equipe/i.test(sel.hint);
  const go = async () => {
    if (!sel) return;
    setBusy(true); setErr('');
    try {
      const r = await post(`/conversations/${conv.id}/flow`, { queue: sel.key, ...(note.trim() ? { note: note.trim() } : {}) });
      const nx = r.flow?.next;
      toast(`Enviada para o fluxo ${sel.name}${nx ? ` · ${nx.label} ${nx.when}` : ''}`);
      onDone();
    } catch (x: any) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title="Enviar para um fluxo" onClose={onClose}>
      <p className="fl-help">{`A conversa com ${first} passa a seguir as etapas do fluxo escolhido, a partir de agora. Ninguém recebe mensagem na hora: cada etapa sai no horário dela, dentro do horário de atendimento e no ritmo de uma pessoa. Se ${first} responder, as próximas etapas param.`}</p>
      <div className="fl-opts" role="radiogroup" aria-label="Fluxos">
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={pick === o.key ? 'true' : 'false'} disabled={!o.can} className={pick === o.key ? 'on' : ''} onClick={() => setPick(o.key)} title={o.reason ?? undefined}>
            <i aria-hidden="true" style={{ background: o.color }} />
            <span>
              <b>{o.name}{o.current ? <small>{'Atual'}</small> : null}</b>
              <em>{o.reason ?? o.hint}</em>
              {o.steps?.length ? <span className="fl-steps">{o.steps.map((s: string, i: number) => <span key={i}>{s}</span>)}</span> : null}
            </span>
          </button>
        ))}
      </div>
      <label className="fl-note">{'Recado na conversa (opcional)'}<input className="mfld" value={note} maxLength={140} onChange={(e: any) => setNote(e.target.value)} placeholder="ex.: quer o modelo azul, volta a falar na sexta" /></label>
      {sel && toAi && !conv.aiActive ? <p className="fl-help">{`A conversa volta da ${conv.assignedName ?? 'equipe'} para a IA.`}</p> : null}
      {sel?.current ? <p className="fl-help">{'As etapas deste fluxo já terminaram: ele recomeça do início.'}</p> : null}
      {err ? <p className="merr" role="alert">{err}</p> : null}
      <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button type="button" className="mbtn pri" disabled={busy || !sel} onClick={() => void go()}>{busy ? 'Enviando…' : sel ? `Enviar para ${sel.name}` : 'Escolha um fluxo'}</button></div>
    </Modal>
  );
}
