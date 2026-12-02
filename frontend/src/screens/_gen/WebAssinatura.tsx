// GERADO por tools/dc2tsx.py a partir de design/Web-Assinatura.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebAssinaturaView(v: any) {
  return (
    <div className={`rf s-Web-Assinatura ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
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
          <a href="#/assinatura" className="on" aria-current="page">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20" />
            </svg>
            {"Assinatura"}
          </a>
          {' '}
          <a href="#/perfil">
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
              {"Você paga pelo número de leads atendidos no mês"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Assinatura"}
            </h1>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <span style={{ fontSize: "14px", color: "var(--mu)", fontWeight: "700" }}>
                {"Uso de novembro · Plano Crescimento"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "700" }}>
                {"Renova em 01/12/2026"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
              <span className="num" style={{ fontSize: "44px", fontWeight: "800" }}>
                {"742"}
              </span>
              <span className="num" style={{ fontSize: "17px", color: "var(--mu)", fontWeight: "700" }}>
                {"de 1.000 leads"}
              </span>
            </div>
            {' '}
            <div style={{ height: "12px", borderRadius: "12px", background: "var(--line)", position: "relative" }}>
              <div style={{ height: "12px", borderRadius: "12px", width: "74%", background: "var(--ac)" }} />
              <div style={{ position: "absolute", left: "90%", top: "-4px", width: "2px", height: "20px", background: "var(--or)" }} />
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              <span>
                {"Previsão para o fim do mês: "}
                <span className="num" style={{ color: "var(--tx)" }}>
                  {"≈ 1.110 leads"}
                </span>
              </span>
              <span style={{ color: "var(--or)" }}>
                {"Aviso aos 90%"}
              </span>
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Se passar do limite"}
            </h2>
            {' '}
            <div role="radiogroup" aria-label="Política de excedente" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {' '}
              {(v.pols as any[]).map((p: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={p.on} onClick={p.pick} style={{ display: "flex", gap: "10px", alignItems: "flex-start", padding: "12px", borderRadius: "14px", border: `1px solid ${p.border}`, background: p.bg, color: "var(--tx)", textAlign: "left", cursor: "pointer" }}>
                    <span style={{ flex: "none", marginTop: "2px", width: "16px", height: "16px", borderRadius: "50%", border: `2px solid ${p.border}`, boxSizing: "border-box", background: p.dot }} />
                    <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "800" }}>
                        {p.t}
                      </span>
                      <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                        {p.d}
                      </span>
                    </span>
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
        <div role="radiogroup" aria-label="Planos" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          {' '}
          {(v.plans as any[]).map((p: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="radio" aria-checked={p.on} onClick={p.pick} className="g" style={{ borderRadius: "24px", padding: "20px", display: "flex", flexDirection: "column", gap: "10px", textAlign: "left", color: "var(--tx)", cursor: "pointer", outline: p.ring, outlineOffset: "-2px" }}>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                  <span style={{ fontSize: "17px", fontWeight: "800" }}>
                    {p.name}
                  </span>
                  {p.tag ? (
                    <>
                      <span className="pill" style={{ background: "var(--line)", color: "var(--mu)" }}>
                        {p.tag}
                      </span>
                    </>
                  ) : null}
                </span>
                {' '}
                <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
                  {p.price}
                  <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "700" }}>
                    {" "}{p.unit}
                  </span>
                </span>
                {' '}
                <span className="num" style={{ fontSize: "13px", fontWeight: "700" }}>
                  {p.leads}
                </span>
                {' '}
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600", lineHeight: "18px" }}>
                  {p.desc}
                </span>
                {' '}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Forma de pagamento"}
            </h2>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ width: "48px", height: "32px", borderRadius: "6px", background: "var(--line)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--mu)" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                </svg>
              </span>
              <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
                <span className="num" style={{ fontWeight: "800" }}>
                  {"Cartão •••• 4821"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"Vence 08/2029 · cobrança todo dia 1º"}
                </span>
              </span>
              <button className="btn">
                {"Trocar"}
              </button>
            </div>
            {' '}
            <button className="btn" style={{ alignSelf: "flex-start" }}>
              {"Pagar com pix ou boleto"}
            </button>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800", padding: "0 12px" }}>
              {"Faturas"}
            </h2>
            {' '}
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>
                      {"Mês"}
                    </th>
                    <th>
                      {"Plano"}
                    </th>
                    <th>
                      {"Leads"}
                    </th>
                    <th>
                      {"Excedente"}
                    </th>
                    <th>
                      {"Total"}
                    </th>
                    <th>
                      {"Status"}
                    </th>
                    <th>
                      <span className="sr">
                        {"Ações"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      {"Novembro/2026"}
                    </td>
                    <td>
                      {"Crescimento"}
                    </td>
                    <td className="num">
                      {"742 (parcial)"}
                    </td>
                    <td className="num">
                      {"—"}
                    </td>
                    <td className="num" style={{ fontWeight: "800" }}>
                      {"R$ 247,00"}
                    </td>
                    <td>
                      <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                        {"Paga"}
                      </span>
                    </td>
                    <td>
                      <button className="btn" style={{ height: "32px", fontSize: "12px" }}>
                        {"Nota fiscal"}
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      {"Outubro/2026"}
                    </td>
                    <td>
                      {"Crescimento"}
                    </td>
                    <td className="num">
                      {"1.046"}
                    </td>
                    <td className="num">
                      {"46 × R$ 0,35"}
                    </td>
                    <td className="num" style={{ fontWeight: "800" }}>
                      {"R$ 263,10"}
                    </td>
                    <td>
                      <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                        {"Paga"}
                      </span>
                    </td>
                    <td>
                      <button className="btn" style={{ height: "32px", fontSize: "12px" }}>
                        {"Nota fiscal"}
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      {"Setembro/2026"}
                    </td>
                    <td>
                      {"Start"}
                    </td>
                    <td className="num">
                      {"298"}
                    </td>
                    <td className="num">
                      {"—"}
                    </td>
                    <td className="num" style={{ fontWeight: "800" }}>
                      {"R$ 97,00"}
                    </td>
                    <td>
                      <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                        {"Paga"}
                      </span>
                    </td>
                    <td>
                      <button className="btn" style={{ height: "32px", fontSize: "12px" }}>
                        {"Nota fiscal"}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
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
