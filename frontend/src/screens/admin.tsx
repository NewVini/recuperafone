import React, { useEffect, useState } from 'react';
import { get, post, put } from '../lib/api';
import { useSession } from '../lib/session';
import { useAsync, useDebounced } from '../lib/hooks';
import { navigate } from '../lib/router';
import { Loading, ErrorState } from '../components/States';
import { AdminView } from '../views/Admin';
import { AdminLojaView } from '../views/AdminLoja';
import { AdminChipsView } from '../views/AdminChips';
import { AdminFaturasView } from '../views/AdminFaturas';

const EMPTY_O = { month: '', mrr: '—', mrrDelta: '', activeStores: '—', newStores: 0, churned: 0, leads: '—', capacityPct: '', chips: { connected: 0, total: 0, disconnected: 0 }, recovered: '—', recoveredSales: '—', alerts: { storesNearCap: 0, overdueCount: 0, overdueTotal: '—' }, ai: null, plans: [], badges: {} };
const pill = (cur: string, set: (k: string) => void, opts: string[][]) => opts.map(([k, label]) => { const on = cur === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'transparent', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => set(k) }; });
function useBadges() { const o = useAsync(() => get('/admin/overview'), []); return { o, badges: o.data?.badges ?? {} }; }

export function AdminScreen({ query }: { query: URLSearchParams }) {
  const { theme, toast } = useSession();
  const { o, badges } = useBadges();
  const [f, setF] = useState(query?.get('filter') ?? 'todas'); const [q, setQ] = useState(''); const dq = useDebounced(q, 250);
  const rows = useAsync(() => get(`/admin/tenants?limit=6&filter=${f}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`), [f, dq]);
  const [plans, setPlans] = useState<any[]>([]);
  useEffect(() => { if (o.data) setPlans(o.data.plans); }, [o.data]);
  useEffect(() => { const sec = query?.get('sec'); if (sec) document.getElementById(`sec-${sec}`)?.scrollIntoView(); }, [query]);
  const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return AdminView({
    tema: theme, o: o.data ?? EMPTY_O, badges, q, onSearch: (e: any) => setQ(e.target.value),
    filters: pill(f, setF, [['todas', 'Todas'], ['atencao', 'Precisam de atenção'], ['inad', 'Inadimplentes']]),
    filterAttention: (e: any) => { e.preventDefault(); setF('atencao'); },
    rows: (rows.data?.items ?? []).map((r: any) => ({ id: r.id, loja: r.name, cidade: r.city, plano: r.plan, leads: `${fmt(r.used)} / ${fmt(r.cap)}`, pct: `${Math.min(100, r.pct)}%`, barC: r.pct >= 90 ? 'var(--or)' : 'var(--ac)', vendas: r.salesLabel, chip: r.chip, chipC: r.chipOk ? 'var(--act)' : 'var(--or)', pay: r.pay, payBg: r.payOk ? 'var(--acs)' : 'var(--rds)', payC: r.payOk ? 'var(--act)' : 'var(--rd)', mrr: r.mrr })),
    rowsState: rows.error ? <tr><td colSpan={8}><ErrorState error={rows.error} onRetry={() => rows.reload()} /></td></tr> : !rows.data ? <tr><td colSpan={8}><Loading /></td></tr> : !rows.data.items.length ? <tr><td colSpan={8} style={{ color: 'var(--mu)' }}>Nenhum usuário.</td></tr> : null,
    plans: plans.map((p: any) => ({ ...p })), setPlan: (id: string, patch: any) => setPlans(plans.map((p) => (p.id === id ? { ...p, ...patch } : p))),
    savePlans: async () => { try { await put('/admin/plans', { plans: plans.map((p) => ({ id: p.id, leadCap: p.leads, price: p.price, extra: p.extra })) }); toast('Planos salvos'); void o.reload(true); } catch (x: any) { toast(x.message, true); } },
  });
}

