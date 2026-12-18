// View derivada (tools/dc2tsx.py) de design/OnbChip.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbChipView(v: any) {
  return (
    <div className={`rf s-OnbChip ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "380px", height: "380px", left: "0px", top: "160px", background: "var(--glow)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s6) 110px", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px" }}>
          {' '}
          <a href="#/onboarding/plano" aria-label="Voltar" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "var(--s1)" }} aria-label="Etapa 3 de 5">
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 3 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", lineHeight: "32px", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Conecte o chip da loja"}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t3)", lineHeight: "20px", color: "var(--mu)" }}>
            {"Use o número que seus clientes já conhecem. Ele continua funcionando no seu celular."}
          </p>
          {' '}
        </div>
        {' '}
        {v.waiting ? (
          <>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--s4)" }}>
              {' '}
              <div style={{ position: "relative", width: "224px", height: "224px", borderRadius: "var(--r3)", background: "#FFFFFF", padding: "var(--s3)", boxSizing: "border-box", overflow: "hidden" }}>
                {' '}
                {v.qrImg ? <img src={v.qrImg} alt="QR code para conectar o WhatsApp" width={200} height={200} style={{ display: "block", imageRendering: "pixelated" }} /> : <span role="status" style={{ display: "flex", width: 200, height: 200, alignItems: "center", justifyContent: "center", color: "#4A5450", fontSize: 13, fontWeight: "var(--w2)" }}>{v.qrErr || "Gerando QR code…"}</span>}
                {' '}
                <span className="scan" style={{ position: "absolute", left: "12px", right: "12px", height: "3px", borderRadius: "3px", background: "#2BD97C", boxShadow: "0 0 12px #2BD97C" }} />
                {' '}
              </div>
              {' '}
              <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--or)" }} />
                {v.waitLabel}
              </span>
              {' '}
            </section>
            {' '}
            <ol style={{ margin: "0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "var(--s3)", fontSize: "var(--t3)", lineHeight: "20px" }}>
              {' '}
              <li style={{ display: "flex", gap: "var(--s3)", alignItems: "flex-start" }}>
                <span style={{ flex: "none", width: "24px", height: "24px", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {"1"}
                </span>
                {"Abra o WhatsApp no celular do chip"}
              </li>
              {' '}
              <li style={{ display: "flex", gap: "var(--s3)", alignItems: "flex-start" }}>
                <span style={{ flex: "none", width: "24px", height: "24px", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {"2"}
                </span>
                {"Toque em Aparelhos conectados › Conectar aparelho"}
              </li>
              {' '}
              <li style={{ display: "flex", gap: "var(--s3)", alignItems: "flex-start" }}>
                <span style={{ flex: "none", width: "24px", height: "24px", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {"3"}
                </span>
                {"Aponte a câmera para o código acima"}
              </li>
              {' '}
            </ol>
            {' '}
          </>
        ) : null}
        {' '}
        {v.connected ? (
          <>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s7) var(--s5)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--s3)", textAlign: "center" }}>
              {' '}
              <span style={{ width: "84px", height: "84px", borderRadius: "50%", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5L20 7" />
                </svg>
              </span>
              {' '}
              <span style={{ fontSize: "var(--t6)", fontWeight: "var(--w3)" }}>
                {"Chip conectado"}
              </span>
              {' '}
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w2)" }}>
                {v.number}
              </span>
              {' '}
              <span style={{ fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)" }}>
                {"A partir de agora, cada conversa nova entra nas filas e a IA responde na hora."}
              </span>
              {' '}
            </section>
            {' '}
          </>
        ) : null}
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
        {' '}
        {v.waiting ? (
          <>
            {' '}
            <button onClick={v.simulate} style={{ height: "54px", borderRadius: "var(--r2)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t4)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {v.simulateLabel}
            </button>
            {' '}
          </>
        ) : null}
        {' '}
        {v.connected ? (
          <>
            {' '}
            <button onClick={v.next} style={{ padding: "0", border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", height: "54px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {"Continuar"}
            </button>
            {' '}
          </>
        ) : null}
        {' '}
      </div>
      {' '}
    </div>
  );
}
