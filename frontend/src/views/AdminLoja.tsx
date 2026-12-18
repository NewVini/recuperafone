// View derivada (tools/dc2tsx.py) de design/Admin-Loja.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AdminSidebarDetail } from '../components/AdminSidebarDetail';

export function AdminLojaView(v: any) {
  return (
    <div className={`rf s-Admin-Loja ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <AdminSidebarDetail active="#/admin/lojas" overdue={v.badges?.overdue} chipsOff={v.badges?.chipsOff} />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {' '}
            <nav aria-label="Trilha" style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <a href="#/admin" style={{ textDecoration: "none" }}>
                {"Lojas"}
              </a>
              {` › ${v.t.name}`}
            </nav>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
              <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
                {v.t.name}
              </h1>
              <span className="pill" style={v.t.status === "active" ? { background: "var(--acs)", color: "var(--act)" } : { background: "var(--rds)", color: "var(--rd)" }}>
                {v.t.status === "active" ? "Ativa" : "Suspensa"}
              </span>
            </div>
            {' '}
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {v.ownerLine}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
            <button className="btn" onClick={v.impersonate}>
              {"Acessar como a loja"}
            </button>
            <button className="btn" onClick={v.changePlan}>
              {"Mudar plano"}
            </button>
            <button className="btn" onClick={v.suspend} style={{ color: "var(--rd)" }}>
              {v.t.status === "active" ? "Suspender" : "Reativar"}
            </button>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Plano"}
            </span>
            <span style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {v.t.plan}
            </span>
            <span className="num" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {`${v.t.planPrice} · desde ${v.t.planSince}`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Leads no mês"}
            </span>
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {v.t.leads}
            </span>
            <span style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
              <span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: `${Math.min(100, v.t.pct)}%`, background: "var(--ac)" }} />
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Vendas recuperadas"}
            </span>
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {`${v.t.salesLabel} · ${v.t.revenue}`}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {`ROI de ${v.t.roi} sobre o plano`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Saúde da conta"}
            </span>
            <span style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.t.health.label}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {v.t.health.detail}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)", alignItems: "flex-start" }}>
          {' '}
          <div style={{ flex: "2 1 460px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                  {"Chip e instância"}
                </h2>
                <button className="btn" onClick={v.restart} disabled={!v.t.instance} style={{ height: "34px" }}>
                  {"Reiniciar instância"}
                </button>
              </div>
              {' '}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "var(--s3)" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                    {"Número"}
                  </span>
                  <span className="num" style={{ fontWeight: "var(--w3)" }}>
                    {v.t.instance?.number ?? "—"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                    {"Status"}
                  </span>
                  <span style={{ fontWeight: "var(--w3)", color: v.t.instance?.status === "connected" ? "var(--act)" : "var(--or)" }}>
                    {v.t.instance?.statusLabel ?? "Sem instância"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                    {"Disponibilidade (30 d)"}
                  </span>
                  <span className="num" style={{ fontWeight: "var(--w3)" }}>
                    {v.t.instance?.uptime ?? "—"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                    {"Instância"}
                  </span>
                  <span className="num" style={{ fontWeight: "var(--w3)" }}>
                    {v.t.instance?.server ?? "—"}
                  </span>
                </span>
                {' '}
              </div>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)", padding: "0 var(--s3)" }}>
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
                    {(v.t.invoices as any[]).map((i: any) => (
                      <tr key={i.id}>
                        <td>{i.monthShort}</td><td className="num" style={{ fontWeight: "var(--w3)" }}>{i.amount}</td><td>{i.method === "Cartão" && v.card ? `Cartão •••• ${v.card}` : i.method}</td>
                        <td><span className="pill" style={{ background: i.status === "paid" ? "var(--acs)" : i.status === "overdue" ? "var(--rds)" : "var(--ors)", color: i.status === "paid" ? "var(--act)" : i.status === "overdue" ? "var(--rd)" : "var(--or)" }}>{i.statusLabel}</span></td>
                      </tr>
                    ))}
</tbody>
                </table>
              </div>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Notas internas"}
              </h2>
              {' '}
              <label>
                <span className="sr">
                  {"Nota interna"}
                </span>
                <textarea className="fld" rows={3} placeholder="Visível só para a equipe Recuperafone" value={v.note} onChange={(e: any) => v.setNote(e.target.value)} onBlur={v.saveNote} />
              </label>
              {' '}
            </section>
            {' '}
          </div>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Linha do tempo"}
            </h2>
            {(v.t.timeline as any[]).map((e: any, k: number) => (
              <div key={k} style={{ display: "flex", gap: "var(--s3)" }}>
                <span style={{ flex: "none", marginTop: "var(--s1)", width: "8px", height: "8px", borderRadius: "50%", background: e.color }} />
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>{e.text}</span>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>{e.when}</span>
                </span>
              </div>
            ))}
          </section>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
    </div>
  );
}
