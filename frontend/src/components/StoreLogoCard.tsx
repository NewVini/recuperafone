import React, { useState } from 'react';
import { put, del } from '../lib/api';
import { useSession } from '../lib/session';

const readAsBase64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]+,/, '')); r.onerror = () => rej(new Error('Não deu para ler a imagem')); r.readAsDataURL(f); });

/** Configuração → Logo da loja: aparece no topo do painel; a marca Recuperafone fica só no rodapé do menu. */
export function StoreLogoCard() {
  const { me, reloadMe, toast } = useSession();
  const [busy, setBusy] = useState(false);
  const owner = me?.user?.role === 'owner';
  const url = me?.tenant?.logoUrl as string | null;
  const pick = async (e: any) => {
    const f: File | undefined = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) { toast('Use uma imagem PNG, JPG ou WEBP', true); return; }
    if (f.size > 1_000_000) { toast('A logo precisa ter até 1 MB', true); return; }
    setBusy(true);
    try { await put('/settings/logo', { mime: f.type, dataBase64: await readAsBase64(f) }); await reloadMe(); toast('Logo atualizada'); }
    catch (er: any) { toast(er.message, true); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await del('/settings/logo'); await reloadMe(); toast('Logo removida'); } catch (er: any) { toast(er.message, true); } finally { setBusy(false); }
  };
  return (
    <section className="g slc" data-testid="store-logo" aria-labelledby="slc-t">
      <div className="slc-prev" aria-hidden={!url}>{url ? <img src={url} alt={`Logo de ${me?.tenant?.name ?? 'sua loja'}`} /> : <span>{'Sem logo'}</span>}</div>
      <div className="slc-tx">
        <h2 id="slc-t">Logo da loja</h2>
        <p>{'Aparece no topo do painel para toda a equipe. PNG, JPG ou WEBP de até 1 MB; fundo transparente fica melhor nos dois temas.'}</p>
        {owner ? (
          <span className="slc-acts">
            <label className="rf-btn pri slc-up">{busy ? 'Enviando…' : url ? 'Trocar logo' : 'Enviar logo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void pick(e)} disabled={busy} style={{ display: 'none' }} /></label>
            {url ? <button type="button" className="rf-btn" onClick={() => void remove()} disabled={busy}>Remover</button> : null}
          </span>
        ) : <p className="cv-mu">{'Só a dona da loja troca a logo.'}</p>}
      </div>
    </section>
  );
}
