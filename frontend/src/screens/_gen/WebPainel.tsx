// GERADO por tools/dc2tsx.py a partir de design/Web-Painel.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebPainelView(v: any) {
  return (
    <div className={`rf s-Web-Painel ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", left: "-160px", top: "-200px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "420px", background: "var(--glow2)" }} />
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
          <a href="#/painel" className="on" aria-current="page">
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
              {"Olá, Larissa · Loja Aurora"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Relatório de recuperação"}
            </h1>
          </div>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            {' '}
            <div className="g" role="group" aria-label="Período" style={{ display: "flex", padding: "4px", borderRadius: "14px", gap: "2px" }}>
              {' '}
              {(v.periods as any[]).map((p: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button onClick={p.pick} aria-pressed={p.on} style={{ border: "0", cursor: "pointer", height: "36px", padding: "0 14px", borderRadius: "10px", fontSize: "13px", fontWeight: "700", background: p.bg, color: p.fg }}>
                    {p.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <button className="g" style={{ height: "44px", padding: "0 16px", borderRadius: "14px", color: "var(--tx)", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}>
              {"Exportar"}
            </button>
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Mensagens recebidas"}
            </span>
            <span className="num" style={{ fontSize: "32px", fontWeight: "800" }}>
              {"2.318"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {"+14%"}
              </span>
              {" vs 7 dias anteriores"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Conversas recuperadas"}
            </span>
            <span className="num" style={{ fontSize: "32px", fontWeight: "800" }}>
              {"412"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {"+9%"}
              </span>
              {" · 18% das conversas"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Vendas recuperadas"}
            </span>
            <span className="num" style={{ fontSize: "32px", fontWeight: "800", color: "var(--act)" }}>
              {"87"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {"+23%"}
              </span>
              {" · 21% das recuperadas"}
            </span>
          </div>
          {' '}
          <div style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px", background: "var(--ac)", color: "var(--onac)" }}>
            <span style={{ fontSize: "13px", fontWeight: "700" }}>
              {"Receita recuperada"}
            </span>
            <span className="num" style={{ fontSize: "32px", fontWeight: "800" }}>
              {"R$ 18.420"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "800" }}>
              {"Ticket médio R$ 211,72"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 480px", minWidth: "0", borderRadius: "24px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "10px", alignItems: "center" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Mensagens e recuperações por dia"}
              </h2>
              {' '}
              <span style={{ display: "flex", gap: "14px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "var(--bar)" }} />
                  {"Recebidas"}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "var(--ac)" }} />
                  {"Recuperadas"}
                </span>
              </span>
              {' '}
            </div>
            {' '}
            <div role="img" aria-label="Gráfico de barras: mensagens recebidas e conversas recuperadas por dia; pico na sexta com 402 recebidas e 79 recuperadas" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "12px", height: "240px", alignItems: "end", borderBottom: "1px solid var(--line)" }}>
              {' '}
              {(v.days as any[]).map((d: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: "4px", height: "100%" }}>
                    {' '}
                    <div style={{ width: "38%", maxWidth: "26px", height: d.h1, borderRadius: "6px 6px 2px 2px", background: "var(--bar)" }} />
                    {' '}
                    <div style={{ width: "38%", maxWidth: "26px", height: d.h2, borderRadius: "6px 6px 2px 2px", background: "var(--ac)" }} />
                    {' '}
                  </div>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "12px", marginTop: "-8px" }}>
              {' '}
              {(v.days as any[]).map((d: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                    {d.label}
                    <span className="num" style={{ color: "var(--tx)", fontWeight: "800" }}>
                      {d.r}
                    </span>
                  </span>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "24px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Filas agora"}
              </h2>
              <a href="#/conversas" style={{ fontSize: "13px", fontWeight: "800", textDecoration: "none" }}>
                {"Abrir"}
              </a>
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--bl)" }} />
                  {"Clientes novos"}
                </span>
                <span className="num">
                  {"12"}
                </span>
              </span>
              <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
                <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "57%", background: "var(--bl)" }} />
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--or)" }} />
                  {"Em recuperação"}
                </span>
                <span className="num">
                  {"21"}
                </span>
              </span>
              <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
                <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "100%", background: "var(--or)" }} />
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--mu)" }} />
                  {"Antigos sem resposta"}
                </span>
                <span className="num">
                  {"9"}
                </span>
              </span>
              <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
                <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "43%", background: "var(--mu)" }} />
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
                  {"Recuperadas hoje"}
                </span>
                <span className="num">
                  {"6"}
                </span>
              </span>
              <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
                <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "29%", background: "var(--ac)" }} />
              </span>
            </div>
            {' '}
            <div style={{ marginTop: "auto", padding: "14px", borderRadius: "16px", background: "var(--line)", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
              {' '}
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "700" }}>
                  {"Respondidas pela IA"}
                </span>
                <span className="num" style={{ fontSize: "20px", fontWeight: "800" }}>
                  {"92%"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "700" }}>
                  {"1ª resposta"}
                </span>
                <span className="num" style={{ fontSize: "20px", fontWeight: "800" }}>
                  {"8 s"}
                </span>
              </span>
              {' '}
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "20px 8px 8px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 12px" }}>
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Vendas recuperadas recentes"}
            </h2>
            <a href="#/conversas" style={{ fontSize: "13px", fontWeight: "800", textDecoration: "none" }}>
              {"Ver todas"}
            </a>
          </div>
          {' '}
          <div style={{ overflowX: "auto" }}>
            {' '}
            <table>
              <thead>
                <tr>
                  <th>
                    {"Cliente"}
                  </th>
                  <th>
                    {"Produto"}
                  </th>
                  <th>
                    {"Valor"}
                  </th>
                  <th>
                    {"Veio da fila"}
                  </th>
                  <th>
                    {"Tempo até recuperar"}
                  </th>
                  <th>
                    {"Atendido por"}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontWeight: "800" }}>
                    {"Carla Mendes"}
                  </td>
                  <td>
                    {"Runner Pro 38 preto"}
                  </td>
                  <td className="num" style={{ fontWeight: "800" }}>
                    {"R$ 349,90"}
                  </td>
                  <td>
                    <span style={{ fontSize: "12px", fontWeight: "700", padding: "3px 8px", borderRadius: "999px", background: "var(--ors)", color: "var(--or)" }}>
                      {"Em recuperação"}
                    </span>
                  </td>
                  <td className="num">
                    {"1 dia"}
                  </td>
                  <td>
                    <span style={{ fontWeight: "800", color: "var(--act)" }}>
                      {"IA"}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: "800" }}>
                    {"Diego Alves"}
                  </td>
                  <td>
                    {"Trail X cinza 40"}
                  </td>
                  <td className="num" style={{ fontWeight: "800" }}>
                    {"R$ 429,90"}
                  </td>
                  <td>
                    <span style={{ fontSize: "12px", fontWeight: "700", padding: "3px 8px", borderRadius: "999px", background: "var(--ors)", color: "var(--or)" }}>
                      {"Em recuperação"}
                    </span>
                  </td>
                  <td className="num">
                    {"2 dias"}
                  </td>
                  <td>
                    <span style={{ fontWeight: "800", color: "var(--act)" }}>
                      {"IA"}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: "800" }}>
                    {"Fernanda Rocha"}
                  </td>
                  <td>
                    {"Kit meias (3 pares)"}
                  </td>
                  <td className="num" style={{ fontWeight: "800" }}>
                    {"R$ 129,90"}
                  </td>
                  <td>
                    <span style={{ fontSize: "12px", fontWeight: "700", padding: "3px 8px", borderRadius: "999px", background: "var(--line)", color: "var(--mu)" }}>
                      {"Antigo sem resposta"}
                    </span>
                  </td>
                  <td className="num">
                    {"36 dias"}
                  </td>
                  <td>
                    <span style={{ fontWeight: "800", color: "var(--act)" }}>
                      {"IA"}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: "800" }}>
                    {"Bruno Teixeira"}
                  </td>
                  <td>
                    {"Slide Comfort 41"}
                  </td>
                  <td className="num" style={{ fontWeight: "800" }}>
                    {"R$ 119,90"}
                  </td>
                  <td>
                    <span style={{ fontSize: "12px", fontWeight: "700", padding: "3px 8px", borderRadius: "999px", background: "var(--bls)", color: "var(--bl)" }}>
                      {"Novo"}
                    </span>
                  </td>
                  <td className="num">
                    {"5 h"}
                  </td>
                  <td>
                    {"Bia (atendente)"}
                  </td>
                </tr>
              </tbody>
            </table>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
    </div>
  );
}
