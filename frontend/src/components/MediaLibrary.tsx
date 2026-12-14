import React, { useEffect, useState } from 'react';
import { get, post, patch, del } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';

const ACCEPT = 'video/mp4,video/3gpp,video/quicktime,video/webm,image/jpeg,image/png,image/webp,application/pdf';
const mb = (n: number) => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`);
const readAsBase64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]+,/, '')); r.onerror = () => rej(new Error('Não deu para ler o arquivo')); r.readAsDataURL(f); });

function Preview({ it }: { it: any }) {
  if (it.kind === 'video') return <video className="ml-pv" src={it.url} preload="metadata" controls aria-label={`Vídeo ${it.name}`} />;
  if (it.kind === 'image') return <img className="ml-pv" src={it.url} alt={it.name} loading="lazy" />;
  return (
    <a className="ml-pv ml-doc" href={it.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${it.name}`}>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
      PDF
    </a>
  );
}

/** Resumo da galeria dentro de IA → Contexto: quantas mídias e o atalho para a tela da galeria. */
export function MediaLibraryPanel({ owner }: { owner: boolean }) {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => { void get('/media-library').then((r: any) => setN(r.items.length)).catch(() => setN(null)); }, []);
  return (
    <section className="ml" data-testid="media-library-link" aria-labelledby="ml-t">
      <div className="ml-head">
        <span>
          <b id="ml-t">Galeria de mídia</b>
          <span className="hint">{`${n == null ? '' : n === 1 ? '1 mídia. ' : `${n} mídias. `}Vídeos, fotos e PDFs com descrição: a IA envia quando combina com a conversa, e no fluxograma você escolhe a mídia de cada etapa.`}</span>
        </span>
        <a className="rf-btn" href="#/galeria">{owner ? 'Abrir a galeria' : 'Ver a galeria'}</a>
      </div>
    </section>
  );
}

/**
 * Tela Galeria de mídia: enviar (clicar ou arrastar), dar nome e descrição, ver, editar e remover. Cada mídia salva
 * aparece para escolher na etapa "Enviar mídia da galeria" do fluxograma; a IA envia as que estiverem liberadas.
 */
