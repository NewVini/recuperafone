// Tela de Estoque (web). Montada com as peças do design system (.ds-*): ver DESIGN-SYSTEM.md.
import React from 'react';
import { WebSidebar } from '../components/WebSidebar';

const lupa = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
  </svg>
);
const semFoto = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" />
  </svg>
);

export function WebEstoqueView(v: any) {
  return (
    <div className={`rf s-Web-Estoque ${v.tema}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', flexWrap: 'wrap', gap: 'var(--s5)', alignItems: 'flex-start' }}>
      {v.overlay}
      <WebSidebar active="estoque" />
      <main style={{ position: 'relative', flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--s5)' }}>

        <header className="ds-head">
          <span className="ds-h-t">
            <span>A IA consulta este estoque antes de oferecer qualquer produto</span>
            <h1>Estoque</h1>
          </span>
          <span className="ds-acts">
            <button type="button" className="ds-btn" onClick={v.importCsv}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><path d="M5 21h14" />
              </svg>
              Importar CSV
            </button>
            <button type="button" className="ds-btn pri" onClick={v.newProduct}>+ Novo produto</button>
          </span>
        </header>

        <div className="ds-kpis">
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Produtos</span></span><span className="ds-k-v">{v.sum.totalLabel}</span><span className="ds-k-f">{`${v.sum.variantsLabel} variações`}</span></div>
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Em baixa</span></span><span className="ds-k-v" style={{ color: 'var(--or)' }}>{v.sum.low}</span><span className="ds-k-f">5 unidades ou menos</span></div>
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Esgotados</span></span><span className="ds-k-v" style={{ color: 'var(--rd)' }}>{v.sum.out}</span><span className="ds-k-f">IA oferece similar</span></div>
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Saídas via IA (7 dias)</span></span><span className="ds-k-v" style={{ color: 'var(--act)' }}>{v.aiOut}</span><span className="ds-k-f">baixa automática</span></div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s4)', alignItems: 'flex-start' }}>

          <section className="ds-card flush" style={{ flex: '2 1 560px', minWidth: 0 }}>
            <div className="ds-bar">
              <label className="ds-search" style={{ maxWidth: '320px' }}>
                {lupa}
                <span className="sr">Buscar produto</span>
                <input type="search" placeholder="Produto ou SKU" value={v.q} onChange={v.onSearch} />
              </label>
              <div className="ds-tabs" role="tablist" aria-label="Filtro">
                {(v.filters as any[]).map((f: any, i: number) => (
                  <button key={i} type="button" role="tab" aria-selected={f.on} onClick={f.pick}>{f.label}</button>
                ))}
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="ds-tbl">
                <thead>
                  <tr>
                    <th>Produto</th><th>SKU</th><th className="num">Preço</th><th>Estoque</th>
                    <th>Situação</th><th className="num">Saídas 7d</th><th><span className="sr">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(v.rows as any[]).map((p: any, i: number) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 'var(--w2)' }}>
                        <span className="pe-cell">
                          <button type="button" className={`pe-thumb${p.image ? '' : ' empty'}`} onClick={() => v.adjust(p)} title={p.image ? 'Trocar foto' : 'Adicionar foto'} aria-label={p.image ? `Foto de ${p.name}` : `Adicionar foto de ${p.name}`}>
                            {p.image ? <img src={p.image} alt="" loading="lazy" width={40} height={40} /> : semFoto}
                          </button>
                          <span>{p.name}</span>
                        </span>
                      </td>
                      <td className="num" style={{ color: 'var(--mu)', textAlign: 'left' }}>{p.sku}</td>
                      <td className="num">{p.price}</td>
                      <td>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)' }}>
                          <span className="ds-meter" style={{ width: '80px' }}><i className={p.variant} style={{ width: p.w }} /></span>
                          <span className="num" style={{ fontWeight: 'var(--w2)' }}>{p.qty}</span>
                        </span>
                      </td>
                      <td><span className={`ds-chip ${p.variant}`}>{p.st}</span></td>
                      <td className="num">{p.out}</td>
                      <td><button type="button" className="ds-btn sm" onClick={() => v.adjust(p)}>Editar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {v.pager}
          </section>

          <div style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--s4)' }}>
            {v.demand ? (
              <section className="ds-card tight" style={{ background: 'var(--ors)', borderColor: 'transparent' }}>
                <span style={{ fontSize: 'var(--t1)', fontWeight: 'var(--w3)', color: 'var(--or)', letterSpacing: '.06em' }}>DEMANDA PERDIDA</span>
                <span style={{ fontSize: 'var(--t4)', lineHeight: 1.4, fontWeight: 'var(--w2)' }}>
                  {`${v.demand?.product} está esgotado e ${v.demand?.count} ${v.demand?.count === 1 ? 'cliente pediu' : 'clientes pediram'} esta semana`}
                </span>
                <button type="button" className="ds-btn" onClick={v.notifyDemand} style={{ alignSelf: 'flex-start' }}>Avisar clientes quando chegar</button>
              </section>
            ) : null}

            <section className="ds-card tight">
              <div className="ds-card-h"><h2>Movimentações recentes</h2></div>
              {(v.movements as any[]).map((m: any) => (
                <div key={m.id} style={{ display: 'flex', gap: 'var(--s3)', alignItems: 'flex-start' }}>
                  <span className="num" style={{ flex: 'none', width: '40px', fontSize: 'var(--t3)', fontWeight: 'var(--w3)', color: m.delta < 0 ? 'var(--rd)' : 'var(--act)' }}>{m.deltaLabel}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    <span style={{ fontSize: 'var(--t3)', fontWeight: 'var(--w2)' }}>{m.product}</span>
                    <span style={{ fontSize: 'var(--t2)', color: 'var(--mu)', fontWeight: 'var(--w1)' }}>{`${m.description} · ${m.ago}`}</span>
                  </span>
                </div>
              ))}
            </section>
          </div>

        </div>
      </main>
    </div>
  );
}
