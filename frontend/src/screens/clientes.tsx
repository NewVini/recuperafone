import React, { useEffect, useRef, useState } from 'react';
import { get, post, patch, put } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync, useDebounced } from '../lib/hooks';
import { Loading, ErrorState, Empty } from '../components/States';
import { Modal } from '../components/Modal';
import { LoadMore } from '../components/LoadMore';
import { ClientesView } from '../views/Clientes';
import { WebClientesView } from '../views/WebClientes';
import { ClienteView } from '../views/Cliente';
import { WebClienteView } from '../views/WebCliente';

const SEG: Record<string, [string, string]> = { rec: ['var(--acs)', 'var(--act)'], comp: ['var(--bls)', 'var(--bl)'], emrec: ['var(--ors)', 'var(--or)'], sem: ['var(--line)', 'var(--mu)'] };
const SEGS: [string, string][] = [['todos', 'Todos'], ['rec', 'Recuperados'], ['comp', 'Compraram'], ['sem', 'Ainda não compraram']];

function csvDownload(name: string, rows: any[][]) {
  const blob = new Blob(['﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function useCustomers(pageSize: number, append: boolean) {
  const [seg, setSeg] = useState('todos'); const [q, setQ] = useState(''); const dq = useDebounced(q, 250);
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [extra, setExtra] = useState<any[]>([]);
  const cur = cursors[cursors.length - 1];
  const list = useAsync(() => get(`/customers?limit=${pageSize}${seg !== 'todos' ? `&segment=${seg}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}${cur && !append ? `&cursor=${cur}` : ''}`), [seg, dq, cur, pageSize]);
  useEffect(() => { setCursors([null]); setExtra([]); }, [seg, dq]);
  useEventReload((e: any) => ['SaleRecovered', 'MessageReceived', 'ConversationsSynced', 'CustomerAvatarUpdated'].includes(e.type), () => { void list.reload(true); });
  const loadMore = async () => {
    const next = extra.length ? (extra as any).next : list.data?.nextCursor;
    if (!next) return;
    const r = await get(`/customers?limit=${pageSize}&cursor=${next}${seg !== 'todos' ? `&segment=${seg}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`);
    const arr: any = [...extra, ...r.items]; arr.next = r.nextCursor; setExtra(arr);
  };
  return { seg, setSeg, q, setQ, list, cursors, setCursors, extra, loadMore };
}


function exportAll() {
  get('/customers?limit=100').then((r) => csvDownload('clientes.csv', [['Nome', 'Telefone', 'Situação', 'Pedidos', 'Total gasto', 'Última conversa'], ...r.items.map((c: any) => [c.name, c.phone, c.segmentLabel, c.orders, c.total, c.last])]));
}

export function ClientesScreen() {
  const { theme } = useSession();
  const x = useCustomers(6, true);
  const items = [...(x.list.data?.items ?? []), ...x.extra];
  const more = x.extra.length ? (x.extra as any).next : x.list.data?.nextCursor;
  const stateEl = x.list.error && !x.list.data ? <ErrorState error={x.list.error} onRetry={() => x.list.reload()} /> : !x.list.data ? <Loading /> : !items.length ? <Empty>Nenhum cliente encontrado.</Empty>
    : more ? <LoadMore key={String(more)} onLoad={x.loadMore} /> : null;
  return ClientesView({
    tema: theme, total: x.list.data?.totalLabel ?? '', q: x.q, onSearch: (e: any) => x.setQ(e.target.value), exportCsv: exportAll, stateEl,
    segs: SEGS.map(([k, label]) => { const on = x.seg === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setSeg(k) }; }),
    items: items.map((c: any) => ({ ...c, ini: c.initials, last: c.lastWithTopic, tag: c.segmentLabel, tBg: SEG[c.segment][0], tFg: SEG[c.segment][1], avBg: SEG[c.segment][0], avFg: SEG[c.segment][1], total: c.totalShort, orders: c.ordersLabel })),
  });
}

export function WebClientesScreen() {
  const { theme, toast } = useSession();
  const x = useCustomers(8, false);
  const rows = x.list.data?.items ?? [];
  return WebClientesView({
    tema: theme, mineOnly: !!x.list.data?.mineOnly, q: x.q, onSearch: (e: any) => x.setQ(e.target.value), count: rows.length, totalLabel: x.list.data?.totalLabel ?? '0',
    stats: x.list.data?.stats ?? { customers: '—', newThisMonth: '—', recoveredThisMonth: '—', repurchase: '—' },
    exportCsv: exportAll, importContacts: () => toast('Os clientes entram sozinhos quando falam com o seu WhatsApp. Importação de contatos chega em breve.'),
    segs: SEGS.map(([k, label]) => { const on = x.seg === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'transparent', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setSeg(k) }; }),
    rows: rows.map((c: any) => ({ ...c, ini: c.initials, tel: c.phoneLocal, first: c.firstSeen, last: c.last, tag: c.segmentLabel, bg: SEG[c.segment][0], fg: SEG[c.segment][1], orders: String(c.orders), total: c.total, conv: c.openConversationId })),
    hasPrev: x.cursors.length > 1, hasNext: !!x.list.data?.nextCursor,
    prev: () => x.setCursors(x.cursors.slice(0, -1)), next: () => x.list.data?.nextCursor && x.setCursors([...x.cursors, x.list.data.nextCursor]),
  });
}

