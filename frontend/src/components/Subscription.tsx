import React, { useEffect, useRef, useState } from 'react';
import { get, post, put } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { Loading, ErrorState } from './States';

/**
 * Tela "Plano e cobrança" da loja: resumo do plano, uso de leads, Pix em aberto, vitrine de planos,
 * checkout (painel lateral), política de excedente e faturas. Cartão vai para o checkout da Lastlink
 * (renova sozinho); Pix é gerado aqui com o desconto do Pix, e a cada ciclo um novo Pix chega antes de vencer.
 */

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const int = (n: number) => n.toLocaleString('pt-BR');

const I = {
  check: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>,
  pix: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 2.8 3.6 3.6-3.6 3.6-3.6-3.6zM12 14l3.6 3.6-3.6 3.6-3.6-3.6zM6.4 8.4 10 12l-3.6 3.6L2.8 12zM17.6 8.4 21.2 12l-3.6 3.6L14 12z" /></svg>,
  card: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></svg>,
  copy: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>,
  lock: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>,
  ext: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>,
  x: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  alert: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 20h20L12 3z" /><path d="M12 10v4M12 17h.01" /></svg>,
  info: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>,
  store: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9.5 4.5 4h15L21 9.5M4 9.5V20h16V9.5M3 9.5h18M9 20v-6h6v6" /></svg>,
};

/** "R$ 1.067,04" → R$ pequeno, inteiro grande, centavos pequenos. */
function Money({ v, cls = '' }: { v: string; cls?: string }) {
  const m = /^R\$\s?([\d.]+)(,\d{2})$/.exec(String(v).replace(/ /g, ' ').trim());
  if (!m) return <span className={`sp-money ${cls}`}>{v}</span>;
  return <span className={`sp-money ${cls}`}><small>R$</small><b>{m[1]}</b><small>{m[2]}</small></span>;
}

function Chip({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'info' | 'muted'; children: any }) {
  return <span className={`sp-chip ${tone}`}><i />{children}</span>;
}

