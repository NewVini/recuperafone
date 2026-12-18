// Tela de Estoque (celular). Montada com as peças do design system (.ds-*): ver DESIGN-SYSTEM.md.
import React from 'react';
import { MobileTabBar } from '../components/MobileTabBar';

const semFoto = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" />
  </svg>
);

export function EstoqueView(v: any) {
  return (
    <div className={`rf s-Estoque ${v.tema}`} style={{ position: 'relative', width: '100%', height: '100vh', overflow: 'hidden', boxSizing: 'border-box' }}>
      {v.overlay}
      <main className="app-scroll" style={{ position: 'absolute', inset: 0, overflowY: 'auto', padding: 'var(--s6) var(--s5) 110px', display: 'flex', flexDirection: 'column', gap: 'var(--s3)' }}>

        <header className="ds-head">
          <span className="ds-h-t"><h1>Estoque</h1></span>
          <span className="ds-acts">
            <button type="button" className="ds-btn" onClick={v.importCsv} aria-label="Importar planilha CSV">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><path d="M5 21h14" />
              </svg>
              CSV
            </button>
            <button type="button" className="ds-btn pri ic" onClick={v.newProduct} aria-label="Adicionar produto">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </span>
        </header>

        <div className="ds-kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div className="ds-kpi tight"><span className="ds-k-l"><span>Produtos</span></span><span className="ds-k-v">{v.sum.totalLabel}</span></div>
          <div className="ds-kpi tight"><span className="ds-k-l"><span>Em baixa</span></span><span className="ds-k-v" style={{ color: 'var(--or)' }}>{v.sum.low}</span></div>
          <div className="ds-kpi tight"><span className="ds-k-l"><span>Saídas via IA</span></span><span className="ds-k-v" style={{ color: 'var(--act)' }}>{v.aiOut}</span></div>
        </div>

        {v.lastSale ? (
          <div className="ds-note ok">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
            <span>
              <b>{`${v.lastSale?.product} · ${v.lastSale?.deltaLabel} un.`}</b><br />
              {`${(v.lastSale?.description ?? '').replace(' pela IA', '')}${v.lastSale?.customer ? ' de ' + v.lastSale.customer : ''} · ${v.lastSale?.ago}`}
            </span>
          </div>
        ) : null}

        <label className="ds-search" style={{ height: '44px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
          </svg>
          <span className="sr">Buscar produto</span>
          <input type="search" placeholder="Buscar produto ou SKU" value={v.q} onChange={v.onSearch} />
        </label>

        <div className="ds-tabs roll" role="tablist" aria-label="Filtro de estoque">
          {(v.filters as any[]).map((f: any, i: number) => (
            <button key={i} type="button" role="tab" aria-selected={f.on} onClick={f.pick}>{f.label}</button>
          ))}
        </div>

        <div className="ds-rows">
          {(v.items as any[]).map((p: any, i: number) => (
            <button key={i} type="button" onClick={() => v.adjust(p)} aria-label={`Editar ${p.name}`} className="ds-row" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
              <span className={`pe-thumb lg${p.image ? '' : ' empty'}`} aria-hidden="true">
                {p.image ? <img src={p.image} alt="" loading="lazy" width={46} height={46} /> : semFoto}
              </span>
              <span className="ds-row-m">
                <b style={{ fontSize: 'var(--t3)' }}>{p.name}</b>
                <span className="num">{p.sku}{' · '}{p.price}</span>
                <span className="ds-meter" style={{ height: '4px' }}><i className={p.variant} style={{ width: p.w }} /></span>
              </span>
              <span className="ds-row-e">
                <b style={{ fontSize: 'var(--t5)' }}>{p.qty}</b>
                <span className={`ds-chip ${p.variant} bare`} style={{ height: 'auto', padding: 0, background: 'transparent' }}>{p.state}</span>
              </span>
            </button>
          ))}
          {v.stateEl}
        </div>

      </main>
      <MobileTabBar active="estoque" />
    </div>
  );
}
