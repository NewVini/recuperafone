// View derivada (tools/dc2tsx.py) de design/Web-Cadastro.dc.html — esqueleto fiel ao design.
import React from 'react';
import { BrandLogo } from '../components/Brand';
import { Select } from '../components/ui/Select';

export function WebCadastroView(v: any) {
  return (
    <div className={`rf s-Web-Cadastro ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "stretch" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", bottom: "-200px", background: "var(--glow2)" }} />
      {' '}
      <section className="g" style={{ position: "relative", flex: "1 1 460px", minWidth: "0", borderRadius: "28px", padding: "var(--s8)", display: "flex", flexDirection: "column", gap: "var(--s7)", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <a href="#/login" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", textDecoration: "none", color: "var(--tx)" }}>
          {' '}
          <BrandLogo height={64} />
          {' '}
        </a>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s3)", maxWidth: "520px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "44px", lineHeight: "50px", fontWeight: "var(--w3)", letterSpacing: "-.03em" }}>
            {"Em 5 minutos a IA está atendendo no seu número."}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t5)", lineHeight: "26px", color: "var(--mu)" }}>
            {"Você só paga pelos leads que conversarem com a loja no mês."}
          </p>
          {' '}
        </div>
        {' '}
        <ol style={{ margin: "0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
          {' '}
          <li style={{ display: "flex", gap: "var(--s4)", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "var(--r1)", background: "var(--ac)", color: "var(--onac)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"1"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Crie sua conta"}
              </span>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)" }}>
                {"Dados da loja e de acesso"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "var(--s4)", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "var(--r1)", background: "var(--line)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"2"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Escolha o plano por leads"}
              </span>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)" }}>
                {"Start, Crescimento ou Escala"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "var(--s4)", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "var(--r1)", background: "var(--line)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"3"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Conecte o chip"}
              </span>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)" }}>
                {"Leitura do QR code, como no WhatsApp Web"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "var(--s4)", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "var(--r1)", background: "var(--line)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"4"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Ensine a IA"}
              </span>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)" }}>
                {"Tom de voz, regras e políticas da loja"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "var(--s4)", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "var(--r1)", background: "var(--line)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"5"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Traga o estoque"}
              </span>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)" }}>
                {"Planilha CSV ou cadastro manual"}
              </span>
            </span>
          </li>
          {' '}
        </ol>
        {' '}
      </section>
      {' '}
      <section style={{ position: "relative", flex: "1 1 440px", maxWidth: "600px", minWidth: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "var(--s6)", boxSizing: "border-box" }}>
        {' '}
        <div style={{ width: "100%", maxWidth: "460px", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
              {"ETAPA 1 DE 5"}
            </span>
            <h2 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Crie sua conta"}
            </h2>
          </div>
          {' '}
          <form onSubmit={v.onSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--s4)", margin: "0" }}>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s3)" }}>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                {"Seu nome"}
                <input className="fld" placeholder="Como devemos te chamar" autoComplete="name" required {...v.f('ownerName')} style={{ height: "48px" }} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                {"Nome da loja"}
                <input className="fld" placeholder="Loja Aurora" required {...v.f('storeName')} style={{ height: "48px" }} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                {"WhatsApp"}
                <input className="fld" type="tel" placeholder="(85) 99999-0000" autoComplete="tel" required {...v.f('phone')} style={{ height: "48px" }} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                {"Segmento"}
                <Select className="fld" {...v.f('segment')} style={{ height: "48px" }}>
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
              {"E-mail"}
              <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" required {...v.f('email')} style={{ height: "48px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Senha"}
              <input className="fld" type="password" placeholder="Mínimo de 8 caracteres" autoComplete="new-password" required {...v.f('password')} style={{ height: "48px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", alignItems: "flex-start", gap: "var(--s3)", fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              <input type="checkbox" checked={v.terms} onChange={(e: any) => v.setTerms(e.target.checked)} style={{ width: "18px", height: "18px", margin: "0", accentColor: "#2BD97C", flex: "none" }} />
              {"Li e aceito os Termos de uso e a Política de privacidade (LGPD)."}
            </label>
            {' '}
            {v.error ? <p role="alert" style={{ margin: 0, color: "var(--rd)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>{v.error}</p> : null}
            <button type="submit" disabled={v.busy} className="btn pri" style={{ height: "52px", fontSize: "var(--t4)" }}>
              {v.busy ? "Criando conta…" : "Continuar"}
            </button>
            {' '}
          </form>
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
      </section>
      {' '}
    </div>
  );
}
