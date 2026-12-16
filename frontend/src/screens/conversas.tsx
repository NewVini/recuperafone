import React, { useEffect, useRef, useState } from 'react';
import { get, post } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync, useDebounced } from '../lib/hooks';
import { navigate } from '../lib/router';
import { Loading, ErrorState, Empty } from '../components/States';
import { ConversasView } from '../views/Conversas';
import { ChatView } from '../views/Chat';
import { WebConversasView } from '../views/WebConversas';
import { TransferMenu } from '../components/Transfer';

const QSTYLE: Record<string, [string, string]> = { 'var(--bl)': ['var(--bls)', 'var(--bl)'], 'var(--or)': ['var(--ors)', 'var(--or)'], 'var(--mu)': ['var(--line)', 'var(--mu)'], 'var(--act)': ['var(--acs)', 'var(--act)'] };
/** Abas: filas + os dois status de recuperação (Em recuperação / Recuperadas). */
type Tab = [string, string, (c: any) => number, string];
/** Abas: Todas + uma por fila do flow builder (na ordem de prioridade) + os dois status de recuperação. */
const FIXED_HEAD: Tab[] = [['todas', 'Todas', (c) => c.all, '']];
const FIXED_TAIL: Tab[] = [['rec', 'Em recuperação', (c) => c.in_recovery, 'status=in_recovery'], ['vendas', 'Recuperadas', (c) => c.recovered, 'status=recovered']];
let lastQueues: { key: string; name: string; count: number }[] = [];
const tabsFor = (queues: { key: string; name: string; count: number }[] = lastQueues): Tab[] =>
  [...FIXED_HEAD, ...queues.map((q): Tab => {
    // fila com o mesmo nome de uma aba fixa (ex.: "Em recuperação"): a aba da fila ganha "(fila)" para não confundir
    const clash = [...FIXED_HEAD, ...FIXED_TAIL].some((t) => t[1].toLowerCase() === q.name.trim().toLowerCase());
    return [`q:${q.key}`, clash ? `${q.name} (fila)` : q.name, () => q.count, `queue=${encodeURIComponent(q.key)}`];
  }), ...FIXED_TAIL];

function useConversationList() {
  const [tab, setTab] = useState('todas'); const [q, setQ] = useState('');
  // equipe: minhas, com a IA, aguardando alguém puxar, com outras pessoas
  const [who, setWho] = useState('');
  const dq = useDebounced(q, 250);
  const filter = (tabsFor().find((t) => t[0] === tab) ?? FIXED_HEAD[0])[3];
  const list = useAsync(() => get(`/conversations?${filter}${dq ? `&q=${encodeURIComponent(dq)}` : ''}${who ? `&assigned=${who}` : ''}`), [filter, dq, who]);
  if (list.data?.queues) lastQueues = list.data.queues; // abas das filas do flow builder
  useEventReload((e: any) => e.type !== 'LeadCounted', () => { void list.reload(true); });
  return { tab, setTab, q, setQ, list, who, setWho };
}

/** Atalhos do atendimento em equipe (só aparecem quando a loja tem mais de uma pessoa). */
function whoTabs(list: any, who: string, setWho: (w: string) => void) {
  if (!list.data?.team?.multi) return null;
  const a = list.data.assignment ?? {};
  return [['', 'Todos', null], ['me', 'Minhas', a.me], ['ai', 'Com a IA', a.ai], ['waiting', 'Aguardando', a.waiting], ['people', 'Com outras pessoas', a.people]]
    .filter(([k, , n]) => k !== 'people' || list.data.team.role !== 'agent' || (n ?? 0) > 0)
    .map(([k, label, n]) => ({ key: k as string, label: label as string, count: n ?? null, on: who === k, warn: k === 'waiting' && (n ?? 0) > 0, pick: () => setWho(k as string) }));
}

