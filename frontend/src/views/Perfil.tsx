// View derivada (tools/dc2tsx.py) de design/Perfil.dc.html — esqueleto fiel ao design.
import React from 'react';
import { MobileTabBar } from '../components/MobileTabBar';

export function PerfilView(v: any) {
  return (
    <div className={`rf s-Perfil ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box", transition: "background .3s" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "280px", height: "280px", left: "220px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", height: "44px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Meu perfil"}
          </h1>
          {' '}
        </header>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", alignItems: "center", gap: "var(--s4)" }}>
          {' '}
          <span style={{ flex: "none", width: "60px", height: "60px", borderRadius: "var(--r3)", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "var(--w3)", fontSize: "var(--t6)" }}>
            {v.u.initials}
          </span>
          {' '}
          <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
            {' '}
            <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t5)" }}>
              {v.u.name}
            </span>
            {' '}
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {`${v.u.title ?? ""} · ${v.storeName}`}
            </span>
            {' '}
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {v.u.email}
            </span>
            {' '}
          </span>
          {' '}
          <button aria-label="Editar perfil" onClick={v.edit} style={{ flex: "none", width: "44px", height: "44px", borderRadius: "var(--r2)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
          </button>
          {' '}
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
            {"Aparência"}
          </h2>
          {' '}
          <div role="radiogroup" aria-label="Tema" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s2)" }}>
            {' '}
            {(v.temas as any[]).map((t: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "44px", borderRadius: "var(--r2)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center", gap: "var(--s2)", background: t.bg, color: t.fg }}>
                  <span style={{ width: "16px", height: "16px", borderRadius: "50%", border: "1px solid var(--gb)", background: t.sw }} />
                  {t.label}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <nav className="g" aria-label="Conta" style={{ borderRadius: "var(--r4)", padding: "var(--s1) var(--s4)", display: "flex", flexDirection: "column" }}>
          {' '}
          <a href="#/assinatura" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                {"Assinatura e pagamento"}
              </span>
              <span className="num" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {v.planLine}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"›"}
            </span>
          </a>
          {' '}
          <a href="#/config" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                {"Dados da empresa"}
              </span>
              <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {"CNPJ, endereço, horário"}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"›"}
            </span>
          </a>
          {' '}
          <a href="#/equipe" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                {"Equipe e segurança"}
              </span>
              <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {v.teamLine}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"›"}
            </span>
          </a>
          {' '}
          {v.owner ? <a href="#/disparos" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", textDecoration: "none", color: "var(--tx)", borderTop: "1px solid var(--line)" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                {"Disparos"}
              </span>
              <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {"Mensagens para clientes, no ritmo humano"}
              </span>
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "var(--w3)" }} aria-hidden="true">
              {"›"}
            </span>
          </a> : null}
        </nav>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s2) var(--s4)", display: "flex", flexDirection: "column" }}>
          {' '}
          {(v.notifs as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", height: "52px", borderBottom: "1px solid var(--line)" }}>
                {' '}
                <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                  {s.label}
                </span>
                {' '}
                <button role="switch" aria-checked={s.aria} aria-label={s.label} onClick={s.toggle} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "var(--r2)", border: "0", cursor: "pointer", padding: "0", background: s.swBg }}>
                  <span style={{ position: "absolute", top: "3px", left: s.knob, width: "20px", height: "20px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
                {' '}
              </div>
              {' '}
            </React.Fragment>
          ))}
          {' '}
          <a href="#/login" onClick={v.logout} style={{ display: "flex", alignItems: "center", height: "48px", color: "var(--rd)", fontSize: "var(--t3)", fontWeight: "var(--w3)", textDecoration: "none" }}>
            {"Sair da conta"}
          </a>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <MobileTabBar active="perfil" />
      {' '}
    </div>
  );
}
