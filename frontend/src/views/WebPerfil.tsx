// View derivada (tools/dc2tsx.py) de design/Web-Perfil.dc.html — esqueleto fiel ao design.
import React from 'react';
import { WebSidebar } from '../components/WebSidebar';

export function WebPerfilView(v: any) {
  return (
    <div className={`rf s-Web-Perfil ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "20px", display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "520px", height: "520px", right: "-200px", top: "460px", background: "var(--glow2)" }} />
      {' '}
      <WebSidebar active="perfil" />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "20px" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
              {"Seus dados, aparência, equipe e segurança"}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "800", letterSpacing: "-.02em" }}>
              {"Meu perfil"}
            </h1>
          </div>
          {' '}
          <a href="#/login" onClick={v.logout} className="btn" style={{ color: "var(--rd)" }}>
            {"Sair da conta"}
          </a>
          {' '}
        </header>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "var(--r4)", padding: "22px", display: "flex", flexDirection: "column", gap: "16px" }}>
            {' '}
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              {' '}
              <span style={{ width: "72px", height: "72px", borderRadius: "var(--r4)", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "var(--t7)" }}>
                {v.u.initials}
              </span>
              {' '}
              <span style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "var(--t6)", fontWeight: "800" }}>
                  {v.u.name}
                </span>
                <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "600" }}>
                  {`${v.u.title ?? ""} · ${v.storeName}`}
                </span>
              </span>
              {' '}
              <button className="btn" onClick={v.photo} style={{ marginLeft: "auto" }}>
                {"Trocar foto"}
              </button>
              {' '}
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "var(--t2)", fontWeight: "700", color: "var(--mu)" }}>
                {"Nome"}
                <input className="fld" value={v.name} onChange={(e: any) => v.setName(e.target.value)} onBlur={v.saveName} />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "var(--t2)", fontWeight: "700", color: "var(--mu)" }}>
                {"E-mail"}
                <input className="fld" type="email" value={v.u.email} readOnly />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "var(--t2)", fontWeight: "700", color: "var(--mu)" }}>
                {"WhatsApp pessoal"}
                <input className="fld" value={v.phone} readOnly />
              </label>
              {' '}
              <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "var(--t2)", fontWeight: "700", color: "var(--mu)" }}>
                {"CNPJ da loja"}
                <input className="fld" value={v.cnpj} readOnly />
              </label>
              {' '}
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "var(--r4)", padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "800" }}>
              {"Aparência"}
            </h2>
            {' '}
            <div role="radiogroup" aria-label="Tema" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
              {' '}
              {(v.temas as any[]).map((t: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="radio" aria-checked={t.on} onClick={t.pick} style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "10px", borderRadius: "var(--r2)", border: `2px solid ${t.border}`, background: "var(--glass2)", color: "var(--tx)", cursor: "pointer", fontSize: "var(--t3)", fontWeight: "800" }}>
                    <span style={{ height: "56px", borderRadius: "var(--r1)", background: t.sw, display: "flex", alignItems: "flex-end", padding: "8px", boxSizing: "border-box" }}>
                      <span style={{ width: "40%", height: "8px", borderRadius: "var(--r0)", background: "#2BD97C" }} />
                    </span>
                    {t.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
            <h2 style={{ margin: "4px 0 0", fontSize: "var(--t4)", fontWeight: "800" }}>
              {"Segurança"}
            </h2>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "var(--t3)", fontWeight: "700" }}>
                  {"Verificação em 2 etapas"}
                </span>
                <span style={{ fontSize: "var(--t2)", color: "var(--act)", fontWeight: "700" }}>
                  {"Ativa por WhatsApp"}
                </span>
              </span>
              <button className="btn" onClick={v.twofa} style={{ height: "34px" }}>
                  {"Gerenciar"}
              </button>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <span style={{ fontSize: "var(--t3)", fontWeight: "700" }}>
                {"Senha"}
              </span>
              <button className="btn" onClick={v.changePw} style={{ height: "34px" }}>
                  {"Alterar"}
              </button>
            </div>
            {' '}
          </section>
          {' '}
        </div>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-start" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "var(--r4)", padding: "18px 8px 8px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 12px" }}>
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "800" }}>
                {"Equipe"}
              </h2>
              <button className="btn pri" onClick={v.invite} style={{ height: "36px" }}>
                {"Gerenciar equipe"}
              </button>
            </div>
            {' '}
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>
                      {"Pessoa"}
                    </th>
                    <th>
                      {"Função"}
                    </th>
                    <th>
                      {"Conversas no mês"}
                    </th>
                    <th>
                      {"Vendas"}
                    </th>
                    <th>
                      {"Status"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(v.team as any[]).map((m: any) => (
                    <tr key={m.id}>
                      <td style={{ fontWeight: "800" }}>{m.name}</td><td>{m.roleLabel}</td><td className="num">{m.conversations}</td><td className="num">{m.sales}</td>
                      <td><span className="pill" style={m.online ? { background: "var(--acs)", color: "var(--act)" } : { background: "var(--line)", color: "var(--mu)" }}>{m.online ? "Online" : "Ausente"}</span></td>
                    </tr>
                  ))}
</tbody>
              </table>
            </div>
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "var(--r4)", padding: "22px", display: "flex", flexDirection: "column", gap: "4px" }}>
            {' '}
            <h2 style={{ margin: "0 0 8px", fontSize: "var(--t4)", fontWeight: "800" }}>
              {"Notificações"}
            </h2>
            {' '}
            {(v.notifs as any[]).map((s: any, i6: number) => (
              <React.Fragment key={i6}>
                {' '}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", minHeight: "48px", borderTop: "1px solid var(--line)" }}>
                  {' '}
                  <span style={{ fontSize: "var(--t3)", fontWeight: "700" }}>
                    {s.label}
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
        </div>
        {' '}
      </main>
      {' '}
    </div>
  );
}
