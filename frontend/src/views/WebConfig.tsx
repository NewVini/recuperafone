// Tela de Configuração (web). Montada com as peças do design system (.ds-*): ver DESIGN-SYSTEM.md.
import React from 'react';
import { AIConfigPanel } from '../components/AIConfigPanel';
import { WebSidebar } from '../components/WebSidebar';
import { Select } from '../components/ui/Select';

const INTEGRACOES = [
  ['Pagamento por pix', 'A IA envia a chave e confirma o pagamento para marcar a venda.', 'Conectar', true],
  ['Link de pagamento', 'Gera link de cartão dentro da conversa.', 'Conectar', false],
  ['Loja virtual', 'Sincroniza estoque e carrinhos abandonados.', 'Conectar', false],
  ['Webhook / API', 'Envia eventos de venda recuperada para o seu sistema.', 'Gerar chave', false],
] as const;

export function WebConfigView(v: any) {
  return (
    <div className={`rf s-Web-Config ${v.tema}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', flexWrap: 'wrap', gap: 'var(--s5)', alignItems: 'flex-start' }}>
      <WebSidebar active="config" />
      <main style={{ position: 'relative', flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--s5)' }}>

        <header className="ds-head">
          <span className="ds-h-t">
            <span>Chip, assistente de IA, respostas e integrações</span>
            <h1>Configuração</h1>
          </span>
          <button type="button" className="ds-btn pri" onClick={v.save}>Salvar alterações</button>
        </header>

        <div className="ds-tabs" role="tablist" aria-label="Seções" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
          {(v.tabs as any[]).map((t: any, i: number) => (
            <button key={i} type="button" role="tab" aria-selected={t.on} onClick={t.pick}>{t.label}</button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s4)', alignItems: 'flex-start' }}>
          <div style={{ flex: '999 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--s4)' }}>

            {v.isWa ? (
              <>
                {v.waModePanel}
                {v.multiChip ? null : (
                  <section className="ds-card" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--s5)' }}>
                    <span style={{ flex: 'none', width: '56px', height: '56px', borderRadius: 'var(--r3)', background: 'var(--ac)', color: 'var(--onac)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" />
                      </svg>
                    </span>
                    <span style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: 'var(--s1)' }}>
                      <span style={{ fontSize: 'var(--t5)', fontWeight: 'var(--w3)' }}>{v.chipNumber}</span>
                      <span style={{ fontSize: 'var(--t2)', color: 'var(--mu)', fontWeight: 'var(--w1)' }}>{v.chipSince}</span>
                    </span>
                    <span className={`ds-chip lg ${v.chipOk ? 'ok' : 'wr'}`}>{v.chipLabel}</span>
                    <span className="ds-acts">
                      {v.chipOk ? (
                        <button type="button" className="ds-btn" onClick={v.sync} disabled={v.syncing} title="Traz para o painel as conversas que o chip já tem no WhatsApp">
                          {v.syncing ? 'Sincronizando…' : 'Sincronizar conversas'}
                        </button>
                      ) : null}
                      {v.browserMode ? null : (
                        <>
                          <button type="button" className="ds-btn" onClick={v.showQr}>Ver QR code</button>
                          <button type="button" className="ds-btn" onClick={v.disconnect}>{v.chipOk ? 'Desconectar' : 'Conectar'}</button>
                        </>
                      )}
                    </span>
                  </section>
                )}

                <section className="ds-card">
                  <div className="ds-card-h"><h2>Horário de atendimento</h2></div>
                  <div className="ds-grid">
                    <label className="ds-field">
                      Segunda a sexta
                      <input className="fld" value={v.hours.weekdays} onChange={(e: any) => v.setHours({ weekdays: e.target.value })} />
                    </label>
                    <label className="ds-field">
                      Sábado
                      <input className="fld" value={v.hours.saturday} onChange={(e: any) => v.setHours({ saturday: e.target.value })} />
                    </label>
                    <label className="ds-field">
                      Fora do horário
                      <Select className="fld" value={v.hours.outOfHours} onChange={(e: any) => v.setHours({ outOfHours: e.target.value })}>
                        <option value="normal">IA responde normalmente</option>
                        <option value="agenda">IA avisa e agenda retorno</option>
                        <option value="silencio">Não responder</option>
                      </Select>
                    </label>
                  </div>
                </section>
              </>
            ) : null}

            {v.isIa ? <section className="ds-card"><AIConfigPanel initialTab="id" showSandbox={false} /></section> : null}

            {v.isResp ? (
              <section className="ds-card flush">
                <div className="ds-card-h">
                  <h2>Respostas rápidas</h2>
                  <span className="ds-acts"><button type="button" className="ds-btn pri sm" onClick={v.newQuick}>+ Nova</button></span>
                </div>
                <table className="ds-tbl">
                  <thead><tr><th>Atalho</th><th>Mensagem</th><th className="num">Usos no mês</th></tr></thead>
                  <tbody>
                    {(v.quick as any[]).map((q: any) => (
                      <tr key={q.id}>
                        <td className="num" style={{ textAlign: 'left', fontWeight: 'var(--w3)', color: 'var(--act)' }}>{q.shortcut}</td>
                        <td style={{ whiteSpace: 'normal' }}>{q.text}</td>
                        <td className="num">—</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}

            {v.isAud ? v.audioPanel : null}
            {v.isLoja ? v.logoPanel : null}

            {v.isInt ? (
              <>
                <section className="ds-grid lg">
                  {INTEGRACOES.map(([titulo, texto, acao, principal]) => (
                    <div key={titulo} className="ds-card tight">
                      <div className="ds-card-h"><h3>{titulo}</h3></div>
                      <span style={{ fontSize: 'var(--t3)', color: 'var(--mu)', lineHeight: 1.5 }}>{texto}</span>
                      <button type="button" className={`ds-btn${principal ? ' pri' : ''}`} onClick={v.integration} style={{ alignSelf: 'flex-start', marginTop: 'auto' }}>{acao}</button>
                    </div>
                  ))}
                </section>
                {v.agendaPanel}
              </>
            ) : null}
          </div>

          <section className="ds-card" style={{ flex: '1 1 300px', minWidth: 0 }}>
            <div className="ds-card-h">
              <h2>Teste a IA</h2>
              <span className="ds-chip ok">Sandbox</span>
            </div>
            {v.sb.res ? (
              <>
                <div className="ds-bubble">{v.sb.q}</div>
                <div className="ds-bubble out" data-testid="ai-reply">{v.sb.res.reply}</div>
                <span data-testid="ai-sources" style={{ fontSize: 'var(--t2)', color: 'var(--mu)', fontWeight: 'var(--w1)' }}>
                  {`Usou: ${v.sb.res.sourcesSummary ?? v.sb.res.sources.join(' · ')}`}
                </span>
              </>
            ) : null}
            <form onSubmit={v.sb.send} style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s2)', marginTop: 'auto' }}>
              <label style={{ display: 'flex', flex: '1 1 180px', minWidth: 0 }}>
                <span className="sr">Mensagem de teste</span>
                <input className="fld" placeholder="Escreva como se fosse um cliente…" value={v.sb.msg} onChange={(e: any) => v.sb.setMsg(e.target.value)} />
              </label>
              <button type="submit" className="ds-btn pri" style={{ flex: 'none' }} disabled={v.sb.busy}>Enviar</button>
            </form>
          </section>

        </div>
      </main>
    </div>
  );
}
