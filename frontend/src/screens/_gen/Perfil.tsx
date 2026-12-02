// GERADO por tools/dc2tsx.py a partir de design/Perfil.dc.html — esqueleto fiel ao design.
import React from 'react';

export function PerfilView(v: any) {
  return (
    <div className={`rf s-Perfil ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box", transition: "background .3s" }}>
      {' '}
      <div className="glow" style={{ width: "340px", height: "340px", left: "30px", top: "-160px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "280px", height: "280px", left: "220px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", height: "44px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "24px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Meu perfil"}
          </h1>
          {' '}
        </header>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "18px", display: "flex", alignItems: "center", gap: "14px" }}>
          {' '}
          <span style={{ flex: "none", width: "60px", height: "60px", borderRadius: "20px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "20px" }}>
            {"LA"}
          </span>
          {' '}
          <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
            {' '}
            <span style={{ fontWeight: "800", fontSize: "18px" }}>
              {"Larissa Andrade"}
            </span>
            {' '}
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Proprietária · Loja Aurora"}
            </span>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"larissa@lojaaurora.com.br"}
            </span>
            {' '}
          </span>
          {' '}
          <button aria-label="Editar perfil" style={{ flex: "none", width: "44px", height: "44px", borderRadius: "14px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
          </button>
          {' '}
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "14px", fontWeight: "800" }}>
            {"Aparência"}
          </h2>
          {' '}
          <div role="radiogroup" aria-label="Tema" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
            {' '}
            {(v.temas as any[]).map((t: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "44px", borderRadius: "14px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "14px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", background: t.bg, color: t.fg }}>
                  <span style={{ width: "16px", height: "16px", borderRadius: "50%", border: "1px solid var(--gb)", background: t.sw }} />
                  {t.label}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <nav className="g" aria-label="Conta" style={{ borderRadius: "22px", padding: "4px 16px", display: "flex", flexDirection: "column" }}>
          {' '}
          <a href="#/assinatura" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Assinatura e pagamento"}
              </span>
              <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"Crescimento · 742 de 1.000 leads"}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "800" }} aria-hidden="true">
              {"›"}
            </span>
          </a>
          {' '}
          <a href="#/config" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Dados da empresa"}
              </span>
              <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"CNPJ, endereço, horário"}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "800" }} aria-hidden="true">
              {"›"}
            </span>
          </a>
          {' '}
          <a href="#/perfil" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Equipe e segurança"}
              </span>
              <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"3 atendentes · verificação em 2 etapas"}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "800" }} aria-hidden="true">
              {"›"}
            </span>
          </a>
          {' '}
        </nav>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "6px 16px", display: "flex", flexDirection: "column" }}>
          {' '}
          {(v.notifs as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", height: "52px", borderBottom: "1px solid var(--line)" }}>
                {' '}
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {s.label}
                </span>
                {' '}
                <button role="switch" aria-checked={s.aria} aria-label={s.label} onClick={s.toggle} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "13px", border: "0", cursor: "pointer", padding: "0", background: s.swBg }}>
                  <span style={{ position: "absolute", top: "3px", left: s.knob, width: "20px", height: "20px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
                {' '}
              </div>
              {' '}
            </React.Fragment>
          ))}
          {' '}
          <a href="#/login" style={{ display: "flex", alignItems: "center", height: "48px", color: "var(--rd)", fontSize: "14px", fontWeight: "800", textDecoration: "none" }}>
            {"Sair da conta"}
          </a>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <nav className="g" aria-label="Navegação principal" style={{ position: "absolute", left: "12px", right: "12px", bottom: "20px", height: "68px", borderRadius: "24px", display: "flex", alignItems: "center", padding: "0 6px", boxSizing: "border-box" }}>
        {' '}
        <a href="#/painel" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-4 3 3 5-6" />
            </svg>
          </span>
          {"Painel"}
        </a>
        {' '}
        <a href="#/conversas" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
          </span>
          {"Conversas"}
        </a>
        {' '}
        <a href="#/estoque" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 8l-9-5-9 5 9 5 9-5z" />
              <path d="M3 8v8l9 5 9-5V8" />
              <path d="M12 13v8" />
            </svg>
          </span>
          {"Estoque"}
        </a>
        {' '}
        <a href="#/config" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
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
        <a href="#/perfil" aria-current="page" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--act)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px", background: "var(--acs)" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          {"Perfil"}
        </a>
        {' '}
      </nav>
      {' '}
    </div>
  );
}
