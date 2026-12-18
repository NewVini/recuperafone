// View derivada (tools/dc2tsx.py) de design/Web-Filas.dc.html — esqueleto fiel ao design.
import React from 'react';
import { WebSidebar } from '../components/WebSidebar';
import { Select } from '../components/ui/Select';

export function WebFilasView(v: any) {
  return (
    <div className={`rf s-Web-Filas ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="filas" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Cada conversa entra na primeira fila cujas regras ela cumpre, de cima para baixo"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Filas e regras"}
            </h1>
          </div>
          {' '}
          <button className="btn pri" onClick={v.newQueue}>
            {"+ Nova fila"}
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", maxWidth: "380px", borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--mu)", padding: "var(--s1) var(--s2)", letterSpacing: ".06em" }}>
              {"ORDEM DE PRIORIDADE"}
            </span>
            {' '}
            {(v.queues as any[]).map((q: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button onClick={q.pick} aria-pressed={q.on} style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3)", borderRadius: "var(--r2)", border: `1px solid ${q.border}`, background: q.bg, color: "var(--tx)", cursor: "pointer", textAlign: "left" }}>
                  {' '}
                  <span className="num" style={{ flex: "none", width: "22px", fontSize: "var(--t3)", fontWeight: "var(--w3)", color: "var(--mu)" }}>
                    {q.pos}
                  </span>
                  {' '}
                  <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: q.color }} />
                  {' '}
                  <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                      {q.name}
                    </span>
                    <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                      {q.summary}
                    </span>
                  </span>
                  {' '}
                  <span className="num" style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: "var(--line)" }}>
                    {q.count}
                  </span>
                  {' '}
                </button>
                {' '}
              </React.Fragment>
            ))}
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "999 1 460px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", alignItems: "flex-end" }}>
              {' '}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                {"Nome da fila"}
                <input className="fld" value={v.sel.name} onChange={(e: any) => v.setName(e.target.value)} />
              </label>
              {' '}
              <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", height: "42px", padding: "0 var(--s4)", borderRadius: "var(--r1)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                <span className="num">
                  {v.sel.count}
                </span>
                {" clientes se encaixam agora"}
              </span>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Entra nesta fila quando"}
              </h2>
              {' '}
              {(v.sel.conds as any[]).map((c: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <div style={{ display: "grid", gridTemplateColumns: "44px minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 42px", gap: "var(--s2)", alignItems: "center" }}>
                    {' '}
                    <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)" }}>
                      {c.join}
                    </span>
                    {' '}
                    <label>
                      <span className="sr">
                        {"Campo"}
                      </span>
                      <Select className="fld" value={c.field} onChange={(e: any) => v.setCond(i7, { field: e.target.value })}>
                        {(v.fieldOpts as any[]).map((o: any) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
                      </Select>
                    </label>
                    {' '}
                    <label>
                      <span className="sr">
                        {"Operador"}
                      </span>
                      <Select className="fld" value={c.op} onChange={(e: any) => v.setCond(i7, { op: e.target.value })}>
                        {(v.opOpts(c.field) as any[]).map((o: any) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
                      </Select>
                    </label>
                    {' '}
                    <label>
                      <span className="sr">
                        {"Valor"}
                      </span>
                      <input className="fld" value={c.val} onChange={(e: any) => v.setCond(i7, { value: e.target.value })} />
                    </label>
                    {' '}
                    <button aria-label="Remover condição" onClick={() => v.removeCond(i7)} className="btn" style={{ width: "42px", padding: "0" }}>
                      {"×"}
                    </button>
                    {' '}
                  </div>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
              <button className="btn" onClick={v.addCond} style={{ alignSelf: "flex-start", borderStyle: "dashed", color: "var(--act)" }}>
                {"+ Adicionar condição"}
              </button>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Sequência automática"}
              </h2>
              {' '}
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                {' '}
                {(v.sel.steps as any[]).map((s: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--s4)", padding: "var(--s3) var(--s4)", borderRadius: "var(--r2)", background: "var(--line)" }}>
                      {' '}
                      <span className="num" style={{ flex: "none", width: "64px", fontSize: "var(--t3)", fontWeight: "var(--w3)", color: "var(--act)" }}>
                        {s.when}
                      </span>
                      {' '}
                      <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                          {s.what}
                        </span>
                        <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                          {s.detail}
                        </span>
                      </span>
                      {' '}
                      <button className="btn" onClick={() => v.editStep(i8)} style={{ height: "32px", padding: "0 var(--s3)", fontSize: "var(--t2)" }}>
                        {"Editar"}
                      </button>
                      {' '}
                    </div>
                    {' '}
                  </React.Fragment>
                ))}
                {' '}
              </div>
              {' '}
              <button className="btn" onClick={v.addStep} style={{ alignSelf: "flex-start", borderStyle: "dashed", color: "var(--act)" }}>
                {"+ Adicionar etapa"}
              </button>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s3)", justifyContent: "flex-end", paddingTop: "var(--s4)", borderTop: "1px solid var(--line)" }}>
              {' '}
              {v.err ? <span role="alert" style={{ color: "var(--rd)", fontSize: "var(--t3)", fontWeight: "var(--w2)", alignSelf: "center" }}>{v.err}</span> : null}
              <button className="btn" onClick={v.togglePause} disabled={!v.sel.id}>
                {v.sel.active === false ? "Reativar fila" : "Pausar fila"}
              </button>
              <button className="btn pri" onClick={v.save} disabled={v.saving}>
                {"Salvar regras"}
              </button>
              {' '}
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
    </div>
  );
}
