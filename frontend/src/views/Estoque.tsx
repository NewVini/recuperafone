// View derivada (tools/dc2tsx.py) de design/Estoque.dc.html — esqueleto fiel ao design.
import React from 'react';
import { MobileTabBar } from '../components/MobileTabBar';

export function EstoqueView(v: any) {
  return (
    <div className={`rf s-Estoque ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {v.overlay}
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "480px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Estoque"}
          </h1>
          {' '}
          <div style={{ display: "flex", gap: "var(--s2)" }}>
            {' '}
            <button className="g" onClick={v.importCsv} aria-label="Importar planilha CSV" style={{ height: "44px", padding: "0 var(--s3)", borderRadius: "var(--r2)", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w3)", cursor: "pointer", display: "flex", alignItems: "center", gap: "var(--s2)" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12" />
                <path d="M7 8l5-5 5 5" />
                <path d="M5 21h14" />
              </svg>
              {"CSV"}
            </button>
            {' '}
            <button aria-label="Adicionar produto" onClick={v.newProduct} style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--s2)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s3)", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Produtos"}
            </span>
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {v.sum.totalLabel}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s3)", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Em baixa"}
            </span>
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)", color: "var(--or)" }}>
              {v.sum.low}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s3)", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Saídas via IA"}
            </span>
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.aiOut}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        {v.lastSale ? <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2)", background: "var(--acs)", border: "1px solid var(--gb)" }}>
          {' '}
          <span style={{ flex: "none", width: "30px", height: "30px", borderRadius: "var(--r1)", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M5 12h14" />
            </svg>
          </span>
          {' '}
          <span style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
            <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
              {`${v.lastSale?.product} · ${v.lastSale?.deltaLabel} un.`}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {`${(v.lastSale?.description ?? "").replace(" pela IA", "")}${v.lastSale?.customer ? " de " + v.lastSale.customer : ""} · ${v.lastSale?.ago}`}
            </span>
          </span>
          {' '}
        </div> : null}
        {' '}
        <label className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px", padding: "0 var(--s4)", borderRadius: "var(--r2)", boxSizing: "border-box", color: "var(--mu)" }}>
          {' '}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          {' '}
          <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {"Buscar produto"}
          </span>
          {' '}
          <input type="search" placeholder="Buscar produto ou SKU" value={v.q} onChange={v.onSearch} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
          {' '}
        </label>
        {' '}
        <div role="tablist" aria-label="Filtro de estoque" style={{ display: "flex", gap: "var(--s2)" }}>
          {' '}
          {(v.filters as any[]).map((f: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "36px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w2)", background: f.bg, color: f.fg }}>
                {f.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          {(v.items as any[]).map((p: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button type="button" onClick={() => v.adjust(p)} aria-label={`Editar ${p.name}`} className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3)", borderRadius: "var(--r2)", width: "100%", textAlign: "left", color: "var(--tx)", cursor: "pointer", fontFamily: "inherit" }}>
                {' '}
                <span className={`pe-thumb lg${p.image ? '' : ' empty'}`} aria-hidden="true">
                  {p.image ? <img src={p.image} alt="" loading="lazy" width={46} height={46} /> : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>}
                </span>
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "3px" }}>
                  {' '}
                  <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                    {p.name}
                  </span>
                  {' '}
                  <span className="num" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {p.sku}{" · "}{p.price}
                  </span>
                  {' '}
                  <span style={{ height: "4px", borderRadius: "var(--r0)", background: "var(--line)" }}>
                    <span style={{ display: "block", height: "4px", borderRadius: "var(--r0)", width: p.w, background: p.color }} />
                  </span>
                  {' '}
                </span>
                {' '}
                <span style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                  <span className="num" style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                    {p.qty}
                  </span>
                  <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: p.tc }}>
                    {p.state}
                  </span>
                </span>
                {' '}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {v.stateEl}
        </div>
        {' '}
      </main>
      {' '}
      <MobileTabBar active="estoque" />
      {' '}
    </div>
  );
}
