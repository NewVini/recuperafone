// View derivada (tools/dc2tsx.py) de design/Web-Config.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AIConfigPanel } from '../components/AIConfigPanel';
import { WebSidebar } from '../components/WebSidebar';
import { Select } from '../components/ui/Select';

export function WebConfigView(v: any) {
  return (
    <div className={`rf s-Web-Config ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="config" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Chip, assistente de IA, respostas e integrações"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Configuração"}
            </h1>
          </div>
          {' '}
          <button className="btn pri" onClick={v.save}>
            {"Salvar alterações"}
          </button>
          {' '}
        </header>
        {' '}
        <div className="g" role="tablist" aria-label="Seções" style={{ display: "flex", flexWrap: "wrap", gap: "var(--s1)", padding: "var(--s1)", borderRadius: "var(--r2)", alignSelf: "flex-start" }}>
          {' '}
          {(v.tabs as any[]).map((t: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={t.on} onClick={t.pick} style={{ height: "38px", padding: "0 var(--s4)", borderRadius: "var(--r1)", border: "0", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w3)", background: t.bg, color: t.fg }}>
                {t.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)", alignItems: "flex-start" }}>
          {' '}
          <div style={{ flex: "999 1 520px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
            {' '}
            {v.isWa ? (
              <>
                {v.waModePanel}
                {v.multiChip ? null : <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "center" }}>
                  {' '}
                  <span style={{ flex: "none", width: "56px", height: "56px", borderRadius: "var(--r3)", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="6" y="2" width="12" height="20" rx="3" />
                      <path d="M11 18h2" />
                    </svg>
                  </span>
                  {' '}
                  <span style={{ flex: "1 1 220px", display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
                    <span style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                      {v.chipNumber}
                    </span>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                      {v.chipSince}
                    </span>
                  </span>
                  {' '}
                  <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                    {v.chipLabel}
                  </span>
                  {' '}
                  <span style={{ display: "flex", gap: "var(--s2)" }}>
                    {v.chipOk ? (
                      <button className="btn" onClick={v.sync} disabled={v.syncing} title="Traz para o painel as conversas que o chip já tem no WhatsApp">
                        {v.syncing ? "Sincronizando…" : "Sincronizar conversas"}
                      </button>
                    ) : null}
                    {v.browserMode ? null : (
                      <>
                        <button className="btn" onClick={v.showQr}>
                          {"Ver QR code"}
                        </button>
                        <button className="btn" onClick={v.disconnect}>
                          {v.chipOk ? "Desconectar" : "Conectar"}
                        </button>
                      </>
                    )}
                  </span>
                  {' '}
                </section>}
                {' '}
                <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
                  {' '}
                  <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                    {"Horário de atendimento"}
                  </h2>
                  {' '}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--s3)" }}>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                      {"Segunda a sexta"}
                      <input className="fld" value={v.hours.weekdays} onChange={(e: any) => v.setHours({ weekdays: e.target.value })} />
                    </label>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                      {"Sábado"}
                      <input className="fld" value={v.hours.saturday} onChange={(e: any) => v.setHours({ saturday: e.target.value })} />
                    </label>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                      {"Fora do horário"}
                      <Select className="fld" value={v.hours.outOfHours} onChange={(e: any) => v.setHours({ outOfHours: e.target.value })}>
                        <option value="normal">{"IA responde normalmente"}</option>
                        <option value="agenda">{"IA avisa e agenda retorno"}</option>
                        <option value="silencio">{"Não responder"}</option>
                      </Select>
                    </label>
                    {' '}
                  </div>
                  {' '}
                </section>
                {' '}
              </>
            ) : null}
            {' '}
            {v.isIa ? (
              <>
                {' '}
                <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
                  <AIConfigPanel initialTab="id" showSandbox={false} />
                </section>
                {' '}
              </>
            ) : null}
            {' '}
            {v.isResp ? (
              <>
                {' '}
                <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
                  {' '}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 var(--s3)" }}>
                    <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                      {"Respostas rápidas"}
                    </h2>
                    <button className="btn pri" onClick={v.newQuick} style={{ height: "36px" }}>
                      {"+ Nova"}
                    </button>
                  </div>
                  {' '}
                  <table>
                    <thead>
                      <tr>
                        <th>
                          {"Atalho"}
                        </th>
                        <th>
                          {"Mensagem"}
                        </th>
                        <th>
                          {"Usos no mês"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(v.quick as any[]).map((q: any) => (
                        <tr key={q.id}>
                          <td className="num" style={{ fontWeight: "var(--w3)", color: "var(--act)" }}>{q.shortcut}</td>
                          <td style={{ whiteSpace: "normal" }}>{q.text}</td>
                          <td className="num">{"—"}</td>
                        </tr>
                      ))}
</tbody>
                  </table>
                  {' '}
                </section>
                {' '}
              </>
            ) : null}
            {' '}
            {v.isAud ? v.audioPanel : null}
            {v.isLoja ? v.logoPanel : null}
            {v.isInt ? (
              <>
                {' '}
                <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--s4)" }}>
                  {' '}
                  <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                      {"Pagamento por pix"}
                    </span>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", lineHeight: "19px" }}>
                      {"A IA envia a chave e confirma o pagamento para marcar a venda."}
                    </span>
                    <button className="btn pri" onClick={v.integration} style={{ alignSelf: "flex-start" }}>
                      {"Conectar"}
                    </button>
                  </div>
                  {' '}
                  <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                      {"Link de pagamento"}
                    </span>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", lineHeight: "19px" }}>
                      {"Gera link de cartão dentro da conversa."}
                    </span>
                    <button className="btn" onClick={v.integration} style={{ alignSelf: "flex-start" }}>
                      {"Conectar"}
                    </button>
                  </div>
                  {' '}
                  <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                      {"Loja virtual"}
                    </span>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", lineHeight: "19px" }}>
                      {"Sincroniza estoque e carrinhos abandonados."}
                    </span>
                    <button className="btn" onClick={v.integration} style={{ alignSelf: "flex-start" }}>
                      {"Conectar"}
                    </button>
                  </div>
                  {' '}
                  <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
                    <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                      {"Webhook / API"}
                    </span>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", lineHeight: "19px" }}>
                      {"Envia eventos de venda recuperada para o seu sistema."}
                    </span>
                    <button className="btn" onClick={v.integration} style={{ alignSelf: "flex-start" }}>
                      {"Gerar chave"}
                    </button>
                  </div>
                  {' '}
                </section>
                {' '}
                {v.agendaPanel}
              </>
            ) : null}
            {' '}
          </div>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Teste a IA"}
              </h2>
              <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                {"Sandbox"}
              </span>
            </div>
            {' '}
            {v.sb.res ? <>
            <div style={{ alignSelf: "flex-start", maxWidth: "85%", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2) var(--r2) var(--r2) var(--r0)", fontSize: "var(--t3)", lineHeight: "20px", background: "var(--line)" }}>{v.sb.q}</div>
            <div data-testid="ai-reply" style={{ alignSelf: "flex-end", maxWidth: "85%", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2) var(--r2) var(--r0) var(--r2)", fontSize: "var(--t3)", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>{v.sb.res.reply}</div>
            <span data-testid="ai-sources" style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>{`Usou: ${v.sb.res.sourcesSummary ?? v.sb.res.sources.join(" · ")}`}</span>
          </> : null}
          <form onSubmit={v.sb.send} style={{ display: "flex", gap: "var(--s2)", marginTop: "var(--s1)" }}>
            <label style={{ display: "flex", gap: "var(--s2)", flex: "1" }}>
              <span className="sr">{"Mensagem de teste"}</span>
              <input className="fld" placeholder="Escreva como se fosse um cliente…" value={v.sb.msg} onChange={(e: any) => v.sb.setMsg(e.target.value)} />
            </label>
            <button className="btn pri" style={{ flex: "none" }} disabled={v.sb.busy}>{"Enviar"}</button>
          </form>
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
