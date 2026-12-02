// GERADO por tools/dc2tsx.py a partir de design/Web-Cliente.dc.html — esqueleto fiel ao design.
import React from 'react';

export function WebClienteView(v: any) {
  return (
    <div className={`rf s-Web-Cliente ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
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
          <a href="#/clientes" className="on" aria-current="page">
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
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            {' '}
            <span style={{ width: "72px", height: "72px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "24px" }}>
              {"CM"}
            </span>
            {' '}
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {' '}
              <nav aria-label="Trilha" style={{ fontSize: "13px", fontWeight: "700", color: "var(--mu)" }}>
                <a href="#/clientes" style={{ textDecoration: "none" }}>
                  {"Clientes"}
                </a>
                {" › Carla Mendes"}
              </nav>
              {' '}
              <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "800", letterSpacing: "-.02em" }}>
                {"Carla Mendes"}
              </h1>
              {' '}
              <span style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
                <span className="num" style={{ fontSize: "14px", color: "var(--mu)", fontWeight: "600", marginRight: "6px" }}>
                  {"+55 85 98812-4471"}
                </span>
                <span className="pill" style={{ background: "var(--ac)", color: "var(--onac)" }}>
                  {"Recuperada"}
                </span>
                <span className="pill" style={{ background: "var(--line)" }}>
                  {"Calçado 38"}
                </span>
                <span className="pill" style={{ background: "var(--line)" }}>
                  {"Compra à noite"}
                </span>
                <span className="pill" style={{ background: "var(--line)" }}>
                  {"Prefere pix"}
                </span>
              </span>
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button className="btn">
              {"Editar"}
            </button>
            <a href="#/conversas" className="btn pri">
              {"Abrir conversa"}
            </a>
          </div>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "14px" }}>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Total gasto"}
            </span>
            <span className="num" style={{ fontSize: "28px", fontWeight: "800" }}>
              {"R$ 829,70"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Pedidos"}
            </span>
            <span className="num" style={{ fontSize: "28px", fontWeight: "800" }}>
              {"3"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Recuperado pela IA"}
            </span>
            <span className="num" style={{ fontSize: "28px", fontWeight: "800", color: "var(--act)" }}>
              {"R$ 349,90"}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "22px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "13px", color: "var(--mu)", fontWeight: "600" }}>
              {"Cliente desde"}
            </span>
            <span className="num" style={{ fontSize: "28px", fontWeight: "800" }}>
              {"12/03/2026"}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <div style={{ flex: "2 1 460px", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800", display: "flex", alignItems: "center", gap: "8px" }}>
                <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                  {"IA"}
                </span>
                {"Resumo do cliente"}
              </h2>
              {' '}
              <p style={{ margin: "0", fontSize: "15px", lineHeight: "23px" }}>
                {"Compra calçados de corrida para uso próprio, numeração 38. Responde melhor depois das 19h. Costuma hesitar pelo frete e fechou depois de uma oferta de frete grátis. Pergunta sobre lançamentos da linha Runner."}
              </p>
              {' '}
              <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                {"Sugestão da IA: avisar quando chegar o Runner Pro 2 no tamanho 38."}
              </span>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Jornada nas filas"}
              </h2>
              {' '}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", fontSize: "13px", fontWeight: "700" }}>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px", padding: "10px 12px", borderRadius: "14px", background: "var(--bls)" }}>
                  <span style={{ color: "var(--bl)", fontWeight: "800" }}>
                    {"Cliente novo"}
                  </span>
                  <span style={{ color: "var(--mu)" }}>
                    {"12/03"}
                  </span>
                </span>
                {' '}
                <span aria-hidden="true" style={{ color: "var(--mu)" }}>
                  {"→"}
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px", padding: "10px 12px", borderRadius: "14px", background: "var(--line)" }}>
                  <span style={{ fontWeight: "800" }}>
                    {"Comprou 2×"}
                  </span>
                  <span style={{ color: "var(--mu)" }}>
                    {"mai e set"}
                  </span>
                </span>
                {' '}
                <span aria-hidden="true" style={{ color: "var(--mu)" }}>
                  {"→"}
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px", padding: "10px 12px", borderRadius: "14px", background: "var(--ors)" }}>
                  <span style={{ color: "var(--or)", fontWeight: "800" }}>
                    {"Em recuperação"}
                  </span>
                  <span style={{ color: "var(--mu)" }}>
                    {"19/11 · sem resposta 24h"}
                  </span>
                </span>
                {' '}
                <span aria-hidden="true" style={{ color: "var(--mu)" }}>
                  {"→"}
                </span>
                {' '}
                <span style={{ display: "flex", flexDirection: "column", gap: "2px", padding: "10px 12px", borderRadius: "14px", background: "var(--ac)", color: "var(--onac)" }}>
                  <span style={{ fontWeight: "800" }}>
                    {"Venda recuperada"}
                  </span>
                  <span>
                    {"20/11 · R$ 349,90"}
                  </span>
                </span>
                {' '}
              </div>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800", padding: "0 12px" }}>
                {"Pedidos"}
              </h2>
              {' '}
              <div style={{ overflowX: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th>
                        {"Data"}
                      </th>
                      <th>
                        {"Produto"}
                      </th>
                      <th>
                        {"Valor"}
                      </th>
                      <th>
                        {"Pagamento"}
                      </th>
                      <th>
                        {"Origem"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="num">
                        {"20/11/2026"}
                      </td>
                      <td>
                        {"Runner Pro preto 38"}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {"R$ 349,90"}
                      </td>
                      <td>
                        {"Pix"}
                      </td>
                      <td>
                        <span className="pill" style={{ background: "var(--acs)", color: "var(--act)" }}>
                          {"Recuperada pela IA"}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="num">
                        {"02/09/2026"}
                      </td>
                      <td>
                        {"Runner Pro branco 38"}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {"R$ 349,90"}
                      </td>
                      <td>
                        {"Cartão 3x"}
                      </td>
                      <td>
                        <span className="pill" style={{ background: "var(--line)" }}>
                          {"Atendente"}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="num">
                        {"14/05/2026"}
                      </td>
                      <td>
                        {"Kit meias (3 pares)"}
                      </td>
                      <td className="num" style={{ fontWeight: "800" }}>
                        {"R$ 129,90"}
                      </td>
                      <td>
                        {"Pix"}
                      </td>
                      <td>
                        <span className="pill" style={{ background: "var(--line)" }}>
                          {"IA"}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {' '}
            </section>
            {' '}
          </div>
          {' '}
          <div style={{ flex: "1 1 300px", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: "800" }}>
                {"Dados"}
              </h2>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "14px" }}>
                <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                  {"Fila atual"}
                </span>
                <span style={{ fontWeight: "800", color: "var(--act)" }}>
                  {"Recuperadas"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "14px" }}>
                <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                  {"Origem"}
                </span>
                <span style={{ fontWeight: "700" }}>
                  {"Anúncio no Instagram"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "14px" }}>
                <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                  {"Cidade"}
                </span>
                <span style={{ fontWeight: "700" }}>
                  {"Fortaleza, CE"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "14px" }}>
                <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                  {"E-mail"}
                </span>
                <span style={{ fontWeight: "700" }}>
                  {"não informado"}
                </span>
              </span>
              {' '}
              <span style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "14px" }}>
                <span style={{ color: "var(--mu)", fontWeight: "600" }}>
                  {"Atendente"}
                </span>
                <span style={{ fontWeight: "700" }}>
                  {"IA (Rê)"}
                </span>
              </span>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Conversas"}
              </h2>
              {' '}
              <a href="#/conversas" style={{ display: "flex", gap: "12px", textDecoration: "none", color: "var(--tx)" }}>
                <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--ac)" }} />
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "800" }}>
                    {"Runner Pro 38 · venda recuperada"}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {"19–20/11 · 9 mensagens · 1 follow-up"}
                  </span>
                </span>
              </a>
              {' '}
              <a href="#/conversas" style={{ display: "flex", gap: "12px", textDecoration: "none", color: "var(--tx)" }}>
                <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--mu)" }} />
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "800" }}>
                    {"Dúvida sobre troca · resolvido"}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {"02/09 · 6 mensagens"}
                  </span>
                </span>
              </a>
              {' '}
              <a href="#/conversas" style={{ display: "flex", gap: "12px", textDecoration: "none", color: "var(--tx)" }}>
                <span style={{ flex: "none", marginTop: "5px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--mu)" }} />
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "800" }}>
                    {"Kit meias · compra"}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--mu)", fontWeight: "600" }}>
                    {"14/05 · 11 mensagens"}
                  </span>
                </span>
              </a>
              {' '}
            </section>
            {' '}
            <section className="g" style={{ borderRadius: "24px", padding: "22px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {' '}
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
                {"Notas da equipe"}
              </h2>
              {' '}
              <label>
                <span className="sr">
                  {"Nova nota"}
                </span>
                <textarea className="fld" rows="3" placeholder="Escreva uma nota sobre este cliente…" defaultValue={""} />
              </label>
              {' '}
              <button className="btn" style={{ alignSelf: "flex-end", height: "36px" }}>
                {"Salvar nota"}
              </button>
              {' '}
            </section>
            {' '}
          </div>
          {' '}
        </div>
        {' '}
      </main>
      {' '}
    </div>
  );
}
