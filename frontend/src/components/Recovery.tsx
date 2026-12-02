import React, { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';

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
          <select className="mfld" value={productId} onChange={(e: any) => pick(e.target.value)}>
            <option value="">Sem baixa de estoque</option>
            {products.map((p) => <option key={p.id} value={p.id} disabled={p.stock <= 0}>{`${p.name} · ${p.price} · ${p.stock} un.`}</option>)}
          </select>
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
          <label>Quantidade<input className="mfld" inputMode="numeric" value={qty} onChange={(e: any) => setQty(e.target.value.replace(/\D/g, ''))} disabled={!productId} /></label>
          <label>Valor (R$)<input className="mfld" inputMode="decimal" value={amount} onChange={(e: any) => setAmount(e.target.value)} placeholder="349,90" required /></label>
        </div>
        <label>Pagamento
          <select className="mfld" value={payment} onChange={(e: any) => setPayment(e.target.value)}><option>Pix</option><option>Cartão</option><option>Cartão 3x</option><option>Boleto</option><option>Dinheiro</option></select>
        </label>
        {err ? <p className="merr" role="alert">{err}</p> : null}
        <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri" disabled={busy}>{busy ? 'Salvando…' : 'Confirmar venda'}</button></div>
      </form>
    </Modal>
  );
}

/**
 * Confirmação de "Enviar para o fluxo de recuperação": a IA manda o 1º follow-up (no horário de atendimento, no ritmo
 * humano) e segue as etapas da fila de recuperação.
 */
function RecoveryFlowModal({ conv, onClose, onDone }: { conv: any; onClose: () => void; onDone: (r: any) => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    try { onDone(await post(`/conversations/${conv.id}/recovery-flow`, {})); } catch (x: any) { setErr(x.message); setBusy(false); }
  };
  const first = conv.customer?.name?.split(' ')[0] ?? 'o cliente';
  return (
    <Modal title="Enviar para o fluxo de recuperação" onClose={onClose}>
      <p style={{ margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--mu)' }}>
        {`A conversa com ${first} entra na fila "${conv.recoveryFlow?.queue}". A IA retoma o assunto com o 1º follow-up e segue as próximas etapas da fila, sempre no horário de atendimento e no ritmo de uma pessoa. Se ${first} responder, os próximos follow-ups são cancelados.`}
      </p>
      {!conv.aiActive ? <p style={{ margin: 0, fontSize: 13, lineHeight: '20px' }}>{`A conversa volta da ${conv.assignedName ?? 'equipe'} para a IA.`}</p> : null}
      {err ? <p className="merr" role="alert">{err}</p> : null}
      <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button type="button" className="mbtn pri" disabled={busy} onClick={() => void go()}>{busy ? 'Enviando…' : 'Enviar para recuperação'}</button></div>
    </Modal>
  );
}

/** Botão da ficha: envia a conversa para o fluxo de recuperação, ou mostra que ela já está nele (e a próxima etapa). */
function RecoveryFlowButton({ conv, onChanged }: { conv: any; onChanged: () => void }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false);
  const f = conv.recoveryFlow;
  if (!f || conv.recoveryStatus === 'recovered' || f.reason) return null;
  if (f.inFlow) {
    return (
      <div className="rc-flow on" role="status">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
        <span><b>{'No fluxo de recuperação'}</b>{f.next ? <em>{`Próximo: ${f.next.label} · ${f.next.when}`}</em> : null}</span>
      </div>
    );
  }
  return (
    <>
      <button type="button" className="rc-flow" onClick={() => setOpen(true)} disabled={!f.queue} title={f.queue ? `Coloca a conversa na fila "${f.queue}" agora` : 'Crie uma fila de recuperação em Filas e regras'}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
        {'Enviar para o fluxo de recuperação'}
      </button>
      {open ? <RecoveryFlowModal conv={conv} onClose={() => setOpen(false)} onDone={(r: any) => { setOpen(false); toast(`Enviada para ${r.queue}${r.next ? ` · ${r.next.label} ${r.next.when}` : ''}`); onChanged(); }} /> : null}
    </>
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
        style={{ flex: 1, minHeight: 34, padding: '4px 8px', borderRadius: 10, border: 0, cursor: on ? 'default' : 'pointer', background: bg, color, fontSize: 12, fontWeight: 800, fontFamily: 'inherit' }}>{label}</button>
    );
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="recovery-control">
      <div role="radiogroup" aria-label="Status da recuperação" title={status === 'none' ? 'Sem recuperação: marque Em recuperação para acompanhar' : undefined} style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 14, background: 'var(--line)' }}>
        {seg('in_recovery', 'Em recuperação')}
        {seg('recovered', 'Recuperado com sucesso')}
      </div>
      <button type="button" onClick={() => setOpen(true)} disabled={!conv.canMarkRecovered} title={status === 'recovered' ? 'Venda já confirmada nesta conversa' : undefined}
        style={{ height: 42, borderRadius: 12, border: 0, cursor: conv.canMarkRecovered ? 'pointer' : 'not-allowed', background: conv.canMarkRecovered ? 'var(--ac)' : 'var(--line)', color: conv.canMarkRecovered ? 'var(--onac)' : 'var(--mu)', fontSize: 13, fontWeight: 800, fontFamily: 'inherit' }}>
        {status === 'recovered' ? '✓ Venda confirmada' : 'Marcar venda recuperada feita'}
      </button>
      <RecoveryFlowButton conv={conv} onChanged={onChanged} />
      {open ? <MarkRecoveredModal conv={conv} onClose={() => setOpen(false)} onDone={(r: any) => { setOpen(false); toast(conv.recoveryStatus === 'in_recovery' || conv.everInRecovery ? `Venda recuperada confirmada · ${r?.amount ?? ''}` : `Venda confirmada · ${r?.amount ?? ''}`); onChanged(); }} /> : null}
    </div>
  );
}
