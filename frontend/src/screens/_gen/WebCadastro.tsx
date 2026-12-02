// GERADO por tools/dc2tsx.py a partir de design/Web-Cadastro.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebCadastroView(v: any) {
  return (
    <div className={`rf s-Web-Cadastro ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "stretch" }}>
      {' '}
      <div className="glow" style={{ width: "620px", height: "620px", left: "-200px", top: "-240px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", bottom: "-200px", background: "var(--glow2)" }} />
      {' '}
      <section className="g" style={{ position: "relative", flex: "1 1 460px", minWidth: "0", borderRadius: "28px", padding: "40px", display: "flex", flexDirection: "column", gap: "32px", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <a href="#/login" style={{ display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", color: "var(--tx)" }}>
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
        </a>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "520px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "44px", lineHeight: "50px", fontWeight: "800", letterSpacing: "-.03em" }}>
            {"Em 5 minutos a IA está atendendo no seu número."}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "17px", lineHeight: "26px", color: "var(--mu)" }}>
            {"Você só paga pelos leads que conversarem com a loja no mês."}
          </p>
          {' '}
        </div>
        {' '}
        <ol style={{ margin: "0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "14px" }}>
          {' '}
          <li style={{ display: "flex", gap: "14px", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "12px", background: "var(--ac)", color: "var(--onac)", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"1"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", fontWeight: "800" }}>
                {"Crie sua conta"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--mu)" }}>
                {"Dados da loja e de acesso"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "14px", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "12px", background: "var(--line)", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"2"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", fontWeight: "800" }}>
                {"Escolha o plano por leads"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--mu)" }}>
                {"Start, Crescimento ou Escala"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "14px", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "12px", background: "var(--line)", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"3"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", fontWeight: "800" }}>
                {"Conecte o chip"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--mu)" }}>
                {"Leitura do QR code, como no WhatsApp Web"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "14px", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "12px", background: "var(--line)", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"4"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", fontWeight: "800" }}>
                {"Ensine a IA"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--mu)" }}>
                {"Tom de voz, regras e políticas da loja"}
              </span>
            </span>
          </li>
          {' '}
          <li style={{ display: "flex", gap: "14px", alignItems: "center" }}>
            <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "12px", background: "var(--line)", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"5"}
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "15px", fontWeight: "800" }}>
                {"Traga o estoque"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--mu)" }}>
                {"Planilha CSV ou cadastro manual"}
              </span>
            </span>
          </li>
          {' '}
        </ol>
        {' '}
      </section>
      {' '}
      <section style={{ position: "relative", flex: "1 1 440px", maxWidth: "600px", minWidth: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ width: "100%", maxWidth: "460px", display: "flex", flexDirection: "column", gap: "20px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", letterSpacing: ".06em" }}>
              {"ETAPA 1 DE 5"}
            </span>
            <h2 style={{ margin: "0", fontSize: "30px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Crie sua conta"}
            </h2>
          </div>
          {' '}
          <form style={{ display: "flex", flexDirection: "column", gap: "14px", margin: "0" }}>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                {"Seu nome"}
                <input className="fld" placeholder="Como devemos te chamar" autoComplete="name" style={{ height: "48px" }} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                {"Nome da loja"}
                <input className="fld" placeholder="Loja Aurora" style={{ height: "48px" }} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                {"WhatsApp"}
                <input className="fld" type="tel" placeholder="(85) 99999-0000" autoComplete="tel" style={{ height: "48px" }} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                {"Segmento"}
                <select className="fld" style={{ height: "48px" }}>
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
                </select>
              </label>
              {' '}
            </div>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
              {"E-mail"}
              <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" style={{ height: "48px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
              {"Senha"}
              <input className="fld" type="password" placeholder="Mínimo de 8 caracteres" autoComplete="new-password" style={{ height: "48px" }} />
            </label>
            {' '}
            <label style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "13px", lineHeight: "19px", color: "var(--mu)", fontWeight: "600" }}>
              <input type="checkbox" defaultChecked style={{ width: "18px", height: "18px", margin: "0", accentColor: "#2BD97C", flex: "none" }} />
              {"Li e aceito os Termos de uso e a Política de privacidade (LGPD)."}
            </label>
            {' '}
            <a href="#/onboarding/plano" className="btn pri" style={{ height: "52px", fontSize: "16px" }}>
              {"Continuar"}
            </a>
            {' '}
          </form>
          {' '}
          <p style={{ margin: "0", textAlign: "center", fontSize: "14px", color: "var(--mu)", fontWeight: "600" }}>
            {"Já tem conta? "}
            <a href="#/login" style={{ fontWeight: "800", textDecoration: "none" }}>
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