export function SubscriptionPage({ showTitle = true }: { showTitle?: boolean }) {
  const { toast, reloadMe } = useSession();
  const sub = useAsync<any>(() => get('/billing/subscription'), []);
  const inv = useAsync<any>(() => get('/billing/invoices'), []);
  const [months, setMonths] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ planId: string; months: number } | null>(null);
  const plansRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const reload = () => { void sub.reload(true); void inv.reload(true); };
  useEventReload((e) => e.type === 'BillingUpdated', () => { reload(); void reloadMe(); });
  const s = sub.data; const st = s?.billing; const opt = s?.options;
  // Pix em aberto: confere a cada 10 s (a confirmação chega pela Lastlink)
  useEffect(() => { if (!st?.openInvoice?.pix) return; const t = setInterval(() => void sub.reload(true), 10_000); return () => clearInterval(t); }, [st?.openInvoice?.pix?.emv]);
  useEffect(() => { if (st && months == null) setMonths(st.method === 'pix' || st.method === 'card' ? st.periodMonths : 1); }, [st]);

  if (!s) return sub.error ? <ErrorState error={sub.error} onRetry={() => sub.reload()} /> : <Loading />;
  if (!st || !opt) return <ErrorState error={{ message: 'Assinatura indisponível no momento' }} onRetry={() => sub.reload()} />;

  const trial = st.status === 'trialing' && !st.lifetime;
  const paying = (st.method === 'pix' || st.method === 'card') && (st.status === 'active' || st.status === 'past_due');
  // condições especiais dadas pelo time do Recuperafone: sem vitrine/checkout
  const lifetime = !!st.lifetime; const combined = !lifetime && !!st.customPrice; const special = lifetime || combined;
  const curOpt = opt.plans.find((p: any) => p.id === st.planId);
  const goPlans = () => plansRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const cancel = async () => {
    if (!confirm('Cancelar a assinatura? Ela continua valendo até o fim do período já pago.')) return;
    try { const r: any = await post('/billing/cancel', {}); toast(r.note || 'Cancelamento agendado'); reload(); } catch (x: any) { toast(x.message, true); }
  };
  const resume = async () => { try { await post('/billing/resume', {}); toast('Assinatura mantida'); reload(); } catch (x: any) { toast(x.message, true); } };
  const setPolicy = async (p: string) => { try { await put('/billing/overage-policy', { policy: p }); void sub.reload(true); toast('Política de excedente salva'); } catch (x: any) { toast(x.message, true); } };

  // ciclos oferecidos (união entre os planos) com o desconto de cada um
  const cycles = Array.from(new Set<number>(opt.plans.flatMap((p: any) => p.periods.map((x: any) => x.months)))).sort((a, b) => a - b).map((m) => {
    const ps = opt.plans.flatMap((p: any) => p.periods.filter((x: any) => x.months === m));
    const pcts = ps.map((x: any) => x.discountPct || 0); const max = Math.max(...pcts); const min = Math.min(...pcts);
    return { months: m, label: ps[0]?.label ?? `${m} meses`, badge: max ? (min === max && ps.length === opt.plans.length ? `−${max}%` : `até −${max}%`) : null };
  });
  const sel = months ?? 1;
  const statusTone = lifetime ? 'ok' : st.suspended || st.status === 'past_due' ? 'bad' : st.cancelAtPeriodEnd ? 'warn' : st.status === 'active' ? 'ok' : trial ? 'info' : 'muted';
  const statusText = st.suspended ? 'Suspensa' : st.cancelAtPeriodEnd ? 'Cancelamento agendado' : st.statusLabel;
  const custom = (s.plans as any[]).find((p) => p.cap == null);
  const extraOf = (id: string) => (s.plans as any[]).find((p) => p.id === id)?.extra;
  const u = s.usage; const pct = Math.min(100, u.pct || 0);
  const invoices: any[] = inv.data?.items ?? [];
  const open = st.openInvoice;
  const trialTotal = curOpt?.trialDays || 7; const trialLeft = st.trialDaysLeft ?? 0;

  return (
    <div className="sp-page" ref={topRef}>
      {showTitle ? (
        <header className="sp-head">
          <span className="sp-eyebrow">Conta</span>
          <h1>Plano e cobrança</h1>
          <p>Seu plano, o pagamento e as faturas da loja.</p>
        </header>
      ) : null}

      {st.alert && !trial ? (
        <div className={`sp-banner ${st.suspended || st.status === 'past_due' ? 'bad' : 'warn'}`} role="status">
          {I.alert}<span>{st.alert}</span>
          {open ? null : <button type="button" className="sp-btn sm" onClick={goPlans}>Regularizar</button>}
        </div>
      ) : null}

      <div className="sp-overview">
        <section className="sp-card sp-plan-sum" aria-labelledby="sp-cur">
          <div className="sp-sum-top">
            <div className="sp-sum-name">
              <span className="sp-label">Plano atual</span>
              <h2 id="sp-cur">{s.plan.name}</h2>
              {curOpt?.description ? <p>{curOpt.description}</p> : null}
            </div>
            <Chip tone={statusTone as any}>{statusText}</Chip>
          </div>

          {trial ? (
            <div className="sp-trial">
              <div className="sp-trial-row"><b>{trialLeft === 1 ? 'Falta 1 dia' : `Faltam ${trialLeft} dias`} de teste grátis</b><span>termina em {st.nextDue}</span></div>
              <div className="sp-meter" aria-hidden="true"><span style={{ width: `${Math.max(4, Math.min(100, ((trialTotal - trialLeft) / trialTotal) * 100))}%` }} /></div>
            </div>
          ) : null}

          {lifetime ? (
            <dl className="sp-facts">
              <div><dt>Valor</dt><dd className="good">Grátis</dd></div>
              <div><dt>Liberado em</dt><dd className="num">{st.lifetimeSince}</dd></div>
              <div><dt>Pagamento</dt><dd>Nenhum</dd></div>
              <div><dt>Leads por mês</dt><dd className="num">{s.plan.cap ? int(s.plan.cap) : 'Ilimitado'}</dd></div>
            </dl>
          ) : combined ? (
            <dl className="sp-facts">
              <div><dt>Valor combinado</dt><dd className="num">{st.customPrice}/mês</dd></div>
              <div><dt>{st.cancelAtPeriodEnd ? 'Válida até' : 'Próximo vencimento'}</dt><dd className="num">{st.nextDue}</dd></div>
              <div><dt>Ciclo</dt><dd>{st.periodLabel}</dd></div>
              <div><dt>Leads por mês</dt><dd className="num">{s.plan.cap ? int(s.plan.cap) : 'Ilimitado'}</dd></div>
            </dl>
          ) : (
          <dl className="sp-facts">
            <div><dt>{trial ? 'Fim do teste' : st.cancelAtPeriodEnd ? 'Válida até' : 'Próxima cobrança'}</dt><dd className="num">{st.nextDue}</dd></div>
            <div><dt>Pagamento</dt><dd>{trial && st.method === 'manual' ? (open ? 'Pix aguardando' : 'Não escolhido') : st.method === 'manual' ? 'Combinado' : st.methodLabel}</dd></div>
            <div><dt>Ciclo</dt><dd>{trial && st.method === 'manual' ? '—' : st.periodLabel}</dd></div>
            <div><dt>{st.coupon ? 'Cupom' : 'Leads por mês'}</dt><dd className={st.coupon ? 'mono' : 'num'}>{st.coupon ? st.coupon.code : s.plan.cap ? int(s.plan.cap) : 'Ilimitado'}</dd></div>
          </dl>
          )}

          {lifetime ? <p className="sp-note sp-gift">{I.check}<span>Sua loja tem <b>acesso vitalício gratuito</b>, liberado pelo time do Recuperafone. Todos os recursos do plano {s.plan.name}, sem mensalidade.</span></p> : null}
          {combined ? <p className="sp-note">Sua loja tem um valor combinado com o time do Recuperafone. As faturas aparecem aqui alguns dias antes do vencimento e o pagamento é feito direto com a gente.</p> : null}

          {!special ? <div className="sp-sum-actions">
            <button type="button" className="sp-btn pri" onClick={goPlans}>{paying ? 'Mudar de plano' : 'Escolher plano'}</button>
            {st.status === 'active' && st.method !== 'manual'
              ? (st.cancelAtPeriodEnd
                ? <button type="button" className="sp-btn" onClick={() => void resume()}>Manter assinatura</button>
                : <button type="button" className="sp-link" onClick={() => void cancel()}>Cancelar assinatura</button>)
              : null}
          </div> : null}
          {st.method === 'manual' && !trial && !special ? <p className="sp-note">Sua cobrança hoje é combinada com o time do Recuperafone. Se preferir, assine pelo Pix ou cartão abaixo.</p> : null}
        </section>

        <section className="sp-card sp-usage" aria-labelledby="sp-use">
          <div className="sp-card-head"><h2 id="sp-use">Uso em {u.monthName}</h2><span className="sp-muted">zera em {u.renewsAt}</span></div>
          <div className="sp-usage-main">
            <div className="sp-usage-n"><b className="num">{u.usedLabel}</b><span>de {u.capLabel} leads</span></div>
            <div className={`sp-meter lg${pct >= 100 ? ' bad' : pct >= 90 ? ' warn' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Leads usados no mês">
              <span style={{ width: `${pct}%` }} /><em style={{ left: '90%' }} />
            </div>
            <div className="sp-usage-foot"><span>{pct}% usado · aviso aos 90%</span><span>Previsão: {u.forecastLabel}</span></div>
          </div>
          <dl className="sp-facts two">
            <div><dt>Restantes</dt><dd className="num">{u.remaining != null ? int(u.remaining) : 'Ilimitado'}</dd></div>
            <div><dt>Se passar do limite</dt><dd>{s.overagePolicy === 'pause_ai' ? 'IA pausa' : `${s.plan.extra} por lead`}</dd></div>
          </dl>
        </section>
      </div>

      {open ? <PendingPayment inv={open} method={st.method} onNewPix={reload} /> : null}

      {!special ? <section className="sp-sec" id="planos" ref={plansRef} aria-labelledby="sp-plans-t">
        <div className="sp-sec-head">
          <div><h2 id="sp-plans-t">Planos</h2><p>Todos com IA no WhatsApp e recuperação automática. Troque quando quiser.</p></div>
          {cycles.length > 1 ? (
            <div className="sp-cycle" role="radiogroup" aria-label="Ciclo de cobrança">
              {cycles.map((c) => (
                <button key={c.months} type="button" role="radio" aria-checked={sel === c.months} className={sel === c.months ? 'on' : ''} onClick={() => setMonths(c.months)}>
                  {c.label}{c.badge ? <i>{c.badge}</i> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className={`sp-plans n${Math.min(opt.plans.length, 4)}`}>
          {opt.plans.map((p: any, idx: number) => {
            const per = p.periods.find((x: any) => x.months === sel) ?? p.periods[0];
            if (!per) return null;
            const missing = per.months !== sel;
            const monthly1 = p.periods.find((x: any) => x.months === 1)?.card.total;
            const isCur = st.planId === p.id;
            const featured = opt.plans.length === 3 ? idx === 1 : false;
            const sellable = (opt.methods.card && p.cardReady) || (opt.methods.pix && p.pixReady);
            const same = isCur && paying && per.months === st.periodMonths;
            const cta = !sellable ? 'Indisponível no momento' : same ? 'Seu plano atual' : paying ? (isCur ? `Mudar para ${per.label.toLowerCase()}` : `Mudar para ${p.name}`) : `Assinar ${p.name}`;
            const feats: string[] = [p.leadCap ? `${int(p.leadCap)} leads atendidos por mês` : 'Leads sob medida', ...(extraOf(p.id) ? [`Lead extra a ${extraOf(p.id)}`] : []), ...(p.features ?? [])];
            return (
              <article key={p.id} className={`sp-tier${featured ? ' feat' : ''}${isCur ? ' cur' : ''}`} aria-label={`Plano ${p.name}`}>
                <div className="sp-tier-top">
                  <h3>{p.name}</h3>
                  {isCur ? <span className="sp-tag cur">Seu plano</span> : featured ? <span className="sp-tag">Mais escolhido</span> : null}
                </div>
                {p.description ? <p className="sp-tier-desc">{p.description}</p> : null}
                <div className="sp-tier-price">
                  {per.discountPct && monthly1 && !missing ? <s className="num">{monthly1}</s> : null}
                  <div className="sp-tier-amt"><Money v={per.card.monthly} cls="xl" /><span>/mês</span></div>
                  <span className="sp-tier-bill">
                    {missing ? `Só no ciclo ${per.label.toLowerCase()}` : per.months > 1 ? `${per.card.total} a cada ${per.months} meses` : 'Cobrado todo mês'}
                  </span>
                  {opt.methods.pix && p.pixReady && per.pix.pct ? <span className="sp-tier-pix">{I.pix}{per.pix.monthly}/mês no Pix</span> : null}
                </div>
                <button type="button" className={`sp-btn ${same ? 'cur' : featured || (!paying && isCur) ? 'pri' : ''} block`} disabled={!sellable || same} onClick={() => setSheet({ planId: p.id, months: per.months })}>{same ? <>{I.check}{cta}</> : cta}</button>
                <ul className="sp-feats">
                  {feats.map((f) => <li key={f}>{I.check}<span>{f}</span></li>)}
                </ul>
              </article>
            );
          })}
        </div>

        {custom ? (
          <div className="sp-custom">
            <span className="sp-custom-ic">{I.store}</span>
            <div><b>{custom.name}: para redes com várias lojas</b><span>Vários chips, volume acima de 3.000 leads e condições negociadas.</span></div>
            <button type="button" className="sp-btn" onClick={() => toast('Nosso time comercial vai falar com você pelo WhatsApp.')}>Falar com vendas</button>
          </div>
        ) : null}
      </section> : null}

      <section className="sp-card" aria-labelledby="sp-over">
        <div className="sp-card-head"><h2 id="sp-over">Se passar do limite</h2><span className="sp-muted">vale para este mês e os próximos</span></div>
        <div className="sp-policy" role="radiogroup" aria-label="Política de excedente">
          {[
            { id: 'charge_extra', t: 'Cobrar lead extra', d: `A IA continua atendendo. Cada lead acima do limite custa ${s.plan.extra}, somado à próxima fatura.` },
            { id: 'pause_ai', t: 'Pausar a IA', d: 'Novos leads vão direto para a equipe até o limite zerar.' },
          ].map((p) => {
            const on = s.overagePolicy === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={on ? 'true' : 'false'} className={`sp-opt${on ? ' on' : ''}`} onClick={() => { if (!on) void setPolicy(p.id); }}>
                <span className="sp-radio" aria-hidden="true" />
                <span className="sp-opt-txt"><b>{p.t}</b><span>{p.d}</span></span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="sp-card flush" aria-labelledby="sp-inv">
        <div className="sp-card-head pad"><h2 id="sp-inv">Faturas</h2><span className="sp-muted">{invoices.length ? `${invoices.length} no histórico` : ''}</span></div>
        {invoices.length ? (
          <div className="sp-inv" role="table" aria-label="Faturas">
            <div className="sp-inv-row head" role="row">
              <span role="columnheader">Referência</span><span role="columnheader">Plano</span><span role="columnheader">Leads</span><span role="columnheader">Vencimento</span><span role="columnheader">Valor</span><span role="columnheader">Situação</span><span role="columnheader"><span className="sp-sr">Ações</span></span>
            </div>
            {invoices.map((i) => (
              <div key={i.id} className="sp-inv-row" role="row">
                <span role="cell" className="ref">{i.month}</span>
                <span role="cell" className="plan">{i.plan}</span>
                <span role="cell" className="num leads">{i.leads}</span>
                <span role="cell" className="num due">{i.due}</span>
                <span role="cell" className="num amt">{i.amount}</span>
                <span role="cell" className="st"><Chip tone={i.status === 'paid' ? 'ok' : i.status === 'overdue' ? 'bad' : 'warn'}>{i.statusLabel}</Chip></span>
                <span role="cell" className="act">{i.status === 'paid' ? <button type="button" className="sp-link" onClick={() => toast(`Nota fiscal de ${i.month}: enviada ao e-mail da conta.`)}>Nota fiscal</button> : null}</span>
              </div>
            ))}
          </div>
        ) : <p className="sp-empty">Nenhuma fatura ainda. Elas aparecem aqui a cada cobrança.</p>}
      </section>

      {sheet ? (
        <CheckoutSheet
          opt={opt} st={st} paying={paying} planId={sheet.planId} months={sheet.months}
          onClose={() => setSheet(null)}
          onPix={() => { setSheet(null); reload(); topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
        />
      ) : null}
    </div>
  );
}

/** Pix em aberto: valor, QR e copia e cola, com a conferência automática. */
function PendingPayment({ inv, method, onNewPix }: { inv: any; method: string; onNewPix: () => void }) {
  const { toast } = useSession();
  const [copied, setCopied] = useState(false); const [doc, setDoc] = useState(''); const [busy, setBusy] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(inv.pix.emv); setCopied(true); setTimeout(() => setCopied(false), 2000); toast('Código Pix copiado'); }
    catch { toast('Não deu para copiar: selecione o código e copie manualmente', true); }
  };
  const newPix = async () => { setBusy(true); try { await post(`/billing/invoices/${inv.id}/pix`, doc ? { document: doc } : {}); onNewPix(); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); } };
  return (
    <section className="sp-card sp-pay" aria-labelledby="sp-pay-t">
      <div className="sp-pay-info">
        <Chip tone="warn">{inv.pix ? 'Aguardando pagamento' : 'Fatura em aberto'}</Chip>
        <h2 id="sp-pay-t" className="sp-sr">Pagamento pendente</h2>
        <Money v={inv.amount} cls="xl" />
        <p className="sp-pay-what">{inv.plan}{inv.coupon ? ` · cupom ${inv.coupon}` : ''}</p>
        <dl className="sp-pay-dl">
          <div><dt>Vencimento</dt><dd className="num">{inv.due}</dd></div>
          {inv.discount ? <div><dt>Você economiza</dt><dd className="num good">{inv.discount}</dd></div> : null}
        </dl>
        {inv.method === 'manual' ? <p className="sp-note">Fatura de valor combinado: o pagamento é feito direto com o time do Recuperafone, que dá a baixa aqui.</p> : null}
        {inv.pix ? (
          <ol className="sp-steps">
            <li>Abra o app do seu banco e escolha <b>Pix</b>.</li>
            <li>Leia o QR code ou cole o código.</li>
            <li>Pronto: a confirmação aparece aqui em instantes.</li>
          </ol>
        ) : null}
      </div>
      {inv.pix ? (
        <div className="sp-pay-box">
          {inv.pix.qrUrl ? (
            <div className="sp-qr"><img src={inv.pix.qrUrl} alt="QR code do Pix" width={168} height={168} onError={(e: any) => { e.currentTarget.parentElement.style.display = 'none'; }} /></div>
          ) : null}
          <div className="sp-emv">
            <label htmlFor="sp-emv-code">Pix copia e cola</label>
            <div className="sp-emv-field"><input id="sp-emv-code" readOnly value={inv.pix.emv} onFocus={(e) => e.currentTarget.select()} /><button type="button" className={`sp-btn pri${copied ? ' done' : ''}`} onClick={() => void copy()}>{copied ? <>{I.check}Copiado</> : <>{I.copy}Copiar</>}</button></div>
            <span className="sp-live"><i aria-hidden="true" />Conferindo o pagamento automaticamente</span>
          </div>
        </div>
      ) : inv.pixExpired ? (
        <div className="sp-pay-box col">
          <p className="sp-note">O código Pix desta fatura expirou ou ainda não foi gerado.</p>
          {!method || method === 'pix' || method === 'manual' ? (
            <label className="sp-field"><span>CPF ou CNPJ de quem paga <em>(opcional se já informado)</em></span><input value={doc} onChange={(e: any) => setDoc(e.target.value)} inputMode="numeric" placeholder="000.000.000-00" /></label>
          ) : null}
          <button type="button" className="sp-btn pri" disabled={busy} onClick={() => void newPix()}>{busy ? 'Gerando…' : 'Gerar novo Pix'}</button>
        </div>
      ) : null}
    </section>
  );
}

/** Checkout em painel lateral: ciclo, forma de pagamento, cupom, resumo e confirmação. */
function CheckoutSheet({ opt, st, paying, planId, months: m0, onClose, onPix }: { opt: any; st: any; paying: boolean; planId: string; months: number; onClose: () => void; onPix: () => void }) {
  const { toast } = useSession();
  const plan = opt.plans.find((p: any) => p.id === planId);
  const canPix = !!(opt.methods.pix && plan?.pixReady); const canCard = !!(opt.methods.card && plan?.cardReady);
  const [months, setMonths] = useState(m0);
  const [method, setMethod] = useState<'pix' | 'card'>(canPix ? 'pix' : 'card');
  const [code, setCode] = useState(''); const [applied, setApplied] = useState('');
  const [doc, setDoc] = useState(''); const [q, setQ] = useState<any>(null); const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, []);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => { try { const r = await post('/billing/quote', { planId, months, method, ...(applied ? { couponCode: applied } : {}) }); if (alive) setQ(r); } catch { if (alive) setQ(null); } }, 150);
    return () => { alive = false; clearTimeout(t); };
  }, [planId, months, method, applied]);
  if (!plan) return null;

  const per = plan.periods.find((x: any) => x.months === months) ?? plan.periods[0];
  const pay = async () => {
    setBusy(true);
    try {
      const r: any = await post('/billing/checkout', { planId, months, method, ...(applied ? { couponCode: applied } : {}), ...(method === 'pix' && doc ? { document: doc } : {}) });
      if (r.method === 'card') { toast(r.note || 'Abrindo o checkout da Lastlink'); window.location.href = r.redirectUrl; return; }
      toast('Pix gerado: pague pelo app do banco'); onPix();
    } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const trial = st.status === 'trialing';
  const couponMsg = q?.coupon ? (q.coupon.ok ? `Cupom ${q.coupon.code} aplicado: −${q.coupon.discount}` : q.coupon.message) : '';

  return (
    <div className="sp-sheet-wrap">
      <div className="sp-sheet-bg" onClick={onClose} />
      <aside className="sp-sheet" role="dialog" aria-modal="true" aria-labelledby="sp-sheet-t">
        <header className="sp-sheet-head">
          <div>
            <span className="sp-eyebrow">{paying ? 'Mudar de plano' : 'Assinar'}</span>
            <h2 id="sp-sheet-t">Plano {plan.name}</h2>
            <p>{plan.leadCap ? `${int(plan.leadCap)} leads por mês` : 'Leads sob medida'}{plan.description ? ` · ${plan.description}` : ''}</p>
          </div>
          <button ref={closeRef} type="button" className="sp-x" aria-label="Fechar" onClick={onClose}>{I.x}</button>
        </header>

        <div className="sp-sheet-body">
          <fieldset className="sp-fs">
            <legend>Ciclo de cobrança</legend>
            <div className="sp-rows" role="radiogroup" aria-label="Ciclo de cobrança">
              {plan.periods.map((x: any) => {
                const on = x.months === months; const price = method === 'pix' && canPix ? x.pix : x.card;
                return (
                  <button key={x.months} type="button" role="radio" aria-checked={on} className={`sp-row${on ? ' on' : ''}`} onClick={() => setMonths(x.months)}>
                    <span className="sp-radio" aria-hidden="true" />
                    <span className="sp-row-l"><b>{x.label}</b>{x.discountPct ? <i className="sp-off">−{x.discountPct}%</i> : null}</span>
                    <span className="sp-row-r"><b className="num">{price.total}</b><small>{x.months > 1 ? `${price.monthly}/mês` : 'por mês'}</small></span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="sp-fs">
            <legend>Forma de pagamento</legend>
            <div className="sp-methods" role="radiogroup" aria-label="Forma de pagamento">
              {opt.methods.pix ? (
                <button type="button" role="radio" aria-checked={method === 'pix'} disabled={!canPix} className={`sp-method${method === 'pix' ? ' on' : ''}`} onClick={() => setMethod('pix')}>
                  <span className="sp-method-ic">{I.pix}</span>
                  <span className="sp-method-txt"><b>Pix{per?.pix.pct ? <i className="sp-off">−{per.pix.pct}%</i> : null}</b><small>{canPix ? 'Aprovação na hora, com desconto' : 'Indisponível neste plano'}</small></span>
                </button>
              ) : null}
              {opt.methods.card ? (
                <button type="button" role="radio" aria-checked={method === 'card'} disabled={!canCard} className={`sp-method${method === 'card' ? ' on' : ''}`} onClick={() => setMethod('card')}>
                  <span className="sp-method-ic">{I.card}</span>
                  <span className="sp-method-txt"><b>Cartão de crédito</b><small>{canCard ? 'Renova sozinho, sem boleto' : 'Indisponível neste plano'}</small></span>
                </button>
              ) : null}
            </div>
          </fieldset>

          <div className="sp-fields">
            <label className="sp-field">
              <span>Cupom de desconto</span>
              <div className="sp-inline">
                <input value={code} onChange={(e: any) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') setApplied(code.trim()); }} placeholder="Ex.: BEMVINDO" className="mono" autoComplete="off" />
                <button type="button" className="sp-btn" disabled={!code.trim() || code.trim() === applied} onClick={() => setApplied(code.trim())}>Aplicar</button>
              </div>
              {couponMsg ? <em className={q.coupon.ok ? 'good' : 'bad'} role="status">{couponMsg}</em> : null}
            </label>
            {method === 'pix' ? (
              <label className="sp-field">
                <span>CPF ou CNPJ de quem paga <em>(opcional)</em></span>
                <input value={doc} onChange={(e: any) => setDoc(e.target.value)} inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" />
              </label>
            ) : null}
          </div>

          {q ? (
            <dl className="sp-sum">
              <div><dt>{plan.name} · {q.months} {q.months > 1 ? 'meses' : 'mês'}</dt><dd className="num">{q.base}</dd></div>
              {q.periodDiscountCents ? <div><dt>Desconto do ciclo</dt><dd className="num good">−{brl(q.periodDiscountCents)}</dd></div> : null}
              {q.pixDiscountCents ? <div><dt>Desconto do Pix</dt><dd className="num good">−{brl(q.pixDiscountCents)}</dd></div> : null}
              {q.coupon?.ok && q.couponDiscountCents ? <div><dt>Cupom {q.coupon.code}</dt><dd className="num good">−{q.coupon.discount}</dd></div> : null}
            </dl>
          ) : <div className="sp-sum ghost" aria-hidden="true" />}
        </div>

        <footer className="sp-sheet-foot">
          <div className="sp-total">
            <span>Total {q && q.months > 1 ? `por ${q.months} meses` : 'por mês'}</span>
            <div>{q ? <Money v={q.total} cls="lg" /> : <span className="sp-muted">calculando…</span>}{q && q.months > 1 ? <small>equivale a {brl(q.monthlyCents)}/mês</small> : null}</div>
          </div>
          <button type="button" className="sp-btn pri big block" disabled={busy || !q || (method === 'pix' ? !canPix : !canCard)} onClick={() => void pay()}>
            {busy ? 'Aguarde…' : method === 'card' ? <>Continuar para o pagamento{I.ext}</> : `Gerar Pix${q ? ` de ${q.total}` : ''}`}
          </button>
          <p className="sp-trust">
            {I.lock}
            <span>
              {method === 'card'
                ? <>Pagamento seguro na Lastlink. Lá, confira se o ciclo marcado é <b>{per?.label?.toLowerCase()}</b>. {trial ? 'No cartão, a primeira cobrança é feita hoje.' : 'Cancele quando quiser.'}</>
                : trial ? `Seu teste continua até ${st.nextDue}; o período pago começa nessa data.` : 'O Pix aparece nesta tela na hora. Nos próximos ciclos, um novo Pix chega alguns dias antes do vencimento.'}
            </span>
          </p>
        </footer>
      </aside>
    </div>
  );
}
