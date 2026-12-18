// Tela de Clientes (celular). Montada com as peças do design system (.ds-*): ver DESIGN-SYSTEM.md.
import React from 'react';
import { Face } from '../components/Face';
import { MobileTabBar } from '../components/MobileTabBar';

export function ClientesView(v: any) {
  return (
    <div className={`rf s-Clientes ${v.tema}`} style={{ position: 'relative', width: '100%', height: '100vh', overflow: 'hidden', boxSizing: 'border-box' }}>
      <main className="app-scroll" style={{ position: 'absolute', inset: 0, overflowY: 'auto', padding: 'var(--s6) var(--s5) 110px', display: 'flex', flexDirection: 'column', gap: 'var(--s4)' }}>

        <header className="ds-head">
          <span className="ds-h-t" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 'var(--s2)' }}>
            <h1>Clientes</h1>
            <span className="num" style={{ fontSize: 'var(--t3)', color: 'var(--mu)', fontWeight: 'var(--w2)' }}>{v.total}</span>
          </span>
          <button type="button" aria-label="Exportar clientes" onClick={v.exportCsv} className="ds-btn ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V3" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" />
            </svg>
          </button>
        </header>

        <label className="ds-search" style={{ height: '46px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
          </svg>
          <span className="sr">Buscar cliente</span>
          <input type="search" placeholder="Nome, telefone ou etiqueta" value={v.q} onChange={v.onSearch} />
        </label>

        <div className="ds-tabs roll" role="tablist" aria-label="Segmentos">
          {(v.segs as any[]).map((s: any, i: number) => (
            <button key={i} type="button" role="tab" aria-selected={s.on} onClick={s.pick}>{s.label}</button>
          ))}
        </div>

        <div className="ds-rows">
          {(v.items as any[]).map((c: any, i: number) => (
            <a key={i} href={`#/clientes/${c.id}`} className="ds-row">
              <span className={`ds-ava ${c.variant}`} style={{ width: '44px', height: '44px', fontSize: 'var(--t3)' }}>
                <Face src={c.avatar} initials={c.ini} />
              </span>
              <span className="ds-row-m">
                <b>{c.name}</b>
                <span>{c.last}</span>
                <span><span className={`ds-chip ${c.variant}`}>{c.tag}</span></span>
              </span>
              <span className="ds-row-e">
                <b>{c.total}</b>
                <span>{c.orders}</span>
              </span>
            </a>
          ))}
          {v.stateEl}
        </div>

      </main>
      <MobileTabBar active="conversas" />
    </div>
  );
}
