import React, { useEffect, useState } from 'react';
import { get, post, put } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { Loading, ErrorState } from '../components/States';
import { AdminSidebarDetail } from '../components/AdminSidebarDetail';
import { Select } from '../components/ui/Select';

/**
 * Admin do SaaS: cobrança (Lastlink + ajustes + métricas), planos (preço, períodos, desconto do Pix), assinaturas,
 * cupons e afiliados (só o admin cadastra e copia o link).
 */
const PERIODS: [number, string][] = [[1, 'Mensal'], [3, 'Trimestral'], [6, 'Semestral'], [12, 'Anual']];
const STATUS: Record<string, string> = { trialing: 'Em teste', active: 'Ativa', past_due: 'Em atraso', canceled: 'Cancelada' };
const reais = (cents: number | null | undefined) => (cents == null ? '' : (cents / 100).toFixed(2).replace('.', ','));
const toCents = (s: string) => { const n = Number(String(s).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) : null; };
const dateIn = (ms: number | null | undefined) => (ms ? new Date(ms - 3 * 3600_000).toISOString().slice(0, 10) : '');
export const copy = async (text: string, toast: (m: string, e?: boolean) => void) => { try { await navigator.clipboard.writeText(text); toast('Copiado'); } catch { toast('Não foi possível copiar', true); } };

