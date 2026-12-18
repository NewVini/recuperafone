// View derivada (tools/dc2tsx.py) de design/Config.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AIConfigPanel } from '../components/AIConfigPanel';
import { MobileTabBar } from '../components/MobileTabBar';
import { Select } from '../components/ui/Select';

export function ConfigView(v: any) {
  return (
    <div className={`rf s-Config ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-160px", top: "560px", background: "var(--glow2)" }} />
      {' '}
      <main className="app-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", padding: "var(--s6) var(--s5) 110px", display: "flex", flexDirection: "column", gap: "var(--s4)" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "var(--t7)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
            {"Configuração"}
          </h1>
          {' '}
          <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)", background: "var(--acs)", padding: "var(--s1) var(--s3)", borderRadius: "var(--rp)" }}>
            {v.steps}
          </span>
          {' '}
        </header>
        {' '}
        {v.logoCard}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
            {' '}
            <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "var(--r2)", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="3" />
                <path d="M11 18h2" />
              </svg>
            </span>
            {' '}
            <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t4)" }}>
                {"Chip do WhatsApp"}
              </span>
              <span className="num" style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                {v.chipNumber}
              </span>
            </span>
            {' '}
            <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w3)", color: v.chipOk ? "var(--act)" : "var(--or)" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: v.chipOk ? "var(--ac)" : "var(--or)" }} />
              {v.chipLabel}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "var(--s2)" }}>
            {' '}
            <button onClick={v.showQr} style={{ flex: "1", height: "40px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {"Ver QR code"}
            </button>
            {' '}
            <button onClick={v.changeChip} style={{ flex: "1", height: "40px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {"Trocar chip"}
            </button>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)", display: "flex", alignItems: "center", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t1)", fontWeight: "var(--w3)", padding: "3px var(--s2)", borderRadius: "var(--r0)", background: "var(--acs)", color: "var(--act)" }}>
              {"IA"}
            </span>
            {"Assistente de atendimento"}
          </h2>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"Nome do assistente "}
            <input className="fld" type="text" value={v.name} onChange={(e: any) => v.setName(e.target.value)} onBlur={v.saveBasics} />
            {' '}
          </label>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            {' '}
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Tom de voz"}
            </span>
            {' '}
            <div role="radiogroup" aria-label="Tom de voz" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "var(--s2)" }}>
              {' '}
              {(v.tons as any[]).map((t: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "38px", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "var(--w3)", background: t.bg, color: t.fg }}>
                    {t.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
            {"Contexto do negócio "}
            <textarea className="fld" rows="4" style={{ resize: "none", lineHeight: "20px", fontWeight: "var(--w0)" }} value={v.context} onChange={(e: any) => v.setContext(e.target.value)} onBlur={v.saveBasics} />
            {' '}
          </label>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Anexar catálogo, FAQ ou políticas"}
            </span>
            <button onClick={v.attach} style={{ height: "32px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px dashed var(--gb)", background: "transparent", color: "var(--act)", fontSize: "var(--t2)", fontWeight: "var(--w3)", cursor: "pointer" }}>
              {"+ Arquivo"}
            </button>
          </div>
          {' '}
          {(v.iaToggles as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", paddingTop: "var(--s3)", borderTop: "1px solid var(--line)" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {s.hint}
                  </span>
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
        <AIConfigPanel initialTab={null} allowNoTab onSaved={v.reloadAll} />
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s4)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
            {"Recuperação automática"}
          </h2>
          {' '}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "var(--s2)" }}>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"1º follow-up "}
              <Select className="sel" value={v.firstFu} onChange={(e: any) => v.setRecovery({ firstFollowupHours: Number(e.target.value) })}>
                <option value="24">{"após 24 horas"}</option>
                <option value="6">{"após 6 horas"}</option>
                <option value="48">{"após 48 horas"}</option>
              </Select>
              {' '}
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "var(--s2)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {"Máx. de tentativas "}
              <Select className="sel" value={v.maxAtt} onChange={(e: any) => v.setRecovery({ maxAttempts: Number(e.target.value) })}>
                <option value="3">{"3 tentativas"}</option>
                <option value="2">{"2 tentativas"}</option>
                <option value="5">{"5 tentativas"}</option>
              </Select>
              {' '}
            </label>
            {' '}
          </div>
          {' '}
          {(v.recToggles as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", paddingTop: "var(--s3)", borderTop: "1px solid var(--line)" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
                    {s.hint}
                  </span>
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
        </section>
        {' '}
        <nav className="g" aria-label="Mais ajustes" style={{ borderRadius: "var(--r4)", padding: "var(--s1) var(--s4)", display: "flex", flexDirection: "column" }}>
          {' '}
          <a href="#/estoque" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            {"Estoque e catálogo"}
            <span style={{ color: "var(--mu)", fontSize: "var(--t2)", fontWeight: "var(--w2)" }}>
              {v.navProducts}
            </span>
          </a>
          {' '}
          <a href="#/filas" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            {"Filas e regras"}
            <span style={{ color: "var(--mu)", fontSize: "var(--t2)", fontWeight: "var(--w2)" }}>
              {v.navQueues}
            </span>
          </a>
          {' '}
          <a href="#/perfil" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w2)", borderBottom: "1px solid var(--line)" }}>
            {"Equipe e atendentes"}
            <span style={{ color: "var(--mu)", fontSize: "var(--t2)", fontWeight: "var(--w2)" }}>
              {v.navTeam}
            </span>
          </a>
          {' '}
          <a href="#/config" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
            {"Pagamentos (pix e link)"}
            <span style={{ color: "var(--or)", fontSize: "var(--t2)", fontWeight: "var(--w3)" }}>
              {"Pendente ›"}
            </span>
          </a>
          {' '}
        </nav>
        {' '}
      </main>
      {' '}
      <MobileTabBar active="config" />
      {' '}
    </div>
  );
}
