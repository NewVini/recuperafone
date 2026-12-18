// Tela de Clientes (web). Montada com as peças do design system (.ds-*): ver DESIGN-SYSTEM.md.
import React from 'react';
import { Face } from '../components/Face';
import { WebSidebar } from '../components/WebSidebar';

const lupa = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
  </svg>
);

export function WebClientesView(v: any) {
  return (
    <div className={`rf s-Web-Clientes ${v.tema}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', flexWrap: 'wrap', gap: 'var(--s5)', alignItems: 'flex-start' }}>
      <WebSidebar active="clientes" />
      <main style={{ position: 'relative', flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--s5)' }}>

        <header className="ds-head">
          <span className="ds-h-t">
            <span>{v.mineOnly ? 'Os clientes das conversas que você atende ou pode puxar' : 'Identificados automaticamente pelo número do WhatsApp'}</span>
            <h1>Clientes</h1>
          </span>
          <span className="ds-acts">
            <button type="button" className="ds-btn" onClick={v.importContacts}>Importar contatos</button>
            <button type="button" className="ds-btn" onClick={v.exportCsv}>Exportar CSV</button>
          </span>
        </header>

        <div className="ds-kpis">
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Clientes na base</span></span><span className="ds-k-v">{v.stats.customers}</span></div>
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Novos neste mês</span></span><span className="ds-k-v">{v.stats.newThisMonth}</span></div>
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Recuperados no mês</span></span><span className="ds-k-v" style={{ color: 'var(--act)' }}>{v.stats.recoveredThisMonth}</span></div>
          <div className="ds-kpi sm"><span className="ds-k-l"><span>Taxa de recompra</span></span><span className="ds-k-v">{v.stats.repurchase}</span></div>
        </div>

        <section className="ds-card flush">
          <div className="ds-bar">
            <label className="ds-search">
              {lupa}
              <span className="sr">Buscar cliente</span>
              <input type="search" value={v.q} onChange={v.onSearch} placeholder="Buscar por nome ou telefone" />
            </label>
            <div className="ds-tabs" role="tablist" aria-label="Segmentos">
              {(v.segs as any[]).map((s: any, i: number) => (
                <button key={i} type="button" role="tab" aria-selected={s.on} onClick={s.pick}>{s.label}</button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="ds-tbl">
              <thead>
                <tr>
                  <th>Cliente</th><th>Telefone</th><th>Chegou em</th><th>Última conversa</th>
                  <th>Situação</th><th className="num">Pedidos</th><th className="num">Total gasto</th>
                  <th><span className="sr">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {(v.rows as any[]).map((c: any, i: number) => (
                  <tr key={i}>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)' }}>
                        <span className={`ds-ava ${c.variant}`}><Face src={c.avatar} initials={c.ini} /></span>
                        <a href={`#/clientes/${c.id}`} style={{ fontWeight: 'var(--w2)', color: 'var(--tx)', textDecoration: 'none' }}>{c.name}</a>
                      </span>
                    </td>
                    <td className="num" style={{ color: 'var(--mu)', textAlign: 'left' }}>{c.tel}</td>
                    <td className="num" style={{ textAlign: 'left' }}>{c.first}</td>
                    <td>{c.last}</td>
                    <td><span className={`ds-chip ${c.variant}`}>{c.tag}</span></td>
                    <td className="num">{c.orders}</td>
                    <td className="num" style={{ fontWeight: 'var(--w2)' }}>{c.total}</td>
                    <td>
                      <a href={c.conv ? `#/conversas/${c.conv}` : '#/conversas'} className="ds-btn sm">Abrir conversa</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ds-foot">
            <span>{`Mostrando ${v.count} de ${v.totalLabel}`}</span>
            <span className="ds-acts">
              <button type="button" className="ds-btn sm" onClick={v.prev} disabled={!v.hasPrev}>Anterior</button>
              <button type="button" className="ds-btn sm" onClick={v.next} disabled={!v.hasNext}>Próxima</button>
            </span>
          </div>
        </section>

      </main>
    </div>
  );
}