export function AdminLojaScreen({ params }: { params: { id: string } }) {
  const { theme, toast } = useSession();
  const { badges } = useBadges();
  const d = useAsync(() => get(`/admin/tenants/${params.id}`), [params.id]);
  const [note, setNote] = useState('');
  useEffect(() => { if (d.data) setNote(d.data.adminNote ?? ''); }, [d.data]);
  if (!d.data) return <div className={`rf s-Admin-Loja ${theme}`} style={{ minHeight: '100vh', paddingTop: 80 }}>{d.error ? <ErrorState error={d.error} onRetry={() => d.reload()} /> : <Loading />}</div>;
  const t = d.data;
  return AdminLojaView({
    tema: theme, t, badges, note, setNote, card: t.id === 't_aurora' ? '4821' : null,
    ownerLine: [t.owner?.name, t.owner?.email, t.cnpj ? `CNPJ ${t.cnpj}` : null, t.city].filter(Boolean).join(' · '),
    saveNote: async () => { if (note !== (t.adminNote ?? '')) { try { await put(`/admin/tenants/${t.id}/note`, { note }); toast('Nota salva'); } catch (x: any) { toast(x.message, true); } } },
    suspend: async () => { const s = t.status === 'active'; if (s && !confirm(`Suspender ${t.name}? A equipe da loja perde o acesso.`)) return; try { await post(`/admin/tenants/${t.id}/suspend`, { suspend: s }); toast(s ? 'Loja suspensa' : 'Loja reativada'); void d.reload(true); } catch (x: any) { toast(x.message, true); } },
    restart: async () => { try { const r = await post(`/admin/instances/${t.instance.id}/reconnect`); toast(r.status === 'connected' ? 'Instância reconectada' : 'QR code gerado: peça para a loja ler'); void d.reload(true); } catch (x: any) { toast(x.message, true); } },
    impersonate: () => toast('Por segurança, o acesso como a loja exige autorização da dona (registrado na auditoria).'),
    changePlan: () => navigate('/admin?sec=planos'),
  });
}

export function AdminChipsScreen() {
  const { theme, toast } = useSession();
  const { badges, o } = useBadges();
  const [f, setF] = useState('off');
  const d = useAsync(() => get(`/admin/instances?filter=${f}`), [f]);
  const fix = async (id: string) => { try { const r = await post(`/admin/instances/${id}/reconnect`); toast(r.status === 'connected' ? 'Reconectado' : 'Aguardando leitura do QR code pela loja'); void d.reload(true); void o.reload(true); } catch (x: any) { toast(x.message, true); } };
  return AdminChipsView({
    tema: theme, badges, okCount: d.data?.connected ?? '—', offCount: d.data?.disconnected ?? '—', msgsPerMin: d.data?.msgsPerMin ?? '—', uptime: d.data?.uptime ?? '—', servers: d.data?.servers ?? [],
    filters: pill(f, setF, [['off', 'Desconectados'], ['todos', 'Todos']]),
    rows: (d.data?.items ?? []).map((r: any) => ({ loja: r.store, num: r.number, srv: r.server, ok: r.ok, off: !r.ok, st: r.status, c: r.ok ? 'var(--act)' : 'var(--or)', since: r.since, msgs: r.msgsToday, fix: () => fix(r.id), notify: () => toast(`Aviso enviado para ${r.store} pelo e-mail da conta`) })),
    notifyAll: () => toast('Aviso enviado para todas as lojas desconectadas'),
  });
}

export function AdminFaturasScreen() {
  const { theme, toast } = useSession();
  const { badges, o } = useBadges();
  const [f, setF] = useState('todas');
  const d = useAsync(() => get(`/admin/invoices?filter=${f}`), [f]);
  const S: Record<string, [string, string]> = { overdue: ['var(--rds)', 'var(--rd)'], pending: ['var(--ors)', 'var(--or)'], paid: ['var(--acs)', 'var(--act)'] };
  const rows = d.data?.items ?? [];
  return AdminFaturasView({
    tema: theme, badges, month: d.data?.month ?? '', p: d.data?.platform ?? { billed: '—', overage: '—', received: '—', dueSoon: '—', delinquency: '—' },
    overdueTotal: d.data?.totals?.overdue?.replace(/,00$/, '') ?? '—', overdueCount: d.data?.totals?.overdueCount ?? 0,
    filters: pill(f, setF, [['todas', 'Todas'], ['paga', 'Pagas'], ['pend', 'Pendentes'], ['venc', 'Vencidas']]),
    rows: rows.map((r: any) => ({ loja: r.store, plano: r.plan, leads: r.leads, valor: r.amount, met: r.method, venc: r.due, st: r.statusLabel, bg: S[r.status][0], fg: S[r.status][1], late: r.late,
      pay: async () => { try { await post(`/admin/invoices/${r.id}/mark-paid`); toast('Fatura marcada como paga'); void d.reload(true); void o.reload(true); } catch (x: any) { toast(x.message, true); } },
      resend: () => toast(`Cobrança reenviada para ${r.store}`) })),
    exportCsv: () => { const csv = [['Loja', 'Plano', 'Leads', 'Valor', 'Método', 'Vencimento', 'Status'], ...rows.map((r: any) => [r.store, r.plan, r.leads, r.amount, r.method, r.due, r.statusLabel])].map((x) => x.map((c: any) => `"${c}"`).join(';')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'faturas.csv'; a.click(); },
    chargeAll: () => toast(`Cobrança reenviada para ${d.data?.totals?.overdueCount ?? 0} faturas vencidas`),
  });
}
