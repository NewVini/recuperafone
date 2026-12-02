// GERADO por tools/dc2tsx.py a partir de design/Web-Clientes.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebClientesView(v: any) {
  return (
    <div className={`rf s-Web-Clientes ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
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
          <a href="#/clientes" className="on" aria-current="page">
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
              {"Identificados automaticamente pelo número do WhatsApp"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Clientes"}
            </h1>
          </div>
          {' '}
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button className="btn">
              {"Importar contatos"}
            </button>
            <button className="btn">
              {"Exportar CSV"}
            </button>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Clientes na base"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"1.284"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Novos neste mês"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"742"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Recuperados no mês"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800", color: "var(--act)" }}>
              {"87"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Taxa de recompra"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"31%"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "14px" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", padding: "0 12px" }}>
            {' '}
            <label style={{ flex: "1 1 260px", display: "flex", alignItems: "center", gap: "10px", height: "42px", padding: "0 12px", borderRadius: "12px", background: "var(--line)", color: "var(--mu)" }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <span className="sr">
                {"Buscar cliente"}
              </span>
              <input type="search" defaultValue={v.q} onInput={v.onSearch} placeholder="Buscar por nome ou telefone" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
            </label>
            {' '}
            <div role="tablist" aria-label="Segmentos" style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {' '}
              {(v.segs as any[]).map((s: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="tab" aria-selected={s.on} onClick={s.pick} style={{ height: "36px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "12px", fontWeight: "800", background: s.bg, color: s.fg }}>
                    {s.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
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
                    {"Telefone"}
                  </th>
                  <th>
                    {"Chegou em"}
                  </th>
                  <th>
                    {"Última conversa"}
                  </th>
                  <th>
                    {"Situação"}
                  </th>
                  <th>
                    {"Pedidos"}
                  </th>
                  <th>
                    {"Total gasto"}
                  </th>
                  <th>
                    <span className="sr">
                      {"Ações"}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(v.rows as any[]).map((c: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <tr>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ width: "34px", height: "34px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "800", background: c.bg, color: c.fg }}>
                            {c.ini}
                          </span>
                          <a href="#/clientes/cus_carla" style={{ fontWeight: "800", color: "var(--tx)", textDecoration: "none" }}>
                            {c.name}
                          </a>
                        </span>
                      </td>
                      <td className="num" style={{ color: "var(--mu)" }}>
                        {c.tel}
                      </td>
                      <td className="num">
                        {c.first}
                      </td>
                      <td>
                        {c.last}
                      </td>
                      <td>
                        <span className="pill" style={{ background: c.bg, color: c.fg }}>
                          {c.tag}
                        </span>
                      </td>
                      <td className="num">
                        {c.orders}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {c.total}
                      </td>
                      <td>
                        <a href="#/conversas" className="btn" style={{ height: "32px", padding: "0 12px", fontSize: "12px" }}>
                          {"Abrir conversa"}
                        </a>
                      </td>
                    </tr>
                    {' '}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 12px 10px", fontSize: "13px", color: "var(--mu)", fontWeight: "700" }}>
            <span>
              {"Mostrando "}{v.count}{" de 1.284"}
            </span>
            <span style={{ display: "flex", gap: "6px" }}>
              <button className="btn" style={{ height: "34px" }}>
                {"Anterior"}
              </button>
              <button className="btn" style={{ height: "34px" }}>
                {"Próxima"}
              </button>
            </span>
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
    </div>
  );
}