function itemVals(c: any, currentId?: string) {
  const [qBg, qFg] = QSTYLE[c.queueColor ?? 'var(--mu)'] ?? ['var(--line)', 'var(--mu)'];
  const whoBadge = c.assignee === 'waiting' ? { label: 'Aguardando', cls: 'wait' } : c.assignee === 'me' ? { label: 'Com você', cls: 'me' } : c.assignee === 'other' ? { label: `Com ${c.assigneeName ?? 'equipe'}`, cls: 'other' } : null;
  return { ...c, whoBadge, ini: c.initials, msg: c.lastMessage, qLabel: c.queueLabel ?? 'Sem fila', qBg, qFg, avBg: c.sold ? 'var(--acs)' : qBg, avFg: c.sold ? 'var(--act)' : qFg, unread: c.unread || false, status: c.status || false, sel: c.id === currentId ? 'var(--glass2)' : 'transparent', current: c.id === currentId ? 'page' : undefined };
}

function listState(list: any) {
  if (list.error && !list.data) return <ErrorState error={list.error} onRetry={() => list.reload()} />;
  if (!list.data) return <Loading />;
  if (!list.data.items.length) return <Empty>Nenhuma conversa encontrada.</Empty>;
  return null;
}

export function ConversasScreen() {
  const { theme } = useSession();
  const { tab, setTab, q, setQ, list, who, setWho } = useConversationList();
  const counts = list.data?.counts ?? {};
  return ConversasView({
    tema: theme, q, onSearch: (e: any) => setQ(e.target.value),
    queues: tabsFor(list.data?.queues).map(([k, label, cnt]) => { const on = tab === k; return { label, count: list.data ? cnt(counts) : '', on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => setTab(k) }; }),
    items: (list.data?.items ?? []).map((c: any) => itemVals(c)), stateEl: listState(list), who: whoTabs(list, who, setWho),
  });
}

