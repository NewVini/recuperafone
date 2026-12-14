import React, { useState } from 'react';
import { post, patch, del } from '../lib/api';
import { useSession } from '../lib/session';

/** Resumo da IA na ficha: o que aconteceu nesta conversa e o contexto acumulado do cliente (com botão para atualizar). */
export function SummarySection({ conv, onChanged }: { conv: any; onChanged: () => void }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const cu = conv.customer ?? {};
  const refresh = async () => {
    setBusy(true);
    try { await post(`/conversations/${conv.id}/summary`); toast('Resumo atualizado'); onChanged(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const none = !cu.conversationSummary && !cu.aiSummary && !cu.aiSummaryShort;
  return (
    <div className="sum" data-testid="ai-summary">
      {cu.conversationSummary ? <p className="sum-conv">{cu.conversationSummary}</p> : null}
      {cu.aiSummary || cu.aiSummaryShort ? (
        <p className="sum-cli"><b>{'Contexto do cliente: '}</b>{cu.aiSummary ?? cu.aiSummaryShort}</p>
      ) : null}
      {none ? <p className="cv-mu">{'A IA ainda está conhecendo este cliente: o resumo aparece alguns minutos depois da conversa parar.'}</p> : null}
      <button type="button" className="sum-btn" onClick={() => void refresh()} disabled={busy}>{busy ? 'Resumindo…' : 'Atualizar resumo'}</button>
    </div>
  );
}

/**
 * Anotações internas (como no Zendesk): cada atendente registra o que combinou e o que falta. O cliente nunca vê;
 * a IA usa no resumo do cliente.
 */
export function NotesSection({ conv, onChanged }: { conv: any; onChanged: () => void }) {
  const { toast } = useSession();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const notes: any[] = conv.notes ?? [];
  const add = async (e?: any) => {
    e?.preventDefault?.();
    if (!text.trim()) return;
    setBusy(true);
    try { await post(`/conversations/${conv.id}/notes`, { text }); setText(''); onChanged(); }
    catch (er: any) { toast(er.message, true); } finally { setBusy(false); }
  };
  const save = async () => {
    if (!edit) return;
    try { await patch(`/conversations/${conv.id}/notes/${edit.id}`, { text: edit.text }); setEdit(null); onChanged(); } catch (er: any) { toast(er.message, true); }
  };
  const remove = async (id: string) => {
    if (!confirm('Apagar esta anotação?')) return;
    try { await del(`/conversations/${conv.id}/notes/${id}`); onChanged(); } catch (er: any) { toast(er.message, true); }
  };
  return (
    <div className="nts" data-testid="notes">
      {notes.length ? (
        <ol className="nts-list" aria-label="Anotações internas">
          {notes.map((n) => (
            <li key={n.id} className={`nts-item${n.mine ? ' mine' : ''}`}>
              <span className="nts-av" aria-hidden="true">{n.initials}</span>
              <span className="nts-body">
                <span className="nts-meta"><b>{n.author}</b><span className="num">{`${n.when}${n.edited ? ' · editada' : ''}`}</span></span>
                {edit?.id === n.id ? (
                  <>
                    <textarea className="nts-in" rows={3} maxLength={2000} value={edit.text} onChange={(e: any) => setEdit({ id: n.id, text: e.target.value })} aria-label="Editar anotação" />
                    <span className="nts-acts"><button type="button" onClick={() => setEdit(null)}>Cancelar</button><button type="button" className="pri" onClick={() => void save()}>Salvar</button></span>
                  </>
                ) : <span className="nts-text">{n.text}</span>}
                {edit?.id !== n.id && (n.canEdit || n.canDelete) ? (
                  <span className="nts-acts">
                    {n.canEdit ? <button type="button" onClick={() => setEdit({ id: n.id, text: n.text })}>Editar</button> : null}
                    {n.canDelete ? <button type="button" onClick={() => void remove(n.id)}>Apagar</button> : null}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="cv-mu">{'Nenhuma anotação. Só a equipe vê o que for escrito aqui.'}</p>}
      <form className="nts-new" onSubmit={add}>
        <textarea className="nts-in" rows={2} maxLength={2000} placeholder="Anotação interna (o cliente não vê)…" value={text} onChange={(e: any) => setText(e.target.value)}
          onKeyDown={(e: any) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void add(); }} aria-label="Nova anotação interna" />
        <button type="submit" className="nts-add" disabled={busy || !text.trim()}>{busy ? 'Salvando…' : 'Anotar'}</button>
      </form>
    </div>
  );
}
