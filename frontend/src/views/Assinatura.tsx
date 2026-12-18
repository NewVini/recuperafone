// View derivada (tools/dc2tsx.py) de design/Assinatura.dc.html — esqueleto fiel ao design.
import React from 'react';

export function AssinaturaView(v: any) {
  return (
    <div className={`rf s-Assinatura ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-160px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <a href="#/perfil" aria-label="Voltar para o perfil" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
            {"Assinatura"}
          </h1>
          {' '}
          <span style={{ width: "44px" }} />
          {' '}
        </header>
        {v.billingPanel}
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {"Uso deste mês"}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", background: "var(--acs)", padding: "var(--s1) var(--s2)", borderRadius: "var(--rp)" }}>
              {`Plano ${v.s.plan.name}`}
            </span>
          </div>
          {' '}
          <div style={{ display: "flex", alignItems: "baseline", gap: "var(--s2)" }}>
            <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)" }}>
              {v.s.usage.usedLabel}
            </span>
            <span className="num" style={{ fontSize: "var(--t4)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {`de ${v.s.usage.capLabel} leads`}
            </span>
          </div>
          {' '}
          <div style={{ height: "10px", borderRadius: "var(--r1)", background: "var(--line)" }}>
            <div style={{ height: "10px", borderRadius: "var(--r1)", width: `${Math.min(100, v.s.usage.pct)}%`, background: "var(--ac)" }} />
          </div>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
            <span>
              {v.s.usage.remaining != null ? `${v.s.usage.remaining} leads restantes` : "Sem limite"}
            </span>
            <span>
              {`Renova em ${v.s.usage.renewsShort}`}
            </span>
          </div>
          {' '}
          <p style={{ margin: "0", paddingTop: "var(--s3)", borderTop: "1px solid var(--line)", fontSize: "var(--t2)", lineHeight: "17px", color: "var(--mu)" }}>
            {"Lead é cada número novo que conversa com sua loja no mês. Clientes que voltam no mesmo mês não contam de novo."}
          </p>
          {' '}
        </section>
        {' '}
        <section style={{ display: v.legacy ? "flex" : "none", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
            {"Planos por lead"}
          </h2>
          {' '}
          <div role="radiogroup" aria-label="Planos" style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            {' '}
            {(v.plans as any[]).map((p: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button role="radio" aria-checked={p.on} onClick={p.pick} className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s4)", borderRadius: "var(--r3)", cursor: "pointer", textAlign: "left", color: "var(--tx)", outline: p.ring, outlineOffset: "-2px" }}>
                  {' '}
                  <span style={{ flex: "none", width: "20px", height: "20px", borderRadius: "50%", border: `2px solid ${p.dotB}`, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>
                    <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: p.dot }} />
                  </span>
                  {' '}
                  <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                    {' '}
                    <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                      <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                        {p.name}
                      </span>
                      {p.tag ? (
                        <>
                          <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: "var(--line)", color: "var(--mu)" }}>
                            {p.tag}
                          </span>
                        </>
                      ) : null}
                    </span>
                    {' '}
                    <span className="num" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                      {p.leads}{" · "}{p.per}
                    </span>
                    {' '}
                  </span>
                  {' '}
                  <span style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                    <span className="num" style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                      {p.price}
                    </span>
                    <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                      {p.unit}
                    </span>
                  </span>
                  {' '}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t2)", lineHeight: "17px", color: "var(--mu)" }}>
            {`Passou do limite? Cada lead extra custa ${v.s.plan.extra}, ou a IA pausa novos atendimentos. Você escolhe em Pagamento.`}
          </p>
          {' '}
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
            {v.legacy ? "Pagamento" : "Faturas"}
          </h2>
          {' '}
          <div style={{ display: v.legacy ? "flex" : "none", alignItems: "center", gap: "var(--s3)" }}>
            {' '}
            <span style={{ flex: "none", width: "44px", height: "30px", borderRadius: "var(--r0)", background: "var(--line)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--mu)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
              </svg>
            </span>
            {' '}
            <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
              <span className="num" style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                {v.s.payment.label}
              </span>
              <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {"Cobrança automática todo dia 1º"}
              </span>
            </span>
            {' '}
            <button onClick={v.changeCard} style={{ height: "34px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t2)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {"Trocar"}
            </button>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid var(--line)" }}>
            {' '}
            {(v.invoices as any[]).slice(0, 2).map((i: any, k: number) => (
            <div key={i.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: "44px", fontSize: "var(--t3)", ...(k === 0 ? { borderBottom: "1px solid var(--line)" } : {}) }}>
              <span style={{ fontWeight: "var(--w2)" }}>{i.month}</span>
              <span style={{ display: "flex", gap: "var(--s3)", alignItems: "center" }}>
                <span className="num" style={{ fontWeight: "var(--w3)" }}>{i.amount}</span>
                <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: i.status === "paid" ? "var(--act)" : i.status === "overdue" ? "var(--rd)" : "var(--or)" }}>{i.statusLabel}</span>
              </span>
            </div>
          ))}
          </div>
        </section>
        {' '}
      </main>
      {' '}
      <footer className="g" style={{ position: "absolute", left: "0", right: "0", bottom: "0", padding: "var(--s4) var(--s5) var(--s7)", borderRadius: "var(--r4) var(--r4) 0 0", borderBottom: "0", display: v.legacy ? "flex" : "none", alignItems: "center", gap: "var(--s3)", boxSizing: "border-box" }}>
        {' '}
        <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
            {v.selLabel}
          </span>
          <span className="num" style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
            {v.selPrice}
          </span>
        </span>
        {' '}
        <button onClick={v.cta} disabled={v.busy} style={{ height: "50px", padding: "0 var(--s5)", borderRadius: "var(--r2)", border: "0", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", cursor: "pointer" }}>
          {v.ctaLabel}
        </button>
        {' '}
      </footer>
      {' '}
    </div>
  );
}
