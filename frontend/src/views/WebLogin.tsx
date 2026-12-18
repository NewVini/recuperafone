// View derivada (tools/dc2tsx.py) de design/Web-Login.dc.html — esqueleto fiel ao design.
import React from 'react';
import { BrandLogo } from '../components/Brand';

export function WebLoginView(v: any) {
  return (
    <div className={`rf s-Web-Login ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "stretch" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", bottom: "-200px", background: "var(--glow2)" }} />
      {' '}
      <section className="g" style={{ position: "relative", flex: "1 1 520px", minWidth: "0", borderRadius: "28px", padding: "var(--s8)", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "var(--s8)", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
          {' '}
          <BrandLogo height={64} />
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s5)", maxWidth: "560px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "52px", lineHeight: "58px", fontWeight: "var(--w3)", letterSpacing: "-.035em" }}>
            {"Cada conversa parada no WhatsApp é uma venda esperando."}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t5)", lineHeight: "28px", color: "var(--mu)" }}>
            {"A IA atende na hora, organiza seus clientes em filas e volta a falar com quem sumiu, usando o estoque real da sua loja."}
          </p>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)" }}>
          {' '}
          <div style={{ flex: "1 1 220px", borderRadius: "var(--r4)", padding: "var(--s5)", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12l5 5L20 7" />
              </svg>
              {"Venda recuperada"}
            </span>
            {' '}
            <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w2)" }}>
              {"Carla M. · Runner Pro 38"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {"R$ 349,90"}
            </span>
            {' '}
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Sem resposta há 1 dia → follow-up da IA → pix confirmado"}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ flex: "1 1 220px", borderRadius: "var(--r4)", padding: "var(--s5)", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", color: "var(--mu)" }}>
              {"Filas agora"}
            </span>
            {' '}
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--bl)" }} />
                {"Novos"}
              </span>
              <span className="num">
                {"12"}
              </span>
            </span>
            {' '}
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--or)" }} />
                {"Em recuperação"}
              </span>
              <span className="num">
                {"21"}
              </span>
            </span>
            {' '}
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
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
      <section style={{ position: "relative", flex: "1 1 420px", maxWidth: "560px", minWidth: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "var(--s6)", boxSizing: "border-box" }}>
        {' '}
        <div style={{ width: "100%", maxWidth: "400px", display: "flex", flexDirection: "column", gap: "var(--s6)" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Entrar"}
            </h2>
            {' '}
            <p style={{ margin: "0", fontSize: "var(--t4)", color: "var(--mu)" }}>
              {"Bem-vindo de volta. Sua IA não parou de atender."}
            </p>
            {' '}
          </div>
          {' '}
          <form onSubmit={v.onSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--s4)", margin: "0" }}>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"E-mail"}
              <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" required {...v.f('email')} style={{ height: "50px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <span style={{ display: "flex", justifyContent: "space-between" }}>
                {"Senha"}
                <a href="#/login" onClick={v.forgot} style={{ textDecoration: "none", fontWeight: "var(--w3)" }}>
                  {"Esqueci a senha"}
                </a>
              </span>
              <input className="fld" type="password" placeholder="•••••••••••" autoComplete="current-password" required {...v.f('password')} style={{ height: "50px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", alignItems: "center", gap: "var(--s3)", fontSize: "var(--t3)", fontWeight: "var(--w1)", color: "var(--mu)" }}>
              <input type="checkbox" defaultChecked style={{ width: "18px", height: "18px", margin: "0", accentColor: "#2BD97C" }} />
              {"Manter conectado neste computador"}
            </label>
            {' '}
            {v.error ? <p role="alert" style={{ margin: 0, color: "var(--rd)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>{v.error}</p> : null}
            <button type="submit" disabled={v.busy} className="btn pri" style={{ height: "52px", fontSize: "var(--t4)" }}>
              {v.busy ? "Entrando…" : "Entrar"}
            </button>
            {' '}
          </form>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", color: "var(--mu)", fontSize: "var(--t2)", fontWeight: "var(--w2)" }}>
            <span style={{ flex: "1", height: "1px", background: "var(--line)" }} />
            {"ou"}
            <span style={{ flex: "1", height: "1px", background: "var(--line)" }} />
          </div>
          {' '}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s3)" }}>
            {' '}
            <button type="button" onClick={v.emailLink} className="btn" style={{ height: "48px" }}>
              {"Link por e-mail"}
            </button>
            {' '}
            <button type="button" onClick={v.whatsapp} className="btn" style={{ height: "48px" }}>
              {"Código no WhatsApp"}
            </button>
            {' '}
          </div>
          {' '}
          <p style={{ margin: "0", textAlign: "center", fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
            {"Ainda não tem conta? "}
            <a href="#/cadastro" style={{ fontWeight: "var(--w3)", textDecoration: "none" }}>
              {"Criar conta"}
            </a>
          </p>
          {' '}
          <p style={{ margin: "0", textAlign: "center", fontSize: "var(--t2)", color: "var(--mu)" }}>
            {"Acesso da equipe Recuperafone: "}
            <a href="#/admin" style={{ fontWeight: "var(--w2)", textDecoration: "none" }}>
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