/** Detalhe da conversa (GET /conversations/:id) com tempo real e ações. */
function useConversation(id: string | undefined) {
  const { toast } = useSession();
  const det = useAsync(() => (id ? get(`/conversations/${id}`) : Promise.resolve(null)), [id]);
  const [text, setText] = useState(''); const [sending, setSending] = useState(false); const [busy, setBusy] = useState(false);
  const [instanceId, setInstanceId] = useState<string | null>(null);
  const listRef = useRef<any>(null);
  useEffect(() => { if (det.data?.defaultInstanceId) setInstanceId(det.data.defaultInstanceId); }, [det.data?.defaultInstanceId, id]);
  useEffect(() => { if (id) void post(`/conversations/${id}/read`).catch(() => {}); }, [id]);
  useEventReload((e: any) => id && (e.data?.conversationId === id || (e.type === 'CustomerAvatarUpdated' && e.data?.customerId === det.data?.customer?.id)), () => { void det.reload(true); });
  const firstScroll = useRef(true);
  useEffect(() => { firstScroll.current = true; }, [id]);
  useEffect(() => {
    const el = listRef.current; if (!el || !det.data) return;
    // conversas curtas abrem no início (como no design); longas e mensagens novas rolam até o fim
    const overflow = el.scrollHeight - el.clientHeight;
    if (!firstScroll.current || overflow > el.clientHeight * 0.5) el.scrollTop = el.scrollHeight;
    firstScroll.current = false;
  }, [det.data?.messages?.length]);
  const c = det.data;
  const send = async (e: any) => {
    e.preventDefault(); if (!text.trim() || !id) return;
    setSending(true);
    try { await post(`/conversations/${id}/messages`, { text: text.trim(), ...(instanceId ? { instanceId } : {}) }); setText(''); await det.reload(true); }
    catch (x: any) { toast(x.message, true); } finally { setSending(false); }
  };
  const toggleAssign = async () => {
    if (!c) return; setBusy(true);
    const take = !c.mine;
    try { await post(`/conversations/${id}/${take ? 'assume' : 'release'}`); await det.reload(true); toast(take ? (c.waiting ? 'Você puxou a conversa' : 'Você assumiu a conversa') : 'Conversa devolvida para a IA'); }
    catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  return { det, c, text, setText, send, sending, toggleAssign, busy, listRef, instanceId, setInstanceId, reload: () => det.reload(true) };
}

export function ChatScreen({ params }: { params: { id: string } }) {
  const { theme } = useSession();
  const x = useConversation(params.id);
  if (!x.c) return <div className={`rf s-Chat ${theme}`} style={{ minHeight: '100vh', paddingTop: 80 }}>{x.det.error ? <ErrorState error={x.det.error} onRetry={() => x.det.reload()} /> : <Loading />}</div>;
  const ia = !x.c.mine;
  const sale = x.c.recoveredSale;
  return ChatView({
    tema: theme, c: x.c, sale, reload: x.reload, listRef: x.listRef,
    saleLine: sale ? `${sale.product} · −${sale.items.reduce((a: number, i: any) => a + i.qty, 0)} un. no estoque` : '',
    iaAria: ia ? 'true' : 'false', swBg: ia ? 'var(--ac)' : 'var(--mu)', knob: ia ? '21px' : '3px',
    modo: x.c.mine ? 'Você está atendendo' : x.c.waiting ? 'Aguardando atendente' : x.c.aiActive ? 'IA atendendo' : `${x.c.assignedName?.split(' ')[0] ?? 'Equipe'} atendendo`, acao: x.c.mine ? 'Devolver para IA' : x.c.waiting ? 'Puxar para mim' : 'Assumir conversa',
    ph: ia ? 'Escreva para intervir…' : 'Escreva sua mensagem…', toggle: x.toggleAssign,
    transfer: <TransferMenu conv={x.c} onDone={x.reload} className="mtr-btn" />,
    text: x.text, setText: x.setText, send: x.send, sending: x.sending,
  });
}

export function WebConversasScreen({ params }: { params: { id?: string } }) {
  const { theme } = useSession();
  const { tab, setTab, q, setQ, list, who, setWho } = useConversationList();
  const x = useConversation(params.id);
  const quick = useAsync(() => get('/quick-replies'), []);
  useEffect(() => { if (!params.id && list.data?.items?.[0]) navigate(`/conversas/${list.data.items[0].id}`, true); }, [params.id, list.data]);
  const counts = list.data?.counts ?? {};
  return WebConversasView({
    tema: theme, q, onSearch: (e: any) => setQ(e.target.value),
    // seletor de listagem: Todas · uma por fila do fluxo (com a cor da fila) · status de recuperação
    lists: tabsFor(list.data?.queues).map(([k, label, cnt]) => ({
      key: k, label, count: list.data ? cnt(counts) : '',
      group: k === 'todas' ? 'Geral' : k.startsWith('q:') ? 'Filas do fluxo' : 'Status da recuperação',
      color: k === 'todas' ? 'var(--mu)' : k === 'rec' ? 'var(--or)' : k === 'vendas' ? 'var(--act)' : ((list.data?.queues ?? lastQueues).find((q: any) => `q:${q.key}` === k) as any)?.color ?? 'var(--mu)',
    })),
    listKey: tab, pickList: setTab, who: whoTabs(list, who, setWho),
    items: (list.data?.items ?? []).map((c: any) => itemVals(c, params.id)), listState: listState(list),
    c: x.c, reloadDet: () => { void x.det.reload(true); void list.reload(true); }, chatState: x.det.error ? <ErrorState error={x.det.error} onRetry={() => x.det.reload()} /> : (params.id ? <Loading /> : <Empty>Selecione uma conversa.</Empty>),
    text: x.text, onText: (e: any) => {
      const val = e.target.value;
      const qr = (quick.data?.items ?? []).find((r: any) => r.shortcut === val.trim());
      x.setText(qr ? qr.text : val);
    }, send: x.send, sending: x.sending, toggleAssign: x.toggleAssign, busy: x.busy, listRef: x.listRef, reload: x.reload, quick: quick.data?.items,
    chips: x.c?.chips ?? [], instanceId: x.instanceId, pickChip: x.setInstanceId,
  });
}
