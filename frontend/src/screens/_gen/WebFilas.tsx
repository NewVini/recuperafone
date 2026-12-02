// GERADO por tools/dc2tsx.py a partir de design/Web-Filas.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebFilasView(v: any) {
  return (
    <div className={`rf s-Web-Filas ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", left: "-160px", top: "-200px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <aside className="g" style={{ position: "relative", flex: "1 1 220px", maxWidth: "260px", borderRadius: "24px", padding: "20px 14px", display: "flex", flexDirection: "column", gap: "20px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "0 6px" }}>
          {' '}
          <span style={{ width: "38px", height: "38px", borderRadius: "12px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-3-6.2" />
              <path d="M20 4v5h-5" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </span>
          {' '}
          <span style={{ fontSize: "17px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Recuperafone"}
          </span>
          {' '}
        </div>
        {' '}
        <nav className="nav" aria-label="Navegação principal" style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          {' '}
          <a href="#/painel">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M7 15l4-4 3 3 5-6" />
            </svg>
            {"Painel"}
          </a>
          {' '}
          <a href="#/conversas">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            </svg>
            {"Conversas"}
            <span className="num" style={{ marginLeft: "auto", fontSize: "11px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--ac)", color: "var(--onac)" }}>
              {"48"}
            </span>
          </a>
          {' '}
          <a href="#/clientes">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="8" r="4" />
              <path d="M2 21a7 7 0 0 1 14 0" />
              <path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" />
            </svg>
            {"Clientes"}
          </a>
          {' '}
          <a href="#/estoque">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 8l-9-5-9 5 9 5 9-5z" />
              <path d="M3 8v8l9 5 9-5V8" />
              <path d="M12 13v8" />
            </svg>
            {"Estoque"}
          </a>
          {' '}
          <a href="#/filas" className="on" aria-current="page">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" />
            </svg>
            {"Filas e regras"}
          </a>
          {' '}
          <a href="#/config">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="17" cy="18" r="2" />
            </svg>
            {"Configuração"}
          </a>
          {' '}
          <a href="#/assinatura">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20" />
            </svg>
            {"Assinatura"}
          </a>
          {' '}
          <a href="#/perfil">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
            {"Meu perfil"}
          </a>
          {' '}
        </nav>
        {' '}
        <div style={{ padding: "14px", borderRadius: "16px", background: "var(--line)", display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "700" }}>
            <span style={{ color: "var(--mu)" }}>
              {"Leads do mês"}
            </span>
            <span className="num">
              {"742 / 1.000"}
            </span>
          </span>
          {' '}
          <span style={{ height: "6px", borderRadius: "6px", background: "var(--line)" }}>
            <span style={{ display: "block", height: "6px", borderRadius: "6px", width: "74%", background: "var(--ac)" }} />
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--act)" }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--ac)" }} />
            {"Chip conectado"}
          </span>
          {' '}
        </div>
        {' '}
      </aside>
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "20px" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Cada conversa entra na primeira fila cujas regras ela cumpre, de cima para baixo"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Filas e regras"}
            </h1>
          </div>
          {' '}
          <button className="btn pri">
            {"+ Nova fila"}
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", maxWidth: "380px", borderRadius: "24px", padding: "14px", display: "flex", flexDirection: "column", gap: "8px" }}>
            {' '}
            <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--mu)", padding: "4px 6px", letterSpacing: ".06em" }}>
              {"ORDEM DE PRIORIDADE"}
            </span>
            {' '}
            {(v.queues as any[]).map((q: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <button onClick={q.pick} aria-pressed={q.on} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "16px", border: `1px solid ${q.border}`, background: q.bg, color: "var(--tx)", cursor: "pointer", textAlign: "left" }}>
                  {' '}
                  <span className="num" style={{ flex: "none", width: "22px", fontSize: "13px", fontWeight: "800", color: "var(--mu)" }}>
                    {q.pos}
                  </span>
                  {' '}
                  <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: q.color }} />
                  {' '}
                  <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "800" }}>
                      {q.name}
                    </span>
                    <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                      {q.summary}
                    </span>
                  </span>
                  {' '}
                  <span className="num" style={{ fontSize: "13px", fontWeight: "800", padding: "3px 9px", borderRadius: "999px", background: "var(--line)" }}>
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
          <section className="g" style={{ flex: "999 1 460px", minWidth: "0", borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "18px" }}>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-end" }}>
              {' '}
              <label style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                {"Nome da fila"}
                <input className="fld" defaultValue={v.sel.name} />
              </label>
              {' '}
              <span style={{ display: "flex", alignItems: "center", gap: "8px", height: "42px", padding: "0 14px", borderRadius: "12px", background: "var(--acs)", color: "var(--act)", fontSize: "13px", fontWeight: "800" }}>
                <span className="num">
                  {v.sel.count}
                </span>
                {" clientes se encaixam agora"}
              </span>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
                {"Entra nesta fila quando"}
              </h2>
              {' '}
              {(v.sel.conds as any[]).map((c: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <div style={{ display: "grid", gridTemplateColumns: "44px minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 42px", gap: "8px", alignItems: "center" }}>
                    {' '}
                    <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)" }}>
                      {c.join}
                    </span>
                    {' '}
                    <label>
                      <span className="sr">
                        {"Campo"}
                      </span>
                      <select className="fld">
                        <option>
                          {c.field}
                        </option>
                        <option>
                          {"Data de chegada"}
                        </option>
                        <option>
                          {"Última resposta do cliente"}
                        </option>
                        <option>
                          {"Total gasto"}
                        </option>
                        <option>
                          {"Produto citado"}
                        </option>
                        <option>
                          {"Etiqueta"}
                        </option>
                      </select>
                    </label>
                    {' '}
                    <label>
                      <span className="sr">
                        {"Operador"}
                      </span>
                      <select className="fld">
                        <option>
                          {c.op}
                        </option>
                        <option>
                          {"maior que"}
                        </option>
                        <option>
                          {"menor que"}
                        </option>
                        <option>
                          {"é igual a"}
                        </option>
                      </select>
                    </label>
                    {' '}
                    <label>
                      <span className="sr">
                        {"Valor"}
                      </span>
                      <input className="fld" defaultValue={c.val} />
                    </label>
                    {' '}
                    <button aria-label="Remover condição" className="btn" style={{ width: "42px", padding: "0" }}>
                      {"×"}
                    </button>
                    {' '}
                  </div>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
              <button className="btn" style={{ alignSelf: "flex-start", borderStyle: "dashed", color: "var(--act)" }}>
                {"+ Adicionar condição"}
              </button>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
                {"Sequência automática"}
              </h2>
              {' '}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {' '}
                {(v.sel.steps as any[]).map((s: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 14px", borderRadius: "14px", background: "var(--line)" }}>
                      {' '}
                      <span className="num" style={{ flex: "none", width: "64px", fontSize: "13px", fontWeight: "800", color: "var(--act)" }}>
                        {s.when}
                      </span>
                      {' '}
                      <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontSize: "14px", fontWeight: "800" }}>
                          {s.what}
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                          {s.detail}
                        </span>
                      </span>
                      {' '}
                      <button className="btn" style={{ height: "32px", padding: "0 12px", fontSize: "12px" }}>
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
              <button className="btn" style={{ alignSelf: "flex-start", borderStyle: "dashed", color: "var(--act)" }}>
                {"+ Adicionar etapa"}
              </button>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "flex-end", paddingTop: "14px", borderTop: "1px solid var(--line)" }}>
              {' '}
              <button className="btn">
                {"Pausar fila"}
              </button>
              <button className="btn pri">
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
