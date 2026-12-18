// View derivada (tools/dc2tsx.py) de design/Main.dc.html — esqueleto fiel ao design.
import React from 'react';
import { StoreLogo } from '../components/Brand';
import { NotificationBell } from '../components/Notifications';
import { MobileTabBar } from '../components/MobileTabBar';

export function MainView(v: any) {
  return (
    <div className={`rf s-Main ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "230px", top: "380px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
            {' '}
            <StoreLogo height={44} compact />
            {' '}
            <div style={{ display: "flex", flexDirection: "column" }}>
              {' '}
              <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {`Olá, ${v.storeName}`}
              </span>
              {' '}
              <h1 style={{ margin: "0", fontSize: "var(--t7)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
                {"Painel"}
              </h1>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s2)" }}>
            {' '}
            <NotificationBell className="ntf-mob" placement="left" />
            {' '}
            <a href="#/perfil" className="g" aria-label="Meu perfil" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)", textDecoration: "none", fontWeight: "var(--w3)", fontSize: "var(--t3)" }}>
              {v.initials}
            </a>
            {' '}
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)" }}>
          {' '}
          <div className="g" role="group" aria-label="Período" style={{ display: "flex", padding: "var(--s1)", borderRadius: "var(--r2)", gap: "2px" }}>
            {' '}
            {(v.periods as any[]).map((p: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button onClick={p.pick} aria-pressed={p.on} style={{ border: "0", cursor: "pointer", height: "34px", padding: "0 var(--s4)", borderRadius: "var(--r1)", fontSize: "var(--t3)", fontWeight: "var(--w2)", background: p.bg, color: p.fg }}>
                  {p.label}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </div>
          {' '}
          <a href="#/assinatura" className="g" style={{ height: "42px", padding: "0 var(--s3)", borderRadius: "var(--r2)", display: "flex", flexDirection: "column", justifyContent: "center", textDecoration: "none", color: "var(--tx)", fontSize: "var(--t1)", fontWeight: "var(--w1)" }}>
            <span style={{ color: "var(--mu)" }}>
              {"Leads do mês"}
            </span>
            <span className="num" style={{ fontWeight: "var(--w3)", fontSize: "var(--t3)" }}>
              {v.leads}
            </span>
          </a>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)", height: "132px", boxSizing: "border-box" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Receita recuperada"}
            </span>
            {' '}
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", background: "var(--acs)", padding: "var(--s1) var(--s2)", borderRadius: "var(--rp)" }}>
              {v.d.delta}
            </span>
            {' '}
          </div>
          {' '}
          <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)" }}>
            {v.d.receita}
          </span>
          {' '}
          <svg role="img" aria-label="Tendência de receita recuperada em alta no período" width="100%" height="34" viewBox="0 0 300 34" preserveAspectRatio="none" style={{ display: "block" }}>
            <path d="M0 30 L30 27 L60 28 L90 22 L120 24 L150 17 L180 19 L210 12 L240 14 L270 6 L300 4" style={{ fill: "none", stroke: "var(--ac)", strokeWidth: "2.5", strokeLinecap: "round", strokeLinejoin: "round" }} vectorEffect="non-scaling-stroke" />
          </svg>
          {' '}
        </section>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s3)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Mensagens recebidas"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {v.d.msgs}
            </span>
            {' '}
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Conversas recuperadas"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {v.d.conv}
            </span>
            {' '}
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Vendas recuperadas"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.d.vendas}
            </span>
            {' '}
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4)", height: "88px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Taxa de recuperação"}
            </span>
            {' '}
            <span className="num" style={{ fontSize: "var(--t7)", fontWeight: "var(--w3)" }}>
              {v.d.taxa}
            </span>
            {' '}
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4) var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Funil de recuperação"}
            </h2>
            {' '}
            <a href="#/conversas" style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", textDecoration: "none" }}>
              {"Ver filas"}
            </a>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t2)" }}>
              <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {"Entraram em recuperação"}
              </span>
              <span className="num" style={{ fontWeight: "var(--w3)" }}>
                {v.d.f1}
              </span>
            </div>
            {' '}
            <div style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
              <div style={{ height: "6px", borderRadius: "var(--r0)", width: "100%", background: "var(--bl)" }} />
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t2)" }}>
              <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {"Responderam"}
              </span>
              <span className="num" style={{ fontWeight: "var(--w3)" }}>
                {v.d.f2}
              </span>
            </div>
            {' '}
            <div style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
              <div style={{ height: "6px", borderRadius: "var(--r0)", width: v.d.w2, background: "var(--or)" }} />
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t2)" }}>
              <span style={{ color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {"Compraram"}
              </span>
              <span className="num" style={{ fontWeight: "var(--w3)" }}>
                {v.d.vendas}
              </span>
            </div>
            {' '}
            <div style={{ height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
              <div style={{ height: "6px", borderRadius: "var(--r0)", width: v.d.w3, background: "var(--ac)" }} />
            </div>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <MobileTabBar active="painel" />
      {' '}
    </div>
  );
}
