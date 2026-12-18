// View derivada (tools/dc2tsx.py) de design/Conversas.dc.html — esqueleto fiel ao design.
import React from 'react';
import { TagChips } from '../components/Tags';
import { Face } from '../components/Face';
import { MobileTabBar } from '../components/MobileTabBar';

export function ConversasView(v: any) {
  return (
    <div className={`rf s-Conversas ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "280px", height: "280px", left: "-160px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
            {' '}
            <h1 style={{ margin: "0", fontSize: "var(--t7)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Conversas"}
            </h1>
            {' '}
            <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--act)", background: "var(--acs)", padding: "var(--s1) var(--s3)", borderRadius: "var(--rp)" }}>
              <span className="live" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--ac)" }} />
              {"Ao vivo"}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s2)" }}>
            <a href="#/clientes" className="g" aria-label="Clientes" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="8" r="4" />
                <path d="M2 21a7 7 0 0 1 14 0" />
                <path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" />
              </svg>
            </a>
            {' '}
            <a href="#/filas" className="g" aria-label="Filas e regras" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" />
              </svg>
            </a>
          </div>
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
            {"Buscar conversa"}
          </span>
          {' '}
          <input type="search" placeholder="Buscar por nome, telefone ou produto" value={v.q} onChange={v.onSearch} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
          {' '}
        </label>
        {' '}
        <div className="chips" role="tablist" aria-label="Filas de atendimento" style={{ display: "flex", gap: "var(--s2)", overflowX: "auto", margin: "0 -20px", padding: "0 var(--s5)" }}>
          {' '}
          {(v.queues as any[]).map((q: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={q.on} onClick={q.pick} style={{ flex: "none", height: "38px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", background: q.bg, color: q.fg }}>
                {q.label}
                <span className="num" style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: "var(--line)" }}>
                  {q.count}
                </span>
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        {v.who ? <div className="cv-who-tabs" role="tablist" aria-label="Quem está atendendo">{(v.who as any[]).map((t: any) => <button key={t.key} type="button" role="tab" aria-selected={t.on} className={`cv-wt${t.on ? ' on' : ''}${t.warn ? ' warn' : ''}`} onClick={t.pick}>{t.label}{t.count != null ? <b className="num">{t.count}</b> : null}</button>)}</div> : null}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          {(v.items as any[]).map((c: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <a href={`#/conversas/${c.id}`} className="g" style={{ display: "flex", gap: "var(--s3)", padding: "var(--s3)", borderRadius: "var(--r3)", textDecoration: "none", color: "var(--tx)" }}>
                {' '}
                <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "var(--w3)", fontSize: "var(--t3)", background: c.avBg, color: c.avFg }}>
                  <Face src={c.avatar} initials={c.ini} />
                </span>
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
                  {' '}
                  <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--s2)" }}>
                    <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t4)" }}>
                      {c.name}
                    </span>
                    <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)", flex: "none" }}>
                      {c.time}
                    </span>
                  </span>
                  {' '}
                  <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {c.msg}
                    </span>
                    {c.unread ? (
                      <>
                        <span className="num" style={{ flex: "none", minWidth: "20px", height: "20px", borderRadius: "var(--r1)", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t1)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          {c.unread}
                        </span>
                      </>
                    ) : null}
                  </span>
                  {' '}
                  <span style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap" }}>
                    {' '}
                    <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w2)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: c.qBg, color: c.qFg }}>
                      {c.qLabel}
                    </span>
                    {c.whoBadge ? <span className={`cv-badge who ${c.whoBadge.cls}`} style={{ fontSize: "var(--t1)", padding: "3px var(--s2)" }}>{c.whoBadge.label}</span> : null}
                    {c.chip ? <span className="cv-badge chip" style={{ fontSize: "var(--t1)", padding: "3px var(--s2)" }}>{c.chip}</span> : null}
                    <TagChips tags={c.tags} />
                    {' '}
                    {c.sold ? (
                      <>
                        <span style={{ display: "flex", alignItems: "center", gap: "var(--s1)", fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: "var(--ac)", color: "var(--onac)" }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                          {"Venda recuperada"}
                        </span>
                      </>
                    ) : null}
                    {' '}
                    {c.status ? (
                      <>
                        <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w2)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: "var(--line)", color: "var(--mu)" }}>
                          {c.status}
                        </span>
                      </>
                    ) : null}
                    {' '}
                  </span>
                  {' '}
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
