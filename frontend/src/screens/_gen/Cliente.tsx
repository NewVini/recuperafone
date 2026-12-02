// GERADO por tools/dc2tsx.py a partir de design/Cliente.dc.html — esqueleto fiel ao design.
import React from 'react';

export function ClienteView(v: any) {
  return (
    <div className={`rf s-Cliente ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "360px", height: "300px", left: "20px", top: "-120px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "260px", height: "260px", left: "-120px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <a href="#/conversas/c_carla" aria-label="Voltar para o chat" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <h1 style={{ margin: "0", fontSize: "17px", fontWeight: "800" }}>
            {"Ficha do cliente"}
          </h1>
          {' '}
          <button aria-label="Editar cliente" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)", cursor: "pointer" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
          </button>
          {' '}
        </header>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {' '}
            <span style={{ width: "60px", height: "60px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "20px" }}>
              {"CM"}
            </span>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {' '}
              <span style={{ fontWeight: "800", fontSize: "19px" }}>
                {"Carla Mendes"}
              </span>
              {' '}
              <span className="num" style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
                {"+55 85 98812-4471"}
              </span>
              {' '}
              <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"Cliente desde 12/03/2026 · via Instagram"}
              </span>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {' '}
            <span style={{ fontSize: "11px", fontWeight: "800", padding: "4px 9px", borderRadius: "999px", background: "var(--ac)", color: "var(--onac)" }}>
              {"Recuperada"}
            </span>
            {' '}
            <span style={{ fontSize: "11px", fontWeight: "700", padding: "4px 9px", borderRadius: "999px", background: "var(--line)", color: "var(--tx)" }}>
              {"Calçado 38"}
            </span>
            {' '}
            <span style={{ fontSize: "11px", fontWeight: "700", padding: "4px 9px", borderRadius: "999px", background: "var(--line)", color: "var(--tx)" }}>
              {"Compra à noite"}
            </span>
            {' '}
            <span style={{ fontSize: "11px", fontWeight: "700", padding: "4px 9px", borderRadius: "999px", background: "var(--line)", color: "var(--tx)" }}>
              {"Prefere pix"}
            </span>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "18px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
              {"Pedidos"}
            </span>
            <span className="num" style={{ fontSize: "20px", fontWeight: "800" }}>
              {"3"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "18px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
              {"Total gasto"}
            </span>
            <span className="num" style={{ fontSize: "17px", fontWeight: "800", lineHeight: "26px" }}>
              {"R$ 829,70"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "18px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
              {"Recuperações"}
            </span>
            <span className="num" style={{ fontSize: "20px", fontWeight: "800", color: "var(--act)" }}>
              {"1"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "20px", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "6px" }}>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "800" }}>
            <span style={{ fontSize: "10px", fontWeight: "800", padding: "3px 7px", borderRadius: "6px", background: "var(--acs)", color: "var(--act)" }}>
              {"IA"}
            </span>
            {"Resumo do cliente"}
          </span>
          {' '}
          <p style={{ margin: "0", fontSize: "13px", lineHeight: "19px", color: "var(--mu)" }}>
            {"Responde melhor a partir das 19h. Hesita pelo frete; fechou após oferta de frete grátis. Interesse recorrente em tênis de corrida."}
          </p>
          {' '}
        </section>
        {' '}
        <section style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
              {"Histórico de conversas"}
            </h2>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"4 conversas"}
            </span>
          </div>
          {' '}
          <a href="#/conversas/c_carla" className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "16px", textDecoration: "none", color: "var(--tx)" }}>
            <span className="num" style={{ flex: "none", width: "44px", fontSize: "12px", fontWeight: "800", color: "var(--mu)" }}>
              {"20/11"}
            </span>
            <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Runner Pro 38"}
              </span>
              <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--act)" }}>
                {"Venda recuperada · R$ 349,90"}
              </span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ color: "var(--mu)" }}>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </a>
          {' '}
          <a href="#/conversas/c_carla" className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "16px", textDecoration: "none", color: "var(--tx)" }}>
            <span className="num" style={{ flex: "none", width: "44px", fontSize: "12px", fontWeight: "800", color: "var(--mu)" }}>
              {"02/09"}
            </span>
            <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Dúvida sobre troca"}
              </span>
              <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--mu)" }}>
                {"Resolvido pela IA"}
              </span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ color: "var(--mu)" }}>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </a>
          {' '}
          <a href="#/conversas/c_carla" className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "16px", textDecoration: "none", color: "var(--tx)" }}>
            <span className="num" style={{ flex: "none", width: "44px", fontSize: "12px", fontWeight: "800", color: "var(--mu)" }}>
              {"14/05"}
            </span>
            <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {"Kit meias esportivas"}
              </span>
              <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--mu)" }}>
                {"Compra · R$ 129,90"}
              </span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ color: "var(--mu)" }}>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </a>
          {' '}
        </section>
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
