import React, { useEffect, useState } from 'react';
import { get } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { MainView } from '../views/Main';
import { Hud } from '../components/Hud';
import { WebSidebar } from '../components/WebSidebar';
import { ErrorState } from '../components/States';

const EMPTY = { receita: '—', receitaDelta: '', mensagens: '—', mensagensDelta: '', conversas: '—', conversasDelta: '', conversasPct: '—', vendas: '—', vendasDelta: '', taxa: '—', ticket: '—', funil: { entraram: '—', responderam: '—', compraram: '—', w2: '0%', w3: '0%' }, days: [], filas: { novos: 0, rec: 0, antigos: 0, recuperadasHoje: 0 }, ia: { respondidas: '—', primeiraResposta: '—' }, peak: {} };
const PREV: Record<string, string> = { today: 'ontem', '7d': '7 dias anteriores', '30d': '30 dias anteriores', custom: 'período anterior' };

/** Relatório: GET /reports/summary — recarrega em tempo real quando chega venda/mensagem. */
function useReport(defaultPeriod: string) {
  const { me, theme } = useSession();
  const [period, setPeriod] = useState(defaultPeriod);
  const q = useAsync(() => get(`/reports/summary?period=${period}`), [period]);
  useEventReload((e: any) => ['SaleRecovered', 'MessageReceived', 'ConversationStatusChanged'].includes(e.type), () => { void q.reload(true); });
  const s = q.data ?? EMPTY;
  return { me, theme, period, setPeriod, q, s };
}

const pill = (cur: string, set: (p: string) => void, opts: [string, string][]) => opts.map(([k, label]) => {
  const on = cur === k;
  return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'transparent', fg: on ? 'var(--onac)' : 'var(--mu)', pick: () => set(k) };
});

export function MainScreen() {
  const { me, theme, period, setPeriod, q, s } = useReport('7d');
  if (q.error && !q.data) return <div className={`rf s-Main ${theme}`} style={{ minHeight: '100vh' }}><ErrorState error={q.error} onRetry={() => q.reload()} /></div>;
  const unread = me?.tenant?.unreadNotifications ?? 0;
  return MainView({
    tema: theme, storeName: me?.tenant?.name ?? '', initials: me?.user?.initials ?? '', leads: me?.tenant?.leads?.label ?? '—',
    notifLabel: unread ? `Notificações: ${unread} novas` : 'Notificações', hasNotif: unread > 0,
    periods: pill(period, setPeriod, [['today', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias']]),
    d: { receita: s.receita, delta: s.receitaDelta, msgs: s.mensagens, conv: s.conversas, vendas: s.vendas, taxa: s.taxa, f1: s.funil.entraram, f2: s.funil.responderam, w2: s.funil.w2, w3: s.funil.w3 },
  });
}

function toCsv(s: any, sales: any[]) {
  const rows = [['Indicador', 'Valor'], ['Mensagens recebidas', s.mensagens], ['Conversas recuperadas', s.conversas], ['Vendas recuperadas', s.vendas], ['Receita recuperada', s.receita], ['Ticket médio', s.ticket], [], ['Cliente', 'Produto', 'Valor', 'Fila', 'Tempo até recuperar', 'Atendido por'], ...sales.map((r) => [r.customer, r.product, r.amount, r.queueLabel, r.timeToRecover, r.by])];
  return rows.map((r) => r.map((c: any) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
}

/** Centro de comando (web): GET /reports/hud, recarrega sozinho quando chega venda, mensagem ou mudança de status. */
export function WebPainelScreen() {
  const { me, theme } = useSession();
  const [period, setPeriod] = useState('7d');
  const q = useAsync(() => get(`/reports/hud?period=${period}`), [period]);
  useEventReload((e: any) => ['SaleRecovered', 'SaleRegistered', 'MessageReceived', 'MessageSent', 'ConversationStatusChanged', 'ConversationsSynced'].includes(e.type), () => { void q.reload(true); });
  const exportCsv = () => {
    const h: any = q.data; if (!h) return;
    const k = h.kpis;
    const rows = [['Indicador', 'Valor'], ['Receita recuperada', k.recoveredRevenue.label], ['Vendas recuperadas', k.recoveredSales.label], ['Faturamento total', k.totalRevenue.label], ['Taxa de recuperação', `${k.recoveryRate.value}%`], ['Ticket médio', k.ticket.label], ['Conversas', k.conversations.label], ['Mensagens', k.messages.label], ['Respondidas pela IA', `${k.aiRate.value}%`], ['1ª resposta', k.firstResponse.label], [], ['Dia', 'Mensagens', 'Conversas', 'Recuperadas', 'Receita (R$)'], ...h.series.map((d: any) => [d.label, d.messages, d.conversations, d.recovered, (d.revenueCents / 100).toFixed(2).replace('.', ',')])];
    const csv = rows.map((r: any[]) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `relatorio-${period}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  if (q.error && !q.data) return <div className={`rf s-Web-Painel ${theme}`} style={{ minHeight: '100vh' }}><ErrorState error={q.error} onRetry={() => q.reload()} /></div>;
  return (
    <div className={`rf s-Web-Painel ${theme}`} style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', gap: 'var(--s5)', alignItems: 'flex-start' }}>
      <WebSidebar active="painel" />
      <main style={{ position: 'relative', flex: '1 1 0', minWidth: 0 }}>
        <Hud data={q.data} period={period} setPeriod={setPeriod} userName={(me?.user?.name ?? '').split(' ')[0]} storeName={me?.tenant?.name ?? ''} onExport={exportCsv} />
      </main>
    </div>
  );
}
