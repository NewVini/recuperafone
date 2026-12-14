import React, { useEffect, useRef, useState } from 'react';
import { get, post, put, del } from '../lib/api';
import { useSession } from '../lib/session';

/** Etiquetas da conversa (nome e cor). Chips na lista; editor no cabeçalho da conversa. */
export function TagChips({ tags }: { tags?: { id: string; name: string; color: string }[] }) {
  if (!tags?.length) return null;
  return <>{tags.map((t) => <span key={t.id} className="tag-chip" style={{ ['--tc' as any]: t.color }}>{t.name}</span>)}</>;
}

const COLOR_NAME: Record<string, string> = { 'var(--act)': 'Verde', 'var(--bl)': 'Azul', 'var(--or)': 'Laranja', 'var(--rd)': 'Vermelho', 'var(--pu)': 'Roxo', 'var(--mu)': 'Cinza' };

export function TagEditor({ conversationId, tags, onChanged }: { conversationId: string; tags: { id: string; name: string; color: string }[]; onChanged: () => void }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState<any[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [name, setName] = useState(''); const [color, setColor] = useState('');
  const box = useRef<any>(null);
  const load = async () => { try { const r: any = await get('/tags'); setAll(r.items); setColors(r.colors); setColor((c) => c || r.colors[0]); } catch (e: any) { toast(e.message, true); } };
  useEffect(() => { if (open) void load(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: any) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e: any) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const ids = new Set(tags.map((t) => t.id));
  const save = async (next: string[]) => { try { const r: any = await put(`/conversations/${conversationId}/tags`, { tagIds: next }); if (r?.movedTo) toast(`Movida para a fila ${r.movedTo.name}`); onChanged(); } catch (e: any) { toast(e.message, true); } };
  const toggle = (id: string) => void save(ids.has(id) ? [...ids].filter((x) => x !== id) : [...ids, id]);
  const create = async (e: any) => {
    e.preventDefault();
    if (!name.trim()) return;
    try { const t: any = await post('/tags', { name, color }); setName(''); await load(); await save([...ids, t.id]); toast(`Etiqueta "${t.name}" criada`); } catch (x: any) { toast(x.message, true); }
  };
  const remove = async (t: any) => {
    if (!confirm(`Apagar a etiqueta "${t.name}" de todas as conversas?`)) return;
    try { await del(`/tags/${t.id}`); await load(); onChanged(); } catch (x: any) { toast(x.message, true); }
  };
  return (
    <div className="tag-ed" ref={box}>
      <TagChips tags={tags} />
      <button type="button" className="tag-add" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Etiquetas da conversa">+ Etiqueta</button>
      {open ? (
        <div className="g tag-pop" role="dialog" aria-label="Etiquetas">
          <span className="tag-pop-t">Etiquetas</span>
          <ul>
            {all.map((t) => (
              <li key={t.id}>
                <label><input type="checkbox" checked={ids.has(t.id)} onChange={() => toggle(t.id)} /><i style={{ background: t.color }} />{t.name}</label>
                <button type="button" onClick={() => void remove(t)} aria-label={`Apagar etiqueta ${t.name}`} title="Apagar etiqueta">×</button>
              </li>
            ))}
            {!all.length ? <li className="tag-none">Nenhuma etiqueta ainda.</li> : null}
          </ul>
          <form onSubmit={create} className="tag-new">
            <input value={name} onChange={(e: any) => setName(e.target.value)} placeholder="Nova etiqueta" maxLength={24} aria-label="Nome da nova etiqueta" />
            <span className="tag-colors" role="radiogroup" aria-label="Cor">
              {colors.map((c) => <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={COLOR_NAME[c] ?? c} className={color === c ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}
            </span>
            <button type="submit" className="tag-create" disabled={!name.trim()}>Criar</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
