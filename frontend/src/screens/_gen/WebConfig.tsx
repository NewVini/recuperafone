// GERADO por tools/dc2tsx.py a partir de design/Web-Config.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebConfigView(v: any) {
  return (
    <div className={`rf s-Web-Config ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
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
          <a href="#/filas">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" />
            </svg>
            {"Filas e regras"}
          </a>
          {' '}
          <a href="#/config" className="on" aria-current="page">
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
              {"Chip, assistente de IA, respostas e integrações"}
            </span>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Configuração"}
            </h1>
          </div>
          {' '}
          <button className="btn pri">
            {"Salvar alterações"}
          </button>
          {' '}
        </header>
        {' '}
        <div className="g" role="tablist" aria-label="Seções" style={{ display: "flex", flexWrap: "wrap", gap: "4px", padding: "4px", borderRadius: "16px", alignSelf: "flex-start" }}>
          {' '}
          {(v.tabs as any[]).map((t: any, i5: number) => (
            <React.Fragment key={i5}>
              {' '}
              <button role="tab" aria-selected={t.on} onClick={t.pick} style={{ height: "38px", padding: "0 16px", borderRadius: "12px", border: "0", cursor: "pointer", fontSize: "13px", fontWeight: "800", background: t.bg, color: t.fg }}>
                {t.label}
              </button>
              {' '}
            </React.Fragment>
          ))}
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <div style={{ flex: "999 1 520px", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            {v.isWa ? (
              <>
                {' '}
                <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "center" }}>
                  {' '}
                  <span style={{ flex: "none", width: "56px", height: "56px", borderRadius: "18px", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="6" y="2" width="12" height="20" rx="3" />
                      <path d="M11 18h2" />
                    </svg>
                  </span>
                  {' '}
                  <span style={{ flex: "1 1 220px", display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span style={{ fontSize: "17px", fontWeight: "800" }}>
                      {"+55 85 99104-2280"}
                    </span>
                    <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
                      {"Conectado desde 12/11/2026 · última sincronização há 3 s"}
                    </span>
                  </span>
                  {' '}
                  <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                    {"Conectado"}
                  </span>
                  {' '}
                  <span style={{ display: "flex", gap: "8px" }}>
                    <button className="btn">
                      {"Ver QR code"}
                    </button>
                    <button className="btn">
                      {"Desconectar"}
                    </button>
                  </span>
                  {' '}
                </section>
                {' '}
                <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  {' '}
                  <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                    {"Horário de atendimento"}
                  </h2>
                  {' '}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Segunda a sexta"}
                      <input className="fld" defaultValue="08:00 às 20:00" />
                    </label>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Sábado"}
                      <input className="fld" defaultValue="09:00 às 14:00" />
                    </label>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Fora do horário"}
                      <select className="fld">
                        <option>
                          {"IA responde normalmente"}
                        </option>
                        <option>
                          {"IA avisa e agenda retorno"}
                        </option>
                        <option>
                          {"Não responder"}
                        </option>
                      </select>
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
                <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  {' '}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Nome do assistente"}
                      <input className="fld" defaultValue="Rê" />
                    </label>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Tom de voz"}
                      <select className="fld">
                        <option>
                          {"Amigável"}
                        </option>
                        <option>
                          {"Formal"}
                        </option>
                        <option>
                          {"Direto"}
                        </option>
                      </select>
                    </label>
                    {' '}
                    <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Desconto máximo"}
                      <input className="fld" defaultValue="10%" />
                    </label>
                    {' '}
                  </div>
                  {' '}
                  <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                    {"Contexto do negócio"}
                    <textarea className="fld" rows="5" defaultValue={"Loja de calçados esportivos em Fortaleza. Entrega em 24h na capital, 3 a 7 dias úteis no resto do Brasil. Trocas em até 30 dias com etiqueta. Pix, cartão em até 3x sem juros. Nunca prometa desconto acima de 10%. Se o cliente pedir para falar com humano, transfira na hora."} />
                  </label>
                  {' '}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--mu)" }}>
                      {"Arquivos de referência:"}
                    </span>
                    <span className="pill" style={{ background: "var(--line)" }}>
                      {"catalogo-verao.pdf"}
                    </span>
                    <span className="pill" style={{ background: "var(--line)" }}>
                      {"politica-trocas.pdf"}
                    </span>
                    <button className="btn" style={{ height: "30px", fontSize: "12px", borderStyle: "dashed", color: "var(--act)" }}>
                      {"+ Anexar"}
                    </button>
                  </div>
                  {' '}
                </section>
                {' '}
              </>
            ) : null}
            {' '}
            {v.isResp ? (
              <>
                {' '}
                <section className="g" style={{ borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  {' '}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 12px" }}>
                    <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                      {"Respostas rápidas"}
                    </h2>
                    <button className="btn pri" style={{ height: "36px" }}>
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
                      <tr>
                        <td className="num" style={{ fontWeight: "800", color: "var(--act)" }}>
                          {"/pix"}
                        </td>
                        <td style={{ whiteSpace: "normal" }}>
                          {"Segue nossa chave pix (CNPJ). Assim que pagar, me manda o comprovante."}
                        </td>
                        <td className="num">
                          {"214"}
                        </td>
                      </tr>
                      <tr>
                        <td className="num" style={{ fontWeight: "800", color: "var(--act)" }}>
                          {"/frete"}
                        </td>
                        <td style={{ whiteSpace: "normal" }}>
                          {"Em Fortaleza entregamos em até 24h. Para outras cidades, me passa o CEP."}
                        </td>
                        <td className="num">
                          {"163"}
                        </td>
                      </tr>
                      <tr>
                        <td className="num" style={{ fontWeight: "800", color: "var(--act)" }}>
                          {"/troca"}
                        </td>
                        <td style={{ whiteSpace: "normal" }}>
                          {"Você tem 30 dias para trocar, com a etiqueta. É só chamar aqui."}
                        </td>
                        <td className="num">
                          {"41"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  {' '}
                </section>
                {' '}
              </>
            ) : null}
            {' '}
            {v.isInt ? (
              <>
                {' '}
                <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                  {' '}
                  <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "800" }}>
                      {"Pagamento por pix"}
                    </span>
                    <span style={{ fontSize: "13px", color: "var(--mu)", lineHeight: "19px" }}>
                      {"A IA envia a chave e confirma o pagamento para marcar a venda."}
                    </span>
                    <button className="btn pri" style={{ alignSelf: "flex-start" }}>
                      {"Conectar"}
                    </button>
                  </div>
                  {' '}
                  <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "800" }}>
                      {"Link de pagamento"}
                    </span>
                    <span style={{ fontSize: "13px", color: "var(--mu)", lineHeight: "19px" }}>
                      {"Gera link de cartão dentro da conversa."}
                    </span>
                    <button className="btn" style={{ alignSelf: "flex-start" }}>
                      {"Conectar"}
                    </button>
                  </div>
                  {' '}
                  <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "800" }}>
                      {"Loja virtual"}
                    </span>
                    <span style={{ fontSize: "13px", color: "var(--mu)", lineHeight: "19px" }}>
                      {"Sincroniza estoque e carrinhos abandonados."}
                    </span>
                    <button className="btn" style={{ alignSelf: "flex-start" }}>
                      {"Conectar"}
                    </button>
                  </div>
                  {' '}
                  <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "800" }}>
                      {"Webhook / API"}
                    </span>
                    <span style={{ fontSize: "13px", color: "var(--mu)", lineHeight: "19px" }}>
                      {"Envia eventos de venda recuperada para o seu sistema."}
                    </span>
                    <button className="btn" style={{ alignSelf: "flex-start" }}>
                      {"Gerar chave"}
                    </button>
                  </div>
                  {' '}
                </section>
                {' '}
              </>
            ) : null}
            {' '}
          </div>
          {' '}
          <section className="g" style={{ flex: "1 1 300px", minWidth: "0", borderRadius: "24px", padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Teste a IA"}
              </h2>
              <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                {"Sandbox"}
              </span>
            </div>
            {' '}
            <div style={{ alignSelf: "flex-start", maxWidth: "85%", padding: "10px 12px", borderRadius: "16px 16px 16px 6px", fontSize: "14px", lineHeight: "20px", background: "var(--line)" }}>
              {"Tem o Trail X no 40? Quanto fica o frete pra Sobral?"}
            </div>
            {' '}
            <div style={{ alignSelf: "flex-end", maxWidth: "85%", padding: "10px 12px", borderRadius: "16px 16px 6px 16px", fontSize: "14px", lineHeight: "20px", background: "var(--acs)", border: "1px solid var(--gb)" }}>
              {"Tem sim! Trail X cinza 40, 14 em estoque, R$ 429,90. Para Sobral o prazo é de 3 a 7 dias úteis. Me passa seu CEP que calculo o frete?"}
            </div>
            {' '}
            <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
              {"Usou: estoque (TX-40-CZ) · contexto (prazos)"}
            </span>
            {' '}
            <label style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
              <span className="sr">
                {"Mensagem de teste"}
              </span>
              <input className="fld" placeholder="Escreva como se fosse um cliente…" />
              <button className="btn pri" style={{ flex: "none" }}>
                {"Enviar"}
              </button>
            </label>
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
