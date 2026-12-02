// GERADO por tools/dc2tsx.py a partir de design/OnbEstoque.dc.html — esqueleto fiel ao design.
import React from 'react';

export function OnbEstoqueView(v: any) {
  return (
    <div className={`rf s-OnbEstoque ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "340px", height: "340px", left: "-140px", top: "-140px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "540px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 24px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", gap: "12px", height: "44px" }}>
          {' '}
          <a href="#/onboarding/ia" aria-label="Voltar" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "4px" }} aria-label="Etapa 5 de 5">
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
            <span style={{ height: "4px", borderRadius: "4px", background: "var(--ac)" }} />
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", letterSpacing: ".06em" }}>
            {"ETAPA 5 DE 5"}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "26px", lineHeight: "32px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Traga seu estoque"}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "14px", lineHeight: "20px", color: "var(--mu)" }}>
            {"A IA só oferece o que tem em estoque e dá baixa sozinha quando vende."}
          </p>
          {' '}
        </div>
        {' '}
        <div role="radiogroup" aria-label="Como importar" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "6px" }}>
          {' '}
          {(v.modes as any[]).map((m: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="radio" aria-checked={m.on} onClick={m.pick} style={{ height: "40px", borderRadius: "12px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "12px", fontWeight: "800", background: m.bg, color: m.fg }}>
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
            <section className="g" style={{ borderRadius: "20px", padding: "14px", display: "flex", alignItems: "center", gap: "12px" }}>
              {' '}
              <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "12px", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 2h9l5 5v15H6z" />
                  <path d="M14 2v6h6" />
                  <path d="M9 13h6M9 17h6" />
                </svg>
              </span>
              {' '}
              <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14px", fontWeight: "800" }}>
                  {"estoque-aurora.csv"}
                </span>
                <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                  {"128 produtos · 412 variações"}
                </span>
              </span>
              {' '}
              <button style={{ height: "34px", padding: "0 10px", borderRadius: "10px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "12px", fontWeight: "800", cursor: "pointer" }}>
                {"Trocar"}
              </button>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "20px", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
              {' '}
              <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--mu)", letterSpacing: ".06em" }}>
                {"COLUNAS RECONHECIDAS"}
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ color: "var(--mu)" }}>
                  {"nome_produto"}
                </span>
                <span style={{ color: "var(--act)" }}>
                  {"Produto ✓"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ color: "var(--mu)" }}>
                  {"cod"}
                </span>
                <span style={{ color: "var(--act)" }}>
                  {"SKU ✓"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ color: "var(--mu)" }}>
                  {"valor_venda"}
                </span>
                <span style={{ color: "var(--act)" }}>
                  {"Preço ✓"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ color: "var(--mu)" }}>
                  {"qtd"}
                </span>
                <span style={{ color: "var(--act)" }}>
                  {"Quantidade ✓"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "700" }}>
                <span style={{ color: "var(--mu)" }}>
                  {"tam_cor"}
                </span>
                <span style={{ color: "var(--or)" }}>
                  {"Variação · revisar"}
                </span>
              </span>
              {' '}
            </section>
            {' '}
          </>
        ) : null}
        {' '}
        {v.isManual ? (
          <>
            {' '}
            <section className="g" style={{ borderRadius: "20px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
              {' '}
              <span style={{ fontSize: "15px", fontWeight: "800" }}>
                {"Cadastro manual"}
              </span>
              {' '}
              <span style={{ fontSize: "13px", lineHeight: "19px", color: "var(--mu)" }}>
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
            <section style={{ borderRadius: "20px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px", background: "var(--ors)", border: "1px solid var(--gb)" }}>
              {' '}
              <span style={{ fontSize: "15px", fontWeight: "800", color: "var(--or)" }}>
                {"Sem estoque, a IA não confirma disponibilidade"}
              </span>
              {' '}
              <span style={{ fontSize: "13px", lineHeight: "19px", color: "var(--mu)" }}>
                {"Ela vai responder dúvidas e passar a conversa para você quando o cliente quiser comprar."}
              </span>
              {' '}
            </section>
            {' '}
          </>
        ) : null}
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
          {' '}
          <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontSize: "14px", fontWeight: "700" }}>
              {"Baixa automática a cada venda"}
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Inclusive vendas recuperadas pela IA"}
            </span>
          </span>
          {' '}
          <button role="switch" aria-checked={v.autoAria} aria-label="Baixa automática a cada venda" onClick={v.toggleAuto} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "13px", border: "0", cursor: "pointer", padding: "0", background: v.autoBg }}>
            <span style={{ position: "absolute", top: "3px", left: v.autoKnob, width: "20px", height: "20px", borderRadius: "50%", background: "#FFFFFF" }} />
          </button>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
      <div style={{ position: "absolute", left: "24px", right: "24px", bottom: "36px" }}>
        {' '}
        <a href="#/onboarding/pronto" style={{ height: "54px", borderRadius: "16px", background: "var(--ac)", color: "var(--onac)", fontSize: "16px", fontWeight: "800", textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {v.cta}
        </a>
        {' '}
      </div>
      {' '}
    </div>
  );
}