export function Shell({ active, title, sub, actions, children }: { active: string; title: string; sub?: string; actions?: any; children: any }) {
  const { theme } = useSession();
  return (
    <div className={`rf s-Admin-Faturas sa ${theme}`}>
      <AdminSidebarDetail active={active} />
      <main className="sa-main">
        <header className="sa-head"><div><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>{actions ? <div className="sa-actions">{actions}</div> : null}</header>
        {children}
      </main>
    </div>
  );
}
export function Drawer({ title, onClose, children, foot }: { title: string; onClose: () => void; children: any; foot?: any }) {
  useEffect(() => { const k = (e: any) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  return (
    <div className="sa-drawer-back" onMouseDown={(e: any) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="sa-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button type="button" className="sa-x" onClick={onClose} aria-label="Fechar">×</button></header>
        <div className="sa-drawer-body">{children}</div>
        {foot ? <footer>{foot}</footer> : null}
      </aside>
    </div>
  );
}
export const F = ({ label, hint, children, wide }: { label: string; hint?: string; children: any; wide?: boolean }) => <label className={`sa-f${wide ? ' wide' : ''}`}><span>{label}</span>{children}{hint ? <em>{hint}</em> : null}</label>;
export const Toggle = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button type="button" role="switch" aria-checked={on} className={`sa-tg${on ? ' on' : ''}`} onClick={() => set(!on)}><i />{label}</button>;
export const Pills = ({ value, set, opts }: { value: string; set: (v: string) => void; opts: [string, string][] }) => <div className="sa-pills" role="tablist">{opts.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => set(k)}>{l}</button>)}</div>;
export const State = ({ a, children }: { a: any; children: any }) => (a.error ? <ErrorState error={a.error} onRetry={() => a.reload()} /> : !a.data ? <Loading /> : children);

// ============================================================ Cobrança
export function AdminCobrancaScreen() {
  const { toast } = useSession();
  const m = useAsync(() => get('/admin/billing/metrics'), []);
  const ll = useAsync(() => get('/admin/billing/lastlink'), []);
  const st = useAsync(() => get('/admin/billing/settings'), []);
  const [form, setForm] = useState<any>(null);
  const [cred, setCred] = useState({ clientId: '', clientSecret: '' });
  const [busy, setBusy] = useState('');
  useEffect(() => { if (st.data) setForm(st.data); }, [st.data]);
  const run = async (k: string, fn: () => Promise<any>, ok: (r: any) => string) => { setBusy(k); try { const r = await fn(); toast(ok(r)); void ll.reload(true); void m.reload(true); } catch (x: any) { toast(x.message, true); } finally { setBusy(''); } };
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const L = ll.data; const M = m.data;
  return (
    <Shell active="#/admin/cobranca" title="Cobrança" sub="Assinaturas das lojas pela Lastlink: cartão no checkout dela (renova sozinho) e Pix com desconto, gerado a cada ciclo.">
      <State a={m}>
        <section className="sa-kpis">
          {[['MRR', M?.mrr], ['ARR', M?.arr], ['Ativas', M?.active], ['Vitalícias', M?.lifetime], ['Em teste', M?.trialing], ['Em atraso', M?.pastDue], ['Suspensas', M?.suspended], ['Receita do mês', M?.revenueMonth], ['Churn 30 dias', `${M?.churn30 ?? 0}%`], ['Comissões a pagar', M?.pendingCommissions]].map(([k, v]) => <div key={k as string} className="sa-card sa-kpi"><span>{k}</span><b className="num">{v as any}</b></div>)}
        </section>
      </State>
      <div className="sa-cols">
        <section className="sa-card">
          <h2>Lastlink</h2>
          <State a={ll}>
            {L ? (
              <>
                <p className={`sa-status ${L.configured ? (L.lastTestOk === false ? 'err' : 'ok') : 'warn'}`}>
                  <i />{L.configured ? `Credenciais ${L.source === 'env' ? 'do servidor (variável de ambiente)' : 'salvas no painel'} · ${L.clientIdHint}` : 'Sem credenciais: cole o client_id e o client_secret da Lastlink abaixo.'}
                </p>
                {L.lastError ? <p className="sa-err">{L.lastError}</p> : null}
                <div className="sa-row">
                  <button type="button" className="sa-btn" disabled={!L.configured || !!busy} onClick={() => void run('test', () => post('/admin/billing/lastlink/test', {}), (r) => `Conexão ok · ${r.offers} oferta(s) na conta`)}>{busy === 'test' ? 'Testando…' : 'Testar conexão'}</button>
                  <button type="button" className="sa-btn pri" disabled={!L.configured || !!busy} onClick={() => { if (confirm('Sincronizar com a Lastlink? Cria/atualiza na sua conta real o produto, as ofertas (cartão e Pix), os preços e os cupons. A Lastlink não tem ambiente de teste.')) void run('sync', () => post('/admin/billing/lastlink/sync', {}), (r) => `Sincronizado (${r.report.length} passo(s))`); }}>{busy === 'sync' ? 'Sincronizando…' : 'Sincronizar catálogo'}</button>
                  <button type="button" className="sa-btn" disabled={!L.configured || !!busy} onClick={() => void run('rec', () => post('/admin/billing/lastlink/reconcile', {}), (r) => `${r.reconciled} Pix confirmado(s)`)}>Conferir Pix pendentes</button>
                </div>
                <dl className="sa-dl">
                  <dt>Último teste</dt><dd>{L.lastTestAt ? new Date(L.lastTestAt).toLocaleString('pt-BR') : '—'}</dd>
                  <dt>Última sincronização</dt><dd>{L.lastSyncAt ? new Date(L.lastSyncAt).toLocaleString('pt-BR') : 'nunca'}</dd>
                  <dt>Ofertas no cartão</dt><dd>{L.plans.filter((p: any) => p.checkoutUrl).length} de {L.plans.length} planos</dd>
                  <dt>Oferta do Pix</dt><dd>{L.pixOfferId ? 'criada' : '—'}</dd>
                  <dt>Webhook do Pix</dt><dd>{L.apiWebhook ? 'cadastrado' : L.publicHttps ? 'será cadastrado ao sincronizar' : 'sem HTTPS público: Pix confirmado pela conferência a cada 2 min'}</dd>
                </dl>
                <div className="sa-box">
                  <b>Webhook do painel da Lastlink (cartão)</b>
                  <span>Na Lastlink: Produtos → {`Recuperafone`} → Integrações → "Lastlink - Webhook" → Novo webhook. Cole esta URL e marque os eventos abaixo.</span>
                  <span className="sa-copy"><code>{L.platformWebhookUrl}</code><button type="button" className="sa-btn sm" onClick={() => void copy(L.platformWebhookUrl, toast)}>Copiar</button></span>
                  <span className="sa-tags">{L.platformEvents.map((e: string) => <i key={e}>{e}</i>)}</span>
                </div>
                {L.source !== 'env' ? (
                  <form className="sa-grid" onSubmit={(e: any) => { e.preventDefault(); void run('cred', () => put('/admin/billing/lastlink/credentials', cred), () => 'Credenciais salvas (cifradas)').then(() => setCred({ clientId: '', clientSecret: '' })); }}>
                    <F label="client_id" wide><input className="sa-in" value={cred.clientId} onChange={(e: any) => setCred({ ...cred, clientId: e.target.value })} autoComplete="off" spellCheck={false} /></F>
                    <F label="client_secret" hint="Guardado cifrado. Nunca é mostrado de novo." wide><input className="sa-in" type="password" value={cred.clientSecret} onChange={(e: any) => setCred({ ...cred, clientSecret: e.target.value })} autoComplete="new-password" /></F>
                    <button className="sa-btn" disabled={!cred.clientId || !cred.clientSecret || !!busy}>Salvar credenciais</button>
                  </form>
                ) : null}
                {L.lastSyncReport?.length ? <details className="sa-details"><summary>Relatório da última sincronização</summary><ul>{L.lastSyncReport.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul></details> : null}
              </>
            ) : null}
          </State>
        </section>
        <section className="sa-card">
          <h2>Regras da cobrança</h2>
          {form ? (
            <form className="sa-grid" onSubmit={(e: any) => { e.preventDefault(); void run('set', () => put('/admin/billing/settings', form), () => 'Regras salvas'); }}>
              <F label="Dias de teste grátis"><input className="sa-in" inputMode="numeric" value={form.trialDays} onChange={(e: any) => set('trialDays', e.target.value)} /></F>
              <F label="Desconto do Pix (%)" hint="Padrão; cada plano pode ter o seu"><input className="sa-in" inputMode="decimal" value={form.pixDiscountPct} onChange={(e: any) => set('pixDiscountPct', e.target.value)} /></F>
              <F label="Gerar o Pix (dias antes)"><input className="sa-in" inputMode="numeric" value={form.renewalLeadDays} onChange={(e: any) => set('renewalLeadDays', e.target.value)} /></F>
              <F label="Tolerância após vencer (dias)"><input className="sa-in" inputMode="numeric" value={form.graceDays} onChange={(e: any) => set('graceDays', e.target.value)} /></F>
              <F label="Suspender após (dias)"><input className="sa-in" inputMode="numeric" value={form.suspendAfterDays} onChange={(e: any) => set('suspendAfterDays', e.target.value)} /></F>
              <F label="Comissão padrão de afiliado (%)"><input className="sa-in" inputMode="decimal" value={form.affiliateDefaultPct} onChange={(e: any) => set('affiliateDefaultPct', e.target.value)} /></F>
              <F label="Validade do link de afiliado (dias)"><input className="sa-in" inputMode="numeric" value={form.affiliateCookieDays} onChange={(e: any) => set('affiliateCookieDays', e.target.value)} /></F>
              <F label="Nome do produto na Lastlink"><input className="sa-in" value={form.productTitle} onChange={(e: any) => set('productTitle', e.target.value)} /></F>
              <div className="sa-row wide"><Toggle on={!!form.cardEnabled} set={(v) => set('cardEnabled', v)} label="Aceitar cartão" /><Toggle on={!!form.pixEnabled} set={(v) => set('pixEnabled', v)} label="Aceitar Pix" /><Toggle on={!!form.autoSuspend} set={(v) => set('autoSuspend', v)} label="Suspender loja inadimplente" /></div>
              <button className="sa-btn pri" disabled={!!busy}>Salvar regras</button>
            </form>
          ) : <Loading />}
          <h2 style={{ marginTop: 22 }}>Últimos eventos</h2>
          <ul className="sa-events">{(M?.events ?? []).map((e: any) => <li key={e.id}><b>{e.type}</b><span>{e.source} · {e.result}</span><time>{e.when}</time></li>)}{M && !M.events.length ? <li className="sa-empty">Nenhum evento ainda.</li> : null}</ul>
        </section>
      </div>
    </Shell>
  );
}

// ============================================================ Planos
const EMPTY_PLAN = { name: '', description: '', priceCents: 9700, leadCap: 500, extraCents: 40, features: [], periods: [{ months: 1, discountPct: 0 }], pixDiscountPct: null, trialDays: null, active: true, public: true };
export function AdminPlanosScreen() {
  const { toast } = useSession();
  const a = useAsync(() => get('/admin/plans'), []);
  const [ed, setEd] = useState<any>(null);
  const save = async () => {
    const body = { ...ed, priceCents: ed.priceTxt === '' ? null : toCents(ed.priceTxt), extraCents: toCents(ed.extraTxt ?? '0') ?? 0, features: String(ed.featuresTxt ?? '').split('\n').map((x: string) => x.trim()).filter(Boolean), leadCap: ed.leadCap === '' ? null : Number(ed.leadCap) };
    try { await (ed.id ? put(`/admin/plans/${ed.id}`, body) : post('/admin/plans', body)); toast('Plano salvo'); setEd(null); void a.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  const open = (p: any) => setEd({ ...p, priceTxt: reais(p.priceCents), extraTxt: reais(p.extraCents), featuresTxt: (p.features ?? []).join('\n') });
  const per = (m: number) => ed?.periods?.find((x: any) => x.months === m);
  const togglePer = (m: number) => setEd({ ...ed, periods: per(m) ? ed.periods.filter((x: any) => x.months !== m) : [...ed.periods, { months: m, discountPct: m === 12 ? 15 : 0 }] });
  return (
    <Shell active="#/admin/planos" title="Planos" sub="Preço mensal, leads, períodos com desconto e desconto do Pix. Depois de mudar preços, sincronize com a Lastlink em Cobrança." actions={<button type="button" className="sa-btn pri" onClick={() => open(EMPTY_PLAN)}>+ Novo plano</button>}>
      <State a={a}>
        <section className="sa-plans">
          {(a.data?.items ?? []).map((p: any) => (
            <article key={p.id} className={`sa-card sa-plan${p.active ? '' : ' off'}${p.id === 'cresc' ? ' feat' : ''}`}>
              <header>
                <div>
                  <b>{p.name}</b>
                  {p.description ? <p className="sa-plan-desc">{p.description}</p> : null}
                </div>
                <span className="sa-tags">{!p.active ? <i>inativo</i> : null}{!p.public ? <i>oculto</i> : null}{p.lastlink.checkoutUrl ? <i className="ok">Lastlink</i> : <i>não sincronizado</i>}</span>
              </header>
              <p className="sa-price num">{p.price}<em>/mês</em></p>
              <div className="sa-plan-meta">
                <span>{p.leadCap ? `${p.leadCap.toLocaleString('pt-BR')} leads/mês` : 'Leads sob medida'}</span>
                <span>{p.subscribers} assinante(s)</span>
              </div>
              {p.prices?.length ? (
                <ul className="sa-prices">{p.prices.map((x: any) => <li key={x.months}><span>{x.label}</span><b className="num">{x.card}</b><em className="num">Pix {x.pix}</em></li>)}</ul>
              ) : (
                <p className="sa-plan-custom">Plano personalizado · valores definidos com o time comercial</p>
              )}
              {p.features?.length ? (
                <ul className="sa-plan-feats">{p.features.slice(0, 4).map((f: string) => <li key={f}>{f}</li>)}</ul>
              ) : null}
              <button type="button" className="sa-btn sa-plan-ed" onClick={() => open(p)}>Editar plano</button>
            </article>
          ))}
        </section>
      </State>
      {ed ? (
        <Drawer title={ed.id ? `Plano ${ed.name}` : 'Novo plano'} onClose={() => setEd(null)} foot={<button type="button" className="sa-btn pri" onClick={() => void save()}>Salvar plano</button>}>
          <div className="sa-grid">
            <F label="Nome" wide><input className="sa-in" value={ed.name} onChange={(e: any) => setEd({ ...ed, name: e.target.value })} /></F>
            <F label="Descrição" wide><input className="sa-in" value={ed.description ?? ''} onChange={(e: any) => setEd({ ...ed, description: e.target.value })} /></F>
            <F label="Preço mensal (R$)" hint="Vazio = sob consulta"><input className="sa-in num" inputMode="decimal" value={ed.priceTxt} onChange={(e: any) => setEd({ ...ed, priceTxt: e.target.value })} /></F>
            <F label="Leads por mês" hint="Vazio = sem limite"><input className="sa-in num" inputMode="numeric" value={ed.leadCap ?? ''} onChange={(e: any) => setEd({ ...ed, leadCap: e.target.value })} /></F>
            <F label="Lead extra (R$)"><input className="sa-in num" inputMode="decimal" value={ed.extraTxt} onChange={(e: any) => setEd({ ...ed, extraTxt: e.target.value })} /></F>
            <F label="Desconto do Pix (%)" hint="Vazio = padrão do sistema"><input className="sa-in num" inputMode="decimal" value={ed.pixDiscountPct ?? ''} onChange={(e: any) => setEd({ ...ed, pixDiscountPct: e.target.value === '' ? null : e.target.value })} /></F>
            <F label="Dias de teste" hint="Vazio = padrão"><input className="sa-in num" inputMode="numeric" value={ed.trialDays ?? ''} onChange={(e: any) => setEd({ ...ed, trialDays: e.target.value === '' ? null : e.target.value })} /></F>
            <F label="Ordem"><input className="sa-in num" inputMode="numeric" value={ed.position ?? ''} onChange={(e: any) => setEd({ ...ed, position: e.target.value })} /></F>
            <div className="sa-f wide"><span>Períodos e desconto</span>
              <div className="sa-periods">{PERIODS.map(([m, l]) => (
                <div key={m} className={`sa-period${per(m) ? ' on' : ''}`}>
                  <button type="button" role="checkbox" aria-checked={!!per(m)} onClick={() => togglePer(m)}>{l}</button>
                  {per(m) ? <label>desconto <input className="sa-in sm num" inputMode="decimal" value={per(m).discountPct} onChange={(e: any) => setEd({ ...ed, periods: ed.periods.map((x: any) => (x.months === m ? { ...x, discountPct: e.target.value } : x)) })} />%</label> : null}
                </div>
              ))}</div>
            </div>
            <F label="Recursos (um por linha)" wide><textarea className="sa-in" rows={4} value={ed.featuresTxt} onChange={(e: any) => setEd({ ...ed, featuresTxt: e.target.value })} /></F>
            <div className="sa-row wide"><Toggle on={!!ed.active} set={(v) => setEd({ ...ed, active: v })} label="Ativo (à venda)" /><Toggle on={!!ed.public} set={(v) => setEd({ ...ed, public: v })} label="Aparece para as lojas" /></div>
          </div>
        </Drawer>
      ) : null}
    </Shell>
  );
}

// ============================================================ Assinaturas
export function AdminAssinaturasScreen() {
  const { toast } = useSession();
  const [f, setF] = useState('todas'); const [q, setQ] = useState('');
  const a = useAsync(() => get(`/admin/subscriptions?status=${f}&q=${encodeURIComponent(q)}`), [f, q]);
  const plans = useAsync(() => get('/admin/plans'), []);
  const [ed, setEd] = useState<any>(null);
  const [days, setDays] = useState('30'); const [plan, setPlan] = useState(''); const [months, setMonths] = useState('1');
  const [note, setNote] = useState(''); const [graceDays, setGraceDays] = useState('7'); const [price, setPrice] = useState(''); const [invAmt, setInvAmt] = useState(''); const [invDesc, setInvDesc] = useState('');
  useEventReload((e) => e.type === 'BillingUpdated', () => { void a.reload(true); });
  const open = (x: any) => { setEd(x); setPlan(x.planId); setMonths(String(x.periodMonths)); setNote(''); setGraceDays('7'); setPrice(reais(x.customPriceCents)); setInvAmt(''); setInvDesc(''); };
  const act = async (body: any, ok: string, ask?: string) => {
    if (ask && !confirm(ask)) return;
    try { const r = await post(`/admin/subscriptions/${ed.tenantId}`, body); setEd(r); setPrice(reais(r.customPriceCents)); toast(r.warning || ok, !!r.warning); void a.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  const invDefault = ed ? (ed.customPriceCents ?? ed.planPriceCents ?? 0) * (ed.periodMonths || 1) : 0;
  return (
    <Shell active="#/admin/assinaturas" title="Assinaturas" sub="Todas as lojas: plano, período, forma de pagamento, vencimento e situação.">
      <div className="sa-bar"><Pills value={f} set={setF} opts={[['todas', 'Todas'], ['active', 'Ativas'], ['vitalicias', 'Vitalícias'], ['combinadas', 'Valor combinado'], ['trialing', 'Em teste'], ['past_due', 'Em atraso'], ['canceled', 'Canceladas'], ['suspensas', 'Suspensas']]} /><input className="sa-in" placeholder="Buscar loja ou cupom" value={q} onChange={(e: any) => setQ(e.target.value)} aria-label="Buscar" /></div>
      <State a={a}>
        <div className="sa-card sa-table-wrap">
          <table className="sa-table">
            <thead><tr><th>Loja</th><th>Plano</th><th>Período</th><th>Forma</th><th>Situação</th><th>Vence</th><th className="r">MRR</th><th>Cupom</th><th>Afiliado</th><th /></tr></thead>
            <tbody>{(a.data?.items ?? []).map((x: any) => (
              <tr key={x.tenantId}><td><b>{x.store}</b>{x.tenantStatus === 'suspended' ? <i className="sa-badge err">suspensa</i> : null}</td><td>{x.plan}</td><td>{x.period}</td><td>{x.methodLabel}</td>
                <td>{x.lifetime ? <i className="sa-badge s-lifetime">Vitalício grátis</i> : <i className={`sa-badge s-${x.status}`}>{STATUS[x.status] ?? x.status}</i>}{x.customPrice && !x.lifetime ? <i className="sa-badge">{x.customPrice}/mês</i> : null}{x.cancelAtPeriodEnd ? <i className="sa-badge">cancela no fim</i> : null}</td><td className="num">{x.nextDue}</td><td className="r num">{x.mrr}</td><td>{x.coupon ?? '—'}</td><td>{x.affiliate?.name ?? '—'}</td>
                <td><button type="button" className="sa-btn sm" onClick={() => open(x)}>Gerenciar</button></td></tr>
            ))}{a.data && !a.data.items.length ? <tr><td colSpan={10} className="sa-empty">Nenhuma assinatura nesse filtro.</td></tr> : null}</tbody>
          </table>
        </div>
      </State>
      {ed ? (
        <Drawer title={ed.store} onClose={() => setEd(null)}>
          <dl className="sa-dl"><dt>Situação</dt><dd>{ed.lifetime ? 'Acesso vitalício gratuito' : STATUS[ed.status] ?? ed.status}</dd><dt>Plano</dt><dd>{ed.plan} · {ed.period}</dd><dt>Valor</dt><dd>{ed.lifetime ? 'Grátis' : ed.customPrice ? `${ed.customPrice}/mês (combinado)` : ed.planPrice ? `${ed.planPrice}/mês (plano)` : 'Sob consulta'}</dd><dt>Forma</dt><dd>{ed.methodLabel}</dd><dt>Vence</dt><dd>{ed.nextDue}</dd><dt>Fatura em aberto</dt><dd>{ed.openInvoice ? `${ed.openInvoice.amount} (${ed.openInvoice.status})` : '—'}</dd></dl>

          <section className={`sa-special${ed.lifetime ? ' on' : ''}`} aria-labelledby="sa-life-t">
            <div className="sa-special-head"><b id="sa-life-t">Acesso vitalício gratuito</b>{ed.lifetime ? <i className="sa-badge s-lifetime">liberado</i> : null}</div>
            {ed.lifetime ? (
              <>
                <p>Liberado em {ed.lifetimeSince}{ed.lifetimeNote ? ` · ${ed.lifetimeNote}` : ''}. A loja usa tudo sem pagar e a cobrança automática não mexe nela.</p>
                <div className="sa-special-row">
                  <F label="Dias para a loja escolher um plano"><input className="sa-in num" inputMode="numeric" value={graceDays} onChange={(e: any) => setGraceDays(e.target.value)} /></F>
                  <button type="button" className="sa-btn danger" onClick={() => void act({ action: 'revoke_lifetime', days: Number(graceDays) || 7 }, 'Acesso vitalício revogado', `Revogar o acesso vitalício de ${ed.store}? A loja terá ${Number(graceDays) || 7} dia(s) para assinar um plano; depois disso entra em atraso.`)}>Revogar acesso</button>
                </div>
              </>
            ) : (
              <>
                <p>A loja passa a usar tudo sem pagar, para sempre. Faturas em aberto são anuladas e a cobrança automática deixa de valer para ela.</p>
                <div className="sa-special-row">
                  <F label="Motivo (opcional)"><input className="sa-in" value={note} onChange={(e: any) => setNote(e.target.value)} placeholder="Ex.: cliente fundador" maxLength={200} /></F>
                  <button type="button" className="sa-btn pri" onClick={() => void act({ action: 'grant_lifetime', note }, 'Acesso vitalício liberado', `Liberar acesso vitalício gratuito para ${ed.store}?`)}>Liberar acesso vitalício</button>
                </div>
              </>
            )}
          </section>

          {!ed.lifetime ? (
            <section className="sa-special" aria-labelledby="sa-price-t">
              <div className="sa-special-head"><b id="sa-price-t">Preço personalizado</b>{ed.customPrice ? <i className="sa-badge">{ed.customPrice}/mês</i> : null}</div>
              <p>Valor mensal só desta loja, maior ou menor que o do plano{ed.planPrice ? ` (hoje ${ed.planPrice})` : ''}. A cobrança passa a ser combinada: a fatura aparece para a loja antes de vencer e você dá a baixa ao receber. A Lastlink só cobra os preços dos planos.</p>
              <div className="sa-special-row">
                <F label="R$ por mês"><input className="sa-in num" inputMode="decimal" value={price} onChange={(e: any) => setPrice(e.target.value)} placeholder={ed.planPriceCents != null ? reais(ed.planPriceCents) : '0,00'} /></F>
                <button type="button" className="sa-btn pri" disabled={!price.trim()} onClick={() => void act({ action: 'set_price', price }, `Preço combinado: R$ ${price}/mês`)}>Salvar preço</button>
                {ed.customPrice ? <button type="button" className="sa-btn" onClick={() => void act({ action: 'set_price', price: null }, 'Voltou ao preço do plano')}>Usar preço do plano</button> : null}
              </div>
            </section>
          ) : null}

          {!ed.lifetime ? (
            <section className="sa-special" aria-labelledby="sa-inv-t">
              <div className="sa-special-head"><b id="sa-inv-t">Fatura avulsa</b></div>
              <p>Cria uma fatura de valor combinado, paga fora da Lastlink. Ao marcar como paga, o período da loja é renovado pelo ciclo atual.</p>
              <div className="sa-special-row">
                <F label="Valor (R$)"><input className="sa-in num" inputMode="decimal" value={invAmt} onChange={(e: any) => setInvAmt(e.target.value)} placeholder={reais(invDefault) || '0,00'} /></F>
                <F label="Descrição (opcional)"><input className="sa-in" value={invDesc} onChange={(e: any) => setInvDesc(e.target.value)} placeholder={`${ed.plan} · ${ed.period}`} maxLength={80} /></F>
                <button type="button" className="sa-btn" onClick={() => void act({ action: 'issue_invoice', amount: invAmt || reais(invDefault), months: ed.periodMonths, description: invDesc || undefined }, 'Fatura gerada', ed.openInvoice ? 'Já existe uma fatura em aberto: ela será anulada e substituída. Continuar?' : undefined)}>Gerar fatura</button>
                {ed.openInvoice ? <button type="button" className="sa-btn" onClick={() => void act({ action: 'void_invoice' }, 'Fatura anulada', 'Anular a fatura em aberto?')}>Anular fatura em aberto</button> : null}
              </div>
            </section>
          ) : null}

          <h3 className="sa-sub">Plano e cobrança</h3>
          <div className="sa-grid">
            <F label="Plano"><Select className="sa-in" value={plan} onChange={(e: any) => setPlan(e.target.value)}>{(plans.data?.items ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></F>
            <F label="Período"><Select className="sa-in" value={months} onChange={(e: any) => setMonths(e.target.value)}>{PERIODS.map(([m, l]) => <option key={m} value={m}>{l}</option>)}</Select></F>
            <button type="button" className="sa-btn wide" onClick={() => void act({ action: 'change_plan', planId: plan, periodMonths: Number(months) }, 'Plano alterado')}>Trocar plano/período</button>
            {!ed.lifetime ? <>
            <F label="Dar dias de uso"><input className="sa-in num" inputMode="numeric" value={days} onChange={(e: any) => setDays(e.target.value)} /></F>
            <button type="button" className="sa-btn" onClick={() => void act({ action: 'extend', days: Number(days) }, `+${days} dias`)}>Estender</button>
            <F label="Forma de pagamento"><Select className="sa-in" value={ed.method} onChange={(e: any) => void act({ action: 'set_method', method: e.target.value }, 'Forma alterada')}><option value="card">Cartão (Lastlink)</option><option value="pix">Pix</option><option value="manual">Manual / cortesia</option></Select></F>
            </> : null}
          </div>
          {!ed.lifetime ? <div className="sa-row">
            {!ed.customPrice ? <button type="button" className="sa-btn" onClick={() => void act({ action: 'issue_pix' }, 'Pix gerado')}>Gerar Pix agora</button> : null}
            <button type="button" className="sa-btn" onClick={() => void act({ action: 'mark_paid' }, 'Fatura marcada como paga', 'Marcar a fatura em aberto como paga (pagamento fora da Lastlink)?')}>Marcar fatura paga</button>
            <button type="button" className="sa-btn" onClick={() => void act({ action: 'trial', days: 7 }, 'Teste de 7 dias')}>Dar 7 dias de teste</button>
            {ed.status === 'canceled' || ed.cancelAtPeriodEnd || ed.suspendedByBilling ? <button type="button" className="sa-btn pri" onClick={() => void act({ action: 'reactivate' }, 'Reativada')}>Reativar</button> : null}
            {ed.status !== 'canceled' ? <button type="button" className="sa-btn" onClick={() => void act({ action: 'cancel' }, 'Cancela no fim do período', 'Cancelar no fim do período pago?')}>Cancelar no fim</button> : null}
            {ed.status !== 'canceled' ? <button type="button" className="sa-btn danger" onClick={() => void act({ action: 'cancel', immediately: true }, 'Cancelada', 'Cancelar AGORA? A loja perde o acesso imediatamente.')}>Cancelar agora</button> : null}
          </div> : null}
        </Drawer>
      ) : null}
    </Shell>
  );
}

// ============================================================ Cupons
const EMPTY_COUPON = { code: '', kind: 'percent', value: 10, duration: 'once', durationCycles: 3, methods: 'any', planIds: [], validFrom: null, validUntil: null, maxRedemptions: null, active: true, note: '' };
export function AdminCuponsScreen() {
  const { toast } = useSession();
  const a = useAsync(() => get('/admin/coupons'), []);
  const plans = useAsync(() => get('/admin/plans'), []);
  const [ed, setEd] = useState<any>(null);
  const save = async () => {
    const body = { ...ed, value: ed.kind === 'fixed' ? toCents(String(ed.valueTxt)) : Number(String(ed.valueTxt).replace(',', '.')), validFrom: ed.fromTxt || null, validUntil: ed.untilTxt ? `${ed.untilTxt}T23:59:59-03:00` : null };
    try { const r = await (ed.id ? put(`/admin/coupons/${ed.id}`, body) : post('/admin/coupons', body)); toast(r.sync?.length ? `Cupom salvo · ${r.sync[0]}` : 'Cupom salvo'); setEd(null); void a.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  const open = (c: any) => setEd({ ...c, valueTxt: c.kind === 'fixed' ? reais(c.value) : String(c.value), fromTxt: dateIn(c.validFrom), untilTxt: dateIn(c.validUntil) });
  return (
    <Shell active="#/admin/cupons" title="Cupons de desconto" sub="Valem no cartão (a loja digita no checkout da Lastlink) e no Pix (aplicado na cobrança). Espelhados na Lastlink." actions={<button type="button" className="sa-btn pri" onClick={() => open(EMPTY_COUPON)}>+ Novo cupom</button>}>
      <State a={a}>
        <div className="sa-card sa-table-wrap">
          <table className="sa-table">
            <thead><tr><th>Código</th><th>Desconto</th><th>Duração</th><th>Formas</th><th>Planos</th><th>Validade</th><th className="r">Usos</th><th>Situação</th><th /></tr></thead>
            <tbody>{(a.data?.items ?? []).map((c: any) => (
              <tr key={c.id}><td><b className="mono">{c.code}</b></td><td>{c.valueLabel}</td><td>{c.durationLabel}</td><td>{c.methodsLabel}</td><td>{c.plans.length ? c.plans.join(', ') : 'Todos'}</td><td>{c.validUntilLabel ? `até ${c.validUntilLabel}` : 'sem prazo'}</td>
                <td className="r num">{c.redemptions}{c.maxRedemptions ? ` / ${c.maxRedemptions}` : ''}</td><td><i className={`sa-badge ${c.active ? 's-active' : ''}`}>{c.active ? 'Ativo' : 'Desativado'}</i>{c.syncedOffers ? <i className="sa-badge">Lastlink</i> : null}</td>
                <td><button type="button" className="sa-btn sm" onClick={() => open(c)}>Editar</button></td></tr>
            ))}{a.data && !a.data.items.length ? <tr><td colSpan={9} className="sa-empty">Nenhum cupom ainda.</td></tr> : null}</tbody>
          </table>
        </div>
      </State>
      {ed ? (
        <Drawer title={ed.id ? `Cupom ${ed.code}` : 'Novo cupom'} onClose={() => setEd(null)} foot={<button type="button" className="sa-btn pri" onClick={() => void save()}>Salvar cupom</button>}>
          <div className="sa-grid">
            <F label="Código" hint="Letras e números, até 25"><input className="sa-in mono" value={ed.code} onChange={(e: any) => setEd({ ...ed, code: e.target.value.toUpperCase() })} /></F>
            <F label="Tipo"><Select className="sa-in" value={ed.kind} onChange={(e: any) => setEd({ ...ed, kind: e.target.value })}><option value="percent">Porcentagem</option><option value="fixed">Valor fixo (R$)</option></Select></F>
            <F label={ed.kind === 'fixed' ? 'Desconto (R$)' : 'Desconto (%)'}><input className="sa-in num" inputMode="decimal" value={ed.valueTxt} onChange={(e: any) => setEd({ ...ed, valueTxt: e.target.value })} /></F>
            <F label="Duração"><Select className="sa-in" value={ed.duration} onChange={(e: any) => setEd({ ...ed, duration: e.target.value })}><option value="once">Só no 1º pagamento</option><option value="repeating">Por alguns ciclos</option><option value="forever">Para sempre</option></Select></F>
            {ed.duration === 'repeating' ? <F label="Quantos ciclos"><input className="sa-in num" inputMode="numeric" value={ed.durationCycles ?? 3} onChange={(e: any) => setEd({ ...ed, durationCycles: e.target.value })} /></F> : null}
            <F label="Formas de pagamento"><Select className="sa-in" value={ed.methods} onChange={(e: any) => setEd({ ...ed, methods: e.target.value })}><option value="any">Cartão e Pix</option><option value="card">Só cartão</option><option value="pix">Só Pix</option></Select></F>
            <F label="Válido de"><input className="sa-in" type="date" value={ed.fromTxt} onChange={(e: any) => setEd({ ...ed, fromTxt: e.target.value })} /></F>
            <F label="Válido até"><input className="sa-in" type="date" value={ed.untilTxt} onChange={(e: any) => setEd({ ...ed, untilTxt: e.target.value })} /></F>
            <F label="Limite de usos" hint="Vazio = sem limite"><input className="sa-in num" inputMode="numeric" value={ed.maxRedemptions ?? ''} onChange={(e: any) => setEd({ ...ed, maxRedemptions: e.target.value === '' ? null : e.target.value })} /></F>
            <div className="sa-f wide"><span>Planos (nenhum marcado = todos)</span><div className="sa-checks">{(plans.data?.items ?? []).map((p: any) => <button type="button" key={p.id} role="checkbox" aria-checked={ed.planIds.includes(p.id)} className={ed.planIds.includes(p.id) ? 'on' : ''} onClick={() => setEd({ ...ed, planIds: ed.planIds.includes(p.id) ? ed.planIds.filter((x: string) => x !== p.id) : [...ed.planIds, p.id] })}>{p.name}</button>)}</div></div>
            <F label="Nota interna" wide><input className="sa-in" value={ed.note ?? ''} onChange={(e: any) => setEd({ ...ed, note: e.target.value })} /></F>
            <div className="sa-row wide"><Toggle on={!!ed.active} set={(v) => setEd({ ...ed, active: v })} label="Ativo" /></div>
          </div>
        </Drawer>
      ) : null}
    </Shell>
  );
}

// ============================================================ Afiliados
const EMPTY_AFF = { name: '', code: '', email: '', phone: '', document: '', pixKey: '', commissionPct: '', commissionDuration: 'forever', commissionMonths: 12, active: true, note: '' };
export function AdminAfiliadosScreen() {
  const { toast } = useSession();
  const a = useAsync(() => get('/admin/affiliates'), []);
  const [ed, setEd] = useState<any>(null);
  const [det, setDet] = useState<any>(null);
  const save = async () => {
    const body = { ...ed, commissionPct: ed.commissionPct === '' ? a.data?.defaultPct : ed.commissionPct };
    try { const r = await (ed.id ? put(`/admin/affiliates/${ed.id}`, body) : post('/admin/affiliates', body)); toast(`Afiliado salvo · link ${r.link}`); setEd(null); void a.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  const openDet = async (id: string) => { try { setDet(await get(`/admin/affiliates/${id}`)); } catch (x: any) { toast(x.message, true); } };
  const payout = async () => {
    if (!confirm(`Registrar o repasse de ${det.pending} para ${det.name}? (as comissões pendentes viram pagas)`)) return;
    try { const r = await post(`/admin/affiliates/${det.id}/payout`, { note: `Repasse ${new Date().toLocaleDateString('pt-BR')}` }); toast(`${r.paid} comissão(ões) · ${r.total}`); void openDet(det.id); void a.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  return (
    <Shell active="#/admin/afiliados" title="Afiliados" sub="Só o admin cadastra afiliados e gera o link. Quem se cadastrar pelo link fica indicado e cada pagamento gera comissão." actions={<button type="button" className="sa-btn pri" onClick={() => setEd({ ...EMPTY_AFF })}>+ Novo afiliado</button>}>
      <State a={a}>
        <div className="sa-card sa-table-wrap">
          <table className="sa-table">
            <thead><tr><th>Afiliado</th><th>Link</th><th>Comissão</th><th className="r">Cliques</th><th className="r">Indicadas</th><th className="r">Ativas</th><th className="r">A pagar</th><th className="r">Pago</th><th /></tr></thead>
            <tbody>{(a.data?.items ?? []).map((x: any) => (
              <tr key={x.id}><td><b>{x.name}</b>{!x.active ? <i className="sa-badge">inativo</i> : null}<em className="sa-mu">{x.email ?? ''}</em></td>
                <td><span className="sa-copy"><code>{x.link.replace(/^https?:\/\//, '')}</code><button type="button" className="sa-btn sm" onClick={() => void copy(x.link, toast)}>Copiar</button></span></td>
                <td>{x.commissionPct}% · {x.durationLabel}</td><td className="r num">{x.clicks}</td><td className="r num">{x.referrals}</td><td className="r num">{x.activeReferrals}</td><td className="r num"><b>{x.pending}</b></td><td className="r num">{x.paid}</td>
                <td className="sa-nowrap"><button type="button" className="sa-btn sm" onClick={() => void openDet(x.id)}>Extrato</button> <button type="button" className="sa-btn sm" onClick={() => setEd({ ...x, commissionPct: String(x.commissionPct) })}>Editar</button></td></tr>
            ))}{a.data && !a.data.items.length ? <tr><td colSpan={9} className="sa-empty">Nenhum afiliado ainda.</td></tr> : null}</tbody>
          </table>
        </div>
      </State>
      {ed ? (
        <Drawer title={ed.id ? `Afiliado ${ed.name}` : 'Novo afiliado'} onClose={() => setEd(null)} foot={<button type="button" className="sa-btn pri" onClick={() => void save()}>Salvar e gerar link</button>}>
          <div className="sa-grid">
            <F label="Nome" wide><input className="sa-in" value={ed.name} onChange={(e: any) => setEd({ ...ed, name: e.target.value })} /></F>
            <F label="Código do link" hint="Fica recuperafone…/r/código"><input className="sa-in mono" value={ed.code} onChange={(e: any) => setEd({ ...ed, code: e.target.value.toLowerCase() })} placeholder="automático" /></F>
            <F label="Comissão (%)" hint={`Vazio = padrão (${a.data?.defaultPct ?? 20}%)`}><input className="sa-in num" inputMode="decimal" value={ed.commissionPct} onChange={(e: any) => setEd({ ...ed, commissionPct: e.target.value })} /></F>
            <F label="Comissão vale"><Select className="sa-in" value={ed.commissionDuration} onChange={(e: any) => setEd({ ...ed, commissionDuration: e.target.value })}><option value="forever">Enquanto a loja pagar</option><option value="months">Por alguns pagamentos</option><option value="first">Só no 1º pagamento</option></Select></F>
            {ed.commissionDuration === 'months' ? <F label="Quantos pagamentos"><input className="sa-in num" inputMode="numeric" value={ed.commissionMonths ?? 12} onChange={(e: any) => setEd({ ...ed, commissionMonths: e.target.value })} /></F> : null}
            <F label="E-mail"><input className="sa-in" type="email" value={ed.email ?? ''} onChange={(e: any) => setEd({ ...ed, email: e.target.value })} /></F>
            <F label="Telefone"><input className="sa-in" value={ed.phone ?? ''} onChange={(e: any) => setEd({ ...ed, phone: e.target.value })} /></F>
            <F label="CPF/CNPJ"><input className="sa-in" value={ed.document ?? ''} onChange={(e: any) => setEd({ ...ed, document: e.target.value })} /></F>
            <F label="Chave Pix (repasse)"><input className="sa-in" value={ed.pixKey ?? ''} onChange={(e: any) => setEd({ ...ed, pixKey: e.target.value })} /></F>
            <F label="Nota interna" wide><input className="sa-in" value={ed.note ?? ''} onChange={(e: any) => setEd({ ...ed, note: e.target.value })} /></F>
            <div className="sa-row wide"><Toggle on={!!ed.active} set={(v) => setEd({ ...ed, active: v })} label="Ativo (link funcionando)" /></div>
          </div>
        </Drawer>
      ) : null}
      {det ? (
        <Drawer title={`Extrato · ${det.name}`} onClose={() => setDet(null)} foot={det.pendingCents ? <button type="button" className="sa-btn pri" onClick={() => void payout()}>Registrar repasse de {det.pending}</button> : null}>
          <span className="sa-copy"><code>{det.link}</code><button type="button" className="sa-btn sm" onClick={() => void copy(det.link, toast)}>Copiar link</button></span>
          <dl className="sa-dl"><dt>Cliques</dt><dd>{det.clicks}</dd><dt>Lojas indicadas</dt><dd>{det.referrals} ({det.activeReferrals} ativas)</dd><dt>A pagar</dt><dd>{det.pending}</dd><dt>Já pago</dt><dd>{det.paid}</dd><dt>Chave Pix</dt><dd>{det.pixKey ?? '—'}</dd></dl>
          <h3 className="sa-h3">Lojas indicadas</h3>
          <ul className="sa-list">{det.stores.map((s: any) => <li key={s.tenantId}><b>{s.store}</b><span>{STATUS[s.status] ?? s.status} · desde {s.since}</span></li>)}{!det.stores.length ? <li className="sa-empty">Nenhuma loja ainda.</li> : null}</ul>
          <h3 className="sa-h3">Comissões</h3>
          <ul className="sa-list">{det.commissions.map((c: any) => <li key={c.id}><b className="num">{c.amount}</b><span>{c.pct}% de {c.base} · {c.store} · {c.when}</span><i className={`sa-badge ${c.status === 'paid' ? 's-active' : c.status === 'canceled' ? 'err' : ''}`}>{c.status === 'paid' ? `paga ${c.paidWhen}` : c.status === 'canceled' ? 'cancelada' : 'pendente'}</i></li>)}{!det.commissions.length ? <li className="sa-empty">Nenhuma comissão ainda.</li> : null}</ul>
        </Drawer>
      ) : null}
    </Shell>
  );
}
