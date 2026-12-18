// View derivada (tools/dc2tsx.py) de design/Cadastro.dc.html — esqueleto fiel ao design.
import React from 'react';
import { Select } from '../components/ui/Select';

export function CadastroView(v: any) {
  return (
    <div className={`rf s-Cadastro ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-160px", top: "560px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s6) 110px", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px" }}>
          {' '}
          <a href="#/login" aria-label="Voltar para entrar" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "var(--s1)" }} aria-label="Etapa 1 de 5">
            {' '}
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 1 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", lineHeight: "32px", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Crie sua conta"}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t3)", lineHeight: "20px", color: "var(--mu)" }}>
            {"Leva 5 minutos para deixar a IA atendendo no seu WhatsApp."}
          </p>
          {' '}
        </div>
        {' '}
        <form id="cadastro-form" onSubmit={v.onSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--s3)", margin: "0" }}>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"Seu nome"}
            <input className="fld" type="text" placeholder="Como devemos te chamar" autoComplete="name" required {...v.f('ownerName')} />
          </label>
          {' '}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s3)" }}>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Nome da loja"}
              <input className="fld" type="text" placeholder="Loja Aurora" required {...v.f('storeName')} />
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Segmento"}
              <Select className="fld" {...v.f('segment')}>
                <option>
                  {"Moda e calçados"}
                </option>
                <option>
                  {"Beleza"}
                </option>
                <option>
                  {"Casa"}
                </option>
                <option>
                  {"Pet"}
                </option>
                <option>
                  {"Outro"}
                </option>
              </Select>
            </label>
            {' '}
          </div>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"WhatsApp para contato"}
            <input className="fld" type="tel" placeholder="(85) 99999-0000" autoComplete="tel" required {...v.f('phone')} />
          </label>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"E-mail"}
            <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" required {...v.f('email')} />
          </label>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"Senha"}
            <input className="fld" type="password" placeholder="Mínimo de 8 caracteres" autoComplete="new-password" required {...v.f('password')} />
          </label>
          {' '}
          <label style={{ display: "flex", alignItems: "flex-start", gap: "var(--s3)", fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)", fontWeight: "var(--w1)", paddingTop: "var(--s1)" }}>
            <input type="checkbox" checked={v.terms} onChange={(e: any) => v.setTerms(e.target.checked)} style={{ width: "20px", height: "20px", margin: "0", accentColor: "#2BD97C", flex: "none" }} />
            {"Li e aceito os Termos de uso e a Política de privacidade (LGPD)."}
          </label>
          {' '}
          {v.error ? <p role="alert" style={{ margin: 0, color: "var(--rd)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>{v.error}</p> : null}
        </form>
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
        {' '}
        <button type="submit" form="cadastro-form" disabled={v.busy} style={{ border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", padding: "0", height: "54px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {v.busy ? "Criando conta…" : "Continuar"}
        </button>
        {' '}
        <p style={{ margin: "0", textAlign: "center", fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
          {"Já tem conta? "}
          <a href="#/login" style={{ fontWeight: "var(--w3)", textDecoration: "none" }}>
            {"Entrar"}
          </a>
        </p>
        {' '}
      </div>
      {' '}
    </div>
  );
}
