// View derivada (tools/dc2tsx.py) de design/OnbIA.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbIAView(v: any) {
  return (
    <div className={`rf s-OnbIA ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-160px", top: "560px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s6) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px" }}>
          {' '}
          <a href="#/onboarding/chip" aria-label="Voltar" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "var(--s1)" }} aria-label="Etapa 4 de 5">
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }} />
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 4 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", lineHeight: "32px", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Ensine a IA sobre sua loja"}
          </h1>
          {' '}
        </div>
        {' '}
        <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
          {"Nome do assistente"}
          <input className="fld" type="text" value={v.name} onChange={(e: any) => v.setName(e.target.value)} />
        </label>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"Tom de voz"}
          </span>
          {' '}
          <div role="radiogroup" aria-label="Tom de voz" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--s2)" }}>
            {' '}
            {(v.tons as any[]).map((t: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "40px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w3)", background: t.bg, color: t.fg }}>
                  {t.label}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
        </div>
        {' '}
        <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
          {"O que a IA precisa saber "}
          <textarea className="fld" rows="4" style={{ resize: "none", lineHeight: "20px", fontWeight: "var(--w0)" }} value={v.context} onChange={(e: any) => v.setContext(e.target.value)} placeholder="O que você vende, prazos, formas de pagamento, regras de desconto…" defaultValue={"Vendemos calçados esportivos. Entrega em 24h em Fortaleza. Pix, cartão em até 3x. Desconto máximo de 10%."} />
          {' '}
        </label>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"A IA pode"}
          </span>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s2)" }}>
            {' '}
            {(v.perms as any[]).map((p: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button aria-pressed={p.on} onClick={p.toggle} style={{ height: "34px", padding: "0 var(--s3)", borderRadius: "var(--rp)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: p.bg, color: p.fg }}>
                  {p.label}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: "var(--mu)", letterSpacing: ".06em" }}>
            {"PRÉVIA DA PRIMEIRA RESPOSTA"}
          </span>
          {' '}
          <div style={{ alignSelf: "flex-end", maxWidth: "290px", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2) var(--r2) var(--r0) var(--r2)", fontSize: "var(--t3)", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
            {v.preview}
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <button onClick={v.next} disabled={v.busy} style={{ padding: "0", border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", height: "54px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {"Continuar"}
        </button>
        {' '}
      </div>
      {' '}
    </div>
  );
}
