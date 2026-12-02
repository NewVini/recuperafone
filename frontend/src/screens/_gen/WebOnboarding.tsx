// GERADO por tools/dc2tsx.py a partir de design/Web-Onboarding.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebOnboardingView(v: any) {
  return (
    <div className={`rf s-Web-Onboarding ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "stretch" }}>
      {' '}
      <div className="glow" style={{ width: "620px", height: "620px", left: "-200px", top: "-240px", background: "var(--glow)" }} />
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", bottom: "-200px", background: "var(--glow2)" }} />
      {' '}
      <aside className="g" style={{ position: "relative", flex: "1 1 260px", maxWidth: "320px", borderRadius: "28px", padding: "28px 20px", display: "flex", flexDirection: "column", gap: "24px", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "0 4px" }}>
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
        <nav aria-label="Etapas" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {' '}
          {(v.steps as any[]).map((s: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button onClick={s.go} aria-current={s.cur} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px", borderRadius: "14px", border: "0", background: s.bg, color: "var(--tx)", cursor: "pointer", textAlign: "left" }}>
                {' '}
                <span style={{ flex: "none", width: "32px", height: "32px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "800", background: s.dotBg, color: s.dotFg }}>
                  {s.mark}
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: "14px", fontWeight: "800" }}>
                    {s.t}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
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
        <div style={{ marginTop: "auto", padding: "14px", borderRadius: "16px", background: "var(--line)", fontSize: "13px", lineHeight: "19px", color: "var(--mu)" }}>
          {"Precisa de ajuda? Nossa equipe configura com você por vídeo, sem custo."}
        </div>
        {' '}
      </aside>
      {' '}
      <section className="g" style={{ position: "relative", flex: "999 1 560px", minWidth: "0", borderRadius: "28px", padding: "36px", display: "flex", flexDirection: "column", gap: "24px", boxSizing: "border-box", minHeight: "820px" }}>
        {' '}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxWidth: "720px" }}>
          {' '}
          <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", letterSpacing: ".06em" }}>
            {v.kicker}
          </span>
          {' '}
          <h1 style={{ margin: "0", fontSize: "34px", lineHeight: "40px", fontWeight: "800", letterSpacing: "-.025em" }}>
            {v.title}
          </h1>
          {' '}
          <p style={{ margin: "0", fontSize: "16px", lineHeight: "24px", color: "var(--mu)" }}>
            {v.sub}
          </p>
          {' '}
        </div>
        {' '}
        {v.is2 ? (
          <>
            {' '}
            <div role="radiogroup" aria-label="Planos" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
              {' '}
              {(v.plans as any[]).map((p: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={p.on} onClick={p.pick} style={{ borderRadius: "22px", padding: "22px", display: "flex", flexDirection: "column", gap: "10px", textAlign: "left", color: "var(--tx)", cursor: "pointer", background: "var(--glass2)", border: `2px solid ${p.border}` }}>
                    {' '}
                    <span style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                      <span style={{ fontSize: "18px", fontWeight: "800" }}>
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
                    <span className="num" style={{ fontSize: "32px", fontWeight: "800" }}>
                      {p.price}
                      <span style={{ fontSize: "14px", color: "var(--mu)" }}>
                        {"/mês"}
                      </span>
                    </span>
                    {' '}
                    <span className="num" style={{ fontSize: "14px", fontWeight: "700" }}>
                      {p.leads}
                    </span>
                    {' '}
                    <span style={{ fontSize: "13px", color: "var(--mu)", lineHeight: "19px" }}>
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
            <div style={{ display: "flex", flexWrap: "wrap", gap: "32px", alignItems: "center" }}>
              {' '}
              {v.waiting ? (
                <>
                  {' '}
                  <div style={{ flex: "none", width: "260px", height: "260px", borderRadius: "22px", background: "#FFFFFF", padding: "14px", boxSizing: "border-box" }}>
                    <svg role="img" aria-label="QR code para conectar o WhatsApp" width="232" height="232" viewBox="0 0 25 25" shapeRendering="crispEdges" style={{ display: "block" }}>
                      <path d={v.qr} fill="#070908" fillRule="evenodd" />
                    </svg>
                  </div>
                  {' '}
                </>
              ) : null}
              {' '}
              {v.connected ? (
                <>
                  {' '}
                  <div style={{ flex: "none", width: "260px", height: "260px", borderRadius: "22px", background: "var(--acs)", border: "1px solid var(--ac)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", textAlign: "center" }}>
                    <span style={{ width: "76px", height: "76px", borderRadius: "50%", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5L20 7" />
                      </svg>
                    </span>
                    <span style={{ fontSize: "18px", fontWeight: "800" }}>
                      {"Conectado"}
                    </span>
                    <span className="num" style={{ fontSize: "14px", fontWeight: "700" }}>
                      {"+55 85 99104-2280"}
                    </span>
                  </div>
                  {' '}
                </>
              ) : null}
              {' '}
              <div style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: "14px" }}>
                {' '}
                <ol style={{ margin: "0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "12px", fontSize: "15px", lineHeight: "22px" }}>
                  {' '}
                  <li style={{ display: "flex", gap: "12px" }}>
                    <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "8px", background: "var(--acs)", color: "var(--act)", fontSize: "12px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {"1"}
                    </span>
                    {"Abra o WhatsApp no celular do chip da loja"}
                  </li>
                  {' '}
                  <li style={{ display: "flex", gap: "12px" }}>
                    <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "8px", background: "var(--acs)", color: "var(--act)", fontSize: "12px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {"2"}
                    </span>
                    {"Toque em Aparelhos conectados › Conectar aparelho"}
                  </li>
                  {' '}
                  <li style={{ display: "flex", gap: "12px" }}>
                    <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "8px", background: "var(--acs)", color: "var(--act)", fontSize: "12px", fontWeight: "800", display: "flex", alignItems: "center", justifyContent: "center" }}>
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
                      {"Simular leitura do QR code"}
                    </button>
                  </>
                ) : null}
                {' '}
                {v.connected ? (
                  <>
                    <span style={{ fontSize: "14px", color: "var(--mu)", lineHeight: "21px" }}>
                      {"Importamos 312 contatos e 1.208 conversas dos últimos 90 dias para o histórico."}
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
            <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" }}>
              {' '}
              <div style={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: "14px" }}>
                {' '}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                  {' '}
                  <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                    {"Nome do assistente"}
                    <input className="fld" defaultValue="Rê" />
                  </label>
                  {' '}
                  <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                    {"Desconto máximo"}
                    <input className="fld" defaultValue="10%" />
                  </label>
                  {' '}
                </div>
                {' '}
                <div role="radiogroup" aria-label="Tom de voz" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
                  {' '}
                  {(v.tons as any[]).map((t: any, i9: number) => (
                    <React.Fragment key={i9}>
                      {' '}
                      <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ height: "42px", borderRadius: "12px", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "13px", fontWeight: "800", background: t.bg, color: t.fg }}>
                        {t.label}
                      </button>
                      {' '}
                    </React.Fragment>
                  ))}
                  {' '}
                </div>
                {' '}
                <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                  {"O que a IA precisa saber"}
                  <textarea className="fld" rows="5" defaultValue={"Vendemos calçados esportivos. Entrega em 24h em Fortaleza. Pix, cartão em até 3x. Desconto máximo de 10%. Trocas em até 30 dias."} />
                </label>
                {' '}
              </div>
              {' '}
              <div style={{ flex: "1 1 300px", borderRadius: "22px", padding: "18px", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "10px" }}>
                {' '}
                <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--mu)", letterSpacing: ".06em" }}>
                  {"PRÉVIA"}
                </span>
                {' '}
                <div style={{ alignSelf: "flex-start", maxWidth: "85%", padding: "10px 12px", borderRadius: "16px 16px 16px 6px", fontSize: "14px", lineHeight: "20px", background: "var(--line)" }}>
                  {"Oi, tem o Runner Pro no 38?"}
                </div>
                {' '}
                <div style={{ alignSelf: "flex-end", maxWidth: "90%", padding: "10px 12px", borderRadius: "16px 16px 6px 16px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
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
            <div style={{ display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "stretch" }}>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "22px", border: "2px dashed var(--gb)", padding: "28px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px", textAlign: "center" }}>
                {' '}
                <span style={{ width: "56px", height: "56px", borderRadius: "16px", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 2h9l5 5v15H6z" />
                    <path d="M14 2v6h6" />
                    <path d="M9 13h6M9 17h6" />
                  </svg>
                </span>
                {' '}
                <span style={{ fontSize: "16px", fontWeight: "800" }}>
                  {"estoque-aurora.csv"}
                </span>
                {' '}
                <span className="num" style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
                  {"128 produtos · 412 variações · enviado"}
                </span>
                {' '}
                <button className="btn" style={{ height: "36px" }}>
                  {"Trocar arquivo"}
                </button>
                {' '}
              </div>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "22px", padding: "18px", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column", gap: "10px" }}>
                {' '}
                <span style={{ fontSize: "11px", fontWeight: "800", color: "var(--mu)", letterSpacing: ".06em" }}>
                  {"COLUNAS RECONHECIDAS"}
                </span>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
                  <span style={{ color: "var(--mu)" }}>
                    {"nome_produto"}
                  </span>
                  <span style={{ color: "var(--act)" }}>
                    {"Produto ✓"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
                  <span style={{ color: "var(--mu)" }}>
                    {"cod"}
                  </span>
                  <span style={{ color: "var(--act)" }}>
                    {"SKU ✓"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
                  <span style={{ color: "var(--mu)" }}>
                    {"valor_venda"}
                  </span>
                  <span style={{ color: "var(--act)" }}>
                    {"Preço ✓"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
                  <span style={{ color: "var(--mu)" }}>
                    {"qtd"}
                  </span>
                  <span style={{ color: "var(--act)" }}>
                    {"Quantidade ✓"}
                  </span>
                </span>
                {' '}
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: "700" }}>
                  <span style={{ color: "var(--mu)" }}>
                    {"tam_cor"}
                  </span>
                  <span style={{ color: "var(--or)" }}>
                    {"Variação · revisar"}
                  </span>
                </span>
                {' '}
                <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px", fontWeight: "700", paddingTop: "8px", borderTop: "1px solid var(--line)" }}>
                  <input type="checkbox" defaultChecked style={{ width: "18px", height: "18px", margin: "0", accentColor: "#2BD97C" }} />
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
            <div style={{ display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "stretch" }}>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "22px", padding: "8px 20px", background: "var(--glass2)", border: "1px solid var(--gb)", display: "flex", flexDirection: "column" }}>
                {' '}
                <span style={{ display: "flex", gap: "12px", alignItems: "center", height: "48px", fontSize: "15px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {"Plano "}{v.planName}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "12px", alignItems: "center", height: "48px", fontSize: "15px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {"Chip +55 85 99104-2280 conectado"}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "12px", alignItems: "center", height: "48px", fontSize: "15px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {"IA “Rê” configurada"}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "12px", alignItems: "center", height: "48px", fontSize: "15px", fontWeight: "700", borderBottom: "1px solid var(--line)" }}>
                  <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {"128 produtos no estoque"}
                </span>
                {' '}
                <span style={{ display: "flex", gap: "12px", alignItems: "center", height: "48px", fontSize: "15px", fontWeight: "700" }}>
                  <span style={{ color: "var(--act)", fontWeight: "800" }} aria-hidden="true">
                    {"✓"}
                  </span>
                  {"3 filas padrão: Novos, Em recuperação, Antigos sem resposta"}
                </span>
                {' '}
              </div>
              {' '}
              <div style={{ flex: "1 1 320px", borderRadius: "22px", padding: "22px", background: "var(--acs)", border: "1px solid var(--ac)", display: "flex", flexDirection: "column", gap: "10px" }}>
                {' '}
                <span style={{ fontSize: "12px", fontWeight: "800", color: "var(--act)", letterSpacing: ".06em" }}>
                  {"PRIMEIRA RECUPERAÇÃO"}
                </span>
                {' '}
                <span style={{ fontSize: "20px", lineHeight: "27px", fontWeight: "800" }}>
                  {"46 conversas ficaram sem resposta nos últimos 30 dias"}
                </span>
                {' '}
                <span style={{ fontSize: "14px", lineHeight: "21px", color: "var(--mu)" }}>
                  {"A IA pode retomar cada uma com base no que o cliente pediu."}
                </span>
                {' '}
                <a href="#/conversas" className="btn pri" style={{ alignSelf: "flex-start", marginTop: "auto" }}>
                  {"Começar recuperação"}
                </a>
                {' '}
              </div>
              {' '}
            </div>
            {' '}
          </>
        ) : null}
        {' '}
        <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", gap: "12px", paddingTop: "20px", borderTop: "1px solid var(--line)" }}>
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
              <a href="#/painel" className="btn pri" style={{ minWidth: "160px" }}>
                {"Ir para o painel"}
              </a>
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
