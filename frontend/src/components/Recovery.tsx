import React, { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';
import { Select } from './ui/Select';

/**
 * Status de recuperação (dois estados visíveis: "Em recuperação" e "Recuperado com sucesso") e o botão
 * "Marcar venda recuperada feita", que abre o modal com valor e produto e chama POST /mark-recovered.
 */
export function MarkRecoveredModal({ conv, onClose, onDone }: { conv: any; onClose: () => void; onDone: (r: any) => void }) {
  const [products, setProducts] = useState<any[]>([]);
  const [productId, setProductId] = useState<string>(conv.product?.id ?? '');
  const [qty, setQty] = useState('1');
  const [amount, setAmount] = useState(conv.product ? conv.product.price.replace('R$ ', '') : '');
  const [payment, setPayment] = useState('Pix');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { get('/products?limit=200').then((r) => setProducts(r.items)).catch(() => {}); }, []);
  const pick = (id: string) => {
    setProductId(id);
    const p = products.find((x) => x.id === id);
    if (p) setAmount(((p.priceCents * Math.max(1, Number(qty) || 1)) / 100).toFixed(2).replace('.', ','));
  };
  const submit = async (e: any) => {
    e.preventDefault(); setErr('');
    const cents = Math.round(Number(amount.replace(/\./g, '').replace(',', '.')) * 100);
    if (!Number.isFinite(cents) || cents <= 0) { setErr('Informe o valor da venda.'); return; }
    const q = Number(qty);
    if (productId && (!Number.isInteger(q) || q <= 0)) { setErr('Quantidade inválida.'); return; }
    setBusy(true);
    try {
      const r = await post(`/conversations/${conv.id}/mark-recovered`, { amountCents: cents, paymentMethod: payment, ...(productId ? { items: [{ productId, qty: q }] } : {}) });
      onDone(r);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Marcar venda recuperada" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--mu)', lineHeight: '19px' }}>{conv.customer?.name ?? 'Cliente'} · a venda entra no relatório, o estoque baixa e a conversa vira “Recuperado com sucesso”.</p>
        <label>Produto
          <Select className="mfld" value={productId} onChange={(e: any) => pick(e.target.value)}>
            <option value="">Sem baixa de estoque</option>
            {products.map((p) => <option key={p.id} value={p.id} disabled={p.stock <= 0}>{`${p.name} · ${p.price} · ${p.stock} un.`}</option>)}
          </Select>
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
          <label>Quantidade<input className="mfld" inputMode="numeric" value={qty} onChange={(e: any) => setQty(e.target.value.replace(/\D/g, ''))} disabled={!productId} /></label>
          <label>Valor (R$)<input className="mfld" inputMode="decimal" value={amount} onChange={(e: any) => setAmount(e.target.value)} placeholder="349,90" required /></label>
        </div>
        <label>Pagamento
          <Select className="mfld" value={payment} onChange={(e: any) => setPayment(e.target.value)}><option>Pix</option><option>Cartão</option><option>Cartão 3x</option><option>Boleto</option><option>Dinheiro</option></Select>
        </label>
        {err ? <p className="merr" role="alert">{err}</p> : null}
        <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri" disabled={busy}>{busy ? 'Salvando…' : 'Confirmar venda'}</button></div>
      </form>
    </Modal>
  );
}

/** Controle de status + botão, usado no painel direito da conversa (web) e no chat/ficha (mobile). */
export function RecoveryControl({ conv, onChanged, compact = false }: { conv: any; onChanged: () => void; compact?: boolean }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false);
  const status = conv.recoveryStatus;
  const startRecovery = async () => {
    if (status !== 'none') return;
    try { await post(`/conversations/${conv.id}/status`, { status: 'in_recovery' }); toast('Conversa marcada como Em recuperação'); onChanged(); }
    catch (x: any) { toast(x.message, true); }
  };
  const seg = (key: 'in_recovery' | 'recovered', label: string) => {
    const on = status === key;
    const color = key === 'recovered' ? (on ? 'var(--onac)' : 'var(--mu)') : (on ? 'var(--or)' : 'var(--mu)');
    const bg = on ? (key === 'recovered' ? 'var(--ac)' : 'var(--ors)') : 'transparent';
    return (
      <button type="button" role="radio" aria-checked={on ? 'true' : 'false'} disabled={on || (key === 'in_recovery' ? status !== 'none' : !conv.canMarkRecovered)}
        onClick={() => (key === 'in_recovery' ? startRecovery() : setOpen(true))}
        style={{ flex: 1, minHeight: 34, padding: 'var(--s1) var(--s2)', borderRadius: 10, border: 0, cursor: on ? 'default' : 'pointer', background: bg, color, fontSize: 12, fontWeight: "var(--w3)", fontFamily: 'inherit' }}>{label}</button>
    );
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="recovery-control">
      <div role="radiogroup" aria-label="Status da recuperação" title={status === 'none' ? 'Sem recuperação: marque Em recuperação para acompanhar' : undefined} style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 14, background: 'var(--line)' }}>
        {seg('in_recovery', 'Em recuperação')}
        {seg('recovered', 'Recuperado com sucesso')}
      </div>
      <button type="button" onClick={() => setOpen(true)} disabled={!conv.canMarkRecovered} title={status === 'recovered' ? 'Venda já confirmada nesta conversa' : undefined}
        style={{ height: 42, borderRadius: 12, border: 0, cursor: conv.canMarkRecovered ? 'pointer' : 'not-allowed', background: conv.canMarkRecovered ? 'var(--ac)' : 'var(--line)', color: conv.canMarkRecovered ? 'var(--onac)' : 'var(--mu)', fontSize: 13, fontWeight: "var(--w3)", fontFamily: 'inherit' }}>
        {status === 'recovered' ? '✓ Venda confirmada' : 'Marcar venda recuperada feita'}
      </button>
      {open ? <MarkRecoveredModal conv={conv} onClose={() => setOpen(false)} onDone={(r: any) => { setOpen(false); toast(conv.recoveryStatus === 'in_recovery' || conv.everInRecovery ? `Venda recuperada confirmada · ${r?.amount ?? ''}` : `Venda confirmada · ${r?.amount ?? ''}`); onChanged(); }} /> : null}
    </div>
  );
}
