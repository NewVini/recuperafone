// View derivada (tools/dc2tsx.py) de design/Web-Assinatura.dc.html — esqueleto fiel ao design.
import React from 'react';
import { WebSidebar } from '../components/WebSidebar';

export function WebAssinaturaView(v: any) {
  return (
    <div className={`rf s-Web-Assinatura ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="assinatura" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Você paga pelo número de leads atendidos no mês"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Assinatura"}
            </h1>
          </div>
          {' '}
        </header>
        {v.billingPanel}
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--s2)" }}>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                {`Uso de ${v.s.usage.monthName} · Plano ${v.s.plan.name}`}
              </span>
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                {`Renova em ${v.s.usage.renewsAt}`}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", alignItems: "baseline", gap: "var(--s2)" }}>
              <span className="num" style={{ fontSize: "44px", fontWeight: "var(--w3)" }}>
                {v.s.usage.usedLabel}
              </span>
              <span className="num" style={{ fontSize: "var(--t5)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                {`de ${v.s.usage.capLabel} leads`}
              </span>
            </div>
            {' '}
            <div style={{ height: "12px", borderRadius: "var(--r1)", background: "var(--line)", position: "relative" }}>
              <div style={{ height: "12px", borderRadius: "var(--r1)", width: `${Math.min(100, v.s.usage.pct)}%`, background: "var(--ac)" }} />
              <div style={{ position: "absolute", left: "90%", top: "-4px", width: "2px", height: "20px", background: "var(--or)" }} />
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              <span>
                {"Previsão para o fim do mês: "}
                <span className="num" style={{ color: "var(--tx)" }}>
                  {v.s.usage.forecastLabel}
                </span>
              </span>
              <span style={{ color: "var(--or)" }}>
                {"Aviso aos 90%"}
              </span>
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Se passar do limite"}
            </h2>
            {' '}
            <div role="radiogroup" aria-label="Política de excedente" style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              {' '}
              {(v.pols as any[]).map((p: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={p.on} onClick={p.pick} style={{ display: "flex", gap: "var(--s3)", alignItems: "flex-start", padding: "var(--s3)", borderRadius: "var(--r2)", border: `1px solid ${p.border}`, background: p.bg, color: "var(--tx)", textAlign: "left", cursor: "pointer" }}>
                    <span style={{ flex: "none", marginTop: "2px", width: "16px", height: "16px", borderRadius: "50%", border: `2px solid ${p.border}`, boxSizing: "border-box", background: p.dot }} />
                    <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                        {p.t}
                      </span>
                      <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                        {p.d}
                      </span>
                    </span>
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
        <div role="radiogroup" aria-label="Planos" style={{ display: v.legacy ? "grid" : "none", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          {(v.plans as any[]).map((p: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="radio" aria-checked={p.on} onClick={p.pick} className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)", textAlign: "left", color: "var(--tx)", cursor: "pointer", outline: p.ring, outlineOffset: "-2px" }}>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                  <span style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                    {p.name}
                  </span>
                  {p.tag ? (
                    <>
                      <span className="pill" style={{ background: "var(--line)", color: "var(--mu)" }}>
                        {p.tag}
                      </span>
                    </>
                  ) : null}
                </span>
                {' '}
                <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
                  {p.price}
                  <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                    {" "}{p.unit}
                  </span>
                </span>
                {' '}
                <span className="num" style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                  {p.leads}
                </span>
                {' '}
                <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)", lineHeight: "18px" }}>
                  {p.desc}
                </span>
                {' '}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s6)", display: v.legacy ? "flex" : "none", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Forma de pagamento"}
            </h2>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
              <span style={{ width: "48px", height: "32px", borderRadius: "var(--r0)", background: "var(--line)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--mu)" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                </svg>
              </span>
              <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
                <span className="num" style={{ fontWeight: "var(--w3)" }}>
                  {v.s.payment.label}
                </span>
                <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {v.s.payment.detail}
                </span>
              </span>
              <button className="btn" onClick={v.changeCard}>
                {"Trocar"}
              </button>
            </div>
            {' '}
            <button className="btn" onClick={v.payPix} style={{ alignSelf: "flex-start" }}>
              {"Pagar com pix ou boleto"}
            </button>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)", padding: "0 var(--s3)" }}>
              {"Faturas"}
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
                      {"Plano"}
                    </th>
                    <th>
                      {"Leads"}
                    </th>
                    <th>
                      {"Excedente"}
                    </th>
                    <th>
                      {"Total"}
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
                  {(v.invoices as any[]).map((i: any) => (
                    <tr key={i.id}>
                      <td>{i.month}</td><td>{i.plan}</td><td className="num">{i.leads}</td><td className="num">{i.overage}</td>
                      <td className="num" style={{ fontWeight: "var(--w3)" }}>{i.amount}</td>
                      <td><span className="pill" style={{ background: i.status === "paid" ? "var(--acs)" : i.status === "overdue" ? "var(--rds)" : "var(--ors)", color: i.status === "paid" ? "var(--act)" : i.status === "overdue" ? "var(--rd)" : "var(--or)" }}>{i.statusLabel}</span></td>
                      <td><button className="btn" onClick={() => v.receipt(i)} style={{ height: "32px", fontSize: "var(--t2)" }}>{"Nota fiscal"}</button></td>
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
      </main>
      {' '}
    </div>
  );
}
