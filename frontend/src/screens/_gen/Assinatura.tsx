// GERADO por tools/dc2tsx.py a partir de design/Assinatura.dc.html — esqueleto fiel ao design.
import React from 'react';

export function AssinaturaView(v: any) {
  return (
    <div className={`rf s-Assinatura ${v.tema}`} style={{ position: "relative", width: "390px", height: "1100px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "340px", height: "340px", left: "120px", top: "-140px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-160px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <a href="#/perfil" aria-label="Voltar para o perfil" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <h1 style={{ margin: "0", fontSize: "17px", fontWeight: "800" }}>
            {"Assinatura"}
          </h1>
          {' '}
          <span style={{ width: "44px" }} />
          {' '}
        </header>
        {' '}
        <section className="g" style={{ borderRadius: "24px", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "700" }}>
              {"Uso deste mês"}
            </span>
            <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", background: "var(--acs)", padding: "4px 8px", borderRadius: "999px" }}>
              {"Plano Crescimento"}
            </span>
          </div>
          {' '}
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
            <span className="num" style={{ fontSize: "34px", fontWeight: "800" }}>
              {"742"}
            </span>
            <span className="num" style={{ fontSize: "15px", color: "var(--mu)", fontWeight: "700" }}>
              {"de 1.000 leads"}
            </span>
          </div>
          {' '}
          <div style={{ height: "10px", borderRadius: "10px", background: "var(--line)" }}>
            <div style={{ height: "10px", borderRadius: "10px", width: "74%", background: "var(--ac)" }} />
          </div>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
            <span>
              {"258 leads restantes"}
            </span>
            <span>
              {"Renova em 01/12"}
            </span>
          </div>
          {' '}
          <p style={{ margin: "0", paddingTop: "10px", borderTop: "1px solid var(--line)", fontSize: "12px", lineHeight: "17px", color: "var(--mu)" }}>
            {"Lead é cada número novo que conversa com sua loja no mês. Clientes que voltam no mesmo mês não contam de novo."}
          </p>
          {' '}
        </section>
        {' '}
        <section style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
            {"Planos por lead"}
          </h2>
          {' '}
          <div role="radiogroup" aria-label="Planos" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {' '}
            {(v.plans as any[]).map((p: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button role="radio" aria-checked={p.on} onClick={p.pick} className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "14px", borderRadius: "18px", cursor: "pointer", textAlign: "left", color: "var(--tx)", outline: p.ring, outlineOffset: "-2px" }}>
                  {' '}
                  <span style={{ flex: "none", width: "20px", height: "20px", borderRadius: "50%", border: `2px solid ${p.dotB}`, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>
                    <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: p.dot }} />
                  </span>
                  {' '}
                  <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                    {' '}
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "15px", fontWeight: "800" }}>
                        {p.name}
                      </span>
                      {p.tag ? (
                        <>
                          <span style={{ fontSize: "10px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--line)", color: "var(--mu)" }}>
                            {p.tag}
                          </span>
                        </>
                      ) : null}
                    </span>
                    {' '}
                    <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                      {p.leads}{" · "}{p.per}
                    </span>
                    {' '}
                  </span>
                  {' '}
                  <span style={{ flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                    <span className="num" style={{ fontSize: "17px", fontWeight: "800" }}>
                      {p.price}
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
                      {p.unit}
                    </span>
                  </span>
                  {' '}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
          <p style={{ margin: "0", fontSize: "12px", lineHeight: "17px", color: "var(--mu)" }}>
            {"Passou do limite? Cada lead extra custa R$ 0,35, ou a IA pausa novos atendimentos. Você escolhe em Pagamento."}
          </p>
          {' '}
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
            {"Pagamento"}
          </h2>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {' '}
            <span style={{ flex: "none", width: "44px", height: "30px", borderRadius: "6px", background: "var(--line)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--mu)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
              </svg>
            </span>
            {' '}
            <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
              <span className="num" style={{ fontSize: "14px", fontWeight: "800" }}>
                {"Cartão •••• 4821"}
              </span>
              <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"Cobrança automática todo dia 1º"}
              </span>
            </span>
            {' '}
            <button style={{ height: "34px", padding: "0 10px", borderRadius: "10px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "12px", fontWeight: "800", cursor: "pointer" }}>
              {"Trocar"}
            </button>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid var(--line)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: "44px", fontSize: "13px", borderBottom: "1px solid var(--line)" }}>
              <span style={{ fontWeight: "700" }}>
                {"Novembro/2026"}
              </span>
              <span style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <span className="num" style={{ fontWeight: "800" }}>
                  {"R$ 247,00"}
                </span>
                <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--act)" }}>
                  {"Paga"}
                </span>
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: "44px", fontSize: "13px" }}>
              <span style={{ fontWeight: "700" }}>
                {"Outubro/2026"}
              </span>
              <span style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <span className="num" style={{ fontWeight: "800" }}>
                  {"R$ 247,00"}
                </span>
                <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--act)" }}>
                  {"Paga"}
                </span>
              </span>
            </div>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <footer className="g" style={{ position: "absolute", left: "0", right: "0", bottom: "0", padding: "14px 20px 28px", borderRadius: "24px 24px 0 0", borderBottom: "0", display: "flex", alignItems: "center", gap: "12px", boxSizing: "border-box" }}>
        {' '}
        <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "700" }}>
            {v.selLabel}
          </span>
          <span className="num" style={{ fontSize: "18px", fontWeight: "800" }}>
            {v.selPrice}
          </span>
        </span>
        {' '}
        <button style={{ height: "50px", padding: "0 20px", borderRadius: "16px", border: "0", background: "var(--ac)", color: "var(--onac)", fontSize: "15px", fontWeight: "800", cursor: "pointer" }}>
          {v.cta}
        </button>
        {' '}
      </footer>
      {' '}
    </div>
  );
}
