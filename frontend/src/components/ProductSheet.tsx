import React, { useEffect, useRef, useState } from 'react';
import { post, patch, del } from '../lib/api';
import { useSession } from '../lib/session';

/**
 * Painel lateral de produto (novo ou edição): foto, nome, SKU, preço e quantidade.
 * A foto é reduzida no navegador (até 1280 px, JPG) para caber no limite de 1 MB do servidor e carregar rápido no
 * WhatsApp; a IA envia essa foto quando o cliente pede para ver o produto.
 */
const MAX_BYTES = 950_000;

async function toJpeg(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Use uma foto em JPG, PNG ou WEBP.');
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('Não deu para abrir esta imagem. Tente outra foto.'); }
  for (const side of [1280, 1024, 800]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)); const h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h);
    for (const q of [0.86, 0.75, 0.62]) {
      const url = c.toDataURL('image/jpeg', q);
      if ((url.length - url.indexOf(',') - 1) * 0.75 <= MAX_BYTES) return url;
    }
  }
  throw new Error('A imagem ficou grande demais mesmo reduzida. Tente outra foto.');
}

const toCents = (v: string) => Math.round(Number(String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100);
const fromCents = (c: number) => (c / 100).toFixed(2).replace('.', ',');

const PhotoIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" />
  </svg>
);

type Photo = { kind: 'keep' | 'new' | 'removed'; url: string | null };

