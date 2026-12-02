// GERADO por tools/dc2tsx.py a partir de design/Config.dc.html — esqueleto fiel ao design.
import React from 'react';

export function ConfigView(v: any) {
  return (
    <div className={`rf s-Config ${v.tema}`} style={{ position: "relative", width: "390px", height: "1300px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "320px", height: "320px", left: "140px", top: "-140px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-160px", top: "560px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "24px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Configuração"}
          </h1>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", background: "var(--acs)", padding: "5px 10px", borderRadius: "999px" }}>
            {"4 de 5 etapas"}
          </span>
          {' '}
        </header>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {' '}
            <span style={{ flex: "none", width: "44px", height: "44px", borderRadius: "14px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="3" />
                <path d="M11 18h2" />
              </svg>
            </span>
            {' '}
            <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontWeight: "800", fontSize: "15px" }}>
                {"Chip do WhatsApp"}
              </span>
              <span className="num" style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
                {"+55 85 99104-2280"}
              </span>
            </span>
            {' '}
            <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "800", color: "var(--act)" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
              {"Conectado"}
            </span>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", gap: "8px" }}>
            {' '}
            <button style={{ flex: "1", height: "40px", borderRadius: "12px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}>
              {"Ver QR code"}
            </button>
            {' '}
            <button style={{ flex: "1", height: "40px", borderRadius: "12px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}>
              {"Trocar chip"}
            </button>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <section className="g" style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800", display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "10px", fontWeight: "800", padding: "3px 7px", borderRadius: "6px", background: "var(--acs)", color: "var(--act)" }}>
              {"IA"}
            </span>
            {"Assistente de atendimento"}
          </h2>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
            {"Nome do assistente "}
            <input className="fld" type="text" defaultValue="Rê, da Loja Aurora" />
            {' '}
          </label>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {' '}
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"Tom de voz"}
            </span>
            {' '}
            <div role="radiogroup" aria-label="Tom de voz" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "6px" }}>
              {' '}
              {(v.tons as any[]).map((t: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "38px", borderRadius: "12px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "13px", fontWeight: "800", background: t.bg, color: t.fg }}>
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
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
            {"Contexto do negócio "}
            <textarea className="fld" rows="4" style={{ resize: "none", lineHeight: "20px", fontWeight: "500" }} defaultValue={"Loja de calçados esportivos em Fortaleza. Entrega em 24h na capital, 3 a 7 dias no resto do Brasil. Trocas em até 30 dias. Parcelamos em até 3x sem juros. Nunca prometa desconto acima de 10%."} />
            {' '}
          </label>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Anexar catálogo, FAQ ou políticas"}
            </span>
            <button style={{ height: "32px", padding: "0 10px", borderRadius: "10px", border: "1px dashed var(--gb)", background: "transparent", color: "var(--act)", fontSize: "12px", fontWeight: "800", cursor: "pointer" }}>
              {"+ Arquivo"}
            </button>
          </div>
          {' '}
          {(v.iaToggles as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingTop: "10px", borderTop: "1px solid var(--line)" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "700" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {s.hint}
                  </span>
                </span>
                {' '}
                <button role="switch" aria-checked={s.aria} aria-label={s.label} onClick={s.toggle} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "13px", border: "0", cursor: "pointer", padding: "0", background: s.swBg }}>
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
        <section className="g" style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
            {"Recuperação automática"}
          </h2>
          {' '}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"1º follow-up "}
              <select className="sel">
                <option>
                  {"após 24 horas"}
                </option>
                <option>
                  {"após 6 horas"}
                </option>
                <option>
                  {"após 48 horas"}
                </option>
              </select>
              {' '}
            </label>
            {' '}
            <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"Máx. de tentativas "}
              <select className="sel">
                <option>
                  {"3 tentativas"}
                </option>
                <option>
                  {"2 tentativas"}
                </option>
                <option>
                  {"5 tentativas"}
                </option>
              </select>
              {' '}
            </label>
            {' '}
          </div>
          {' '}
          {(v.recToggles as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingTop: "10px", borderTop: "1px solid var(--line)" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "700" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {s.hint}
                  </span>
                </span>
                {' '}
                <button role="switch" aria-checked={s.aria} aria-label={s.label} onClick={s.toggle} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "13px", border: "0", cursor: "pointer", padding: "0", background: s.swBg }}>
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
        <nav className="g" aria-label="Mais ajustes" style={{ borderRadius: "22px", padding: "4px 16px", display: "flex", flexDirection: "column" }}>
          {' '}
          <a href="#/estoque" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            {"Estoque e catálogo"}
            <span style={{ color: "var(--mu)", fontSize: "12px", fontWeight: "700" }}>
              {"128 itens ›"}
            </span>
          </a>
          {' '}
          <a href="#/filas" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            {"Filas e regras"}
            <span style={{ color: "var(--mu)", fontSize: "12px", fontWeight: "700" }}>
              {"3 ativas ›"}
            </span>
          </a>
          {' '}
          <a href="#/perfil" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
            {"Equipe e atendentes"}
            <span style={{ color: "var(--mu)", fontSize: "12px", fontWeight: "700" }}>
              {"3 pessoas ›"}
            </span>
          </a>
          {' '}
          <a href="#/config" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "52px", textDecoration: "none", color: "var(--tx)", fontSize: "14px", fontWeight: "700" }}>
            {"Pagamentos (pix e link)"}
            <span style={{ color: "var(--or)", fontSize: "12px", fontWeight: "800" }}>
              {"Pendente ›"}
            </span>
          </a>
          {' '}
        </nav>
        {' '}
      </main>
      {' '}
      <nav className="g" aria-label="Navegação principal" style={{ position: "absolute", left: "12px", right: "12px", bottom: "20px", height: "68px", borderRadius: "24px", display: "flex", alignItems: "center", padding: "0 6px", boxSizing: "border-box" }}>
        {' '}
        <a href="#/painel" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-4 3 3 5-6" />
            </svg>
          </span>
          {"Painel"}
        </a>
        {' '}
        <a href="#/conversas" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
          </span>
          {"Conversas"}
        </a>
        {' '}
        <a href="#/estoque" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 8l-9-5-9 5 9 5 9-5z" />
              <path d="M3 8v8l9 5 9-5V8" />
              <path d="M12 13v8" />
            </svg>
          </span>
          {"Estoque"}
        </a>
        {' '}
        <a href="#/config" aria-current="page" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--act)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px", background: "var(--acs)" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="17" cy="18" r="2" />
            </svg>
          </span>
          {"Config."}
        </a>
        {' '}
        <a href="#/perfil" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          {"Perfil"}
        </a>
        {' '}
      </nav>
      {' '}
    </div>
  );
}
