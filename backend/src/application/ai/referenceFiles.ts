import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { invalid } from '../../domain/errors';
import { loadProfile } from './replyEngine';
import { validateAIProfile } from '../../domain/aiProfile';

/**
 * POST /ai/references — arquivo de referência (catálogo, políticas). Texto (txt/csv/md) é usado direto;
 * imagens passam pelo provedor de imagem → texto do Google.
 */
export async function addReferenceFile(d: Deps, actor: Actor, f: { name: string; kind?: string; mimeType: string; text?: string; base64?: string }) {
  const tenantId = tenantOf(actor);
  const name = String(f.name ?? '').replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 80);
  if (!name) throw invalid('Nome do arquivo inválido');
  let text = '';
  if (/^text\/|\/csv$|\/json$|markdown/.test(f.mimeType)) text = f.text ?? Buffer.from(f.base64 ?? '', 'base64').toString('utf8');
  else if (/^image\/(png|jpe?g|webp)$/.test(f.mimeType) && f.base64) {
    const prov = d.repos.ai.getProvider(tenantId);
    const r = await d.vision.forTenant(tenantId, prov?.visionProvider ?? 'gemini_vision').extract({ mimeType: f.mimeType, base64: f.base64 });
    text = [r.description, r.text].filter(Boolean).join('\n');
  } else throw invalid('Formato não suportado: envie texto, CSV ou imagem');
  text = text.replace(/\u0000/g, '').slice(0, 50_000);
  const p = loadProfile(d, tenantId);
  const kind = (['catalogo', 'politicas', 'outro'].includes(String(f.kind)) ? f.kind : 'outro') as any;
  const ref = { id: d.ids.next('ref'), name, kind, text };
  p.references = [...p.references.filter((r) => r.name !== name), ref];
  validateAIProfile(p);
  d.repos.ai.saveProfile(tenantId, p, d.clock.now());
  audit(d, actor, 'ai.reference.add', ref.id, { name });
  return { id: ref.id, name, kind, chars: text.length, preview: text.slice(0, 280) };
}

export function removeReferenceFile(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const p = loadProfile(d, tenantId);
  p.references = p.references.filter((r) => r.id !== id);
  d.repos.ai.saveProfile(tenantId, p, d.clock.now());
  audit(d, actor, 'ai.reference.remove', id);
  return { ok: true };
}
