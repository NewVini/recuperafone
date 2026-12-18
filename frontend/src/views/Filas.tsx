// View derivada (tools/dc2tsx.py) de design/Filas.dc.html — esqueleto fiel ao design.
import React from 'react';
import { MobileTabBar } from '../components/MobileTabBar';
import { Select } from '../components/ui/Select';

export function FilasView(v: any) {
  return (
    <div className={`rf s-Filas ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "420px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <a href="#/conversas" aria-label="Voltar para conversas" className="g" style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
            {"Filas e regras"}
          </h1>
          {' '}
          <button aria-label="Nova fila" onClick={v.focusNew} style={{ width: "44px", height: "44px", borderRadius: "var(--r2)", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
          {' '}
          {(v.queues as any[]).map((q: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3) var(--s4)", borderRadius: "var(--r3)", opacity: q.op }}>
                {' '}
                <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: q.color }} />
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  {' '}
                  <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                    <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t3)" }}>
                      {q.name}
                    </span>
                    <span className="num" style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "2px var(--s2)", borderRadius: "var(--rp)", background: "var(--line)" }}>
                      {q.count}
                    </span>
                  </span>
                  {' '}
                  <span style={{ fontSize: "var(--t2)", lineHeight: "16px", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {q.rule}
                  </span>
                  {' '}
                </span>
                {' '}
                <button role="switch" aria-checked={q.aria} aria-label={q.aLabel} onClick={q.toggle} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "var(--r2)", border: "0", cursor: "pointer", padding: "0", background: q.swBg }}>
                  <span style={{ position: "absolute", top: "3px", left: q.knob, width: "20px", height: "20px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
                {' '}
              </div>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Nova fila"}
            </h2>
            <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: "var(--acs)", color: "var(--act)" }}>
              {"Rascunho"}
            </span>
          </div>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"Nome da fila "}
            <input type="text" ref={v.nameRef} value={v.name} onChange={(e: any) => v.setName(e.target.value)} style={{ height: "40px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w2)", padding: "0 var(--s3)", outline: "none" }} />
            {' '}
          </label>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Entra na fila quando"}
            </span>
            {' '}
            {(v.conds as any[]).map((c: any, k: number) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
                <span style={{ flex: "none", width: "26px", fontSize: "var(--t1)", fontWeight: "var(--w3)", color: "var(--act)" }}>{k === 0 ? "SE" : "E"}</span>
                <label style={{ flex: "1.3", display: "flex" }}>
                  <span className="sr">{"Campo"}</span>
                  <Select className="sel" style={{ flex: "1" }} value={c.field} onChange={(e: any) => v.setCond(k, { field: e.target.value })}>
                    {(v.fieldOpts(k) as any[]).map((o: any) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
                  </Select>
                </label>
                <label style={{ flex: "1", display: "flex" }}>
                  <span className="sr">{"Operador"}</span>
                  <Select className="sel" style={{ flex: "1" }} value={c.op} onChange={(e: any) => v.setCond(k, { op: e.target.value })}>
                    {(v.opOpts(c.field) as any[]).map((o: any) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
                  </Select>
                </label>
                <label style={{ flex: "1", display: "flex" }}>
                  <span className="sr">{"Valor"}</span>
                  <input className="sel" value={c.value} onChange={(e: any) => v.setCond(k, { value: e.target.value })} style={{ flex: "1", width: "0", outline: "none" }} />
                </label>
              </div>
            ))}
            {' '}
            <button type="button" onClick={v.addCond} style={{ alignSelf: "flex-start", height: "32px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px dashed var(--gb)", background: "transparent", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {"+ Adicionar condição"}
            </button>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Então"}
            </span>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
              {' '}
              <label style={{ flex: "1.6", display: "flex" }}>
                <span className="sr">
                  {"Ação"}
                </span>
                <Select className="sel" style={{ flex: "1" }} value={v.action} onChange={(e: any) => v.setAction(e.target.value)}>
                  <option value="ai_followup">
                    {"IA envia follow-up"}
                  </option>
                  <option value="assign_agent">
                    {"Atribuir a atendente"}
                  </option>
                  <option value="offer_coupon">
                    {"Oferecer cupom"}
                  </option>
                </Select>
              </label>
              {' '}
              <label style={{ flex: "1", display: "flex" }}>
                <span className="sr">
                  {"Quando"}
                </span>
                <Select className="sel" style={{ flex: "1" }} value={v.when} onChange={(e: any) => v.setWhen(e.target.value)}>
                  <option value="24 h">
                    {"após 24h"}
                  </option>
                  <option value="6 h">
                    {"após 6h"}
                  </option>
                  <option value="48 h">
                    {"após 48h"}
                  </option>
                </Select>
              </label>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          {v.err ? <p role="alert" style={{ margin: 0, color: "var(--rd)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>{v.err}</p> : null}
          <button onClick={v.save} disabled={v.saving} style={{ height: "48px", borderRadius: "var(--r2)", border: "0", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t4)", fontWeight: "var(--w3)", cursor: "pointer" }}>
            {"Salvar fila"}
          </button>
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
