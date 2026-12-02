// GERADO por tools/dc2tsx.py a partir de design/Chat.dc.html — esqueleto fiel ao design.
import React from 'react';

export function ChatView(v: any) {
  return (
    <div className={`rf s-Chat ${v.tema}`} style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box" }}>
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-140px", top: "200px", background: "var(--glow2)" }} />
      {' '}
      <div className="glow" style={{ width: "320px", height: "320px", left: "200px", top: "560px", background: "var(--glow)" }} />
      {' '}
      <header style={{ position: "relative", padding: "24px 16px 0", display: "flex", alignItems: "center", gap: "10px" }}>
        {' '}
        <a href="#/conversas" aria-label="Voltar para conversas" className="g" style={{ flex: "none", width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </a>
        {' '}
        <a href="#/clientes/cus_carla" style={{ flex: "1", minWidth: "0", display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "var(--tx)" }}>
          {' '}
          <span style={{ flex: "none", width: "42px", height: "42px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "14px" }}>
            {"CM"}
          </span>
          {' '}
          <span style={{ display: "flex", flexDirection: "column", minWidth: "0" }}>
            <span style={{ fontWeight: "800", fontSize: "16px" }}>
              {"Carla Mendes"}
            </span>
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"+55 85 98812-4471 · Ver ficha"}
            </span>
          </span>
          {' '}
        </a>
        {' '}
        <a href="#/clientes/cus_carla" aria-label="Ficha do cliente" className="g" style={{ flex: "none", width: "44px", height: "44px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v6" />
            <path d="M12 7.5v.01" />
          </svg>
        </a>
        {' '}
      </header>
      {' '}
      <div style={{ position: "relative", margin: "12px 16px 0", padding: "12px 14px", borderRadius: "18px", background: "var(--acs)", border: "1px solid var(--ac)", display: "flex", alignItems: "center", gap: "12px" }}>
        {' '}
        <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "50%", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L20 7" />
          </svg>
        </span>
        {' '}
        <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span style={{ fontWeight: "800", fontSize: "14px", color: "var(--act)" }}>
            {"Venda recuperada · "}
            <span className="num">
              {"R$ 349,90"}
            </span>
          </span>
          <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
            {"Runner Pro 38 preto · −1 un. no estoque"}
          </span>
        </span>
        {' '}
      </div>
      {' '}
      <section aria-label="Mensagens" style={{ position: "relative", padding: "14px 16px 0", display: "flex", flexDirection: "column", gap: "8px" }}>
        {' '}
        <span className="g" style={{ alignSelf: "center", fontSize: "11px", fontWeight: "700", color: "var(--mu)", padding: "4px 10px", borderRadius: "999px" }}>
          {"Ontem"}
        </span>
        {' '}
        <div className="g" style={{ alignSelf: "flex-start", maxWidth: "270px", padding: "10px 12px", borderRadius: "18px 18px 18px 6px", fontSize: "14px", lineHeight: "20px" }}>
          {"Oi! Vi o Runner Pro no Instagram, tem no 38?"}
          <span style={{ display: "block", textAlign: "right", fontSize: "11px", color: "var(--mu)", marginTop: "2px" }}>
            {"19:42"}
          </span>
        </div>
        {' '}
        <div style={{ alignSelf: "flex-end", maxWidth: "280px", padding: "10px 12px", borderRadius: "18px 18px 6px 18px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
          {"Oi, Carla! Tem sim: Runner Pro preto no 38, 3 unidades em estoque. Quer que eu separe um pra você?"}
          <span style={{ display: "flex", justifyContent: "flex-end", gap: "6px", alignItems: "center", fontSize: "11px", color: "var(--mu)", marginTop: "2px" }}>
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
        <div style={{ alignSelf: "flex-end", maxWidth: "280px", padding: "10px 12px", borderRadius: "18px 18px 6px 18px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
          {"Carla, seu Runner Pro 38 continua separado. Fechando até as 18h, o frete sai grátis."}
          <span style={{ display: "flex", justifyContent: "flex-end", gap: "6px", alignItems: "center", fontSize: "11px", color: "var(--mu)", marginTop: "2px" }}>
            <span style={{ fontWeight: "800", color: "var(--act)" }}>
              {"IA · Follow-up 1"}
            </span>
            {"10:15"}
          </span>
        </div>
        {' '}
        <span className="g" style={{ alignSelf: "center", fontSize: "11px", fontWeight: "700", color: "var(--mu)", padding: "4px 10px", borderRadius: "999px" }}>
          {"Hoje"}
        </span>
        {' '}
        <div className="g" style={{ alignSelf: "flex-start", maxWidth: "270px", padding: "10px 12px", borderRadius: "18px 18px 18px 6px", fontSize: "14px", lineHeight: "20px" }}>
          {"Fechado! Manda o pix que já pago"}
          <span style={{ display: "block", textAlign: "right", fontSize: "11px", color: "var(--mu)", marginTop: "2px" }}>
            {"11:03"}
          </span>
        </div>
        {' '}
        <div style={{ alignSelf: "flex-end", maxWidth: "280px", padding: "10px 12px", borderRadius: "18px 18px 6px 18px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
          {"Perfeito! Total de R$ 349,90. Te enviei a chave pix logo abaixo."}
          <span style={{ display: "flex", justifyContent: "flex-end", gap: "6px", alignItems: "center", fontSize: "11px", color: "var(--mu)", marginTop: "2px" }}>
            <span style={{ fontWeight: "800", color: "var(--act)" }}>
              {"IA"}
            </span>
            {"11:03"}
          </span>
        </div>
        {' '}
        <span style={{ alignSelf: "center", display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", fontWeight: "800", color: "var(--onac)", background: "var(--ac)", padding: "5px 10px", borderRadius: "999px" }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L20 7" />
          </svg>
          {"Pagamento confirmado · venda recuperada"}
        </span>
        {' '}
      </section>
      {' '}
      <footer className="g" style={{ position: "absolute", left: "0", right: "0", bottom: "0", padding: "12px 16px 24px", borderRadius: "24px 24px 0 0", borderBottom: "0", display: "flex", flexDirection: "column", gap: "10px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", fontWeight: "700" }}>
            {' '}
            <button role="switch" aria-checked={v.iaAria} aria-label="IA atende automaticamente" onClick={v.toggle} style={{ position: "relative", width: "46px", height: "28px", borderRadius: "14px", border: "0", cursor: "pointer", padding: "0", background: v.swBg }}>
              <span style={{ position: "absolute", top: "3px", left: v.knob, width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
            </button>
            {" "}{v.modo}{" "}
          </span>
          {' '}
          <button onClick={v.toggle} style={{ height: "34px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "12px", fontWeight: "800", cursor: "pointer" }}>
            {v.acao}
          </button>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", gap: "8px" }}>
          {' '}
          <label style={{ flex: "1", display: "flex", alignItems: "center", height: "48px", padding: "0 14px", borderRadius: "16px", background: "var(--line)", boxSizing: "border-box" }}>
            {' '}
            <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {"Mensagem"}
            </span>
            {' '}
            <input type="text" placeholder={v.ph} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "14px", color: "var(--tx)" }} />
            {' '}
          </label>
          {' '}
          <button aria-label="Enviar" style={{ flex: "none", width: "48px", height: "48px", borderRadius: "16px", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2L11 13" />
              <path d="M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
          {' '}
        </div>
        {' '}
      </footer>
      {' '}
    </div>
  );
}
