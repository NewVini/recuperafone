// GERADO por tools/dc2tsx.py a partir de design/Estoque.dc.html — esqueleto fiel ao design.
import React from 'react';

export function EstoqueView(v: any) {
  return (
    <div className={`rf s-Estoque ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "320px", height: "320px", left: "-140px", top: "-120px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "480px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "24px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Estoque"}
          </h1>
          {' '}
          <div style={{ display: "flex", gap: "8px" }}>
            {' '}
            <button className="g" style={{ height: "44px", padding: "0 12px", borderRadius: "14px", color: "var(--tx)", fontSize: "13px", fontWeight: "800", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12" />
                <path d="M7 8l5-5 5 5" />
                <path d="M5 21h14" />
              </svg>
              {"CSV"}
            </button>
            {' '}
            <button aria-label="Adicionar produto" style={{ width: "44px", height: "44px", borderRadius: "14px", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "18px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
              {"Produtos"}
            </span>
            <span className="num" style={{ fontSize: "22px", fontWeight: "800" }}>
              {"128"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "18px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
              {"Em baixa"}
            </span>
            <span className="num" style={{ fontSize: "22px", fontWeight: "800", color: "var(--or)" }}>
              {"6"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "18px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
              {"Saídas via IA"}
            </span>
            <span className="num" style={{ fontSize: "22px", fontWeight: "800", color: "var(--act)" }}>
              {"87"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "16px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
          {' '}
          <span style={{ flex: "none", width: "30px", height: "30px", borderRadius: "10px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M5 12h14" />
            </svg>
          </span>
          {' '}
          <span style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
            <span style={{ fontSize: "13px", fontWeight: "800" }}>
              {"Runner Pro 38 preto · −1 un."}
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Venda recuperada de Carla M. · há 2 min"}
            </span>
          </span>
          {' '}
        </div>
        {' '}
        <label className="g" style={{ display: "flex", alignItems: "center", gap: "10px", height: "44px", padding: "0 14px", borderRadius: "14px", boxSizing: "border-box", color: "var(--mu)" }}>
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
          <input type="search" placeholder="Buscar produto ou SKU" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
          {' '}
        </label>
        {' '}
        <div role="tablist" aria-label="Filtro de estoque" style={{ display: "flex", gap: "8px" }}>
          {' '}
          {(v.filters as any[]).map((f: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "36px", padding: "0 12px", borderRadius: "12px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "13px", fontWeight: "700", background: f.bg, color: f.fg }}>
                {f.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          {(v.items as any[]).map((p: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "16px" }}>
                {' '}
                <span style={{ flex: "none", width: "42px", height: "42px", borderRadius: "12px", background: "var(--line)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--mu)" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 8l-9-5-9 5 9 5 9-5z" />
                    <path d="M3 8v8l9 5 9-5V8" />
                  </svg>
                </span>
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "3px" }}>
                  {' '}
                  <span style={{ fontSize: "14px", fontWeight: "800" }}>
                    {p.name}
                  </span>
                  {' '}
                  <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {p.sku}{" · "}{p.price}
                  </span>
                  {' '}
                  <span style={{ height: "4px", borderRadius: "4px", background: "var(--line)" }}>
                    <span style={{ display: "block", height: "4px", borderRadius: "4px", width: p.w, background: p.color }} />
                  </span>
                  {' '}
                </span>
                {' '}
                <span style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                  <span className="num" style={{ fontSize: "18px", fontWeight: "800" }}>
                    {p.qty}
                  </span>
                  <span style={{ fontSize: "11px", fontWeight: "800", color: p.tc }}>
                    {p.state}
                  </span>
                </span>
                {' '}
              </div>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
      </main>
      {' '}
      <nav className="g" aria-label="Navegação principal" style={{ position: "absolute", left: "12px", right: "12px", bottom: "20px", height: "68px", borderRadius: "24px", display: "flex", alignItems: "center", padding: "0 6px", boxSizing: "border-box" }}>
        {' '}
        <a href="#/painel" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-4 3 3 5-6" />
            </svg>
          </span>
          {"Painel"}
        </a>
        {' '}
        <a href="#/conversas" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
          </span>
          {"Conversas"}
        </a>
        {' '}
        <a href="#/estoque" aria-current="page" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--act)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px", background: "var(--acs)" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 8l-9-5-9 5 9 5 9-5z" />
              <path d="M3 8v8l9 5 9-5V8" />
              <path d="M12 13v8" />
            </svg>
          </span>
          {"Estoque"}
        </a>
        {' '}
        <a href="#/config" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="17" cy="18" r="2" />
            </svg>
          </span>
          {"Config."}
        </a>
        {' '}
        <a href="#/perfil" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          {"Perfil"}
        </a>
        {' '}
      </nav>
      {' '}
    </div>
  );
}
