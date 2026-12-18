// View derivada (tools/dc2tsx.py) de design/Web-Clientes.dc.html — esqueleto fiel ao design.
import React from 'react';
import { Face } from '../components/Face';
import { WebSidebar } from '../components/WebSidebar';

export function WebClientesView(v: any) {
  return (
    <div className={`rf s-Web-Clientes ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="clientes" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {v.mineOnly ? "Os clientes das conversas que você atende ou pode puxar" : "Identificados automaticamente pelo número do WhatsApp"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Clientes"}
            </h1>
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s3)", flexWrap: "wrap" }}>
            <button className="btn" onClick={v.importContacts}>
              {"Importar contatos"}
            </button>
            <button className="btn" onClick={v.exportCsv}>
              {"Exportar CSV"}
            </button>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Clientes na base"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.stats.customers}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Novos neste mês"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.stats.newThisMonth}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Recuperados no mês"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.stats.recoveredThisMonth}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Taxa de recompra"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.stats.repurchase}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", alignItems: "center", padding: "0 var(--s3)" }}>
            {' '}
            <label style={{ flex: "1 1 260px", display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", padding: "0 var(--s3)", borderRadius: "var(--r1)", background: "var(--line)", color: "var(--mu)" }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <span className="sr">
                {"Buscar cliente"}
              </span>
              <input type="search" value={v.q} onChange={v.onSearch} placeholder="Buscar por nome ou telefone" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
            </label>
            {' '}
            <div role="tablist" aria-label="Segmentos" style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
              {' '}
              {(v.segs as any[]).map((s: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="tab" aria-selected={s.on} onClick={s.pick} style={{ height: "36px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: s.bg, color: s.fg }}>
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
                        <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
                          <span style={{ width: "34px", height: "34px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: c.bg, color: c.fg }}>
                            <Face src={c.avatar} initials={c.ini} />
                          </span>
                          <a href={`#/clientes/${c.id}`} style={{ fontWeight: "var(--w3)", color: "var(--tx)", textDecoration: "none" }}>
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
                      <td className="num" style={{ fontWeight: "var(--w3)" }}>
                        {c.total}
                      </td>
                      <td>
                        <a href={c.conv ? `#/conversas/${c.conv}` : "#/conversas"} className="btn" style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "var(--s2) var(--s3) var(--s3)", fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
            <span>
              {`Mostrando ${v.count} de ${v.totalLabel}`}
            </span>
            <span style={{ display: "flex", gap: "var(--s2)" }}>
              <button className="btn" onClick={v.prev} disabled={!v.hasPrev} style={{ height: "34px" }}>
                {"Anterior"}
              </button>
              <button className="btn" onClick={v.next} disabled={!v.hasNext} style={{ height: "34px" }}>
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
