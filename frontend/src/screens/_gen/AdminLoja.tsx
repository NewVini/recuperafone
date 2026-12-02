// GERADO por tools/dc2tsx.py a partir de design/Admin-Loja.dc.html — esqueleto fiel ao design.
import React from 'react';

export function AdminLojaView(v: any) {
  return (
    <div className={`rf s-Admin-Loja ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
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
          <a href="#/admin/lojas/t_aurora" className="on" aria-current="page">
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
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {' '}
            <nav aria-label="Trilha" style={{ fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
              <a href="#/admin" style={{ textDecoration: "none" }}>
                {"Lojas"}
              </a>
              {" › Loja Aurora"}
            </nav>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
                {"Loja Aurora"}
              </h1>
              <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                {"Ativa"}
              </span>
            </div>
            {' '}
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Larissa Andrade · larissa@lojaaurora.com.br · CNPJ 12.345.678/0001-90 · Fortaleza, CE"}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button className="btn">
              {"Acessar como a loja"}
            </button>
            <button className="btn">
              {"Mudar plano"}
            </button>
            <button className="btn" style={{ color: "var(--rd)" }}>
              {"Suspender"}
            </button>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Plano"}
            </span>
            <span style={{ fontSize: "24px", fontWeight: "800" }}>
              {"Crescimento"}
            </span>
            <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              {"R$ 247/mês · desde 01/10"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Leads no mês"}
            </span>
            <span className="num" style={{ fontSize: "24px", fontWeight: "800" }}>
              {"742 / 1.000"}
            </span>
            <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "74%", background: "var(--ac)" }} />
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Vendas recuperadas"}
            </span>
            <span className="num" style={{ fontSize: "24px", fontWeight: "800", color: "var(--act)" }}>
              {"87 · R$ 18.420"}
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              {"ROI de 74× sobre o plano"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Saúde da conta"}
            </span>
            <span style={{ fontSize: "24px", fontWeight: "800", color: "var(--act)" }}>
              {"Boa"}
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
              {"Usa todo dia · 3 atendentes"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <div style={{ flex: "2 1 460px", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "12px" }}>
              {' '}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                  {"Chip e instância"}
                </h2>
                <button className="btn" style={{ height: "34px" }}>
                  {"Reiniciar instância"}
                </button>
              </div>
              {' '}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "12px" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
                    {"Número"}
                  </span>
                  <span className="num" style={{ fontWeight: "800" }}>
                    {"+55 85 99104-2280"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
                    {"Status"}
                  </span>
                  <span style={{ fontWeight: "800", color: "var(--act)" }}>
                    {"Conectado"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
                    {"Disponibilidade (30 d)"}
                  </span>
                  <span className="num" style={{ fontWeight: "800" }}>
                    {"99,2%"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
                    {"Instância"}
                  </span>
                  <span className="num" style={{ fontWeight: "800" }}>
                    {"srv-wa-03 · #a91f"}
                  </span>
                </span>
                {' '}
              </div>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800", padding: "0 12px" }}>
                {"Faturas da loja"}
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
                        {"Valor"}
                      </th>
                      <th>
                        {"Método"}
                      </th>
                      <th>
                        {"Status"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        {"Nov/2026"}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {"R$ 247,00"}
                      </td>
                      <td>
                        {"Cartão •••• 4821"}
                      </td>
                      <td>
                        <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                          {"Paga"}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        {"Out/2026"}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {"R$ 263,10"}
                      </td>
                      <td>
                        {"Cartão •••• 4821"}
                      </td>
                      <td>
                        <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                          {"Paga"}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        {"Set/2026"}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {"R$ 97,00"}
                      </td>
                      <td>
                        {"Pix"}
                      </td>
                      <td>
                        <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                          {"Paga"}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Notas internas"}
              </h2>
              {' '}
              <label>
                <span className="sr">
                  {"Nota interna"}
                </span>
                <textarea className="fld" rows="3" placeholder="Visível só para a equipe Recuperafone" defaultValue={"Cliente indicou a Pet Mais. Candidata a case de sucesso."} />
              </label>
              {' '}
            </section>
            {' '}
          </div>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              {"Linha do tempo"}
            </h2>
            {' '}
            <div style={{ display: "flex", gap: "12px" }}>
              <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {"Venda recuperada R$ 349,90"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"Hoje, 11:04"}
                </span>
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", gap: "12px" }}>
              <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--bl)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {"Nova fila criada: Clientes VIP"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"Ontem, 18:20 · Larissa"}
                </span>
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", gap: "12px" }}>
              <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--or)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {"Chip reconectado após 12 min"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"16/11, 07:42 · automático"}
                </span>
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", gap: "12px" }}>
              <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {"Upgrade Start → Crescimento"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"01/10/2026"}
                </span>
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", gap: "12px" }}>
              <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--mu)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: "700" }}>
                  {"Conta criada"}
                </span>
                <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"03/09/2026"}
                </span>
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
