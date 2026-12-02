// GERADO por tools/dc2tsx.py a partir de design/Admin.dc.html — esqueleto fiel ao design.
import React from 'react';

export function AdminView(v: any) {
  return (
    <div className={`rf s-Admin ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", left: "500px", top: "-260px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "480px", height: "480px", left: "-200px", top: "600px", background: "var(--glow2)" }} />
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
          <a href="#/admin" className="on" aria-current="page">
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
          <a href="#planos">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20" />
            </svg>
            {"Planos e preços"}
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
          <a href="#/admin/chips">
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
          <a href="#ia">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z" />
            </svg>
            {"Uso de IA"}
          </a>
          {' '}
          <a href="#suporte">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7" />
              <path d="M12 17v.01" />
            </svg>
            {"Suporte"}
          </a>
          {' '}
          <a href="#logs">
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
              {"Novembro de 2026"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Visão geral da plataforma"}
            </h1>
          </div>
          {' '}
          <label className="g" style={{ display: "flex", alignItems: "center", gap: "10px", height: "44px", padding: "0 14px", borderRadius: "14px", color: "var(--mu)", minWidth: "280px", boxSizing: "border-box" }}>
            {' '}
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            {' '}
            <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {"Buscar loja"}
            </span>
            {' '}
            <input type="search" placeholder="Buscar loja, CNPJ ou telefone" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
            {' '}
          </label>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "14px" }}>
          {' '}
          <div style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px", background: "var(--ac)", color: "var(--onac)" }}>
            <span style={{ fontSize: "13px", fontWeight: "700" }}>
              {"MRR"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"R$ 48.620"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "800" }}>
              {"+8,4% no mês"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Lojas ativas"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"214"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {"+17"}
              </span>
              {" novas · 3 cancelaram"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Leads processados"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"186.430"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"71% da capacidade vendida"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Chips conectados"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"231 "}
              <span style={{ fontSize: "16px", color: "var(--mu)" }}>
                {"/ 238"}
              </span>
            </span>
            <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--or)" }}>
              {"7 desconectados"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Vendas recuperadas (todas as lojas)"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
              {"R$ 1,92 mi"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"9.104 vendas no mês"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", borderRadius: "18px", background: "var(--ors)", border: "1px solid var(--gb)" }}>
            <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: "var(--or)" }} />
            <span style={{ flex: "1", fontSize: "13px", fontWeight: "700" }}>
              {"7 chips desconectados há mais de 1h"}
            </span>
            <a href="#/admin/chips" style={{ fontSize: "13px", fontWeight: "800", color: "var(--or)", textDecoration: "none" }}>
              {"Ver"}
            </a>
          </div>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", borderRadius: "18px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
            <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: "var(--ac)" }} />
            <span style={{ flex: "1", fontSize: "13px", fontWeight: "700" }}>
              {"12 lojas acima de 90% dos leads: oferecer upgrade"}
            </span>
            <a href="#/admin/lojas/t_aurora" style={{ fontSize: "13px", fontWeight: "800", textDecoration: "none" }}>
              {"Ver"}
            </a>
          </div>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", borderRadius: "18px", background: "var(--rds)", border: "1px solid var(--gb)" }}>
            <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: "var(--rd)" }} />
            <span style={{ flex: "1", fontSize: "13px", fontWeight: "700" }}>
              {"4 faturas vencidas · R$ 1.235"}
            </span>
            <a href="#/admin/faturas" style={{ fontSize: "13px", fontWeight: "800", color: "var(--rd)", textDecoration: "none" }}>
              {"Ver"}
            </a>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "20px 8px 8px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px", padding: "0 12px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Lojas"}
            </h2>
            {' '}
            <div role="tablist" aria-label="Filtro de lojas" style={{ display: "flex", gap: "6px" }}>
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
            {' '}
            <table>
              <thead>
                <tr>
                  <th>
                    {"Loja"}
                  </th>
                  <th>
                    {"Plano"}
                  </th>
                  <th>
                    {"Leads usados"}
                  </th>
                  <th>
                    {"Vendas recuperadas"}
                  </th>
                  <th>
                    {"Chip"}
                  </th>
                  <th>
                    {"Pagamento"}
                  </th>
                  <th>
                    {"MRR"}
                  </th>
                  <th>
                    <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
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
                      <td>
                        <span style={{ display: "flex", flexDirection: "column" }}>
                          <span style={{ fontWeight: "800" }}>
                            {r.loja}
                          </span>
                          <span style={{ fontSize: "12px", color: "var(--mu)" }}>
                            {r.cidade}
                          </span>
                        </span>
                      </td>
                      <td>
                        {r.plano}
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ width: "90px", height: "6px", borderRadius: "6px", background: "var(--line)" }}>
                            <span style={{ display: "block", height: "6px", borderRadius: "6px", width: r.pct, background: r.barC }} />
                          </span>
                          <span className="num" style={{ fontSize: "13px", fontWeight: "700" }}>
                            {r.leads}
                          </span>
                        </span>
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {r.vendas}
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: "700", color: r.chipC }}>
                          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: r.chipC }} />
                          {r.chip}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: "12px", fontWeight: "800", padding: "3px 8px", borderRadius: "999px", background: r.payBg, color: r.payC }}>
                          {r.pay}
                        </span>
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {r.mrr}
                      </td>
                      <td>
                        <a href="#/admin/lojas/t_aurora" style={{ display: "inline-flex", alignItems: "center", height: "32px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "12px", fontWeight: "800", textDecoration: "none" }}>
                          {"Abrir"}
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
        </section>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "24px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Planos e preços"}
              </h2>
              <button style={{ height: "36px", padding: "0 14px", borderRadius: "12px", border: "0", background: "var(--ac)", color: "var(--onac)", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}>
                {"Salvar alterações"}
              </button>
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 1fr 0.8fr", gap: "10px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              <span>
                {"Plano"}
              </span>
              <span>
                {"Leads/mês"}
              </span>
              <span>
                {"Preço/mês"}
              </span>
              <span>
                {"Lead extra"}
              </span>
              <span>
                {"Lojas"}
              </span>
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 1fr 0.8fr", gap: "10px", alignItems: "center" }}>
              <span style={{ fontWeight: "800" }}>
                {"Start"}
              </span>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Leads do Start"}
                </span>
                <input className="fld" defaultValue="300" />
              </label>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Preço do Start"}
                </span>
                <input className="fld" defaultValue="R$ 97" />
              </label>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Lead extra do Start"}
                </span>
                <input className="fld" defaultValue="R$ 0,40" />
              </label>
              <span className="num" style={{ fontWeight: "800" }}>
                {"92"}
              </span>
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 1fr 0.8fr", gap: "10px", alignItems: "center" }}>
              <span style={{ fontWeight: "800" }}>
                {"Crescimento"}
              </span>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Leads do Crescimento"}
                </span>
                <input className="fld" defaultValue="1.000" />
              </label>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Preço do Crescimento"}
                </span>
                <input className="fld" defaultValue="R$ 247" />
              </label>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Lead extra do Crescimento"}
                </span>
                <input className="fld" defaultValue="R$ 0,35" />
              </label>
              <span className="num" style={{ fontWeight: "800" }}>
                {"88"}
              </span>
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 1fr 0.8fr", gap: "10px", alignItems: "center" }}>
              <span style={{ fontWeight: "800" }}>
                {"Escala"}
              </span>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Leads do Escala"}
                </span>
                <input className="fld" defaultValue="3.000" />
              </label>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Preço do Escala"}
                </span>
                <input className="fld" defaultValue="R$ 597" />
              </label>
              <label>
                <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {"Lead extra do Escala"}
                </span>
                <input className="fld" defaultValue="R$ 0,30" />
              </label>
              <span className="num" style={{ fontWeight: "800" }}>
                {"30"}
              </span>
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "24px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Uso de IA no mês"}
            </h2>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Mensagens geradas"}
              </span>
              <span className="num">
                {"1,24 mi"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Custo estimado"}
              </span>
              <span className="num">
                {"R$ 6.180"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Margem bruta"}
              </span>
              <span className="num" style={{ color: "var(--act)" }}>
                {"87%"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Transferidas para humano"}
              </span>
              <span className="num">
                {"6,1%"}
              </span>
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
