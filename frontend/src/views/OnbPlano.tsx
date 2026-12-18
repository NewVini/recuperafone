// View derivada (tools/dc2tsx.py) de design/OnbPlano.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbPlanoView(v: any) {
  return (
    <div className={`rf s-OnbPlano ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s6) 110px", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px" }}>
          {' '}
          <a href="#/cadastro" aria-label="Voltar" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "var(--s1)" }} aria-label="Etapa 2 de 5">
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 2 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", lineHeight: "32px", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Quantos clientes novos falam com você por mês?"}
          </h1>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Leads por mês"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.leadsTxt}
            </span>
          </div>
          {' '}
          <label style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {"Leads por mês"}
            </span>
            <input type="range" min="100" max="4000" step="50" value={v.leads} onChange={v.onRange} style={{ width: "100%" }} />
          </label>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
            <span>
              {"100"}
            </span>
            <span>
              {"4.000+"}
            </span>
          </div>
          {' '}
        </section>
        {' '}
        <div role="radiogroup" aria-label="Planos" style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          {(v.plans as any[]).map((p: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="radio" aria-checked={p.on} onClick={p.pick} className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s4)", borderRadius: "var(--r3)", cursor: "pointer", textAlign: "left", color: "var(--tx)", outline: p.ring, outlineOffset: "-2px" }}>
                {' '}
                <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                  {' '}
                  <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                      {p.name}
                    </span>
                    {p.rec ? (
                      <>
                        <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: "var(--ac)", color: "var(--onac)" }}>
                          {"Recomendado"}
                        </span>
                      </>
                    ) : null}
                  </span>
                  {' '}
                  <span className="num" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {p.leads}
                  </span>
                  {' '}
                </span>
                {' '}
                <span className="num" style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                  {p.price}
                  <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {"/mês"}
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
          {"Você pode trocar de plano quando quiser. Lead é cada número novo que conversa com a loja no mês."}
        </p>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <button onClick={v.next} disabled={v.busy} style={{ padding: "0", border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", height: "54px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {"Continuar com "}{v.selName}
        </button>
        {' '}
      </div>
      {' '}
    </div>
  );
}
