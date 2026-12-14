import React, { useEffect, useState } from 'react';
import { get, post, patch, del } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';

const ACCEPT = 'video/mp4,video/3gpp,video/quicktime,video/webm,image/jpeg,image/png,image/webp,application/pdf';
const mb = (n: number) => `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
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

/**
 * Galeria de mídia (junto do contexto da IA): vídeos, fotos e PDFs com descrição. A IA envia quando a descrição
 * combina com a conversa; nas Filas e regras cada etapa "Enviar mídia" escolhe um arquivo e a mensagem que vai junto.
 */
export function MediaLibraryPanel({ owner }: { owner: boolean }) {
  const { toast } = useSession();
  const [data, setData] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ name: '', description: '', aiEnabled: true });
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const load = async () => { try { setData(await get('/media-library')); } catch (e: any) { toast(e.message, true); } };
  useEffect(() => { void load(); }, []);

  const pick = (e: any) => {
    const f: File | undefined = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const kind = f.type.startsWith('video/') ? 'video' : f.type.startsWith('image/') ? 'image' : 'document';
    const max = data?.limits?.[kind] ?? 16_000_000;
    if (!(data?.mimes ?? []).includes(f.type)) { toast('Formato não suportado (use MP4, JPG, PNG, WEBP ou PDF)', true); return; }
    if (f.size > max) { toast(`Arquivo de ${mb(f.size)}: o limite é ${mb(max)} (WhatsApp)`, true); return; }
    setFile(f); setForm({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 80), description: '', aiEnabled: true });
  };
  const upload = async () => {
    if (!file) return;
    setBusy(true);
    try {
      await post('/media-library', { name: form.name, description: form.description, aiEnabled: form.aiEnabled, mime: file.type, dataBase64: await readAsBase64(file) });
      toast('Mídia adicionada à galeria'); setFile(null); await load();
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    try { await patch(`/media-library/${edit.id}`, { name: edit.name, description: edit.description, aiEnabled: edit.aiEnabled }); toast('Mídia atualizada'); setEdit(null); await load(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const remove = async (it: any) => {
    if (!confirm(`Remover "${it.name}" da galeria? Etapas das filas que enviam esta mídia deixam de enviar.`)) return;
    try { await del(`/media-library/${it.id}`); toast('Mídia removida'); await load(); } catch (e: any) { toast(e.message, true); }
  };

  const items: any[] = data?.items ?? [];
  return (
    <section className="ml" data-testid="media-library" aria-labelledby="ml-t">
      <div className="ml-head">
        <span>
          <b id="ml-t">Galeria de mídia</b>
          <span className="hint">{'Vídeos, fotos e PDFs com descrição. A IA envia quando a descrição combina com a conversa; nas Filas e regras você escolhe a mídia e a mensagem de cada etapa.'}</span>
        </span>
        {owner ? <label className="btn2 ml-add">{'+ Adicionar mídia'}<input type="file" accept={ACCEPT} onChange={pick} style={{ display: 'none' }} /></label> : null}
      </div>
      {!data ? <span className="hint">Carregando…</span> : !items.length ? <span className="hint">{'Nenhuma mídia ainda. Ex.: vídeo de demonstração do produto, catálogo em PDF, foto da tabela de preços.'}</span> : (
        <ul className="ml-list">
          {items.map((it) => (
            <li key={it.id} className="ml-item">
              <Preview it={it} />
              <span className="ml-info">
                <b>{it.name}</b>
                <span className="ml-meta num">{`${it.kindLabel} · ${mb(it.size)}${it.aiEnabled ? ' · a IA pode enviar' : ' · só nas etapas das filas'}`}</span>
                <span className="ml-desc">{it.description || 'Sem descrição: a IA só envia com uma descrição clara.'}</span>
              </span>
              {owner ? (
                <span className="ml-acts">
                  <button type="button" className="btn2" onClick={() => setEdit({ ...it })} aria-label={`Editar ${it.name}`}>Editar</button>
                  <button type="button" className="btn2" onClick={() => void remove(it)} aria-label={`Remover ${it.name}`}>Remover</button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {file ? (
        <Modal title="Adicionar à galeria" onClose={() => (busy ? undefined : setFile(null))}>
          <span className="hint">{`${file.name} · ${mb(file.size)}`}</span>
          <label className="f">Nome<input className="in" value={form.name} maxLength={80} onChange={(e: any) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="f">{'Descrição (quando enviar e o que mostra)'}<textarea className="in" rows={4} maxLength={600} value={form.description} placeholder="Ex.: vídeo de 1 minuto mostrando o rastreador no caminhão; enviar quando o cliente perguntar como funciona." onChange={(e: any) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="ml-sw"><input type="checkbox" checked={form.aiEnabled} onChange={(e: any) => setForm({ ...form, aiEnabled: e.target.checked })} />{' A IA pode enviar esta mídia na conversa'}</label>
          <div className="row"><button type="button" className="mbtn" onClick={() => setFile(null)} disabled={busy}>Cancelar</button><button type="button" className="mbtn pri" onClick={() => void upload()} disabled={busy || !form.name.trim()}>{busy ? 'Enviando…' : 'Adicionar'}</button></div>
        </Modal>
      ) : null}
      {edit ? (
        <Modal title="Editar mídia" onClose={() => setEdit(null)}>
          <label className="f">Nome<input className="in" value={edit.name} maxLength={80} onChange={(e: any) => setEdit({ ...edit, name: e.target.value })} /></label>
          <label className="f">{'Descrição (quando enviar e o que mostra)'}<textarea className="in" rows={4} maxLength={600} value={edit.description} onChange={(e: any) => setEdit({ ...edit, description: e.target.value })} /></label>
          <label className="ml-sw"><input type="checkbox" checked={edit.aiEnabled} onChange={(e: any) => setEdit({ ...edit, aiEnabled: e.target.checked })} />{' A IA pode enviar esta mídia na conversa'}</label>
          <div className="row"><button type="button" className="mbtn" onClick={() => setEdit(null)}>Cancelar</button><button type="button" className="mbtn pri" onClick={() => void save()} disabled={busy || !edit.name.trim()}>{busy ? 'Salvando…' : 'Salvar'}</button></div>
        </Modal>
      ) : null}
    </section>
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
