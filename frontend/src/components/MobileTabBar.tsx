import React from 'react';

/** Barra de abas inferior (vidro) das telas mobile, copiada do design. */
export function MobileTabBar({ active }: { active: string }) {
  const on = (k: string) => (k === active ? { 'aria-current': 'page' } : {});
  const c = (k: string) => (k === active ? 'var(--act)' : 'var(--mu)');
  const bg = (k: string) => (k === active ? 'var(--acs)' : undefined);
  return (
<nav className="g" aria-label="Navegação principal" style={{ position: "fixed", left: "12px", right: "12px", bottom: "20px", zIndex: 20, height: "68px", borderRadius: "var(--r4)", display: "flex", alignItems: "center", padding: "0 var(--s2)", boxSizing: "border-box" }}>
  {' '}
  <a href="#/painel" {...on('painel')} style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: c('painel'), fontSize: "var(--t1)", fontWeight: "var(--w2)" }}>
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "var(--r1)", background: bg('painel') }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </svg>
    </span>
    {"Painel"}
  </a>
  {' '}
  <a href="#/conversas" {...on('conversas')} style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: c('conversas'), fontSize: "var(--t1)", fontWeight: "var(--w2)" }}>
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "var(--r1)", background: bg('conversas') }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
    </span>
    {"Conversas"}
  </a>
  {' '}
  <a href="#/estoque" {...on('estoque')} style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: c('estoque'), fontSize: "var(--t1)", fontWeight: "var(--w2)" }}>
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "var(--r1)", background: bg('estoque') }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 8l-9-5-9 5 9 5 9-5z" />
        <path d="M3 8v8l9 5 9-5V8" />
        <path d="M12 13v8" />
      </svg>
    </span>
    {"Estoque"}
  </a>
  {' '}
  <a href="#/config" {...on('config')} style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: c('config'), fontSize: "var(--t1)", fontWeight: "var(--w2)" }}>
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "var(--r1)", background: bg('config') }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
        <circle cx="15" cy="6" r="2" />
        <circle cx="9" cy="12" r="2" />
        <circle cx="17" cy="18" r="2" />
      </svg>
    </span>
    {"Config."}
  </a>
  {' '}
  <a href="#/perfil" {...on('perfil')} style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: c('perfil'), fontSize: "var(--t1)", fontWeight: "var(--w2)" }}>
    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "var(--r1)", background: bg('perfil') }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    </span>
    {"Perfil"}
  </a>
  {' '}
</nav>
  );
}
