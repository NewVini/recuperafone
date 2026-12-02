// GERADO por tools/dc2tsx.py a partir de design/Admin-Chips.dc.html — esqueleto fiel ao design.
import React from 'react';

export function AdminChipsView(v: any) {
  return (
    <div className={`rf s-Admin-Chips ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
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
          <span style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "16px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Recuperafone"}
            </span>
            <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--act)" }}>
              {"ADMIN"}
            </span>
          </span>
          {' '}
        </div>
        {' '}
        <nav className="nav" aria-label="Navegação do admin" style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          {' '}
          <a href="#/admin">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-4 3 3 5-6" />
            </svg>
            {"Visão geral"}
          </a>
          {' '}
          <a href="#/admin/lojas/t_aurora">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 9l1.5-5h15L21 9" />
              <path d="M4 9v11h16V9" />
              <path d="M9 20v-6h6v6" />
            </svg>
            {"Lojas"}
          </a>
          {' '}
          <a href="#/admin/faturas">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 2h9l5 5v15H6z" />
              <path d="M14 2v6h6" />
              <path d="M9 13h6M9 17h6" />
            </svg>
            {"Faturas"}
            <span className="num" style={{ marginLeft: "auto", fontSize: "11px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--rds)", color: "var(--rd)" }}>
              {"4"}
            </span>
          </a>
          {' '}
          <a href="#/admin/chips" className="on" aria-current="page">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="2" width="12" height="20" rx="3" />
              <path d="M11 18h2" />
            </svg>
            {"Chips e instâncias"}
            <span className="num" style={{ marginLeft: "auto", fontSize: "11px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--ors)", color: "var(--or)" }}>
              {"7"}
            </span>
          </a>
          {' '}
          <a href="Admin.dc.html#ia">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z" />
            </svg>
            {"Uso de IA"}
          </a>
          {' '}
          <a href="Admin.dc.html#logs">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h10" />
            </svg>
            {"Logs e auditoria"}
          </a>
          {' '}
        </nav>
        {' '}
      </aside>
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "20px" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Conexões de WhatsApp de todas as lojas"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Chips e instâncias"}
            </h1>
          </div>
          {' '}
          <button className="btn">
            {"Avisar todas as lojas desconectadas"}
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Conectados"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800", color: "var(--act)" }}>
              {v.okCount}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Desconectados"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800", color: "var(--or)" }}>
              {v.offCount}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Mensagens por minuto"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"1.240"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Disponibilidade (30 d)"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"99,4%"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "800" }}>
              {"srv-wa-01"}
              <span className="num" style={{ color: "var(--mu)", fontSize: "12px" }}>
                {"61 instâncias"}
              </span>
            </span>
            <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "58%", background: "var(--ac)" }} />
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              {"CPU 58%"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "800" }}>
              {"srv-wa-02"}
              <span className="num" style={{ color: "var(--mu)", fontSize: "12px" }}>
                {"60 instâncias"}
              </span>
            </span>
            <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "64%", background: "var(--ac)" }} />
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              {"CPU 64%"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "800" }}>
              {"srv-wa-03"}
              <span className="num" style={{ color: "var(--mu)", fontSize: "12px" }}>
                {"59 instâncias"}
              </span>
            </span>
            <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "87%", background: "var(--or)" }} />
            </span>
            <span style={{ fontSize: "12px", color: "var(--or)", fontWeight: "800" }}>
              {"CPU 87% · rebalancear"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "800" }}>
              {"srv-wa-04"}
              <span className="num" style={{ color: "var(--mu)", fontSize: "12px" }}>
                {"58 instâncias"}
              </span>
            </span>
            <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "41%", background: "var(--ac)" }} />
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              {"CPU 41%"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px", padding: "0 12px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Instâncias"}
            </h2>
            {' '}
            <div role="tablist" aria-label="Filtro" style={{ display: "flex", gap: "6px" }}>
              {' '}
              {(v.filters as any[]).map((f: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "34px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "12px", fontWeight: "800", background: f.bg, color: f.fg }}>
                    {f.label}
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
            <table>
              <thead>
                <tr>
                  <th>
                    {"Loja"}
                  </th>
                  <th>
                    {"Número"}
                  </th>
                  <th>
                    {"Servidor"}
                  </th>
                  <th>
                    {"Status"}
                  </th>
                  <th>
                    {"Desde"}
                  </th>
                  <th>
                    {"Msgs hoje"}
                  </th>
                  <th>
                    <span className="sr">
                      {"Ações"}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(v.rows as any[]).map((r: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <tr>
                      <td style={{ fontWeight: "800" }}>
                        {r.loja}
                      </td>
                      <td className="num">
                        {r.num}
                      </td>
                      <td className="num" style={{ color: "var(--mu)" }}>
                        {r.srv}
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "800", color: r.c }}>
                          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: r.c }} />
                          {r.st}
                        </span>
                      </td>
                      <td>
                        {r.since}
                      </td>
                      <td className="num">
                        {r.msgs}
                      </td>
                      <td>
                        {r.off ? (
                          <>
                            <span style={{ display: "flex", gap: "6px" }}>
                              <button onClick={r.fix} className="btn pri" style={{ height: "32px", padding: "0 12px", fontSize: "12px" }}>
                                {"Reconectar"}
                              </button>
                              <button className="btn" style={{ height: "32px", padding: "0 12px", fontSize: "12px" }}>
                                {"Avisar loja"}
                              </button>
                            </span>
                          </>
                        ) : null}
                      </td>
                    </tr>
                    {' '}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
    </div>
  );
}
