// View derivada (tools/dc2tsx.py) de design/Web-Estoque.dc.html — esqueleto fiel ao design.
import React from 'react';
import { WebSidebar } from '../components/WebSidebar';

export function WebEstoqueView(v: any) {
  return (
    <div className={`rf s-Web-Estoque ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {v.overlay}
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="estoque" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"A IA consulta este estoque antes de oferecer qualquer produto"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Estoque"}
            </h1>
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s3)", flexWrap: "wrap" }}>
            <button className="btn" onClick={v.importCsv}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12" />
                <path d="M7 8l5-5 5 5" />
                <path d="M5 21h14" />
              </svg>
              {"Importar CSV"}
            </button>
            <button className="btn pri" onClick={v.newProduct}>
              {"+ Novo produto"}
            </button>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Produtos"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.sum.totalLabel}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {`${v.sum.variantsLabel} variações`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Em baixa"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--or)" }}>
              {v.sum.low}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {"5 unidades ou menos"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Esgotados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--rd)" }}>
              {v.sum.out}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {"IA oferece similar"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Saídas via IA (7 dias)"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.aiOut}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {"baixa automática"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 560px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", alignItems: "center", justifyContent: "space-between", padding: "0 var(--s3)" }}>
              {' '}
              <label style={{ flex: "1 1 220px", maxWidth: "320px", display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", padding: "0 var(--s3)", borderRadius: "var(--r1)", background: "var(--line)", color: "var(--mu)" }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <span className="sr">
                  {"Buscar produto"}
                </span>
                <input type="search" placeholder="Produto ou SKU" value={v.q} onChange={v.onSearch} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
              </label>
              {' '}
              <div role="tablist" aria-label="Filtro" style={{ display: "flex", gap: "var(--s2)" }}>
                {' '}
                {(v.filters as any[]).map((f: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "36px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: f.bg, color: f.fg }}>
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
                      {"Produto"}
                    </th>
                    <th>
                      {"SKU"}
                    </th>
                    <th>
                      {"Preço"}
                    </th>
                    <th>
                      {"Estoque"}
                    </th>
                    <th>
                      {"Situação"}
                    </th>
                    <th>
                      {"Saídas 7d"}
                    </th>
                    <th>
                      <span className="sr">
                        {"Ações"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(v.rows as any[]).map((p: any, i9: number) => (
                    <React.Fragment key={i9}>
                      {' '}
                      <tr>
                        <td style={{ fontWeight: "var(--w3)" }}>
                          <span className="pe-cell">
                            <button type="button" className={`pe-thumb${p.image ? '' : ' empty'}`} onClick={() => v.adjust(p)} title={p.image ? 'Trocar foto' : 'Adicionar foto'} aria-label={p.image ? `Foto de ${p.name}` : `Adicionar foto de ${p.name}`}>
                              {p.image ? <img src={p.image} alt="" loading="lazy" width={40} height={40} /> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>}
                            </button>
                            <span>{p.name}</span>
                          </span>
                        </td>
                        <td className="num" style={{ color: "var(--mu)" }}>
                          {p.sku}
                        </td>
                        <td className="num">
                          {p.price}
                        </td>
                        <td>
                          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
                            <span style={{ width: "80px", height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
                              <span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: p.w, background: p.color }} />
                            </span>
                            <span className="num" style={{ fontWeight: "var(--w3)" }}>
                              {p.qty}
                            </span>
                          </span>
                        </td>
                        <td>
                          <span className="pill" style={{ background: p.sbg, color: p.sfg }}>
                            {p.st}
                          </span>
                        </td>
                        <td className="num">
                          {p.out}
                        </td>
                        <td>
                          <button className="btn" onClick={() => v.adjust(p)} style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
                            {"Editar"}
                          </button>
                        </td>
                      </tr>
                      {' '}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
              {v.pager}
              {' '}
            </div>
            {' '}
          </section>
          {' '}
          <div style={{ flex: "1 1 280px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            {v.demand ? <section style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)", background: "var(--ors)", border: "1px solid var(--gb)" }}>
              {' '}
              <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--or)", letterSpacing: ".06em" }}>
                {"DEMANDA PERDIDA"}
              </span>
              {' '}
              <span style={{ fontSize: "var(--t4)", lineHeight: "21px", fontWeight: "var(--w3)" }}>
                {`${v.demand?.product} está esgotado e ${v.demand?.count} ${v.demand?.count === 1 ? "cliente pediu" : "clientes pediram"} esta semana`}
              </span>
              {' '}
              <button className="btn" onClick={v.notifyDemand} style={{ alignSelf: "flex-start" }}>
                {"Avisar clientes quando chegar"}
              </button>
            </section> : null}
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Movimentações recentes"}
              </h2>
              {' '}
              {(v.movements as any[]).map((m: any) => (
                <div key={m.id} style={{ display: "flex", gap: "var(--s3)", alignItems: "flex-start" }}>
                  <span className="num" style={{ flex: "none", width: "40px", fontSize: "var(--t3)", fontWeight: "var(--w3)", color: m.delta < 0 ? "var(--rd)" : "var(--act)" }}>{m.deltaLabel}</span>
                  <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>{m.product}</span>
                    <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>{`${m.description} · ${m.ago}`}</span>
                  </span>
                </div>
              ))}
              {' '}
            </section>
            {' '}
          </div>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
    </div>
  );
}
