// View derivada (tools/dc2tsx.py) de design/Admin-Chips.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AdminSidebarDetail } from '../components/AdminSidebarDetail';

export function AdminChipsView(v: any) {
  return (
    <div className={`rf s-Admin-Chips ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <AdminSidebarDetail active="#/admin/chips" overdue={v.badges?.overdue} chipsOff={v.badges?.chipsOff} />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Conexões de WhatsApp de todas as lojas"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Chips e instâncias"}
            </h1>
          </div>
          {' '}
          <button className="btn" onClick={v.notifyAll}>
            {"Avisar todas as lojas desconectadas"}
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Conectados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.okCount}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Desconectados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--or)" }}>
              {v.offCount}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Mensagens por minuto"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.msgsPerMin}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Disponibilidade (30 d)"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.uptime}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--s4)" }}>
          {(v.servers as any[]).map((sv: any) => (
            <div key={sv.name} className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>{sv.name}{' '}<span className="num" style={{ color: "var(--mu)", fontSize: "var(--t2)" }}>{`${sv.instances} instâncias`}</span></span>
              <span style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}><span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: `${sv.cpu}%`, background: sv.cpu >= 80 ? "var(--or)" : "var(--ac)" }} /></span>
              <span style={{ fontSize: "var(--t2)", color: sv.cpu >= 80 ? "var(--or)" : "var(--mu)", fontWeight: "var(--w2)" }}>{sv.cpu >= 80 ? `CPU ${sv.cpu}% · rebalancear` : `CPU ${sv.cpu}%`}</span>
            </div>
          ))}
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "var(--s3)", padding: "0 var(--s3)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Instâncias"}
            </h2>
            {' '}
            <div role="tablist" aria-label="Filtro" style={{ display: "flex", gap: "var(--s2)" }}>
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
                      <td style={{ fontWeight: "var(--w3)" }}>
                        {r.loja}
                      </td>
                      <td className="num">
                        {r.num}
                      </td>
                      <td className="num" style={{ color: "var(--mu)" }}>
                        {r.srv}
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontWeight: "var(--w3)", color: r.c }}>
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
                            <span style={{ display: "flex", gap: "var(--s2)" }}>
                              <button onClick={r.fix} className="btn pri" style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
                                {"Reconectar"}
                              </button>
                              <button className="btn" onClick={r.notify} style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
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
