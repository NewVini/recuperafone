// GERADO por tools/dc2tsx.py a partir de design/Web-Perfil.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebPerfilView(v: any) {
  return (
    <div className={`rf s-Web-Perfil ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", left: "-160px", top: "-200px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <aside className="g" style={{ position: "relative", flex: "1 1 220px", maxWidth: "260px", borderRadius: "24px", padding: "20px 14px", display: "flex", flexDirection: "column", gap: "20px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "0 6px" }}>
          {' '}
          <span style={{ width: "38px", height: "38px", borderRadius: "12px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-3-6.2" />
              <path d="M20 4v5h-5" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </span>
          {' '}
          <span style={{ fontSize: "17px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Recuperafone"}
          </span>
          {' '}
        </div>
        {' '}
        <nav className="nav" aria-label="Navegação principal" style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          {' '}
          <a href="#/painel">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-4 3 3 5-6" />
            </svg>
            {"Painel"}
          </a>
          {' '}
          <a href="#/conversas">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
            {"Conversas"}
            <span className="num" style={{ marginLeft: "auto", fontSize: "11px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--ac)", color: "var(--onac)" }}>
              {"48"}
            </span>
          </a>
          {' '}
          <a href="#/clientes">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="8" r="4" />
              <path d="M2 21a7 7 0 0 1 14 0" />
              <path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" />
            </svg>
            {"Clientes"}
          </a>
          {' '}
          <a href="#/estoque">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 8l-9-5-9 5 9 5 9-5z" />
              <path d="M3 8v8l9 5 9-5V8" />
              <path d="M12 13v8" />
            </svg>
            {"Estoque"}
          </a>
          {' '}
          <a href="#/filas">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" />
            </svg>
            {"Filas e regras"}
          </a>
          {' '}
          <a href="#/config">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="17" cy="18" r="2" />
            </svg>
            {"Configuração"}
          </a>
          {' '}
          <a href="#/assinatura">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20" />
            </svg>
            {"Assinatura"}
          </a>
          {' '}
          <a href="#/perfil" className="on" aria-current="page">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
            {"Meu perfil"}
          </a>
          {' '}
        </nav>
        {' '}
        <div style={{ padding: "14px", borderRadius: "16px", background: "var(--line)", display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "700" }}>
            <span style={{ color: "var(--mu)" }}>
              {"Leads do mês"}
            </span>
            <span className="num">
              {"742 / 1.000"}
            </span>
          </span>
          {' '}
          <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
            <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "74%", background: "var(--ac)" }} />
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--act)" }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--ac)" }} />
            {"Chip conectado"}
          </span>
          {' '}
        </div>
        {' '}
      </aside>
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "20px" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Seus dados, aparência, equipe e segurança"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Meu perfil"}
            </h1>
          </div>
          {' '}
          <a href="#/login" className="btn" style={{ color: "var(--rd)" }}>
            {"Sair da conta"}
          </a>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "16px" }}>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              {' '}
              <span style={{ width: "72px", height: "72px", borderRadius: "22px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "24px" }}>
                {"LA"}
              </span>
              {' '}
              <span style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "20px", fontWeight: "800" }}>
                  {"Larissa Andrade"}
                </span>
                <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
                  {"Proprietária · Loja Aurora"}
                </span>
              </span>
              {' '}
              <button className="btn" style={{ marginLeft: "auto" }}>
                {"Trocar foto"}
              </button>
              {' '}
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                {"Nome"}
                <input className="fld" defaultValue="Larissa Andrade" />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                {"E-mail"}
                <input className="fld" type="email" defaultValue="larissa@lojaaurora.com.br" />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                {"WhatsApp pessoal"}
                <input className="fld" defaultValue="(85) 98700-1122" />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                {"CNPJ da loja"}
                <input className="fld" defaultValue="12.345.678/0001-90" />
              </label>
              {' '}
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Aparência"}
            </h2>
            {' '}
            <div role="radiogroup" aria-label="Tema" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
              {' '}
              {(v.temas as any[]).map((t: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "10px", borderRadius: "16px", border: `2px solid ${t.border}`, background: "var(--glass2)", color: "var(--tx)", cursor: "pointer", fontSize: "13px", fontWeight: "800" }}>
                    <span style={{ height: "56px", borderRadius: "10px", background: t.sw, display: "flex", alignItems: "flex-end", padding: "8px", boxSizing: "border-box" }}>
                      <span style={{ width: "40%", height: "8px", borderRadius: "4px", background: "#2BD97C" }} />
                    </span>
                    {t.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <h2 style={{ margin: "4px 0 0", fontSize: "16px", fontWeight: "800" }}>
              {"Segurança"}
            </h2>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {"Verificação em 2 etapas"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--act)", fontWeight: "700" }}>
                  {"Ativa por WhatsApp"}
                </span>
              </span>
              <button className="btn" style={{ height: "34px" }}>
                {"Gerenciar"}
              </button>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Senha"}
              </span>
              <button className="btn" style={{ height: "34px" }}>
                {"Alterar"}
              </button>
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 12px" }}>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Equipe"}
              </h2>
              <button className="btn pri" style={{ height: "36px" }}>
                {"Convidar atendente"}
              </button>
            </div>
            {' '}
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>
                      {"Pessoa"}
                    </th>
                    <th>
                      {"Função"}
                    </th>
                    <th>
                      {"Conversas no mês"}
                    </th>
                    <th>
                      {"Vendas"}
                    </th>
                    <th>
                      {"Status"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: "800" }}>
                      {"Larissa Andrade"}
                    </td>
                    <td>
                      {"Proprietária"}
                    </td>
                    <td className="num">
                      {"38"}
                    </td>
                    <td className="num">
                      {"12"}
                    </td>
                    <td>
                      <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                        {"Online"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: "800" }}>
                      {"Bia Castro"}
                    </td>
                    <td>
                      {"Atendente"}
                    </td>
                    <td className="num">
                      {"121"}
                    </td>
                    <td className="num">
                      {"29"}
                    </td>
                    <td>
                      <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                        {"Online"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: "800" }}>
                      {"Tiago Nunes"}
                    </td>
                    <td>
                      {"Atendente"}
                    </td>
                    <td className="num">
                      {"64"}
                    </td>
                    <td className="num">
                      {"15"}
                    </td>
                    <td>
                      <span className="pill" style={{ background: "var(--line)", color: "var(--mu)" }}>
                        {"Ausente"}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "4px" }}>
            {' '}
            <h2 style={{ margin: "0 0 8px", fontSize: "16px", fontWeight: "800" }}>
              {"Notificações"}
            </h2>
            {' '}
            {(v.notifs as any[]).map((s: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "48px", borderTop: "1px solid var(--line)" }}>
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
          </section>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
    </div>
  );
}
