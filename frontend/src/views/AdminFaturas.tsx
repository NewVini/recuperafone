// View derivada (tools/dc2tsx.py) de design/Admin-Faturas.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AdminSidebarDetail } from '../components/AdminSidebarDetail';

export function AdminFaturasView(v: any) {
  return (
    <div className={`rf s-Admin-Faturas ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <AdminSidebarDetail active="#/admin/faturas" overdue={v.badges?.overdue} chipsOff={v.badges?.chipsOff} />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {`Cobranças de ${v.month}`}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Faturas"}
            </h1>
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap" }}>
            <button className="btn" onClick={v.exportCsv}>
              {"Exportar"}
            </button>
            <button className="btn pri" onClick={v.chargeAll}>
              {"Cobrar todas as vencidas"}
            </button>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Faturado no mês"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.p.billed}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {`inclui ${v.p.overage} de excedente`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Recebido"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.p.received}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Pendentes"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.p.dueSoon}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {"vencem nos próximos 5 dias"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Vencidas"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--rd)" }}>
              {v.overdueTotal}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {`${v.overdueCount} lojas · inadimplência ${v.p.delinquency}`}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "var(--s3)", padding: "0 var(--s3)" }}>
            {' '}
            <div role="tablist" aria-label="Status" style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
              {' '}
              {(v.filters as any[]).map((f: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "34px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: f.bg, color: f.fg }}>
                    {f.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {"Cobrança automática: cartão no dia 1º, pix e boleto com 5 dias de prazo"}
            </span>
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
                    {"Plano"}
                  </th>
                  <th>
                    {"Leads"}
                  </th>
                  <th>
                    {"Valor"}
                  </th>
                  <th>
                    {"Método"}
                  </th>
                  <th>
                    {"Vencimento"}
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
                {(v.rows as any[]).map((r: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <tr>
                      <td style={{ fontWeight: "var(--w3)" }}>
                        {r.loja}
                      </td>
                      <td>
                        {r.plano}
                      </td>
                      <td className="num">
                        {r.leads}
                      </td>
                      <td className="num" style={{ fontWeight: "var(--w3)" }}>
                        {r.valor}
                      </td>
                      <td>
                        {r.met}
                      </td>
                      <td className="num">
                        {r.venc}
                      </td>
                      <td>
                        <span className="pill" style={{ background: r.bg, color: r.fg }}>
                          {r.st}
                        </span>
                      </td>
                      <td>
                        {r.late ? (
                          <>
                            <span style={{ display: "flex", gap: "var(--s2)" }}>
                              <button onClick={r.pay} className="btn" style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
                                {"Marcar como paga"}
                              </button>
                              <button className="btn" onClick={r.resend} style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
                                {"Reenviar cobrança"}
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
