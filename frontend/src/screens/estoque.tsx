import React, { useEffect, useRef, useState } from 'react';
import { get, post, api } from '../lib/api';
import { useSession, useEventReload } from '../lib/session';
import { useAsync, useDebounced } from '../lib/hooks';
import { Loading, ErrorState, Empty } from '../components/States';
import { ProductSheet } from '../components/ProductSheet';
import { LoadMore } from '../components/LoadMore';
import { EstoqueView } from '../views/Estoque';
import { WebEstoqueView } from '../views/WebEstoque';

const ST: Record<string, [string, string, string, string]> = { out: ['Esgotado', 'var(--rd)', 'var(--rds)', 'var(--rd)'], low: ['Em baixa', 'var(--or)', 'var(--ors)', 'var(--or)'], ok: ['Ok', 'var(--ac)', 'var(--acs)', 'var(--act)'] };

function useEstoque(pageSize: number, append: boolean) {
  const { toast } = useSession();
  const [f, setFilter] = useState('todos'); const [q, setQ] = useState(''); const dq = useDebounced(q, 250);
  const qs = `${f !== 'todos' ? `&state=${f}` : ''}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`;
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [extra, setExtra] = useState<any>({ items: [], next: null });
  const cur = cursors[cursors.length - 1];
  const list = useAsync(() => get(`/products?limit=${pageSize}${qs}${cur && !append ? `&cursor=${cur}` : ''}`), [qs, cur, pageSize]);
  useEffect(() => { setCursors([null]); setExtra({ items: [], next: null }); }, [qs]);
  const loadMore = async () => {
    const next = extra.items.length ? extra.next : list.data?.nextCursor; if (!next) return;
    const r = await get(`/products?limit=${pageSize}${qs}&cursor=${next}`);
    setExtra({ items: [...extra.items, ...r.items], next: r.nextCursor });
  };
  const items = [...(list.data?.items ?? []), ...extra.items];
  const more = extra.items.length ? extra.next : list.data?.nextCursor;
  const mv = useAsync(() => get('/inventory/movements?limit=4'), []);
  const rep = useAsync(() => get('/reports/summary?period=7d'), []);
  const [modal, setModal] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const reload = () => { setExtra({ items: [], next: null }); void list.reload(true); void mv.reload(true); };
  useEventReload((e: any) => ['StockChanged', 'SaleRecovered'].includes(e.type), () => { reload(); });
  const onFile = async (e: any) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast('Arquivo maior que 10 MB', true); return; }
    try { const r = await api('/inventory/import', { method: 'POST', rawBody: await file.text(), headers: { 'content-type': 'text/csv' } }); toast(`Importados: ${r.created} novos, ${r.updated} atualizados${r.errors.length ? `, ${r.errors.length} linhas com erro` : ''}`); reload(); }
    catch (x: any) { toast(x.message, true); }
  };
  const el = <>
    <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFile} style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
    {modal ? <ProductSheet key={modal.p?.id ?? 'novo'} product={modal.kind === 'new' ? null : modal.p} onClose={() => setModal(null)} onSaved={(msg, bad) => { setModal(null); toast(msg, bad); reload(); }} /> : null}
  </>;
  const stateEl = list.error && !list.data ? <ErrorState error={list.error} onRetry={() => list.reload()} /> : !list.data ? <Loading /> : !list.data.items.length ? <Empty>Nenhum produto aqui.</Empty>
    : append && more ? <LoadMore key={String(more)} onLoad={loadMore} /> : null;
  const start = (cursors.length - 1) * pageSize;
  const btn = { height: 32, padding: '0 var(--s3)', borderRadius: 10, border: '1px solid var(--gb)', background: 'var(--glass2)', color: 'var(--tx)', fontWeight: "var(--w3)", fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' };
  const pager = !append && list.data && (cursors.length > 1 || list.data.nextCursor)
    ? <nav aria-label="Páginas do estoque" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--s3) var(--s3) var(--s1)', fontSize: 12, color: 'var(--mu)', fontWeight: "var(--w2)" }}>
        <span>{`${start + 1}–${start + list.data.items.length} de ${list.data.summary.variantsLabel} variações`}</span>
        <span style={{ display: 'flex', gap: 6 }}>
          <button style={btn} disabled={cursors.length <= 1} onClick={() => setCursors(cursors.slice(0, -1))}>Anterior</button>
          <button style={btn} disabled={!list.data.nextCursor} onClick={() => list.data?.nextCursor && setCursors([...cursors, list.data.nextCursor])}>Próxima</button>
        </span>
      </nav> : null;
  return {
    f, setFilter, q, setQ, list, el, stateEl, items, pager,
    common: {
      q, onSearch: (e: any) => setQ(e.target.value), sum: list.data?.summary ?? { totalLabel: '—', variantsLabel: '—', low: '—', out: '—', unitsLabel: '—' }, aiOut: rep.data?.vendas ?? '—',
      importCsv: () => fileRef.current?.click(), newProduct: () => setModal({ kind: 'new' }), adjust: (p: any) => setModal({ kind: 'adjust', p: p.raw ?? p }),
      movements: mv.data?.items ?? [], lastSale: (mv.data?.items ?? []).find((m: any) => m.reason === 'sale') ?? null, demand: list.data?.demand ?? null,
      notifyDemand: () => toast('Clientes que pediram este produto ficam marcados na conversa; avise-os quando o estoque voltar.'),
    },
  };
}

export function EstoqueScreen() {
  const { theme } = useSession(); const x = useEstoque(7, true);
  return <>{EstoqueView({
    tema: theme, ...x.common, stateEl: x.stateEl, overlay: x.el,
    filters: [['todos', 'Todos'], ['low', 'Em baixa'], ['out', 'Esgotados']].map(([k, label]) => { const on = x.f === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setFilter(k) }; }),
    items: x.items.map((p: any) => ({ raw: p, id: p.id, image: p.image, name: p.name, sku: p.sku, price: p.price, qty: p.stock, w: `${p.fill}%`, state: ST[p.state][0], color: ST[p.state][1], tc: ST[p.state][3] })),
  })}</>;
}

export function WebEstoqueScreen() {
  const { theme } = useSession(); const x = useEstoque(7, false);
  return <>{WebEstoqueView({
    tema: theme, ...x.common, pager: x.pager, overlay: x.el,
    filters: [['todos', 'Todos'], ['low', 'Em baixa'], ['out', 'Esgotados']].map(([k, label]) => { const on = x.f === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'transparent', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => x.setFilter(k) }; }),
    rows: (x.list.data?.items ?? []).map((p: any) => ({ raw: p, image: p.image, name: p.name, sku: p.sku, price: p.price, qty: p.stock, w: `${p.fill}%`, color: ST[p.state][1], st: ST[p.state][0], sbg: ST[p.state][2], sfg: ST[p.state][3], out: p.sold30d })),
  })}</>;
}
