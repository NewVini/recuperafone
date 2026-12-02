// GERADO por tools/dc2tsx.py a partir de design/Login.dc.html — esqueleto fiel ao design.
import React from 'react';

export function LoginView(v: any) {
  return (
    <div className={`rf s-Login ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "420px", height: "420px", left: "-60px", top: "-200px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "200px", top: "560px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "48px 24px 0", display: "flex", flexDirection: "column", gap: "22px" }}>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {' '}
          <span style={{ width: "56px", height: "56px", borderRadius: "18px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-3-6.2" />
              <path d="M20 4v5h-5" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </span>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {' '}
            <h1 style={{ margin: "0", fontSize: "30px", lineHeight: "36px", fontWeight: "800", letterSpacing: "-.03em" }}>
              {"Recupere vendas no WhatsApp, no automático."}
            </h1>
            {' '}
            <p style={{ margin: "0", fontSize: "15px", lineHeight: "22px", color: "var(--mu)", fontWeight: "500" }}>
              {"Entre para ver suas conversas, filas e o que a IA já recuperou hoje."}
            </p>
            {' '}
          </div>
          {' '}
        </div>
        {' '}
        <form style={{ display: "flex", flexDirection: "column", gap: "12px", margin: "0" }}>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
            {"E-mail "}
            <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" />
            {' '}
          </label>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
            {"Senha "}
            <input className="fld" type="password" defaultValue="senhasegura" autoComplete="current-password" />
            {' '}
          </label>
          {' '}
          <a href="#/login" style={{ alignSelf: "flex-end", fontSize: "13px", fontWeight: "700", textDecoration: "none" }}>
            {"Esqueci a senha"}
          </a>
          {' '}
          <a href="#/painel" style={{ height: "54px", borderRadius: "16px", background: "var(--ac)", color: "var(--onac)", fontSize: "16px", fontWeight: "800", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {"Entrar"}
          </a>
          {' '}
        </form>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "var(--mu)", fontSize: "12px", fontWeight: "700" }}>
          <span style={{ flex: "1", height: "1px", background: "var(--line)" }} />
          {"ou"}
          <span style={{ flex: "1", height: "1px", background: "var(--line)" }} />
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {' '}
          <a href="#/painel" className="g" style={{ height: "52px", borderRadius: "16px", color: "var(--tx)", fontSize: "15px", fontWeight: "700", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 6 9-6" />
            </svg>
            {"Receber link de acesso por e-mail"}
          </a>
          {' '}
          <a href="#/painel" className="g" style={{ height: "52px", borderRadius: "16px", color: "var(--tx)", fontSize: "15px", fontWeight: "700", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
            {"Receber código no WhatsApp"}
          </a>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
      <p style={{ position: "absolute", left: "0", right: "0", bottom: "40px", margin: "0", textAlign: "center", fontSize: "14px", color: "var(--mu)", fontWeight: "600" }}>
        {"Ainda não usa o Recuperafone? "}
        <a href="#/cadastro" style={{ fontWeight: "800", textDecoration: "none" }}>
          {"Criar conta grátis"}
        </a>
      </p>
      {' '}
    </div>
  );
}
