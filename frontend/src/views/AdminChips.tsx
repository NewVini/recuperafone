// View derivada (tools/dc2tsx.py) de design/Admin-Chips.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AdminSidebarDetail } from '../components/AdminSidebarDetail';

export function AdminChipsView(v: any) {
  return (
    <div className={`rf s-Admin-Chips ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <AdminSidebarDetail active="#/admin/chips" overdue={v.badges?.overdue} chipsOff={v.badges?.chipsOff} />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "20px" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
              {"Conexões de WhatsApp de todas as lojas"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "800", letterSpacing: "-.02em" }}>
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
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
              {"Conectados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "800", color: "var(--act)" }}>
              {v.okCount}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
              {"Desconectados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "800", color: "var(--or)" }}>
              {v.offCount}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
              {"Mensagens por minuto"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "800" }}>
              {v.msgsPerMin}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
              {"Disponibilidade (30 d)"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "800" }}>
              {v.uptime}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          {(v.servers as any[]).map((sv: any) => (
            <div key={sv.name} className="g" style={{ borderRadius: "var(--r3)", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "800" }}>{sv.name}{' '}<span className="num" style={{ color: "var(--mu)", fontSize: "var(--t2)" }}>{`${sv.instances} instâncias`}</span></span>
              <span style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}><span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: `${sv.cpu}%`, background: sv.cpu >= 80 ? "var(--or)" : "var(--ac)" }} /></span>
              <span style={{ fontSize: "var(--t2)", color: sv.cpu >= 80 ? "var(--or)" : "var(--mu)", fontWeight: "700" }}>{sv.cpu >= 80 ? `CPU ${sv.cpu}% · rebalancear` : `CPU ${sv.cpu}%`}</span>
            </div>
          ))}
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px", padding: "0 12px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "800" }}>
              {"Instâncias"}
            </h2>
            {' '}
            <div role="tablist" aria-label="Filtro" style={{ display: "flex", gap: "6px" }}>
              {' '}
              {(v.filters as any[]).map((f: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "34px", padding: "0 12px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "800", background: f.bg, color: f.fg }}>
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
                              <button onClick={r.fix} className="btn pri" style={{ height: "32px", padding: "0 12px", fontSize: "var(--t2)" }}>
                                {"Reconectar"}
                              </button>
                              <button className="btn" onClick={r.notify} style={{ height: "32px", padding: "0 12px", fontSize: "var(--t2)" }}>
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