function EditCustomer({ c, onClose, onSaved }: { c: any; onClose: () => void; onSaved: () => void }) {
  const { me } = useSession();
  const [f, setF] = useState({ name: c.name, email: c.email ?? '', city: c.city ?? '', tags: (c.tags ?? []).join(', ') });
  const [blasts, setBlasts] = useState(!c.optOutAt);
  // voltar a mandar para quem pediu para sair é só com a dona (consentimento do cliente)
  const canTurnOn = me?.user?.role === 'owner' || !c.optOutAt;
  const [err, setErr] = useState('');
  const save = async (e: any) => {
    e.preventDefault();
    try {
      await patch(`/customers/${c.id}`, { name: f.name, email: f.email || null, city: f.city || null, tags: f.tags.split(',').map((t: string) => t.trim()).filter(Boolean) });
      if (blasts !== !c.optOutAt) await put(`/customers/${c.id}/opt-out`, { out: !blasts });
      onSaved();
    }
    catch (x: any) { setErr(x.message); }
  };
  const fld = (k: keyof typeof f, label: string) => <label>{label}<input className="mfld" value={f[k]} onChange={(e: any) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <Modal title="Editar cliente" onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {fld('name', 'Nome')}{fld('email', 'E-mail')}{fld('city', 'Cidade')}{fld('tags', 'Etiquetas (separadas por vírgula)')}
        <label className="cu-optin">
          <button type="button" role="switch" aria-checked={blasts} aria-label="Recebe disparos" className={`cu-sw${blasts ? ' on' : ''}`} disabled={!blasts && !canTurnOn} onClick={() => setBlasts(!blasts)}><i /></button>
          <span><b>Recebe disparos</b><small>{c.optOutAt ? 'Pediu para não receber (respondeu SAIR ou a loja tirou da lista).' : 'Mensagens que a loja manda pela tela Disparos.'}</small></span>
        </label>
        {err ? <p className="merr">{err}</p> : null}
        <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri">Salvar</button></div>
      </form>
    </Modal>
  );
}

function useCustomer(id: string) {
  const { toast } = useSession();
  const q = useAsync(() => get(`/customers/${id}`), [id]);
  useEventReload((e: any) => ['SaleRecovered', 'ConversationStatusChanged', 'MessageReceived'].includes(e.type) || (e.type === 'CustomerAvatarUpdated' && e.data?.customerId === id), () => { void q.reload(true); });
  const [editing, setEditing] = useState(false); const [note, setNote] = useState('');
  const c = q.data;
  const seg = c ? SEG[c.segment] : SEG.sem;
  const segLabel = c ? ({ rec: 'Recuperada', comp: 'Comprou', emrec: 'Em recuperação', sem: 'Sem compra' } as any)[c.segment] : '';
  const saveNote = async () => { try { await post(`/customers/${id}/notes`, { text: note }); setNote(''); toast('Nota salva'); void q.reload(true); } catch (x: any) { toast(x.message, true); } };
  const modal = editing && c ? <EditCustomer c={c} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); void q.reload(true); }} /> : null;
  return { q, c, seg, segLabel, editing, setEditing, note, setNote, saveNote, modal };
}

export function ClienteScreen({ params }: { params: { id: string } }) {
  const { theme } = useSession();
  const x = useCustomer(params.id);
  const conv = useAsync(() => (x.c?.openConversationId ? get(`/conversations/${x.c.openConversationId}`) : Promise.resolve(null)), [x.c?.openConversationId]);
  if (!x.c) return <div className={`rf s-Cliente ${theme}`} style={{ minHeight: '100vh', paddingTop: 80 }}>{x.q.error ? <ErrorState error={x.q.error} onRetry={() => x.q.reload()} /> : <Loading />}</div>;
  return <>{ClienteView({
    tema: theme, c: x.c, segBg: x.c.segment === 'rec' ? 'var(--ac)' : x.seg[0], segFg: x.c.segment === 'rec' ? 'var(--onac)' : x.seg[1], segLabel: x.segLabel,
    back: x.c.openConversationId ? `#/conversas/${x.c.openConversationId}` : '#/clientes', edit: () => x.setEditing(true),
    conv: conv.data, reload: () => { void conv.reload(true); void x.q.reload(true); },
  })}{x.modal}</>;
}

export function WebClienteScreen({ params }: { params: { id: string } }) {
  const { theme } = useSession();
  const x = useCustomer(params.id);
  if (!x.c) return <div className={`rf s-Web-Cliente ${theme}`} style={{ minHeight: '100vh', paddingTop: 80 }}>{x.q.error ? <ErrorState error={x.q.error} onRetry={() => x.q.reload()} /> : <Loading />}</div>;
  const JB: Record<string, string> = { novos: 'var(--bls)', rec: 'var(--ors)', emrec: 'var(--ors)', recovered: 'var(--ac)', antigos: 'var(--line)', vip: 'var(--acs)' };
  const JF: Record<string, string> = { novos: 'var(--bl)', rec: 'var(--or)', emrec: 'var(--or)', vip: 'var(--act)' };
  return <>{WebClienteView({
    tema: theme, c: x.c, segBg: x.c.segment === 'rec' ? 'var(--ac)' : x.seg[0], segFg: x.c.segment === 'rec' ? 'var(--onac)' : x.seg[1], segLabel: x.segLabel,
    jbg: (k: string) => JB[k] ?? 'var(--line)', jfg: (k: string) => JF[k], edit: () => x.setEditing(true), note: x.note, setNote: x.setNote, saveNote: x.saveNote,
  })}{x.modal}</>;
}