export function MediaGallery({ owner }: { owner: boolean }) {
  const { toast } = useSession();
  const [data, setData] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ name: '', description: '', aiEnabled: true });
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const [drag, setDrag] = useState(false);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const load = async () => { try { setData(await get('/media-library')); } catch (e: any) { toast(e.message, true); } };
  useEffect(() => { void load(); }, []);

  const accept = (f: File | undefined) => {
    if (!f) return;
    const k = f.type.startsWith('video/') ? 'video' : f.type.startsWith('image/') ? 'image' : 'document';
    const max = data?.limits?.[k] ?? 16_000_000;
    if (!(data?.mimes ?? []).includes(f.type)) { toast('Formato não suportado (use MP4, JPG, PNG, WEBP ou PDF)', true); return; }
    if (f.size > max) { toast(`Arquivo de ${mb(f.size)}: o limite é ${mb(max)} (WhatsApp)`, true); return; }
    setFile(f); setForm({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 80), description: '', aiEnabled: true });
  };
  const pick = (e: any) => { const f: File | undefined = e.target.files?.[0]; e.target.value = ''; accept(f); };
  const upload = async () => {
    if (!file) return;
    setBusy(true);
    try {
      await post('/media-library', { name: form.name, description: form.description, aiEnabled: form.aiEnabled, mime: file.type, dataBase64: await readAsBase64(file) });
      toast('Mídia salva na galeria'); setFile(null); await load();
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    try { await patch(`/media-library/${edit.id}`, { name: edit.name, description: edit.description, aiEnabled: edit.aiEnabled }); toast('Mídia atualizada'); setEdit(null); await load(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const remove = async (it: any) => {
    const warn = it.usedIn?.length ? ` Ela está no fluxograma (${it.usedIn.join('; ')}) e essas etapas deixam de enviar.` : '';
    if (!confirm(`Remover "${it.name}" da galeria?${warn}`)) return;
    try { await del(`/media-library/${it.id}`); toast('Mídia removida'); await load(); } catch (e: any) { toast(e.message, true); }
  };

  const items: any[] = (data?.items ?? []).filter((it: any) => (kind === 'all' || it.kind === kind) && (!q.trim() || `${it.name} ${it.description}`.toLowerCase().includes(q.trim().toLowerCase())));
  const total = data?.items?.length ?? 0;
  return (
    <div className="mg" data-testid="media-library">
      {owner ? (
        <label className={`mg-drop${drag ? ' on' : ''}`}
          onDragOver={(e: any) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e: any) => { e.preventDefault(); setDrag(false); accept(e.dataTransfer?.files?.[0]); }}>
          <input type="file" accept={ACCEPT} onChange={pick} className="sr-only" aria-label="Escolher arquivo para a galeria" />
          <span className="mg-drop-ic" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
          </span>
          <b>{'Enviar mídia'}</b>
          <span>{`Arraste aqui ou clique para escolher · vídeo MP4 até ${mb(data?.limits?.video ?? 16_000_000)}, foto JPG/PNG/WEBP até ${mb(data?.limits?.image ?? 5_000_000)}, PDF até ${mb(data?.limits?.document ?? 16_000_000)}`}</span>
        </label>
      ) : <p className="hint">{'Só a dona da loja envia e edita as mídias.'}</p>}

      <div className="mg-tools">
        <input type="search" className="dense" placeholder="Buscar pelo nome ou descrição" value={q} onChange={(e: any) => setQ(e.target.value)} aria-label="Buscar mídia" />
        <div className="mg-kinds" role="radiogroup" aria-label="Tipo de mídia">
          {[['all', 'Todas'], ['video', 'Vídeos'], ['image', 'Fotos'], ['document', 'PDFs']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={`mg-kind${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{l}</button>
          ))}
        </div>
        <span className="mg-count num">{`${total} ${total === 1 ? 'mídia' : 'mídias'}`}</span>
      </div>

      {!data ? <p className="hint">Carregando…</p> : !items.length ? (
        <p className="mg-empty">{total ? 'Nenhuma mídia com esse filtro.' : 'Nenhuma mídia ainda. Ex.: vídeo de demonstração do produto, catálogo em PDF, foto da tabela de preços.'}</p>
      ) : (
        <ul className="mg-grid">
          {items.map((it) => (
            <li key={it.id} className="mg-card">
              <div className="mg-pv"><Preview it={it} /></div>
              <div className="mg-body">
                <b className="mg-name" title={it.name}>{it.name}</b>
                <span className="mg-meta num">{`${it.kindLabel} · ${mb(it.size)}`}</span>
                <span className="mg-desc">{it.description || 'Sem descrição: a IA só envia com uma descrição clara.'}</span>
                <span className="mg-tags">
                  <span className={`mg-tag${it.aiEnabled ? ' on' : ''}`}>{it.aiEnabled ? 'A IA pode enviar' : 'Só no fluxograma'}</span>
                  {it.usedIn?.length ? <span className="mg-tag flow" title={it.usedIn.join('\n')}>{`No fluxograma: ${it.usedIn.length} ${it.usedIn.length === 1 ? 'etapa' : 'etapas'}`}</span> : null}
                </span>
              </div>
              {owner ? (
                <div className="mg-acts">
                  <button type="button" className="rf-btn" onClick={() => setEdit({ ...it })} aria-label={`Editar ${it.name}`}>Editar</button>
                  <button type="button" className="rf-btn" onClick={() => void remove(it)} aria-label={`Remover ${it.name}`}>Remover</button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {file ? (
        <Modal title="Salvar na galeria" onClose={() => (busy ? undefined : setFile(null))}>
          <span className="hint">{`${file.name} · ${mb(file.size)}`}</span>
          <label className="f">Nome<input className="in" value={form.name} maxLength={80} onChange={(e: any) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="f">{'Descrição (o que mostra e quando enviar)'}<textarea className="in" rows={4} maxLength={600} value={form.description} placeholder="Ex.: vídeo de 1 minuto mostrando o rastreador no caminhão; enviar quando o cliente perguntar como funciona." onChange={(e: any) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="ml-sw"><input type="checkbox" checked={form.aiEnabled} onChange={(e: any) => setForm({ ...form, aiEnabled: e.target.checked })} />{' A IA pode enviar esta mídia na conversa'}</label>
          <div className="row"><button type="button" className="mbtn" onClick={() => setFile(null)} disabled={busy}>Cancelar</button><button type="button" className="mbtn pri" onClick={() => void upload()} disabled={busy || !form.name.trim()}>{busy ? 'Enviando…' : 'Salvar'}</button></div>
        </Modal>
      ) : null}
      {edit ? (
        <Modal title="Editar mídia" onClose={() => setEdit(null)}>
          <label className="f">Nome<input className="in" value={edit.name} maxLength={80} onChange={(e: any) => setEdit({ ...edit, name: e.target.value })} /></label>
          <label className="f">{'Descrição (o que mostra e quando enviar)'}<textarea className="in" rows={4} maxLength={600} value={edit.description} onChange={(e: any) => setEdit({ ...edit, description: e.target.value })} /></label>
          <label className="ml-sw"><input type="checkbox" checked={edit.aiEnabled} onChange={(e: any) => setEdit({ ...edit, aiEnabled: e.target.checked })} />{' A IA pode enviar esta mídia na conversa'}</label>
          <div className="row"><button type="button" className="mbtn" onClick={() => setEdit(null)}>Cancelar</button><button type="button" className="mbtn pri" onClick={() => void save()} disabled={busy || !edit.name.trim()}>{busy ? 'Salvando…' : 'Salvar'}</button></div>
        </Modal>
      ) : null}
    </div>
  );
}

/** Equipe envia uma mídia da galeria na conversa (com mensagem junto). */
export function LibraryPicker({ convId, onClose, onSent }: { convId: string; onClose: () => void; onSent: () => void }) {
  const { toast } = useSession();
  const [items, setItems] = useState<any[] | null>(null);
  const [sel, setSel] = useState<string>('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { void get('/media-library').then((r: any) => { setItems(r.items); setSel(r.items[0]?.id ?? ''); }).catch((e: any) => toast(e.message, true)); }, []);
  const send = async () => {
    setBusy(true);
    try { await post(`/conversations/${convId}/library`, { mediaId: sel, caption }); toast('Mídia enviada'); onSent(); onClose(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  return (
    <Modal title="Enviar da galeria" onClose={onClose}>
      {!items ? <span className="hint">Carregando…</span> : !items.length ? <span className="hint">{'A galeria está vazia. Adicione vídeos e fotos em IA → Contexto.'}</span> : (
        <div role="radiogroup" aria-label="Mídias da galeria" className="ml-pick">
          {items.map((it) => (
            <button key={it.id} type="button" role="radio" aria-checked={sel === it.id ? 'true' : 'false'} className={`ml-opt${sel === it.id ? ' on' : ''}`} onClick={() => setSel(it.id)}>
              <b>{it.name}</b><span className="num">{`${it.kindLabel} · ${mb(it.size)}`}</span>
            </button>
          ))}
        </div>
      )}
      <label className="f">Mensagem que vai junto (opcional)<textarea className="in" rows={2} maxLength={1000} value={caption} onChange={(e: any) => setCaption(e.target.value)} /></label>
      <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button type="button" className="mbtn pri" onClick={() => void send()} disabled={busy || !sel}>{busy ? 'Enviando…' : 'Enviar'}</button></div>
    </Modal>
  );
}

/** Botão do campo de mensagem: abre a galeria para a equipe enviar uma mídia. */
export function GalleryButton({ convId, onSent }: { convId: string; onSent: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="cv-attach" onClick={() => setOpen(true)} aria-label="Enviar da galeria de mídia" title="Enviar da galeria">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10 9.5v5l4-2.5z" /></svg>
      </button>
      {open ? <LibraryPicker convId={convId} onClose={() => setOpen(false)} onSent={onSent} /> : null}
    </>
  );
}