export function ProductSheet({ product, onClose, onSaved }: { product: any | null; onClose: () => void; onSaved: (msg: string, bad?: boolean) => void }) {
  const { me } = useSession();
  const isNew = !product;
  const canEdit = me?.user?.role === 'owner';
  const [name, setName] = useState(product?.name ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [price, setPrice] = useState(product ? fromCents(product.priceCents) : '');
  const [stock, setStock] = useState(String(product?.stock ?? 0));
  const [photo, setPhoto] = useState<Photo>({ kind: 'keep', url: product?.image ?? null });
  const [applyAll, setApplyAll] = useState(true);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false); const [reading, setReading] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const others: string[] = product?.photoGroup?.otherSizes ?? [];
  const sizesText = others.length > 1 ? `${others.slice(0, -1).join(', ')} e ${others[others.length - 1]}` : others[0] ?? '';

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, []);

  const takeFile = async (file?: File | null) => {
    if (!file || !canEdit) return;
    setReading(true); setErr('');
    try { setPhoto({ kind: 'new', url: await toJpeg(file) }); }
    catch (x: any) { setErr(x.message); }
    finally { setReading(false); }
  };
  const pick = () => { if (canEdit) fileRef.current?.click(); };
  const onPaste = (e: any) => { const f = [...(e.clipboardData?.files ?? [])].find((x: File) => x.type.startsWith('image/')); if (f) { e.preventDefault(); void takeFile(f); } };

  const save = async (e: any) => {
    e.preventDefault(); setErr('');
    const cents = toCents(price); const qty = Number(stock);
    if (!name.trim() || !sku.trim()) { setErr('Preencha o nome e o SKU.'); return; }
    if (!price.trim() || !Number.isFinite(cents) || cents < 0) { setErr('Preço inválido. Use, por exemplo, 349,90.'); return; }
    if (!Number.isInteger(qty) || qty < 0) { setErr('A quantidade não pode ser negativa.'); return; }
    setBusy(true);
    let id = product?.id;
    try {
      if (isNew) {
        id = (await post('/products', { name: name.trim(), sku: sku.trim(), priceCents: cents, stock: qty })).id;
      } else {
        const changes: any = {};
        if (canEdit && name.trim() !== product.name) changes.name = name.trim();
        if (canEdit && sku.trim() !== product.sku) changes.sku = sku.trim();
        if (canEdit && cents !== product.priceCents) changes.priceCents = cents;
        if (Object.keys(changes).length) await patch(`/products/${id}`, changes);
        if (qty !== product.stock) await post(`/products/${id}/adjust`, { delta: qty - product.stock });
      }
    } catch (x: any) { setErr(x.message); setBusy(false); return; }
    const done = isNew ? 'Produto cadastrado' : 'Produto salvo';
    try {
      if (photo.kind === 'new' && photo.url) await post(`/products/${id}/image`, { mime: 'image/jpeg', dataBase64: photo.url, applyToSizes: applyAll && others.length > 0 });
      if (photo.kind === 'removed' && product?.image) await del(`/products/${id}/image`);
      onSaved(done);
    } catch (x: any) {
      // o produto já foi salvo; só a foto falhou: fecha avisando (sem duplicar o cadastro)
      onSaved(`${done}, mas a foto não foi salva: ${x.message}`, true);
    } finally { setBusy(false); }
  };

  return (
    <div className="sp-sheet-wrap">
      <div className="sp-sheet-bg" onClick={onClose} />
      <aside className="sp-sheet" role="dialog" aria-modal="true" aria-labelledby="pe-title" onPaste={onPaste}>
        <header className="sp-sheet-head">
          <div>
            <span className="sp-eyebrow">{isNew ? 'Estoque' : 'Produto'}</span>
            <h2 id="pe-title">{isNew ? 'Novo produto' : product.name}</h2>
            <p>{isNew ? 'Cada variação (cor, numeração, capacidade) é um produto com SKU próprio.' : `SKU ${product.sku} · ${product.stock} em estoque`}</p>
          </div>
          <button ref={closeRef} type="button" className="sp-x" aria-label="Fechar" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <form id="pe-form" className="sp-sheet-body" onSubmit={save} noValidate>
          <section className="pe-photo" aria-label="Foto do produto">
            <div className="pe-lbl"><b>Foto</b><span>A IA envia esta foto quando o cliente pede para ver o produto.</span></div>
            <div
              className={`pe-drop${drag ? ' on' : ''}${photo.url ? ' has' : ''}${canEdit ? '' : ' ro'}`}
              role={canEdit ? 'button' : undefined} tabIndex={canEdit ? 0 : -1}
              aria-label={canEdit ? (photo.url ? 'Trocar foto' : 'Escolher foto') : undefined}
              onClick={pick}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}
              onDragOver={(e) => { if (!canEdit) return; e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { if (!canEdit) return; e.preventDefault(); setDrag(false); void takeFile(e.dataTransfer.files?.[0]); }}
            >
              {photo.url ? <img src={photo.url} alt={`Foto de ${name || 'produto'}`} /> : (
                <div className="pe-empty">
                  <PhotoIcon />
                  <b>{reading ? 'Preparando a foto…' : canEdit ? 'Arraste uma foto aqui' : 'Sem foto'}</b>
                  {canEdit ? <span>ou clique para escolher · JPG, PNG ou WEBP</span> : null}
                </div>
              )}
              {photo.url && reading ? <div className="pe-busy">Preparando a foto…</div> : null}
            </div>
            {canEdit && photo.url ? (
              <div className="pe-photo-actions">
                <button type="button" className="sp-btn sm" onClick={pick}>Trocar foto</button>
                <button type="button" className="sp-link" onClick={() => setPhoto({ kind: 'removed', url: null })}>Remover foto</button>
                {photo.kind === 'new' ? <span className="pe-tag">nova</span> : null}
              </div>
            ) : null}
            {canEdit && photo.kind === 'new' && others.length ? (
              <label className="pe-check">
                <input type="checkbox" checked={applyAll} onChange={(e) => setApplyAll(e.target.checked)} />
                <span>Usar a mesma foto {others.length === 1 ? 'na numeração' : 'nas numerações'} <b>{sizesText}</b> de {product.photoGroup.label}</span>
              </label>
            ) : null}
            {!canEdit ? <p className="pe-note">Só a dona da loja altera foto, nome e preço. Você pode ajustar a quantidade.</p> : null}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void takeFile(e.target.files?.[0]); e.target.value = ''; }} />
          </section>

          <div className="sp-fields">
            <label className="sp-field"><span>Nome <em>(com cor e numeração)</em></span>
              <input value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} maxLength={120} placeholder="Ex.: Runner Pro preto 38" autoComplete="off" /></label>
            <div className="pe-grid">
              <label className="sp-field"><span>SKU</span>
                <input className="mono" value={sku} onChange={(e) => setSku(e.target.value.toUpperCase())} disabled={!canEdit} maxLength={40} placeholder="RP-38-PT" autoComplete="off" /></label>
              <label className="sp-field"><span>Preço (R$)</span>
                <input value={price} onChange={(e) => setPrice(e.target.value)} disabled={!canEdit} inputMode="decimal" placeholder="349,90" autoComplete="off" /></label>
            </div>
            <label className="sp-field"><span>Quantidade em estoque</span>
              <input value={stock} onChange={(e) => setStock(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" autoComplete="off" />
              {!isNew ? <em>Atual: {product.stock} un. Toda alteração gera uma movimentação no histórico.</em> : null}</label>
          </div>
          {err ? <p className="pe-err" role="alert">{err}</p> : null}
        </form>

        <footer className="sp-sheet-foot">
          <div className="pe-actions">
            <button type="button" className="sp-btn" onClick={onClose}>Cancelar</button>
            <button type="submit" form="pe-form" className="sp-btn pri" disabled={busy || reading}>{busy ? 'Salvando…' : isNew ? 'Cadastrar produto' : 'Salvar'}</button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
