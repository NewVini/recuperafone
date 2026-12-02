// GERADO por tools/dc2tsx.py a partir de design/Main.dc.html — esqueleto fiel ao design.
import React from 'react';

export function MainView(v: any) {
  return (
    <div className={`rf s-Main ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "340px", height: "340px", left: "-140px", top: "-120px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "230px", top: "380px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {' '}
            <div style={{ width: "40px", height: "40px", borderRadius: "14px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 12a8 8 0 1 1-3-6.2" />
                <path d="M20 4v5h-5" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column" }}>
              {' '}
              <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
                {"Olá, Loja Aurora"}
              </span>
              {' '}
              <h1 style={{ margin: "0", fontSize: "22px", fontWeight: "800", letterSpacing: "-.02em" }}>
                {"Painel"}
              </h1>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "8px" }}>
            {' '}
            <a href="#/conversas" className="g" aria-label="Notificações: 3 novas" style={{ position: "relative", width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <span style={{ position: "absolute", top: "10px", right: "11px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
            </a>
            {' '}
            <a href="#/perfil" className="g" aria-label="Meu perfil" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)", textDecoration: "none", fontWeight: "800", fontSize: "14px" }}>
              {"LA"}
            </a>
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
          {' '}
          <div className="g" role="group" aria-label="Período" style={{ display: "flex", padding: "4px", borderRadius: "14px", gap: "2px" }}>
            {' '}
            {(v.periods as any[]).map((p: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button onClick={p.pick} aria-pressed={p.on} style={{ border: "0", cursor: "pointer", height: "34px", padding: "0 14px", borderRadius: "10px", fontSize: "13px", fontWeight: "700", background: p.bg, color: p.fg }}>
                  {p.label}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
          <a href="#/assinatura" className="g" style={{ height: "42px", padding: "0 12px", borderRadius: "14px", display: "flex", flexDirection: "column", justifyContent: "center", textDecoration: "none", color: "var(--tx)", fontSize: "11px", fontWeight: "600" }}>
            <span style={{ color: "var(--mu)" }}>
              {"Leads do mês"}
            </span>
            <span className="num" style={{ fontWeight: "800", fontSize: "13px" }}>
              {"742 / 1.000"}
            </span>
          </a>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px", height: "132px", boxSizing: "border-box" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Receita recuperada"}
            </span>
            {' '}
            <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", background: "var(--acs)", padding: "4px 8px", borderRadius: "999px" }}>
              {v.d.delta}
            </span>
            {' '}
          </div>
          {' '}
          <span className="num" style={{ fontSize: "34px", fontWeight: "800" }}>
            {v.d.receita}
          </span>
          {' '}
          <svg role="img" aria-label="Tendência de receita recuperada em alta no período" width="100%" height="34" viewBox="0 0 300 34" preserveAspectRatio="none" style={{ display: "block" }}>
            <path d="M0 30 L30 27 L60 28 L90 22 L120 24 L150 17 L180 19 L210 12 L240 14 L270 6 L300 4" style={{ fill: "none", stroke: "var(--ac)", strokeWidth: "2.5", strokeLinecap: "round", strokeLinejoin: "round" }} vectorEffect="non-scaling-stroke" />
          </svg>
          {' '}
        </section>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "14px", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Mensagens recebidas"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "26px", fontWeight: "800" }}>
              {v.d.msgs}
            </span>
            {' '}
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "14px", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Conversas recuperadas"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "26px", fontWeight: "800" }}>
              {v.d.conv}
            </span>
            {' '}
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "14px", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Vendas recuperadas"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "26px", fontWeight: "800", color: "var(--act)" }}>
              {v.d.vendas}
            </span>
            {' '}
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "20px", padding: "14px", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Taxa de recuperação"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "26px", fontWeight: "800" }}>
              {v.d.taxa}
            </span>
            {' '}
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "16px 18px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
              {"Funil de recuperação"}
            </h2>
            {' '}
            <a href="#/conversas" style={{ fontSize: "12px", fontWeight: "700", textDecoration: "none" }}>
              {"Ver filas"}
            </a>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                {"Entraram em recuperação"}
              </span>
              <span className="num" style={{ fontWeight: "800" }}>
                {v.d.f1}
              </span>
            </div>
            {' '}
            <div style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <div style={{ height: "6px", borderRadius: "6px", width: "100%", background: "var(--bl)" }} />
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                {"Responderam"}
              </span>
              <span className="num" style={{ fontWeight: "800" }}>
                {v.d.f2}
              </span>
            </div>
            {' '}
            <div style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <div style={{ height: "6px", borderRadius: "6px", width: v.d.w2, background: "var(--or)" }} />
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
              <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                {"Compraram"}
              </span>
              <span className="num" style={{ fontWeight: "800" }}>
                {v.d.vendas}
              </span>
            </div>
            {' '}
            <div style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
              <div style={{ height: "6px", borderRadius: "6px", width: v.d.w3, background: "var(--ac)" }} />
            </div>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <nav className="g" aria-label="Navegação principal" style={{ position: "absolute", left: "12px", right: "12px", bottom: "20px", height: "68px", borderRadius: "24px", display: "flex", alignItems: "center", padding: "0 6px", boxSizing: "border-box" }}>
        {' '}
        <a href="#/painel" aria-current="page" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--act)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px", background: "var(--acs)" }}>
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
