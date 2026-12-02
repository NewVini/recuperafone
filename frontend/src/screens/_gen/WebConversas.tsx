// GERADO por tools/dc2tsx.py a partir de design/Web-Conversas.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebConversasView(v: any) {
  return (
    <div className={`rf s-Web-Conversas ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "stretch" }}>
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", left: "200px", top: "-240px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "480px", height: "480px", right: "-160px", top: "380px", background: "var(--glow2)" }} />
      {' '}
      <nav className="g rail" aria-label="Navegação principal" style={{ position: "relative", flex: "0 0 72px", borderRadius: "24px", padding: "14px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", boxSizing: "border-box" }}>
        {' '}
        <span style={{ width: "44px", height: "44px", borderRadius: "14px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "10px" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-3-6.2" />
            <path d="M20 4v5h-5" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        </span>
        {' '}
        <a href="#/painel" aria-label="Painel">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 3v18h18" />
            <path d="M7 15l4-4 3 3 5-6" />
          </svg>
        </a>
        {' '}
        <a href="#/conversas" className="on" aria-label="Conversas" aria-current="page">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          </svg>
        </a>
        {' '}
        <a href="#/clientes" aria-label="Clientes">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="8" r="4" />
            <path d="M2 21a7 7 0 0 1 14 0" />
            <path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" />
          </svg>
        </a>
        {' '}
        <a href="#/estoque" aria-label="Estoque">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 8l-9-5-9 5 9 5 9-5z" />
            <path d="M3 8v8l9 5 9-5V8" />
            <path d="M12 13v8" />
          </svg>
        </a>
        {' '}
        <a href="#/config" aria-label="Configuração">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
            <circle cx="15" cy="6" r="2" />
            <circle cx="9" cy="12" r="2" />
            <circle cx="17" cy="18" r="2" />
          </svg>
        </a>
        {' '}
      </nav>
      {' '}
      <section className="g" aria-label="Fila de atendimento" style={{ position: "relative", flex: "1 1 320px", maxWidth: "380px", borderRadius: "24px", padding: "18px 14px", display: "flex", flexDirection: "column", gap: "12px", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 4px" }}>
          {' '}
          <h1 style={{ margin: "0", fontSize: "22px", fontWeight: "800", letterSpacing: "-.02em" }}>
            {"Conversas"}
          </h1>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--act)", background: "var(--acs)", padding: "5px 10px", borderRadius: "999px" }}>
            <span className="live" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--ac)" }} />
            {"Ao vivo"}
          </span>
          {' '}
        </div>
        {' '}
        <label style={{ display: "flex", alignItems: "center", gap: "10px", height: "42px", padding: "0 12px", borderRadius: "14px", background: "var(--line)", color: "var(--mu)" }}>
          {' '}
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          {' '}
          <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {"Buscar conversa"}
          </span>
          {' '}
          <input type="search" placeholder="Buscar nome, telefone, produto" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
          {' '}
        </label>
        {' '}
        <div role="tablist" aria-label="Filas" style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {' '}
          {(v.queues as any[]).map((q: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={q.on} onClick={q.pick} style={{ height: "34px", padding: "0 10px", borderRadius: "10px", border: "1px solid var(--gb)", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "700", background: q.bg, color: q.fg }}>
                {q.label}
                <span className="num" style={{ fontSize: "11px", fontWeight: "800" }}>
                  {q.count}
                </span>
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {' '}
          {(v.items as any[]).map((c: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <a href="#/conversas" style={{ display: "flex", gap: "12px", padding: "10px", borderRadius: "16px", textDecoration: "none", color: "var(--tx)", background: c.sel }}>
                {' '}
                <span style={{ flex: "none", width: "42px", height: "42px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "13px", background: c.avBg, color: c.avFg }}>
                  {c.ini}
                </span>
                {' '}
                <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "3px" }}>
                  {' '}
                  <span style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontWeight: "800", fontSize: "14px" }}>
                      {c.name}
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "600" }}>
                      {c.time}
                    </span>
                  </span>
                  {' '}
                  <span style={{ fontSize: "13px", color: "var(--mu)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {c.msg}
                  </span>
                  {' '}
                  <span style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "10px", fontWeight: "700", padding: "2px 7px", borderRadius: "999px", background: c.qBg, color: c.qFg }}>
                      {c.qLabel}
                    </span>
                    {c.sold ? (
                      <>
                        <span style={{ fontSize: "10px", fontWeight: "800", padding: "2px 7px", borderRadius: "999px", background: "var(--ac)", color: "var(--onac)" }}>
                          {"Venda recuperada"}
                        </span>
                      </>
                    ) : null}
                  </span>
                  {' '}
                </span>
                {' '}
              </a>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
      </section>
      {' '}
      <section className="g" aria-label="Conversa com Carla Mendes" style={{ position: "relative", flex: "999 1 420px", minWidth: "0", borderRadius: "24px", display: "flex", flexDirection: "column", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px", padding: "16px 20px", borderBottom: "1px solid var(--line)" }}>
          {' '}
          <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "14px" }}>
            {"CM"}
          </span>
          {' '}
          <span style={{ flex: "1", display: "flex", flexDirection: "column" }}>
            <span style={{ fontWeight: "800", fontSize: "16px" }}>
              {"Carla Mendes"}
            </span>
            <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"+55 85 98812-4471 · IA atendendo"}
            </span>
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "800", padding: "6px 10px", borderRadius: "999px", background: "var(--ac)", color: "var(--onac)" }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5L20 7" />
            </svg>
            {"Venda recuperada · R$ 349,90"}
          </span>
          {' '}
          <button style={{ height: "38px", padding: "0 14px", borderRadius: "12px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}>
            {"Assumir conversa"}
          </button>
          {' '}
        </header>
        {' '}
        <div style={{ flex: "1", padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {' '}
          <span style={{ alignSelf: "center", fontSize: "11px", fontWeight: "700", color: "var(--mu)", padding: "4px 10px", borderRadius: "999px", background: "var(--line)" }}>
            {"Ontem"}
          </span>
          {' '}
          <div className="g" style={{ alignSelf: "flex-start", maxWidth: "60%", padding: "10px 14px", borderRadius: "18px 18px 18px 6px", fontSize: "14px", lineHeight: "20px" }}>
            {"Oi! Vi o Runner Pro no Instagram, tem no 38?"}
            <span style={{ display: "block", textAlign: "right", fontSize: "11px", color: "var(--mu)" }}>
              {"19:42"}
            </span>
          </div>
          {' '}
          <div style={{ alignSelf: "flex-end", maxWidth: "60%", padding: "10px 14px", borderRadius: "18px 18px 6px 18px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
            {"Oi, Carla! Tem sim: Runner Pro preto no 38, 3 unidades em estoque. Quer que eu separe um pra você?"}
            <span style={{ display: "flex", justifyContent: "flex-end", gap: "6px", fontSize: "11px", color: "var(--mu)" }}>
              <span style={{ fontWeight: "800", color: "var(--act)" }}>
                {"IA"}
              </span>
              {"19:42"}
            </span>
          </div>
          {' '}
          <span style={{ alignSelf: "center", fontSize: "11px", fontWeight: "700", color: "var(--or)", background: "var(--ors)", padding: "5px 10px", borderRadius: "999px" }}>
            {"Sem resposta há 24h · movida para Em recuperação"}
          </span>
          {' '}
          <div style={{ alignSelf: "flex-end", maxWidth: "60%", padding: "10px 14px", borderRadius: "18px 18px 6px 18px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
            {"Carla, seu Runner Pro 38 continua separado. Fechando até as 18h, o frete sai grátis."}
            <span style={{ display: "flex", justifyContent: "flex-end", gap: "6px", fontSize: "11px", color: "var(--mu)" }}>
              <span style={{ fontWeight: "800", color: "var(--act)" }}>
                {"IA · Follow-up 1"}
              </span>
              {"10:15"}
            </span>
          </div>
          {' '}
          <span style={{ alignSelf: "center", fontSize: "11px", fontWeight: "700", color: "var(--mu)", padding: "4px 10px", borderRadius: "999px", background: "var(--line)" }}>
            {"Hoje"}
          </span>
          {' '}
          <div className="g" style={{ alignSelf: "flex-start", maxWidth: "60%", padding: "10px 14px", borderRadius: "18px 18px 18px 6px", fontSize: "14px", lineHeight: "20px" }}>
            {"Fechado! Manda o pix que já pago"}
            <span style={{ display: "block", textAlign: "right", fontSize: "11px", color: "var(--mu)" }}>
              {"11:03"}
            </span>
          </div>
          {' '}
          <div style={{ alignSelf: "flex-end", maxWidth: "60%", padding: "10px 14px", borderRadius: "18px 18px 6px 18px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
            {"Perfeito! Total de R$ 349,90. Te enviei a chave pix logo abaixo."}
            <span style={{ display: "flex", justifyContent: "flex-end", gap: "6px", fontSize: "11px", color: "var(--mu)" }}>
              <span style={{ fontWeight: "800", color: "var(--act)" }}>
                {"IA"}
              </span>
              {"11:03"}
            </span>
          </div>
          {' '}
          <span style={{ alignSelf: "center", fontSize: "11px", fontWeight: "800", color: "var(--onac)", background: "var(--ac)", padding: "5px 10px", borderRadius: "999px" }}>
            {"Pagamento confirmado · estoque atualizado (−1)"}
          </span>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", gap: "10px", padding: "14px 20px 18px", borderTop: "1px solid var(--line)" }}>
          {' '}
          <label style={{ flex: "1", display: "flex", alignItems: "center", height: "48px", padding: "0 14px", borderRadius: "16px", background: "var(--line)" }}>
            {' '}
            <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {"Mensagem"}
            </span>
            {' '}
            <input type="text" placeholder="Escreva para intervir… ( / para respostas rápidas)" style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
            {' '}
          </label>
          {' '}
          <button aria-label="Enviar" style={{ width: "48px", height: "48px", borderRadius: "16px", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2L11 13" />
              <path d="M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
          {' '}
        </div>
        {' '}
      </section>
      {' '}
      <aside className="g" aria-label="Ficha do cliente" style={{ position: "relative", flex: "1 1 260px", maxWidth: "320px", borderRadius: "24px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", textAlign: "center" }}>
          {' '}
          <span style={{ width: "64px", height: "64px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "20px" }}>
            {"CM"}
          </span>
          {' '}
          <span style={{ fontWeight: "800", fontSize: "17px" }}>
            {"Carla Mendes"}
          </span>
          {' '}
          <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
            {"Cliente desde 12/03/2026"}
          </span>
          {' '}
        </div>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
          {' '}
          <span style={{ padding: "12px", borderRadius: "14px", background: "var(--line)", display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "700" }}>
              {"Pedidos"}
            </span>
            <span className="num" style={{ fontSize: "18px", fontWeight: "800" }}>
              {"3"}
            </span>
          </span>
          {' '}
          <span style={{ padding: "12px", borderRadius: "14px", background: "var(--line)", display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "11px", color: "var(--mu)", fontWeight: "700" }}>
              {"Total gasto"}
            </span>
            <span className="num" style={{ fontSize: "18px", fontWeight: "800" }}>
              {"R$ 829,70"}
            </span>
          </span>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--mu)" }}>
            {"Resumo da IA"}
          </span>
          {' '}
          <p style={{ margin: "0", fontSize: "13px", lineHeight: "19px" }}>
            {"Responde melhor após 19h. Hesita pelo frete; fechou com frete grátis. Interesse em tênis de corrida, numeração 38."}
          </p>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--mu)" }}>
            {"Histórico"}
          </span>
          {' '}
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
            <span style={{ fontWeight: "700" }}>
              {"20/11 · Runner Pro"}
            </span>
            <span style={{ fontWeight: "800", color: "var(--act)" }}>
              {"Recuperada"}
            </span>
          </span>
          {' '}
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
            <span style={{ fontWeight: "700" }}>
              {"02/09 · Troca"}
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "700" }}>
              {"Resolvido"}
            </span>
          </span>
          {' '}
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
            <span style={{ fontWeight: "700" }}>
              {"14/05 · Kit meias"}
            </span>
            <span style={{ color: "var(--mu)", fontWeight: "700" }}>
              {"Compra"}
            </span>
          </span>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--mu)" }}>
            {"Produto da conversa"}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", borderRadius: "14px", background: "var(--line)" }}>
            <span style={{ display: "flex", flexDirection: "column", flex: "1" }}>
              <span style={{ fontSize: "13px", fontWeight: "800" }}>
                {"Runner Pro 38 preto"}
              </span>
              <span className="num" style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"Estoque: 2 un. · R$ 349,90"}
              </span>
            </span>
            <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--or)" }}>
              {"Em baixa"}
            </span>
          </span>
          {' '}
        </div>
        {' '}
      </aside>
      {' '}
    </div>
  );
}
