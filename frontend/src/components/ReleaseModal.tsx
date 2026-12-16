import React, { useEffect, useState } from 'react';
import { post } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';

/**
 * Modal "O que há de novo": aparece uma vez por usuário quando a versão atual do painel difere da que ele já viu.
 * Backend compara `prefs.releaseSeen` com a `LATEST_RELEASE.version` (domain/release.ts) e devolve `release.unseen=true`
 * em /me. Ao clicar em "entendi", POST /me/release-seen grava a versão e atualiza a sessão.
 */
export function ReleaseModal() {
  const { me, reloadMe } = useSession();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // depois que o /me carrega: abre se ainda não viu essa versão
    if (me?.release?.unseen) setOpen(true);
  }, [me?.release?.version, me?.release?.unseen]);
  if (!open || !me?.release) return null;
  const rel = me.release;
  const close = async () => {
    setBusy(true);
    try { await post('/me/release-seen', { version: rel.version }); await reloadMe(); }
    catch { /* sem drama: na próxima vez tenta de novo */ }
    finally { setBusy(false); setOpen(false); }
  };
  return (
    <Modal title={`O que há de novo · v${rel.version}`} onClose={close} labelledBy="rel-title">
      <div className="rel-m">
        <p className="rel-sub">
          Atualizamos o Recuperafone — <b>{rel.title}</b>
          <small>{new Date(rel.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</small>
        </p>
        <ul className="rel-list">
          {rel.highlights.map((h: string, i: number) => (
            <li key={i}>
              <span className="rel-bullet" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 12 10 18 20 6" /></svg>
              </span>
              <span>{h}</span>
            </li>
          ))}
        </ul>
        <footer className="rel-foot">
          <button type="button" className="rf-btn pri" disabled={busy} onClick={close}>{busy ? 'Salvando…' : 'Beleza, entendi'}</button>
        </footer>
      </div>
    </Modal>
  );
}
