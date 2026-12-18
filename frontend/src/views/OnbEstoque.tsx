// View derivada (tools/dc2tsx.py) de design/OnbEstoque.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbEstoqueView(v: any) {
  return (
    <div className={`rf s-OnbEstoque ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "540px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s6) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px" }}>
          {' '}
          <a href="#/onboarding/ia" aria-label="Voltar" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "var(--s1)" }} aria-label="Etapa 5 de 5">
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--ac)" }} />
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 5 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", lineHeight: "32px", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Traga seu estoque"}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t3)", lineHeight: "20px", color: "var(--mu)" }}>
            {"A IA só oferece o que tem em estoque e dá baixa sozinha quando vende."}
          </p>
          {' '}
        </div>
        {' '}
        <div role="radiogroup" aria-label="Como importar" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--s2)" }}>
          {' '}
          {(v.modes as any[]).map((m: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="radio" aria-checked={m.on} onClick={m.pick} style={{ height: "40px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: m.bg, color: m.fg }}>
                {m.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        {v.isCsv ? (
          <>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", display: "flex", alignItems: "center", gap: "var(--s3)" }}>
              {' '}
              <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "var(--r1)", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 2h9l5 5v15H6z" />
                  <path d="M14 2v6h6" />
                  <path d="M9 13h6M9 17h6" />
                </svg>
              </span>
              {' '}
              <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                  {v.fileName}
                </span>
                <span className="num" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {v.fileInfo}
                </span>
              </span>
              {' '}
              <button onClick={v.pickFile} style={{ height: "34px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t2)", fontWeight: "var(--w3)", cursor: "pointer" }}>
                {v.hasFile ? "Trocar" : "Escolher"}
              </button>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4) var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              {' '}
              <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: "var(--mu)", letterSpacing: ".06em" }}>
                {"COLUNAS RECONHECIDAS"}
              </span>
              {(v.mapping as any[]).map((m: any) => (
                <span key={m[0]} style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                  <span style={{ color: "var(--mu)" }}>{m[0]}</span>
                  <span style={{ color: m[2] ? "var(--act)" : "var(--or)" }}>{m[1]}</span>
                </span>
              ))}
              {' '}
            </section>
            {' '}
          </>
        ) : null}
        {' '}
        {v.isManual ? (
          <>
            {' '}
            <section className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              {' '}
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Cadastro manual"}
              </span>
              {' '}
              <span style={{ fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)" }}>
                {"Você adiciona produto, preço, variações e quantidade na tela Estoque depois do onboarding. Ideal para até 30 itens."}
              </span>
              {' '}
            </section>
            {' '}
          </>
        ) : null}
        {' '}
        {v.isSkip ? (
          <>
            {' '}
            <section style={{ borderRadius: "var(--r3)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)", background: "var(--ors)", border: "1px solid var(--gb)" }}>
              {' '}
              <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)", color: "var(--or)" }}>
                {"Sem estoque, a IA não confirma disponibilidade"}
              </span>
              {' '}
              <span style={{ fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)" }}>
                {"Ela vai responder dúvidas e passar a conversa para você quando o cliente quiser comprar."}
              </span>
              {' '}
            </section>
            {' '}
          </>
        ) : null}
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)" }}>
          {' '}
          <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              {"Baixa automática a cada venda"}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Inclusive vendas recuperadas pela IA"}
            </span>
          </span>
          {' '}
          <button role="switch" aria-checked={v.autoAria} aria-label="Baixa automática a cada venda" onClick={v.toggleAuto} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "var(--r2)", border: "0", cursor: "pointer", padding: "0", background: v.autoBg }}>
            <span style={{ position: "absolute", top: "3px", left: v.autoKnob, width: "20px", height: "20px", borderRadius: "50%", background: "#FFFFFF" }} />
          </button>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <button onClick={v.next} disabled={v.busy} style={{ padding: "0", border: "0", width: "100%", cursor: "pointer", fontFamily: "inherit", height: "54px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {v.cta}
        </button>
        {' '}
      </div>
      {' '}
    </div>
  );
}
