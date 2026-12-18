// View derivada (tools/dc2tsx.py) de design/Clientes.dc.html — esqueleto fiel ao design.
import React from 'react';
import { Face } from '../components/Face';
import { MobileTabBar } from '../components/MobileTabBar';

export function ClientesView(v: any) {
  return (
    <div className={`rf s-Clientes ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "280px", height: "280px", left: "-160px", top: "480px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "baseline", gap: "var(--s2)" }}>
            <h1 style={{ margin: "0", fontSize: "var(--t7)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Clientes"}
            </h1>
            <span className="num" style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
              {v.total}
            </span>
          </div>
          {' '}
          <button aria-label="Exportar clientes" onClick={v.exportCsv} className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)", cursor: "pointer" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V3" />
              <path d="M7 10l5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
          </button>
          {' '}
        </header>
        {' '}
        <label className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "46px", padding: "0 var(--s4)", borderRadius: "var(--r2)", boxSizing: "border-box", color: "var(--mu)" }}>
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
          <input type="search" placeholder="Nome, telefone ou etiqueta" value={v.q} onChange={v.onSearch} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
          {' '}
        </label>
        {' '}
        <div className="chips" role="tablist" aria-label="Segmentos" style={{ display: "flex", gap: "var(--s2)", overflowX: "auto", margin: "0 -20px", padding: "0 var(--s5)" }}>
          {' '}
          {(v.segs as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={s.on} onClick={s.pick} style={{ flex: "none", height: "38px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w2)", background: s.bg, color: s.fg }}>
                {s.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          {(v.items as any[]).map((c: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <a href={`#/clientes/${c.id}`} className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3)", borderRadius: "var(--r3)", textDecoration: "none", color: "var(--tx)" }}>
                {' '}
                <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "var(--w3)", fontSize: "var(--t3)", background: c.avBg, color: c.avFg }}>
                  <Face src={c.avatar} initials={c.ini} />
                </span>
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "3px" }}>
                  {' '}
                  <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t4)" }}>
                    {c.name}
                  </span>
                  {' '}
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {c.last}
                  </span>
                  {' '}
                  <span style={{ display: "flex", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w2)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: c.tBg, color: c.tFg }}>
                      {c.tag}
                    </span>
                  </span>
                  {' '}
                </span>
                {' '}
                <span style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                  <span className="num" style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                    {c.total}
                  </span>
                  <span className="num" style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w2)" }}>
                    {c.orders}
                  </span>
                </span>
                {' '}
              </a>
              {' '}
            </React.Fragment>
          ))}
          {' '}
          {v.stateEl}
        </div>
        {' '}
      </main>
      {' '}
      <MobileTabBar active="conversas" />
      {' '}
    </div>
  );
}
