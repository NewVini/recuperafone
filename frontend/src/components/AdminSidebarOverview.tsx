import React from 'react';
import { AdminSaasLinks } from './AdminSaasLinks';
import { BrandLogo } from './Brand';
import { LogoutButton } from './LogoutButton';

/** Sidebar do painel admin (copiada do design). `active` é o href do item atual. */
export function AdminSidebarOverview({ active, overdue, chipsOff }: { active: string; overdue?: number; chipsOff?: number }) {
  const on = (k: string) => (k === active ? { className: 'on', 'aria-current': 'page' } : {});
  return (
<aside className="g" style={{ position: "relative", flex: "1 1 220px", maxWidth: "260px", borderRadius: "var(--r4)", padding: "var(--s5) var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s5)", boxSizing: "border-box" }}>
  {' '}
  <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "0 var(--s2)" }}>
    {' '}
    <BrandLogo height={46} />
    {' '}
    <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: "var(--act)" }}>{"ADMIN"}</span>
    {' '}
  </div>
  {' '}
  <nav className="nav" aria-label="Navegação do admin" style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
    {' '}
    <a href="#/admin" {...on('#/admin')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </svg>
      {"Visão geral"}
    </a>
    {' '}
    <a href="#/admin/lojas" {...on('#/admin/lojas')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </svg>
      {"Usuários"}
    </a>
    {' '}
    {' '}
    <AdminSaasLinks on={on} />
    <a href="#/admin/faturas" {...on('#/admin/faturas')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 2h9l5 5v15H6z" />
        <path d="M14 2v6h6" />
        <path d="M9 13h6M9 17h6" />
      </svg>
      {"Faturas"}
      <span className="num" style={{ marginLeft: "auto", fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: "var(--rds)", color: "var(--rd)" }}>
        {overdue ?? 0}
      </span>
    </a>
    {' '}
    <a href="#/admin/chips" {...on('#/admin/chips')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="6" y="2" width="12" height="20" rx="3" />
        <path d="M11 18h2" />
      </svg>
      {"Chips e instâncias"}
      <span className="num" style={{ marginLeft: "auto", fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: "var(--ors)", color: "var(--or)" }}>
        {chipsOff ?? 0}
      </span>
    </a>
    {' '}
    <a href="#/admin?sec=ia" {...on('#ia')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z" />
      </svg>
      {"Uso de IA"}
    </a>
    {' '}
    <a href="#/admin?sec=suporte" {...on('#suporte')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7" />
        <path d="M12 17v.01" />
      </svg>
      {"Suporte"}
    </a>
    {' '}
    <a href="#/admin/seguranca?tab=auditoria" {...on('#logs')}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
      {"Logs e auditoria"}
    </a>
    {' '}
  </nav>
  {' '}
  <LogoutButton />
</aside>
  );
}
