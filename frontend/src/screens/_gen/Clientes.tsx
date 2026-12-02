// GERADO por tools/dc2tsx.py a partir de design/Clientes.dc.html — esqueleto fiel ao design.
import React from 'react';

export function ClientesView(v: any) {
  return (
    <div className={`rf s-Clientes ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "320px", height: "320px", left: "140px", top: "-140px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "280px", height: "280px", left: "-160px", top: "480px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
            <h1 style={{ margin: "0", fontSize: "24px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Clientes"}
            </h1>
            <span className="num" style={{ fontSize: "14px", color: "var(--mu)", fontWeight: "700" }}>
              {"1.284"}
            </span>
          </div>
          {' '}
          <button aria-label="Exportar clientes" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)", cursor: "pointer" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V3" />
              <path d="M7 10l5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
          </button>
          {' '}
        </header>
        {' '}
        <label className="g" style={{ display: "flex", alignItems: "center", gap: "10px", height: "46px", padding: "0 14px", borderRadius: "16px", boxSizing: "border-box", color: "var(--mu)" }}>
          {' '}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          {' '}
          <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {"Buscar cliente"}
          </span>
          {' '}
          <input type="search" placeholder="Nome, telefone ou etiqueta" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
          {' '}
        </label>
        {' '}
        <div className="chips" role="tablist" aria-label="Segmentos" style={{ display: "flex", gap: "8px", overflowX: "auto", margin: "0 -20px", padding: "0 20px" }}>
          {' '}
          {(v.segs as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={s.on} onClick={s.pick} style={{ flex: "none", height: "38px", padding: "0 12px", borderRadius: "12px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "13px", fontWeight: "700", background: s.bg, color: s.fg }}>
                {s.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          {(v.items as any[]).map((c: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <a href="#/clientes/cus_carla" className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "18px", textDecoration: "none", color: "var(--tx)" }}>
                {' '}
                <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "14px", background: c.avBg, color: c.avFg }}>
                  {c.ini}
                </span>
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "3px" }}>
                  {' '}
                  <span style={{ fontWeight: "800", fontSize: "15px" }}>
                    {c.name}
                  </span>
                  {' '}
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {c.last}
                  </span>
                  {' '}
                  <span style={{ display: "flex", gap: "6px" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", padding: "2px 8px", borderRadius: "999px", background: c.tBg, color: c.tFg }}>
                      {c.tag}
                    </span>
                  </span>
                  {' '}
                </span>
                {' '}
                <span style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                  <span className="num" style={{ fontSize: "15px", fontWeight: "800" }}>
                    {c.total}
                  </span>
                  <span className="num" style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "700" }}>
                    {c.orders}
                  </span>
                </span>
                {' '}
              </a>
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
        <a href="#/conversas" aria-current="page" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--act)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px", background: "var(--acs)" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
          </span>
          {"Conversas"}
        </a>
        {' '}
        <a href="#/estoque" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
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
