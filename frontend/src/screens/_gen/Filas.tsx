// GERADO por tools/dc2tsx.py a partir de design/Filas.dc.html — esqueleto fiel ao design.
import React from 'react';

export function FilasView(v: any) {
  return (
    <div className={`rf s-Filas ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-120px", top: "-100px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "220px", top: "420px", background: "var(--glow2)" }} />
      {' '}
      <main style={{ position: "relative", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
        {' '}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "44px" }}>
          {' '}
          <a href="#/conversas" aria-label="Voltar para conversas" className="g" style={{ width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </a>
          {' '}
          <h1 style={{ margin: "0", fontSize: "17px", fontWeight: "800" }}>
            {"Filas e regras"}
          </h1>
          {' '}
          <button aria-label="Nova fila" style={{ width: "44px", height: "44px", borderRadius: "14px", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          {(v.queues as any[]).map((q: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <div className="g" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "18px", opacity: q.op }}>
                {' '}
                <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: q.color }} />
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  {' '}
                  <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontWeight: "800", fontSize: "14px" }}>
                      {q.name}
                    </span>
                    <span className="num" style={{ fontSize: "11px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--line)" }}>
                      {q.count}
                    </span>
                  </span>
                  {' '}
                  <span style={{ fontSize: "12px", lineHeight: "16px", color: "var(--mu)", fontWeight: "600" }}>
                    {q.rule}
                  </span>
                  {' '}
                </span>
                {' '}
                <button role="switch" aria-checked={q.aria} aria-label={q.aLabel} onClick={q.toggle} style={{ flex: "none", position: "relative", width: "44px", height: "26px", borderRadius: "13px", border: "0", cursor: "pointer", padding: "0", background: q.swBg }}>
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
        <section className="g" style={{ borderRadius: "22px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
          {' '}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: "0", fontSize: "15px", fontWeight: "800" }}>
              {"Nova fila"}
            </h2>
            <span style={{ fontSize: "11px", fontWeight: "800", padding: "3px 8px", borderRadius: "999px", background: "var(--acs)", color: "var(--act)" }}>
              {"Rascunho"}
            </span>
          </div>
          {' '}
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
            {"Nome da fila "}
            <input type="text" defaultValue="Clientes VIP" style={{ height: "40px", borderRadius: "12px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "14px", fontWeight: "700", padding: "0 12px", outline: "none" }} />
            {' '}
          </label>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {' '}
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"Entra na fila quando"}
            </span>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {' '}
              <span style={{ flex: "none", width: "26px", fontSize: "11px", fontWeight: "800", color: "var(--act)" }}>
                {"SE"}
              </span>
              {' '}
              <label style={{ flex: "1.3", display: "flex" }}>
                <span className="sr">
                  {"Campo"}
                </span>
                <select className="sel" style={{ flex: "1" }}>
                  <option>
                    {"Total gasto"}
                  </option>
                  <option>
                    {"Data de chegada"}
                  </option>
                  <option>
                    {"Última resposta"}
                  </option>
                </select>
              </label>
              {' '}
              <label style={{ flex: "1", display: "flex" }}>
                <span className="sr">
                  {"Operador"}
                </span>
                <select className="sel" style={{ flex: "1" }}>
                  <option>
                    {"maior que"}
                  </option>
                  <option>
                    {"menor que"}
                  </option>
                </select>
              </label>
              {' '}
              <label style={{ flex: "1", display: "flex" }}>
                <span className="sr">
                  {"Valor"}
                </span>
                <input className="sel" defaultValue="R$ 500" style={{ flex: "1", width: "0", outline: "none" }} />
              </label>
              {' '}
            </div>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {' '}
              <span style={{ flex: "none", width: "26px", fontSize: "11px", fontWeight: "800", color: "var(--act)" }}>
                {"E"}
              </span>
              {' '}
              <label style={{ flex: "1.3", display: "flex" }}>
                <span className="sr">
                  {"Campo"}
                </span>
                <select className="sel" style={{ flex: "1" }}>
                  <option>
                    {"Data de chegada"}
                  </option>
                  <option>
                    {"Total gasto"}
                  </option>
                  <option>
                    {"Última resposta"}
                  </option>
                </select>
              </label>
              {' '}
              <label style={{ flex: "1", display: "flex" }}>
                <span className="sr">
                  {"Operador"}
                </span>
                <select className="sel" style={{ flex: "1" }}>
                  <option>
                    {"nos últimos"}
                  </option>
                  <option>
                    {"antes de"}
                  </option>
                </select>
              </label>
              {' '}
              <label style={{ flex: "1", display: "flex" }}>
                <span className="sr">
                  {"Valor"}
                </span>
                <input className="sel" defaultValue="90 dias" style={{ flex: "1", width: "0", outline: "none" }} />
              </label>
              {' '}
            </div>
            {' '}
            <button style={{ alignSelf: "flex-start", height: "32px", padding: "0 10px", borderRadius: "10px", border: "1px dashed var(--gb)", background: "transparent", color: "var(--act)", fontSize: "12px", fontWeight: "800", cursor: "pointer" }}>
              {"+ Adicionar condição"}
            </button>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {' '}
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
              {"Então"}
            </span>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {' '}
              <label style={{ flex: "1.6", display: "flex" }}>
                <span className="sr">
                  {"Ação"}
                </span>
                <select className="sel" style={{ flex: "1" }}>
                  <option>
                    {"IA envia follow-up"}
                  </option>
                  <option>
                    {"Atribuir a atendente"}
                  </option>
                  <option>
                    {"Oferecer cupom"}
                  </option>
                </select>
              </label>
              {' '}
              <label style={{ flex: "1", display: "flex" }}>
                <span className="sr">
                  {"Quando"}
                </span>
                <select className="sel" style={{ flex: "1" }}>
                  <option>
                    {"após 24h"}
                  </option>
                  <option>
                    {"após 6h"}
                  </option>
                  <option>
                    {"após 48h"}
                  </option>
                </select>
              </label>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <button style={{ height: "48px", borderRadius: "14px", border: "0", background: "var(--ac)", color: "var(--onac)", fontSize: "15px", fontWeight: "800", cursor: "pointer" }}>
            {"Salvar fila"}
          </button>
          {' '}
        </section>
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
        <a href="#/conversas" aria-current="page" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--act)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px", background: "var(--acs)" }}>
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
        <a href="#/config" style={{ flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", textDecoration: "none", color: "var(--mu)", fontSize: "11px", fontWeight: "700" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "46px", height: "30px", borderRadius: "12px" }}>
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
