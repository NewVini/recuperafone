import React, { useState } from 'react';
import { useSession } from '../lib/session';
import { navigate } from '../lib/router';

/** "Sair da conta" no pé das barras laterais (loja e admin): encerra a sessão no servidor e volta para o login. */
export function LogoutButton() {
  const { me, logout } = useSession();
  const [busy, setBusy] = useState(false);
  const out = async () => { setBusy(true); try { await logout(); } finally { navigate('/login', true); } };
  const who = me?.user?.email ? `Sair da conta (${me.user.email})` : 'Sair da conta';
  return (
    <div className="sb-out-wrap">
      <button type="button" className="sb-out" onClick={() => void out()} disabled={busy} title={who} aria-label={who}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h11" />
        </svg>
        <span className="sb-label">{busy ? 'Saindo…' : 'Sair da conta'}</span>
      </button>
    </div>
  );
}
