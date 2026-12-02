// GERADO por tools/dc2tsx.py a partir de design/OnbPronto.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbProntoView(v: any) {
  return (
    <div className={`rf s-OnbPronto ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "420px", height: "420px", left: "-15px", top: "-120px", background: "var(--glow)" }} />
      {' '}
      <main style={{ position: "relative", padding: "56px 24px 0", display: "flex", flexDirection: "column", gap: "18px" }}>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", textAlign: "center" }}>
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
          <h1 style={{ margin: "0", fontSize: "28px", lineHeight: "34px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Tudo pronto, Larissa!"}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "14px", lineHeight: "20px", color: "var(--mu)" }}>
            {"A Rê já está atendendo no seu WhatsApp."}
          </p>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "6px 16px", display: "flex", flexDirection: "column" }}>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "12px", height: "42px", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
              {"✓"}
            </span>
            {"Plano Crescimento · 1.000 leads"}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "12px", height: "42px", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
              {"✓"}
            </span>
            {"Chip +55 85 99104-2280 conectado"}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "12px", height: "42px", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
              {"✓"}
            </span>
            {"IA “Rê” com tom amigável"}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "12px", height: "42px", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
              {"✓"}
            </span>
            {"128 produtos no estoque"}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "12px", height: "42px", fontSize: "14px", fontWeight: "700" }}>
            <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
              {"✓"}
            </span>
            {"3 filas padrão criadas"}
          </span>
          {' '}
        </section>
        {' '}
        <section style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px", background: "var(--acs)", border: "1px solid var(--ac)" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", letterSpacing: ".06em" }}>
            {"PRIMEIRA RECUPERAÇÃO"}
          </span>
          {' '}
          <span style={{ fontSize: "16px", lineHeight: "22px", fontWeight: "800" }}>
            <span className="num">
              {"46"}
            </span>
            {" conversas ficaram sem resposta nos últimos 30 dias"}
          </span>
          {' '}
          <span style={{ fontSize: "13px", lineHeight: "19px", color: "var(--mu)" }}>
            {"A IA pode retomar essas conversas agora, com base no que cada cliente pediu."}
          </span>
          {' '}
          <button onClick={v.start} aria-pressed={v.startedAria} style={{ height: "44px", borderRadius: "12px", border: "0", background: v.btnBg, color: v.btnFg, fontSize: "14px", fontWeight: "800", cursor: "pointer" }}>
            {v.btnTxt}
          </button>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <a href="#/painel" style={{ height: "54px", borderRadius: "16px", background: "var(--ac)", color: "var(--onac)", fontSize: "16px", fontWeight: "800", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {"Ir para o painel"}
        </a>
        {' '}
      </div>
      {' '}
    </div>
  );
}
