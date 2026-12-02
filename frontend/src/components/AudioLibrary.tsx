import React, { useRef, useState } from 'react';
import { get, post, del } from '../lib/api';
import { useSession } from '../lib/session';
import { useAsync } from '../lib/hooks';

/**
 * Biblioteca de áudios por categoria: a IA sorteia um da categoria no momento certo (ex.: "vou conferir no estoque"
 * quando consulta o estoque) e o fluxo usa a categoria Follow-up. Quanto mais áudios por categoria, menos repetitivo.
 */
const readFile = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f); });
const durationOf = (url: string) => new Promise<number>((res) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res(Number.isFinite(a.duration) ? Math.round(a.duration * 1000) : 0); a.onerror = () => res(0); a.src = url; });
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : '');

export function AudioLibrary({ canEdit }: { canEdit: boolean }) {
  const { toast } = useSession();
  const lib = useAsync(() => get('/audios'), []);
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<any>(null);
  const target = useRef<string>('');
  const pick = (cat: string) => { target.current = cat; input.current?.click(); };
  const upload = async (e: any) => {
    const f: File | undefined = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast('Áudio maior que 2 MB', true); return; }
    setBusy(target.current);
    try {
      const dataUrl = await readFile(f);
      const durationMs = await durationOf(dataUrl);
      await post('/audios', { category: target.current, name: f.name.replace(/\.[^.]+$/, '').slice(0, 60), mime: f.type || 'audio/ogg', dataBase64: dataUrl, durationMs });
      toast('Áudio adicionado');
      void lib.reload(true);
    } catch (x: any) { toast(x.message, true); } finally { setBusy(null); }
  };
  const remove = async (clip: any) => {
    if (!confirm(`Apagar o áudio "${clip.name}"?`)) return;
    try { await del(`/audios/${clip.id}`); void lib.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  const defaults = async () => {
    try { const r: any = await post('/audios/defaults', {}); toast(r.added ? `${r.added} áudio(s) padrão adicionados` : 'Os áudios padrão já estão na biblioteca'); void lib.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  return (
    <section className="g aud" aria-label="Áudios da IA">
      <header className="aud-head">
        <div>
          <h2>Áudios da IA</h2>
          <p>Áudios curtos, gravados com a voz da loja. A IA sorteia um da categoria na hora certa, como uma vendedora mandando áudio no WhatsApp, e não repete a mesma categoria na conversa por 6 horas.</p>
        </div>
        {canEdit ? <button type="button" className="btn" onClick={() => void defaults()}>Restaurar áudios padrão</button> : null}
      </header>
      <input ref={input} type="file" accept="audio/*" hidden onChange={upload} />
      <div className="aud-grid">
        {(lib.data?.categories ?? []).map((c: any) => (
          <div key={c.key} className="aud-cat">
            <div className="aud-cat-h"><b>{c.label}</b><span>{c.trigger}</span></div>
            <ul>
              {c.clips.map((clip: any) => (
                <li key={clip.id}>
                  <audio controls preload="none" src={clip.url} aria-label={clip.name} />
                  <span className="aud-meta"><b>{clip.name}</b>{clip.transcript ? <em>“{clip.transcript}”</em> : null}<i>{secs(clip.durationMs)}</i></span>
                  {canEdit ? <button type="button" className="aud-x" onClick={() => void remove(clip)} aria-label={`Apagar ${clip.name}`} title="Apagar">×</button> : null}
                </li>
              ))}
              {!c.clips.length ? <li className="aud-empty">Sem áudio: a IA responde só por texto nesse momento.</li> : null}
            </ul>
            {canEdit ? <button type="button" className="aud-up" onClick={() => pick(c.key)} disabled={busy === c.key}>{busy === c.key ? 'Enviando…' : '+ Adicionar áudio'}</button> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
