import React from 'react';

/** Estados de carregando, vazio e erro (usam os tokens da tela atual). */
export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return <div className="state" role="status" aria-live="polite"><span className="spin" aria-hidden="true" />{label}</div>;
}
export function Empty({ children }: { children: any }) { return <div className="state">{children}</div>; }
export function ErrorState({ error, onRetry }: { error: any; onRetry?: () => void }) {
  return (
    <div className="state err" role="alert">
      {error?.message ?? 'Não foi possível carregar.'}
      {onRetry ? <button onClick={onRetry} style={{ height: 36, padding: '0 var(--s4)', borderRadius: 10, border: '1px solid var(--gb)', background: 'var(--glass2)', color: 'var(--tx)', fontWeight: "var(--w3)", cursor: 'pointer' }}>Tentar de novo</button> : null}
    </div>
  );
}
/** Envolve uma área com os três estados. */
export function Async({ q, children, empty }: { q: { data: any; error: any; loading: boolean; reload: () => void }; children: (d: any) => any; empty?: (d: any) => boolean }) {
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={() => q.reload()} />;
  if (!q.data) return <Loading />;
  if (empty && empty(q.data)) return <Empty>Nada por aqui ainda.</Empty>;
  return children(q.data);
}
