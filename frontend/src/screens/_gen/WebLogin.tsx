// GERADO por tools/dc2tsx.py a partir de design/Web-Login.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebLoginView(v: any) {
  return (
    <div className={`rf s-Web-Login ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "stretch" }}>
      {' '}
      <div className="glow" style={{ width: "620px", height: "620px", left: "-200px", top: "-240px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", bottom: "-200px", background: "var(--glow2)" }} />
      {' '}
      <section className="g" style={{ position: "relative", flex: "1 1 520px", minWidth: "0", borderRadius: "28px", padding: "40px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "40px", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {' '}
          <span style={{ width: "44px", height: "44px", borderRadius: "14px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-3-6.2" />
              <path d="M20 4v5h-5" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </span>
          {' '}
          <span style={{ fontSize: "20px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Recuperafone"}
          </span>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "560px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "52px", lineHeight: "58px", fontWeight: "800", letterSpacing: "-.035em" }}>
            {"Cada conversa parada no WhatsApp é uma venda esperando."}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "18px", lineHeight: "28px", color: "var(--mu)" }}>
            {"A IA atende na hora, organiza seus clientes em filas e volta a falar com quem sumiu, usando o estoque real da sua loja."}
          </p>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
          {' '}
          <div style={{ flex: "1 1 220px", borderRadius: "22px", padding: "18px", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "10px" }}>
            {' '}
            <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "800", color: "var(--act)" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12l5 5L20 7" />
              </svg>
              {"Venda recuperada"}
            </span>
            {' '}
            <span style={{ fontSize: "15px", fontWeight: "700" }}>
              {"Carla M. · Runner Pro 38"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "26px", fontWeight: "800" }}>
              {"R$ 349,90"}
            </span>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Sem resposta há 1 dia → follow-up da IA → pix confirmado"}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ flex: "1 1 220px", borderRadius: "22px", padding: "18px", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <span style={{ fontSize: "13px", fontWeight: "800", color: "var(--mu)" }}>
              {"Filas agora"}
            </span>
            {' '}
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--bl)" }} />
                {"Novos"}
              </span>
              <span className="num">
                {"12"}
              </span>
            </span>
            {' '}
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--or)" }} />
                {"Em recuperação"}
              </span>
              <span className="num">
                {"21"}
              </span>
            </span>
            {' '}
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--mu)" }} />
                {"Sem resposta"}
              </span>
              <span className="num">
                {"9"}
              </span>
            </span>
            {' '}
          </div>
          {' '}
        </div>
        {' '}
      </section>
      {' '}
      <section style={{ position: "relative", flex: "1 1 420px", maxWidth: "560px", minWidth: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ width: "100%", maxWidth: "400px", display: "flex", flexDirection: "column", gap: "22px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "30px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Entrar"}
            </h2>
            {' '}
            <p style={{ margin: "0", fontSize: "15px", color: "var(--mu)" }}>
              {"Bem-vindo de volta. Sua IA não parou de atender."}
            </p>
            {' '}
          </div>
          {' '}
          <form style={{ display: "flex", flexDirection: "column", gap: "14px", margin: "0" }}>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
              {"E-mail"}
              <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" style={{ height: "50px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
              <span style={{ display: "flex", justifyContent: "space-between" }}>
                {"Senha"}
                <a href="#/login" style={{ textDecoration: "none", fontWeight: "800" }}>
                  {"Esqueci a senha"}
                </a>
              </span>
              <input className="fld" type="password" defaultValue="senhasegura" autoComplete="current-password" style={{ height: "50px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px", fontWeight: "600", color: "var(--mu)" }}>
              <input type="checkbox" defaultChecked style={{ width: "18px", height: "18px", margin: "0", accentColor: "#2BD97C" }} />
              {"Manter conectado neste computador"}
            </label>
            {' '}
            <a href="#/painel" className="btn pri" style={{ height: "52px", fontSize: "16px" }}>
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
            {' '}
            <a href="#/painel" className="btn" style={{ height: "48px" }}>
              {"Link por e-mail"}
            </a>
            {' '}
            <a href="#/painel" className="btn" style={{ height: "48px" }}>
              {"Código no WhatsApp"}
            </a>
            {' '}
          </div>
          {' '}
          <p style={{ margin: "0", textAlign: "center", fontSize: "14px", color: "var(--mu)", fontWeight: "600" }}>
            {"Ainda não tem conta? "}
            <a href="#/cadastro" style={{ fontWeight: "800", textDecoration: "none" }}>
              {"Criar conta"}
            </a>
          </p>
          {' '}
          <p style={{ margin: "0", textAlign: "center", fontSize: "12px", color: "var(--mu)" }}>
            {"Acesso da equipe Recuperafone: "}
            <a href="#/admin" style={{ fontWeight: "700", textDecoration: "none" }}>
              {"painel admin"}
            </a>
          </p>
          {' '}
        </div>
        {' '}
      </section>
      {' '}
    </div>
  );
}
