import React, { useEffect, useRef, useState } from 'react';
import { post } from '../lib/api';
import { useSession } from '../lib/session';

/**
 * Transferir a conversa: para outra pessoa da equipe, para outra fila (segue o fluxo dela), de volta para a IA ou para
 * "aguardando" (quem puxar primeiro). Um recado opcional fica registrado na conversa para quem recebe.
 */
export function TransferMenu({ conv, onDone, className = 'cv-btn' }: { conv: any; onDone: () => void; className?: string }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!conv?.canTransfer) return null;
  const go = async (to: string, label: string) => {
    setBusy(true);
    try { await post(`/conversations/${conv.id}/transfer`, { to, ...(note.trim() ? { note: note.trim() } : {}) }); toast(`Conversa transferida ${label}`); setOpen(false); setNote(''); onDone(); }
    catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const people: any[] = conv.team ?? [];
  const queues: any[] = conv.queues ?? [];
  return (
    <div className="tr" ref={ref}>
      <button type="button" className={className} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>Transferir</button>
      {open ? (
        <div className="tr-pop" role="menu" aria-label="Transferir conversa">
          <label className="tr-note"><span className="sp-sr">Recado para quem recebe</span><input value={note} maxLength={140} onChange={(e: any) => setNote(e.target.value)} placeholder="Recado (opcional): ex. quer parcelar em 3x" /></label>
          <span className="tr-t">Pessoas</span>
          {people.map((u) => <button key={u.id} type="button" role="menuitem" disabled={busy} onClick={() => void go(u.id, u.me ? 'para você' : `para ${u.name.split(' ')[0]}`)}><i aria-hidden="true">{u.name.slice(0, 1)}</i>{u.me ? `${u.name} (você)` : u.name}<small>{u.role === 'owner' ? 'Dona' : 'Atendente'}</small></button>)}
          {!people.length ? <span className="tr-empty">Ninguém mais na equipe. Adicione pessoas em Equipe.</span> : null}
          {queues.length ? <span className="tr-t">Filas</span> : null}
          {queues.map((q) => (
            <button key={q.key} type="button" role="menuitem" className="tr-q" disabled={busy || q.current} aria-current={q.current ? 'true' : undefined} onClick={() => void go(`queue:${q.key}`, `para a fila ${q.name}`)}>
              <i aria-hidden="true"><b style={{ background: q.color }} /></i><span>{q.name}</span><small>{q.current ? 'Fila atual' : q.hint}</small>
            </button>
          ))}
          <span className="tr-t">Outros</span>
          {conv.waiting ? null : <button type="button" role="menuitem" disabled={busy} onClick={() => void go('waiting', 'para aguardando')}><i aria-hidden="true">⏳</i>Aguardando: quem puxar primeiro</button>}
          {conv.aiActive ? null : <button type="button" role="menuitem" disabled={busy} onClick={() => void go('ai', 'para a IA')}><i aria-hidden="true">IA</i>Devolver para a IA</button>}
        </div>
      ) : null}
    </div>
  );
}
