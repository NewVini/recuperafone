// View derivada (tools/dc2tsx.py) de design/Web-Onboarding.dc.html — esqueleto fiel ao design.
import React from 'react';
import { BrandLogo } from '../components/Brand';

export function WebOnboardingView(v: any) {
  return (
    <div className={`rf s-Web-Onboarding ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "stretch" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", bottom: "-200px", background: "var(--glow2)" }} />
      {' '}
      <aside className="g" style={{ position: "relative", flex: "1 1 260px", maxWidth: "320px", borderRadius: "28px", padding: "var(--s7) var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s6)", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "0 var(--s1)" }}>
          {' '}
          <BrandLogo height={56} />
          {' '}
        </div>
        {' '}
        <nav aria-label="Etapas" style={{ display: "flex", flexDirection: "column", gap: "var(--s1)" }}>
          {' '}
          {(v.steps as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button onClick={s.go} aria-current={s.cur} style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s3)", borderRadius: "var(--r2)", border: "0", background: s.bg, color: "var(--tx)", cursor: "pointer", textAlign: "left" }}>
                {' '}
                <span style={{ flex: "none", width: "32px", height: "32px", borderRadius: "var(--r1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "var(--t3)", fontWeight: "var(--w3)", background: s.dotBg, color: s.dotFg }}>
                  {s.mark}
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)" }}>
                    {s.t}
                  </span>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {s.d}
                  </span>
                </span>
                {' '}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </nav>
        {' '}
        <div style={{ marginTop: "auto", padding: "var(--s4)", borderRadius: "var(--r2)", background: "var(--line)", fontSize: "var(--t3)", lineHeight: "19px", color: "var(--mu)" }}>
          {"Precisa de ajuda? Nossa equipe configura com você por vídeo, sem custo."}
        </div>
        {' '}
      </aside>
      {' '}
      <section className="g" style={{ position: "relative", flex: "999 1 560px", minWidth: "0", borderRadius: "28px", padding: "var(--s8)", display: "flex", flexDirection: "column", gap: "var(--s6)", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", maxWidth: "720px" }}>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
            {v.kicker}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t9)", lineHeight: "40px", fontWeight: "var(--w3)", letterSpacing: "-.025em" }}>
            {v.title}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "var(--t4)", lineHeight: "24px", color: "var(--mu)" }}>
            {v.sub}
          </p>
          {' '}
        </div>
        {' '}
        {v.is2 ? (
          <>
            {' '}
            <div role="radiogroup" aria-label="Planos" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "var(--s4)" }}>
              {' '}
              {(v.plans as any[]).map((p: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={p.on} onClick={p.pick} style={{ borderRadius: "var(--r4)", padding: "var(--s6)", display: "flex", flexDirection: "column", gap: "var(--s3)", textAlign: "left", color: "var(--tx)", cursor: "pointer", background: "var(--glass2)", border: `2px solid ${p.border}` }}>
                    {' '}
                    <span style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                      <span style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                        {p.name}
                      </span>
                      {p.tag ? (
                        <>
                          <span className="pill" style={{ background: "var(--ac)", color: "var(--onac)" }}>
                            {p.tag}
                          </span>
                        </>
                      ) : null}
                    </span>
                    {' '}
                    <span className="num" style={{ fontSize: "var(--t9)", fontWeight: "var(--w3)" }}>
                      {p.price}
                      <span style={{ fontSize: "var(--t3)", color: "var(--mu)" }}>
                        {"/mês"}
                      </span>
                    </span>
                    {' '}
                    <span className="num" style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                      {p.leads}
                    </span>
                    {' '}
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", lineHeight: "19px" }}>
                      {p.desc}
                    </span>
                    {' '}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </>
        ) : null}
        {' '}
        {v.is3 ? (
          <>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s7)", alignItems: "center" }}>
              {' '}
              {v.waiting ? (
                <>
                  {' '}
                  <div style={{ flex: "none", width: "260px", height: "260px", borderRadius: "var(--r4)", background: "#FFFFFF", padding: "var(--s4)", boxSizing: "border-box" }}>
                    {v.qrImg ? <img src={v.qrImg} alt="QR code para conectar o WhatsApp" width={232} height={232} style={{ display: "block", imageRendering: "pixelated" }} /> : <span role="status" style={{ display: "flex", width: 232, height: 232, alignItems: "center", justifyContent: "center", color: "#4A5450", fontSize: 13, fontWeight: "var(--w2)" }}>{v.qrErr || "Gerando QR code…"}</span>}
                  </div>
                  {' '}
                </>
              ) : null}
              {' '}
              {v.connected ? (
                <>
                  {' '}
                  <div style={{ flex: "none", width: "260px", height: "260px", borderRadius: "var(--r4)", background: "var(--acs)", border: "1px solid var(--ac)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "var(--s3)", textAlign: "center" }}>
                    <span style={{ width: "76px", height: "76px", borderRadius: "50%", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5L20 7" />
                      </svg>
                    </span>
                    <span style={{ fontSize: "var(--t5)", fontWeight: "var(--w3)" }}>
                      {"Conectado"}
                    </span>
                    <span className="num" style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                      {v.number}
                    </span>
                  </div>
                  {' '}
                </>
              ) : null}
              {' '}
              <div style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
                {' '}
                <ol style={{ margin: "0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "var(--s3)", fontSize: "var(--t4)", lineHeight: "22px" }}>
                  {' '}
                  <li style={{ display: "flex", gap: "var(--s3)" }}>
                    <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {"1"}
                    </span>
                    {"Abra o WhatsApp no celular do chip da loja"}
                  </li>
                  {' '}
                  <li style={{ display: "flex", gap: "var(--s3)" }}>
                    <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {"2"}
                    </span>
                    {"Toque em Aparelhos conectados › Conectar aparelho"}
                  </li>
                  {' '}
                  <li style={{ display: "flex", gap: "var(--s3)" }}>
                    <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {"3"}
                    </span>
                    {"Aponte a câmera para o código ao lado"}
                  </li>
                  {' '}
                </ol>
                {' '}
                {v.waiting ? (
                  <>
                    <button onClick={v.simulate} className="btn" style={{ alignSelf: "flex-start" }}>
                      {"Já li o QR code"}
                    </button>
                  </>
                ) : null}
                {' '}
                {v.connected ? (
                  <>
                    <span style={{ fontSize: "var(--t3)", color: "var(--mu)", lineHeight: "21px" }}>
                      {"A partir de agora, cada conversa nova entra nas filas e a IA responde na hora."}
                    </span>
                  </>
                ) : null}
                {' '}
              </div>
              {' '}
            </div>
            {' '}
          </>
        ) : null}
        {' '}
        {v.is4 ? (
          <>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s6)", alignItems: "flex-start" }}>
              {' '}
              <div style={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
                {' '}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s3)" }}>
                  {' '}
                  <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                    {"Nome do assistente"}
                    <input className="fld" value={v.name} onChange={(e: any) => v.setName(e.target.value)} />
                  </label>
                  {' '}
                  <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                    {"Desconto máximo"}
                    <input className="fld" value={v.discount} onChange={(e: any) => v.setDiscount(e.target.value)} />
                  </label>
                  {' '}
                </div>
                {' '}
                <div role="radiogroup" aria-label="Tom de voz" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--s2)" }}>
                  {' '}
                  {(v.tons as any[]).map((t: any, i9: number) => (
                    <React.Fragment key={i9}>
                      {' '}
                      <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "42px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w3)", background: t.bg, color: t.fg }}>
                        {t.label}
                      </button>
                      {' '}
                    </React.Fragment>
                  ))}
                  {' '}
                </div>
                {' '}
                <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
                  {"O que a IA precisa saber"}
                  <textarea className="fld" rows={5} value={v.context} onChange={(e: any) => v.setContext(e.target.value)} />
                </label>
                {' '}
              </div>
              {' '}
              <div style={{ flex: "1 1 300px", borderRadius: "var(--r4)", padding: "var(--s5)", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
                {' '}
                <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: "var(--mu)", letterSpacing: ".06em" }}>
                  {"PRÉVIA"}
                </span>
                {' '}
                <div style={{ alignSelf: "flex-start", maxWidth: "85%", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2) var(--r2) var(--r2) var(--r0)", fontSize: "var(--t3)", lineHeight: "20px", background: "var(--line)" }}>
                  {"Oi, tem o Runner Pro no 38?"}
                </div>
                {' '}
                <div style={{ alignSelf: "flex-end", maxWidth: "90%", padding: "var(--s3) var(--s3)", borderRadius: "var(--r2) var(--r2) var(--r0) var(--r2)", fontSize: "var(--t3)", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
                  {v.preview}
                </div>
                {' '}
              </div>
              {' '}
            </div>
            {' '}
          </>
        ) : null}
        {' '}
        {v.is5 ? (
          <>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "stretch" }}>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "var(--r4)", border: "2px dashed var(--gb)", padding: "var(--s7)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "var(--s3)", textAlign: "center" }}>
                {' '}
                <span style={{ width: "56px", height: "56px", borderRadius: "var(--r2)", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 2h9l5 5v15H6z" />
                    <path d="M14 2v6h6" />
                    <path d="M9 13h6M9 17h6" />
                  </svg>
                </span>
                {' '}
                <span style={{ fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                  {v.fileName}
                </span>
                {' '}
                <span className="num" style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                  {v.fileInfo}
                </span>
                {' '}
                <button className="btn" onClick={v.pickFile} style={{ height: "36px" }}>
                  {v.hasFile ? "Trocar arquivo" : "Escolher arquivo"}
                </button>
                {' '}
              </div>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "var(--r4)", padding: "var(--s5)", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
                {' '}
                <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", color: "var(--mu)", letterSpacing: ".06em" }}>
                  {"COLUNAS RECONHECIDAS"}
                </span>
                  {(v.mapping as any[]).map((m: any) => (
                    <span key={m[0]} style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                      <span style={{ color: "var(--mu)" }}>{m[0]}</span>
                      <span style={{ color: m[2] ? "var(--act)" : "var(--or)" }}>{m[1]}</span>
                    </span>
                  ))}
                {' '}
                <label style={{ display: "flex", alignItems: "center", gap: "var(--s3)", fontSize: "var(--t3)", fontWeight: "var(--w2)", paddingTop: "var(--s2)", borderTop: "1px solid var(--line)" }}>
                  <input type="checkbox" checked={v.auto} onChange={(e: any) => v.setAuto(e.target.checked)} style={{ width: "18px", height: "18px", margin: "0", accentColor: "#2BD97C" }} />
                  {"Dar baixa automática a cada venda"}
                </label>
                {' '}
              </div>
              {' '}
            </div>
            {' '}
          </>
        ) : null}
        {' '}
        {v.is6 ? (
          <>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "stretch" }}>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "var(--r4)", padding: "var(--s2) var(--s5)", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column" }}>
                {' '}
                <span style={{ display: "flex", gap: "var(--s3)", alignItems: "center", height: "48px", fontSize: "var(--t4)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {"Plano "}{v.planName}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "var(--s3)", alignItems: "center", height: "48px", fontSize: "var(--t4)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {v.l2}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "var(--s3)", alignItems: "center", height: "48px", fontSize: "var(--t4)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {v.l3}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "var(--s3)", alignItems: "center", height: "48px", fontSize: "var(--t4)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {v.l4}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "var(--s3)", alignItems: "center", height: "48px", fontSize: "var(--t4)", fontWeight: "var(--w2)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "var(--w3)" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {v.l5}
                </span>
                {' '}
              </div>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "var(--r4)", padding: "var(--s6)", background: "var(--acs)", border: "1px solid var(--ac)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
                {' '}
                <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", letterSpacing: ".06em" }}>
                  {"PRIMEIRA RECUPERAÇÃO"}
                </span>
                {' '}
                <span style={{ fontSize: "var(--t6)", lineHeight: "27px", fontWeight: "var(--w3)" }}>
                  {`${v.pending} conversas ficaram sem resposta nos últimos 30 dias`}
                </span>
                {' '}
                <span style={{ fontSize: "var(--t3)", lineHeight: "21px", color: "var(--mu)" }}>
                  {"A IA pode retomar cada uma com base no que o cliente pediu."}
                </span>
                {' '}
                <button onClick={v.startRecovery} className="btn pri" style={{ alignSelf: "flex-start", marginTop: "auto" }}>
                  {"Começar recuperação"}
                </button>
                {' '}
              </div>
              {' '}
            </div>
            {' '}
          </>
        ) : null}
        {' '}
        <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", gap: "var(--s3)", paddingTop: "var(--s5)", borderTop: "1px solid var(--line)" }}>
          {' '}
          {v.canBack ? (
            <>
              <button onClick={v.back} className="btn">
                {"Voltar"}
              </button>
            </>
          ) : null}
          {' '}
          {v.atStart ? (
            <>
              <a href="#/cadastro" className="btn">
                {"Voltar"}
              </a>
            </>
          ) : null}
          {' '}
          {v.notLast ? (
            <>
              <button onClick={v.next} className="btn pri" style={{ minWidth: "160px" }}>
                {v.nextLabel}
              </button>
            </>
          ) : null}
          {' '}
          {v.is6 ? (
            <>
              <button onClick={v.finish} className="btn pri" style={{ minWidth: "160px" }}>
                {"Ir para o painel"}
              </button>
            </>
          ) : null}
          {' '}
        </div>
        {' '}
      </section>
      {' '}
    </div>
  );
}
