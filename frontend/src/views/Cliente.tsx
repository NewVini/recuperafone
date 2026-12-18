// View derivada (tools/dc2tsx.py) de design/Cliente.dc.html — esqueleto fiel ao design.
import React from 'react';
import { Face } from '../components/Face';
import { RecoveryControl } from '../components/Recovery';
import { FlowSection } from '../components/Flow';
import { MeetingSection } from '../components/Agenda';
import { MobileTabBar } from '../components/MobileTabBar';

export function ClienteView(v: any) {
  return (
    <div className={`rf s-Cliente ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "260px", height: "260px", left: "-120px", top: "520px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <a href={v.back} aria-label="Voltar para o chat" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
            {"Ficha do cliente"}
          </h1>
          {' '}
          <button aria-label="Editar cliente" onClick={v.edit} className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)", cursor: "pointer" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
          </button>
          {' '}
        </header>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s4)" }}>
            {' '}
            <span style={{ width: "60px", height: "60px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "var(--w3)", fontSize: "var(--t6)" }}>
              <Face src={v.c.avatar} initials={v.c.initials} />
            </span>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {' '}
              <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t6)" }}>
                {v.c.name}
              </span>
              {' '}
              <span className="num" style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {v.c.phone}
              </span>
              {' '}
              <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {`Cliente desde ${v.c.since}${v.c.source ? ` · via ${v.c.source.replace("Anúncio no ", "")}` : ""}`}
              </span>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap" }}>
            {' '}
            <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "var(--s1) var(--s2)", borderRadius: "var(--rp)", background: v.segBg, color: v.segFg }}>
              {v.segLabel}
            </span>
            {(v.c.tags as any[]).map((t: string) => (
              <span key={t} style={{ fontSize: "var(--t1)", fontWeight: "var(--w2)", padding: "var(--s1) var(--s2)", borderRadius: "var(--rp)", background: "var(--line)", color: "var(--tx)" }}>{t}</span>
            ))}
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--s2)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s3)", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Pedidos"}
            </span>
            <span className="num" style={{ fontSize: "var(--t6)", fontWeight: "var(--w3)" }}>
              {v.c.orders}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s3)", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Total gasto"}
            </span>
            <span className="num" style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)", lineHeight: "26px" }}>
              {v.c.total}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s3)", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
            <span style={{ fontSize: "var(--t1)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Recuperações"}
            </span>
            <span className="num" style={{ fontSize: "var(--t6)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.c.recoveries}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4) var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
            <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "3px var(--s2)", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)" }}>
              {"IA"}
            </span>
            {"Resumo do cliente"}
          </span>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)" }}>
            {v.c.aiSummaryShort ?? v.c.aiSummary ?? "A IA ainda está conhecendo este cliente."}
          </p>
          {' '}
        </section>
        {' '}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Histórico de conversas"}
            </h2>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {`${v.c.conversations.length} ${v.c.conversations.length === 1 ? "conversa" : "conversas"}`}
            </span>
          </div>
          {' '}
          {(v.c.conversations as any[]).slice(0, 3).map((x: any) => (
<a key={x.id} href={x.open ? `#/conversas/${x.id}` : undefined} className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2)", textDecoration: "none", color: "var(--tx)" }}>
            <span className="num" style={{ flex: "none", width: "44px", fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--mu)" }}>
              {x.date}
            </span>
            <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                {x.topicLong ?? x.topic ?? "Conversa"}
              </span>
              <span style={x.highlight ? { fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--act)" } : { fontSize: "var(--t2)", fontWeight: "var(--w1)", color: "var(--mu)" }}>
                {x.subtitle}
              </span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ color: "var(--mu)" }}>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </a>
          ))}
          {v.conv ? <section className="g" style={{ borderRadius: "var(--r3)", padding: "var(--s4) var(--s4)" }}><RecoveryControl conv={v.conv} onChanged={v.reload} /></section> : null}
          {v.conv && (v.conv.agendaOn || v.conv.appointments?.length) ? <section className="g" aria-label="Reunião" style={{ borderRadius: "var(--r3)", padding: "var(--s4) var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}><h3 style={{ margin: 0, fontSize: "var(--t1)", fontWeight: "var(--w3)", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--mu)" }}>{'Reunião'}</h3><MeetingSection conv={v.conv} onChanged={v.reload} /></section> : null}
          {v.conv?.flow ? <section className="g" aria-label="Fluxo" style={{ borderRadius: "var(--r3)", padding: "var(--s4) var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}><h3 style={{ margin: 0, fontSize: "var(--t1)", fontWeight: "var(--w3)", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--mu)" }}>{'Fluxo'}</h3><FlowSection conv={v.conv} onChanged={v.reload} /></section> : null}
          {' '}
        </section>
        {' '}
      </main>
      {' '}
      <MobileTabBar active="conversas" />
      {' '}
    </div>
  );
}
