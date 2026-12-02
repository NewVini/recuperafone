// View derivada (tools/dc2tsx.py) de design/OnbPlano.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbPlanoView(v: any) {
  return (
    <div className={`rf s-OnbPlano ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "24px 24px 110px", display: "flex", flexDirection: "column", gap: "18px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "12px", height: "44px" }}>
          {' '}
          <a href="#/cadastro" aria-label="Voltar" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "4px" }} aria-label="Etapa 2 de 5">
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--line)" }} />
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 2 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "26px", lineHeight: "32px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Quantos clientes novos falam com você por mês?"}
          </h1>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
              {"Leads por mês"}
            </span>
            <span className="num" style={{ fontSize: "30px", fontWeight: "800" }}>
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
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--mu)", fontWeight: "700" }}>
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
        <div role="radiogroup" aria-label="Planos" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          {(v.plans as any[]).map((p: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="radio" aria-checked={p.on} onClick={p.pick} className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px", borderRadius: "18px", cursor: "pointer", textAlign: "left", color: "var(--tx)", outline: p.ring, outlineOffset: "-2px" }}>
                {' '}
                <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                  {' '}
                  <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "800" }}>
                      {p.name}
                    </span>
                    {p.rec ? (
                      <>
                        <span style={{ fontSize: "10px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--ac)", color: "var(--onac)" }}>
                          {"Recomendado"}
                        </span>
                      </>
                    ) : null}
                  </span>
                  {' '}
                  <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {p.leads}
                  </span>
                  {' '}
                </span>
                {' '}
                <span className="num" style={{ fontSize: "17px", fontWeight: "800" }}>
                  {p.price}
                  <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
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
        <p style={{ margin: "0", fontSize: "12px", lineHeight: "17px", color: "var(--mu)" }}>
          {"Você pode trocar de plano quando quiser. Lead é cada número novo que conversa com a loja no mês."}
        </p>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <button onClick={v.next} disabled={v.busy} style={{ padding: "0", border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", height: "54px", borderRadius: "16px", background: "var(--ac)", color: "var(--onac)", fontSize: "16px", fontWeight: "800", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {"Continuar com "}{v.selName}
        </button>
        {' '}
      </div>
      {' '}
    </div>
  );
}
