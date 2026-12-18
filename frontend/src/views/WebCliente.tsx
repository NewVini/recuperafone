// View derivada (tools/dc2tsx.py) de design/Web-Cliente.dc.html — esqueleto fiel ao design.
import React from 'react';
import { Face } from '../components/Face';
import { WebSidebar } from '../components/WebSidebar';

export function WebClienteView(v: any) {
  return (
    <div className={`rf s-Web-Cliente ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="clientes" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s4)" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s4)" }}>
            {' '}
            <span style={{ width: "72px", height: "72px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "var(--w3)", fontSize: "var(--t7)" }}>
              <Face src={v.c.avatar} initials={v.c.initials} />
            </span>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
              {' '}
              <nav aria-label="Trilha" style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                <a href="#/clientes" style={{ textDecoration: "none" }}>
                  {"Clientes"}
                </a>
                {` › ${v.c.name}`}
              </nav>
              {' '}
              <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
                {v.c.name}
              </h1>
              {' '}
              <span style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)", alignItems: "center" }}>
                <span className="num" style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)", marginRight: "var(--s2)" }}>
                  {v.c.phone}
                </span>
                <span className="pill" style={{ background: v.segBg, color: v.segFg }}>{v.segLabel}</span>
                {(v.c.tags as any[]).map((t: string) => <span key={t} className="pill" style={{ background: "var(--line)" }}>{t}</span>)}
              </span>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
            <button className="btn" onClick={v.edit}>
              {"Editar"}
            </button>
            <a href={v.c.openConversationId ? `#/conversas/${v.c.openConversationId}` : "#/conversas"} className="btn pri">
              {"Abrir conversa"}
            </a>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Total gasto"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.c.total}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Pedidos"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.c.orders}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Recuperado pela IA"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.c.recoveredByAi}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Cliente desde"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.c.since}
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
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                  {"IA"}
                </span>
                {"Resumo do cliente"}
              </h2>
              {' '}
              <p style={{ margin: "0", fontSize: "var(--t4)", lineHeight: "23px" }}>
                {v.c.aiSummary ?? "A IA ainda está conhecendo este cliente."}
              </p>
              {' '}
              <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {v.c.aiSuggestion ?? ""}
              </span>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Jornada nas filas"}
              </h2>
              {' '}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--s3)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                {(v.c.journey as any[]).map((j: any, k: number) => (
                  <React.Fragment key={k}>
                    {k ? <span aria-hidden="true" style={{ color: "var(--mu)" }}>{"→"}</span> : null}{k ? ' ' : null}
                    <span style={{ display: "flex", flexDirection: "column", gap: "2px", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2)", background: v.jbg(j.key), ...(j.key === 'recovered' ? { color: "var(--onac)" } : {}) }}>
                      <span style={{ fontWeight: "var(--w3)", ...(v.jfg(j.key) ? { color: v.jfg(j.key) } : {}) }}>{j.label}</span>
                      <span style={j.key === 'recovered' ? {} : { color: "var(--mu)" }}>{j.detail}</span>
                    </span>{' '}
                  </React.Fragment>
                ))}
              </div>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)", padding: "0 var(--s3)" }}>
                {"Pedidos"}
              </h2>
              {' '}
              <div style={{ overflowX: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th>
                        {"Data"}
                      </th>
                      <th>
                        {"Produto"}
                      </th>
                      <th>
                        {"Valor"}
                      </th>
                      <th>
                        {"Pagamento"}
                      </th>
                      <th>
                        {"Origem"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(v.c.sales as any[]).map((o: any) => (
                      <tr key={o.id}>
                        <td className="num">{o.date}</td>
                        <td>{o.product}</td>
                        <td className="num" style={{ fontWeight: "var(--w3)" }}>{o.amount}</td>
                        <td>{o.payment}</td>
                        <td><span className="pill" style={o.recovered ? { background: "var(--acs)", color: "var(--act)" } : { background: "var(--line)" }}>{o.originLabel}</span></td>
                      </tr>
                    ))}
</tbody>
                </table>
              </div>
              {' '}
            </section>
            {' '}
          </div>
          {' '}
          <div style={{ flex: "1 1 300px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0 0 var(--s1)", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Dados"}
              </h2>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--s3)", fontSize: "var(--t3)" }}>
                <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {"Fila atual"}
                </span>
                <span style={{ fontWeight: "var(--w3)", color: "var(--act)" }}>
                  {v.c.currentQueue}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--s3)", fontSize: "var(--t3)" }}>
                <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {"Origem"}
                </span>
                <span style={{ fontWeight: "var(--w2)" }}>
                  {v.c.source ?? "WhatsApp"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--s3)", fontSize: "var(--t3)" }}>
                <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {"Cidade"}
                </span>
                <span style={{ fontWeight: "var(--w2)" }}>
                  {v.c.city ?? "não informada"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--s3)", fontSize: "var(--t3)" }}>
                <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {"E-mail"}
                </span>
                <span style={{ fontWeight: "var(--w2)" }}>
                  {v.c.email ?? "não informado"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--s3)", fontSize: "var(--t3)" }}>
                <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {"Atendente"}
                </span>
                <span style={{ fontWeight: "var(--w2)" }}>
                  {v.c.attendant}
                </span>
              </span>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Conversas"}
              </h2>
              {' '}
              {(v.c.conversations as any[]).slice(0, 3).map((x: any) => (
              <a key={x.id} href={x.open ? `#/conversas/${x.id}` : undefined} style={{ display: "flex", gap: "var(--s3)", textDecoration: "none", color: "var(--tx)" }}>
                <span style={{ flex: "none", marginTop: "var(--s1)", width: "8px", height: "8px", borderRadius: "50%", background: x.highlight ? "var(--ac)" : "var(--mu)" }} />
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>{x.title}</span>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>{x.meta}</span>
                </span>
              </a>
            ))}
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Notas da equipe"}
              </h2>
              {' '}
              <label>
                <span className="sr">
                  {"Nova nota"}
                </span>
                <textarea className="fld" rows={3} placeholder="Escreva uma nota sobre este cliente…" value={v.note} onChange={(e: any) => v.setNote(e.target.value)} />
              </label>
              {' '}
              {(v.c.notes as any[]).map((n: any) => <p key={n.id} style={{ margin: 0, fontSize: "var(--t3)", lineHeight: "19px" }}><strong>{n.author}</strong>{` · ${n.date}: `}{n.text}</p>)}
              <button className="btn" onClick={v.saveNote} disabled={!v.note.trim()} style={{ alignSelf: "flex-end", height: "36px" }}>
                {"Salvar nota"}
              </button>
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
