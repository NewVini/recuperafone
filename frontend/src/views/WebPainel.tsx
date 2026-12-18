// View derivada (tools/dc2tsx.py) de design/Web-Painel.dc.html — esqueleto fiel ao design.
import React from 'react';
import { WebSidebar } from '../components/WebSidebar';

export function WebPainelView(v: any) {
  return (
    <div className={`rf s-Web-Painel ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "420px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="painel" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {v.hello}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Relatório de recuperação"}
            </h1>
          </div>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", alignItems: "center" }}>
            {' '}
            <div className="g" role="group" aria-label="Período" style={{ display: "flex", padding: "var(--s1)", borderRadius: "var(--r2)", gap: "2px" }}>
              {' '}
              {(v.periods as any[]).map((p: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button onClick={p.pick} aria-pressed={p.on} style={{ border: "0", cursor: "pointer", height: "36px", padding: "0 var(--s4)", borderRadius: "var(--r1)", fontSize: "var(--t3)", fontWeight: "var(--w2)", background: p.bg, color: p.fg }}>
                    {p.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <button className="g" onClick={v.exportCsv} style={{ height: "44px", padding: "0 var(--s4)", borderRadius: "var(--r2)", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {"Exportar"}
            </button>
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Mensagens recebidas"}
            </span>
            <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)" }}>
              {v.s.mensagens}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {v.s.mensagensDelta}
              </span>
              {` vs ${v.prevLabel}`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Conversas recuperadas"}
            </span>
            <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)" }}>
              {v.s.conversas}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {v.s.conversasDelta}
              </span>
              {` · ${v.s.conversasPct} das conversas`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Vendas recuperadas"}
            </span>
            <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.s.vendas}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {v.s.vendasDelta}
              </span>
              {` · ${v.s.taxa} das recuperadas`}
            </span>
          </div>
          {' '}
          <div style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)", background: "var(--ac)", color: "var(--onac)" }}>
            <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              {"Receita recuperada"}
            </span>
            <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)" }}>
              {v.s.receita}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)" }}>
              {`Ticket médio ${v.s.ticket}`}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 480px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "var(--s3)", alignItems: "center" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Mensagens e recuperações por dia"}
              </h2>
              {' '}
              <span style={{ display: "flex", gap: "var(--s4)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "var(--bar)" }} />
                  {"Recebidas"}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "var(--ac)" }} />
                  {"Recuperadas"}
                </span>
              </span>
              {' '}
            </div>
            {' '}
            <div role="img" aria-label={v.chartLabel} style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "var(--s3)", height: "240px", alignItems: "end", borderBottom: "1px solid var(--line)" }}>
              {' '}
              {(v.days as any[]).map((d: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: "var(--s1)", height: "100%" }}>
                    {' '}
                    <div style={{ width: "38%", maxWidth: "26px", height: d.h1, borderRadius: "var(--r0) var(--r0) 2px 2px", background: "var(--bar)" }} />
                    {' '}
                    <div style={{ width: "38%", maxWidth: "26px", height: d.h2, borderRadius: "var(--r0) var(--r0) 2px 2px", background: "var(--ac)" }} />
                    {' '}
                  </div>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "var(--s3)", marginTop: "-8px" }}>
              {' '}
              {(v.days as any[]).map((d: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                    {d.label}
                    <span className="num" style={{ color: "var(--tx)", fontWeight: "var(--w3)" }}>
                      {d.r}
                    </span>
                  </span>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Filas agora"}
              </h2>
              <a href="#/conversas" style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", textDecoration: "none" }}>
                {"Abrir"}
              </a>
            </div>
            {' '}
            {(v.filas ?? []).length ? null : <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>{"Nenhuma fila ainda. "}<a href="#/filas" style={{ fontWeight: "var(--w3)" }}>{"Monte no flow builder"}</a></span>}
            {(v.filas ?? []).map((q: any) => (
              <div key={q.key} style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: q.color }} />
                    {q.name}
                  </span>
                  <span className="num">{q.count}</span>
                </span>
                <span style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
                  <span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: v.fw(q.count), background: q.color }} />
                </span>
              </div>
            ))}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
                  {"Recuperadas hoje"}
                </span>
                <span className="num">{v.f.recuperadasHoje}</span>
              </span>
              <span style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
                <span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: v.fw(v.f.recuperadasHoje), background: "var(--ac)" }} />
              </span>
            </div>
            {' '}
            <div style={{ marginTop: "auto", padding: "var(--s4)", borderRadius: "var(--r2)", background: "var(--line)", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s3)" }}>
              {' '}
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                  {"Respondidas pela IA"}
                </span>
                <span className="num" style={{ fontSize: "var(--t6)", fontWeight: "var(--w3)" }}>
                  {v.s.ia.respondidas}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                  {"1ª resposta"}
                </span>
                <span className="num" style={{ fontSize: "var(--t6)", fontWeight: "var(--w3)" }}>
                  {v.s.ia.primeiraResposta}
                </span>
              </span>
              {' '}
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 var(--s3)" }}>
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Vendas recuperadas recentes"}
            </h2>
            <a href="#/conversas" style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", textDecoration: "none" }}>
              {"Ver todas"}
            </a>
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
                    {"Produto"}
                  </th>
                  <th>
                    {"Valor"}
                  </th>
                  <th>
                    {"Veio da fila"}
                  </th>
                  <th>
                    {"Tempo até recuperar"}
                  </th>
                  <th>
                    {"Atendido por"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(v.sales as any[]).map((r: any) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: "var(--w3)" }}><a href={r.conversationId ? `#/conversas/${r.conversationId}` : '#/conversas'} style={{ color: "var(--tx)", textDecoration: "none" }}>{r.customer}</a></td>
                    <td>{r.product}</td>
                    <td className="num" style={{ fontWeight: "var(--w3)" }}>{r.amount}</td>
                    <td><span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: r.queueBg, color: r.queueFg }}>{r.queueLabel}</span></td>
                    <td className="num">{r.timeToRecover}</td>
                    <td>{r.byAi ? <span style={{ fontWeight: "var(--w3)", color: "var(--act)" }}>{"IA"}</span> : r.by}</td>
                  </tr>
                ))}
                {!(v.sales as any[]).length ? <tr><td colSpan={6} style={{ color: "var(--mu)" }}>{v.salesLoading ? 'Carregando…' : 'Nenhuma venda recuperada ainda.'}</td></tr> : null}
</tbody>
            </table>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
    </div>
  );
}
