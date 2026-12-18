// View derivada (tools/dc2tsx.py) de design/OnbPronto.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbProntoView(v: any) {
  return (
    <div className={`rf s-OnbPronto ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "56px var(--s6) 110px", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--s4)", textAlign: "center" }}>
          {' '}
          <span style={{ position: "relative", width: "88px", height: "88px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {' '}
            <span className="ring" style={{ position: "absolute", inset: "0", borderRadius: "50%", border: "2px solid var(--ac)" }} />
            {' '}
            <span style={{ width: "88px", height: "88px", borderRadius: "50%", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {' '}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t8)", lineHeight: "34px", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {`Tudo pronto, ${v.firstName}!`}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t3)", lineHeight: "20px", color: "var(--mu)" }}>
            {`A ${v.assistant} já está atendendo no seu WhatsApp.`}
          </p>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s2) var(--s4)", display: "flex", flexDirection: "column" }}>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"✓"}
            </span>
            {v.l1}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"✓"}
            </span>
            {v.l2}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"✓"}
            </span>
            {v.l3}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"✓"}
            </span>
            {v.l4}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "42px", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
            <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"✓"}
            </span>
            {v.l5}
          </span>
          {' '}
        </section>
        {' '}
        <section style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)", background: "var(--acs)", border: "1px solid var(--ac)" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {"PRIMEIRA RECUPERAÇÃO"}
          </span>
          {' '}
          <span style={{ fontSize: "var(--t4)", lineHeight: "22px", fontWeight: "var(--w3)" }}>
            <span className="num">
              {v.pending}
            </span>
            {" conversas ficaram sem resposta nos últimos 30 dias"}
          </span>
          {' '}
          <span style={{ fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)" }}>
            {"A IA pode retomar essas conversas agora, com base no que cada cliente pediu."}
          </span>
          {' '}
          <button onClick={v.start} aria-pressed={v.startedAria} style={{ height: "44px", borderRadius: "var(--r1)", border: "0", background: v.btnBg, color: v.btnFg, fontSize: "var(--t3)", fontWeight: "var(--w3)", cursor: "pointer" }}>
            {v.btnTxt}
          </button>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <button onClick={v.finish} style={{ padding: "0", border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", height: "54px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {"Ir para o painel"}
        </button>
        {' '}
      </div>
      {' '}
    </div>
  );
}
