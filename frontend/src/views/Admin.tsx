// View derivada (tools/dc2tsx.py) de design/Admin.dc.html — esqueleto fiel ao design.
import React from 'react';
import { AdminSidebarOverview } from '../components/AdminSidebarOverview';

export function AdminView(v: any) {
  return (
    <div className={`rf s-Admin ${v.tema}`} style={{ position: "relative", minHeight: "100vh", overflow: "hidden", boxSizing: "border-box", padding: "var(--s5)", display: "flex", flexWrap: "wrap", gap: "var(--s5)", alignItems: "flex-start" }}>
      {' '}
      {' '}
      <div className="glow" style={{ width: "480px", height: "480px", left: "-200px", top: "600px", background: "var(--glow2)" }} />
      {' '}
      <AdminSidebarOverview active="#/admin" overdue={v.badges?.overdue} chipsOff={v.badges?.chipsOff} />
      {' '}
      <main style={{ position: "relative", flex: "999 1 560px", minWidth: "0", display: "flex", flexDirection: "column", gap: "var(--s5)" }}>
        {' '}
        <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--s3)", minHeight: "52px" }}>
          {' '}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {v.o.month}
            </span>
            <h1 style={{ margin: "0", fontSize: "var(--t8)", fontWeight: "var(--w3)", letterSpacing: "-.02em" }}>
              {"Visão geral da plataforma"}
            </h1>
          </div>
          {' '}
          <label className="g" style={{ display: "flex", alignItems: "center", gap: "var(--s3)", height: "44px", padding: "0 var(--s4)", borderRadius: "var(--r2)", color: "var(--mu)", minWidth: "280px", boxSizing: "border-box" }}>
            {' '}
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            {' '}
            <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {"Buscar usuário"}
            </span>
            {' '}
            <input type="search" placeholder="Buscar usuário, CNPJ ou telefone" value={v.q} onChange={v.onSearch} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
            {' '}
          </label>
          {' '}
        </header>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--s4)" }}>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"MRR"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.o.mrr}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--act)" }}>
              {v.o.mrrDelta}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Usuários ativos"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.o.activeStores}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <span style={{ color: "var(--act)" }}>
                {`+${v.o.newStores}`}
              </span>
              {` novas · ${v.o.churned} cancelaram`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Leads processados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.o.leads}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {v.o.capacityPct}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Chips conectados"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {`${v.o.chips.connected} `}
              <span style={{ fontSize: "var(--t4)", color: "var(--mu)" }}>
                {`/ ${v.o.chips.total}`}
              </span>
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", color: "var(--or)" }}>
              {`${v.o.chips.disconnected} desconectados`}
            </span>
          </div>
          {' '}
          <div className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
            <span style={{ fontSize: "var(--t3)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {"Vendas recuperadas (todos os usuários)"}
            </span>
            <span className="num" style={{ fontSize: "var(--t8)", fontWeight: "var(--w3)" }}>
              {v.o.recovered}
            </span>
            <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              {`${v.o.recoveredSales} vendas no mês`}
            </span>
          </div>
          {' '}
        </div>
        {' '}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s4) var(--s4)", borderRadius: "var(--r3)", background: "var(--ors)", border: "1px solid var(--gb)" }}>
            <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: "var(--or)" }} />
            <span style={{ flex: "1", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              {`${v.o.chips.disconnected} chips desconectados há mais de 1h`}
            </span>
            <a href="#/admin/chips" style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", color: "var(--or)", textDecoration: "none" }}>
              {"Ver"}
            </a>
          </div>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s4) var(--s4)", borderRadius: "var(--r3)", background: "var(--acs)", border: "1px solid var(--gb)" }}>
            <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: "var(--ac)" }} />
            <span style={{ flex: "1", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              {`${v.o.alerts.storesNearCap} usuários acima de 90% dos leads: oferecer upgrade`}
            </span>
            <a href="#/admin/lojas" onClick={v.filterAttention} style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", textDecoration: "none" }}>
              {"Ver"}
            </a>
          </div>
          {' '}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s3)", padding: "var(--s4) var(--s4)", borderRadius: "var(--r3)", background: "var(--rds)", border: "1px solid var(--gb)" }}>
            <span style={{ flex: "none", width: "10px", height: "10px", borderRadius: "50%", background: "var(--rd)" }} />
            <span style={{ flex: "1", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              {`${v.o.alerts.overdueCount} faturas vencidas · ${v.o.alerts.overdueTotal}`}
            </span>
            <a href="#/admin/faturas" style={{ fontSize: "var(--t3)", fontWeight: "var(--w3)", color: "var(--rd)", textDecoration: "none" }}>
              {"Ver"}
            </a>
          </div>
          {' '}
        </div>
        {' '}
        <section className="g" style={{ borderRadius: "var(--r4)", padding: "var(--s5) var(--s2) var(--s2)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
          {' '}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "var(--s3)", padding: "0 var(--s3)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Usuários"}
            </h2>
            {' '}
            <div role="tablist" aria-label="Filtro de usuários" style={{ display: "flex", gap: "var(--s2)" }}>
              {' '}
              {(v.filters as any[]).map((f: any, i7: number) => (
                <React.Fragment key={i7}>
                  {' '}
                  <button role="tab" aria-selected={f.on} onClick={f.pick} style={{ height: "34px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", cursor: "pointer", fontSize: "var(--t2)", fontWeight: "var(--w3)", background: f.bg, color: f.fg }}>
                    {f.label}
                  </button>
                  {' '}
                </React.Fragment>
              ))}
              {' '}
            </div>
            {' '}
          </div>
          {' '}
          <div style={{ overflowX: "auto" }}>
            {' '}
            <table>
              <thead>
                <tr>
                  <th>
                    {"Usuário"}
                  </th>
                  <th>
                    {"Plano"}
                  </th>
                  <th>
                    {"Leads usados"}
                  </th>
                  <th>
                    {"Vendas recuperadas"}
                  </th>
                  <th>
                    {"Chip"}
                  </th>
                  <th>
                    {"Pagamento"}
                  </th>
                  <th>
                    {"MRR"}
                  </th>
                  <th>
                    <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                      {"Ações"}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(v.rows as any[]).map((r: any, i8: number) => (
                  <React.Fragment key={i8}>
                    {' '}
                    <tr>
                      <td>
                        <span style={{ display: "flex", flexDirection: "column" }}>
                          <span style={{ fontWeight: "var(--w3)" }}>
                            {r.loja}
                          </span>
                          <span style={{ fontSize: "var(--t2)", color: "var(--mu)" }}>
                            {r.cidade}
                          </span>
                        </span>
                      </td>
                      <td>
                        {r.plano}
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)" }}>
                          <span style={{ width: "90px", height: "6px", borderRadius: "var(--r0)", background: "var(--line)" }}>
                            <span style={{ display: "block", height: "6px", borderRadius: "var(--r0)", width: r.pct, background: r.barC }} />
                          </span>
                          <span className="num" style={{ fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
                            {r.leads}
                          </span>
                        </span>
                      </td>
                      <td className="num" style={{ fontWeight: "var(--w3)" }}>
                        {r.vendas}
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)", fontSize: "var(--t3)", fontWeight: "var(--w2)", color: r.chipC }}>
                          <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: r.chipC }} />
                          {r.chip}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: "var(--t2)", fontWeight: "var(--w3)", padding: "3px var(--s2)", borderRadius: "var(--rp)", background: r.payBg, color: r.payC }}>
                          {r.pay}
                        </span>
                      </td>
                      <td className="num" style={{ fontWeight: "var(--w3)" }}>
                        {r.mrr}
                      </td>
                      <td>
                        <a href={`#/admin/lojas/${r.id}`} style={{ display: "inline-flex", alignItems: "center", height: "32px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t2)", fontWeight: "var(--w3)", textDecoration: "none" }}>
                          {"Abrir"}
                        </a>
                      </td>
                    </tr>
                    {' '}
                  </React.Fragment>
                ))}
                {v.rowsState}
              </tbody>
            </table>
            {' '}
          </div>
          {' '}
        </section>
        {' '}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s4)" }}>
          {' '}
          <section className="g" style={{ flex: "2 1 460px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
                {"Planos e preços"}
              </h2>
              <button onClick={v.savePlans} style={{ height: "36px", padding: "0 var(--s4)", borderRadius: "var(--r1)", border: "0", background: "var(--ac)", color: "var(--onac)", fontSize: "var(--t3)", fontWeight: "var(--w3)", cursor: "pointer" }}>
                {"Salvar alterações"}
              </button>
            </div>
            {' '}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 1fr 0.8fr", gap: "var(--s3)", fontSize: "var(--t2)", fontWeight: "var(--w2)", color: "var(--mu)" }}>
              <span>
                {"Plano"}
              </span>
              <span>
                {"Leads/mês"}
              </span>
              <span>
                {"Preço/mês"}
              </span>
              <span>
                {"Lead extra"}
              </span>
              <span>
                {"Usuários"}
              </span>
            </div>
            {' '}
            {(v.plans as any[]).map((p: any) => (
            <div key={p.id} style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr 1fr 0.8fr", gap: "var(--s3)", alignItems: "center" }}>
              <span style={{ fontWeight: "var(--w3)" }}>{p.name}</span>
              <label><span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>{`Leads do ${p.name}`}</span><input className="fld" value={p.leads} onChange={(e: any) => v.setPlan(p.id, { leads: e.target.value })} /></label>
              <label><span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>{`Preço do ${p.name}`}</span><input className="fld" value={p.price} onChange={(e: any) => v.setPlan(p.id, { price: e.target.value })} /></label>
              <label><span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>{`Lead extra do ${p.name}`}</span><input className="fld" value={p.extra} onChange={(e: any) => v.setPlan(p.id, { extra: e.target.value })} /></label>
              <span className="num" style={{ fontWeight: "var(--w3)" }}>{p.stores}</span>
            </div>
          ))}
            {' '}
          </section>
          {' '}
          <section className="g" style={{ flex: "1 1 280px", minWidth: "0", borderRadius: "var(--r4)", padding: "var(--s5)", display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
            {' '}
            <h2 style={{ margin: "0", fontSize: "var(--t4)", fontWeight: "var(--w3)" }}>
              {"Uso de IA no mês"}
            </h2>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Mensagens geradas"}
              </span>
              <span className="num">
                {v.o.ai?.messages ?? "—"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Custo estimado"}
              </span>
              <span className="num">
                {v.o.ai?.cost ?? "—"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Margem bruta"}
              </span>
              <span className="num" style={{ color: "var(--act)" }}>
                {v.o.ai?.margin ?? "—"}
              </span>
            </div>
            {' '}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
              <span style={{ color: "var(--mu)" }}>
                {"Transferidas para humano"}
              </span>
              <span className="num">
                {v.o.ai?.handoff ?? "—"}
              </span>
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
