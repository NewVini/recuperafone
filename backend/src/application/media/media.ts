import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import type { Deps, Actor } from '../shared';
import { tenantOf, audit, requireFound } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { formatBRL } from '../../domain/money';
import { AUDIO_CATEGORIES, AUDIO_REPEAT_MS, AUDIO_MAX_BYTES, AUDIO_MIMES, IMAGE_MIMES, IMAGE_MAX_BYTES, isAudioCategory, type AudioCategory } from '../../domain/media';
import { addMessage, chipOf } from '../conversations/ops';
import { photoGroupKey } from '../../domain/productSize';

// ---------- links assinados (a tag <img>/<audio> não manda o token de acesso) ----------
type Kind = 'audio' | 'product' | 'message' | 'library' | 'logo';
export const MEDIA_PATH: Record<Kind, string> = { audio: 'audios', product: 'products', message: 'messages', library: 'library', logo: 'logos' };
const PATH = MEDIA_PATH;
const sign = (d: Deps, kind: Kind, tenantId: string, id: string, v: number) => createHmac('sha256', d.config.leadPepper).update(`${kind}:${tenantId}:${id}:${v}`).digest('hex').slice(0, 32);
export const mediaUrl = (d: Deps, kind: Kind, tenantId: string, id: string, v: number) =>
  `/api/v1/media/${PATH[kind]}/${encodeURIComponent(id)}?t=${encodeURIComponent(tenantId)}&v=${v}&s=${sign(d, kind, tenantId, id, v)}`;
export function verifyMedia(d: Deps, kind: Kind, tenantId: string, id: string, v: string, s: string): boolean {
  const ver = Number(v);
  if (!tenantId || !Number.isFinite(ver) || !/^[0-9a-f]{32}$/.test(s)) return false;
  return timingSafeEqual(Buffer.from(sign(d, kind, tenantId, id, ver)), Buffer.from(s));
}
export function mediaFile(d: Deps, kind: Kind, tenantId: string, id: string, v: string, s: string) {
  if (!verifyMedia(d, kind, tenantId, id, v, s)) return null;
  if (kind === 'message') return d.repos.media.getMessageMedia(tenantId, id);
  if (kind === 'library') return d.repos.media.getLibraryItem(tenantId, id);
  if (kind === 'logo') return id === tenantId ? d.repos.media.getLogo(tenantId) : null;
  return kind === 'audio' ? d.repos.media.getAudio(tenantId, id) : d.repos.media.getProductImage(tenantId, id);
}

// ---------- áudios ----------
const sentMsgs = (d: Deps, tenantId: string, convId: string, category: string) =>
  d.repos.conversations.messages(tenantId, convId).filter((m) => m.kind === 'audio' && m.meta.audioCategory === category);

/**
 * Envia um áudio sorteado da categoria (sem repetir o último), com "gravando áudio…" pelo tempo do áudio.
 * Sem áudio na categoria, chip desconectado ou a mesma categoria enviada há pouco: não envia (devolve false).
 */
export async function sendAudioCategory(d: Deps, tenantId: string, convId: string, category: AudioCategory, opts: { force?: boolean } = {}): Promise<boolean> {
  if (!d.whatsapp.sendAudio) return false;
  const conv = d.repos.conversations.get(tenantId, convId);
  const inst = conv ? chipOf(d, tenantId, conv.instanceId) : null;
  if (!inst || inst.status !== 'connected' || !conv) return false;
  const clips = d.repos.media.listAudios(tenantId).filter((c) => c.category === category);
  if (!clips.length) return false;
  const now = d.clock.now();
  const before = sentMsgs(d, tenantId, convId, category);
  if (!opts.force && before.some((m) => now - m.createdAt < AUDIO_REPEAT_MS)) return false;
  const lastId = before.at(-1)?.meta.audioId;
  const pool = clips.length > 1 ? clips.filter((c) => c.id !== lastId) : clips;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const file = d.repos.media.getAudio(tenantId, pick.id)!;
  const cust = d.repos.customers.get(tenantId, conv.customerId)!;
  const recordingMs = d.config.humanize ? Math.min(15_000, Math.max(1500, pick.durationMs + 700)) : 0;
  let externalId: string | null = null; let failed = false;
  try { externalId = (await d.whatsapp.sendAudio(inst.instanceName, cust.phone, Buffer.from(file.data).toString('base64'), { recordingMs })).externalId; }
  catch (e) { failed = true; d.logger.error('whatsapp audio send failed', { tenantId, err: String(e) }); }
  const msg = d.uow.transaction(() => {
    const c = d.repos.conversations.get(tenantId, convId)!;
    const m = addMessage(d, c, 'out_ai', 'audio', `[Áudio] ${pick.transcript ?? pick.name}`, { audioId: pick.id, audioCategory: category, durationMs: pick.durationMs, ...(failed ? { failed: true } : {}) }, { externalId });
    c.lastMessageAt = m.createdAt; d.repos.conversations.update(c);
    return m;
  });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId: convId, messageId: msg.id, by: 'ai', at: d.clock.now() });
  return !failed;
}

/** GET /audios — biblioteca por categoria (com o gatilho de cada uma e link para ouvir). */
export function listAudioLibrary(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const clips = d.repos.media.listAudios(tenantId);
  return {
    categories: Object.entries(AUDIO_CATEGORIES).map(([key, c]) => ({
      key, label: c.label, trigger: c.trigger,
      clips: clips.filter((x) => x.category === key).map((x) => ({ id: x.id, name: x.name, transcript: x.transcript, durationMs: x.durationMs, url: mediaUrl(d, 'audio', tenantId, x.id, x.createdAt) })),
    })),
  };
}

/** POST /audios — sobe um áudio (base64) para uma categoria. */
export function uploadAudio(d: Deps, actor: Actor, i: { category: string; name: string; mime: string; dataBase64: string; durationMs?: number; transcript?: string }) {
  const tenantId = tenantOf(actor);
  if (!isAudioCategory(i.category)) throw invalid('Categoria de áudio inválida');
  const mime = String(i.mime).split(';')[0].trim().toLowerCase();
  if (!AUDIO_MIMES.includes(mime)) throw invalid('Formato de áudio não suportado (use OGG, MP3, M4A, WAV ou WEBM)');
  const data = Buffer.from(String(i.dataBase64).replace(/^data:[^,]+,/, ''), 'base64');
  if (!data.length || data.length > AUDIO_MAX_BYTES) throw invalid('Áudio vazio ou maior que 2 MB');
  const name = String(i.name ?? '').trim().slice(0, 60) || AUDIO_CATEGORIES[i.category].label;
  const clip = { id: d.ids.next('aud'), tenantId, category: i.category, name, mime, durationMs: Math.max(0, Math.min(120_000, Math.round(Number(i.durationMs) || 0))), transcript: i.transcript?.trim().slice(0, 300) || null, createdAt: d.clock.now() };
  d.repos.media.addAudio({ ...clip, data: new Uint8Array(data) });
  audit(d, actor, 'audio.upload', clip.id, { category: clip.category });
  return { ...clip, url: mediaUrl(d, 'audio', tenantId, clip.id, clip.createdAt) };
}

export function deleteAudio(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.media.getAudio(tenantId, id), 'Áudio');
  d.repos.media.deleteAudio(tenantId, id);
  audit(d, actor, 'audio.delete', id);
  return { ok: true };
}

const assetsDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'audios');

/** Áudios padrão (voz gerada, um tom de vendedora) para a loja começar; não duplica os que já existem. */
export function installDefaultAudios(d: Deps, tenantId: string): number {
  const manifest = join(assetsDir, 'manifest.json');
  if (!existsSync(manifest)) return 0;
  const items: { file: string; category: string; name: string; transcript: string; durationMs: number }[] = JSON.parse(readFileSync(manifest, 'utf8'));
  const have = new Set(d.repos.media.listAudios(tenantId).map((c) => `${c.category}:${c.name}`));
  let added = 0;
  for (const it of items) {
    if (!isAudioCategory(it.category) || have.has(`${it.category}:${it.name}`)) continue;
    const data = readFileSync(join(assetsDir, it.file));
    d.repos.media.addAudio({ id: d.ids.next('aud'), tenantId, category: it.category, name: it.name, mime: 'audio/ogg', durationMs: it.durationMs, transcript: it.transcript, createdAt: d.clock.now() + added, data: new Uint8Array(data) });
    added++;
  }
  return added;
}

export function restoreDefaultAudios(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const added = installDefaultAudios(d, tenantId);
  audit(d, actor, 'audio.defaults', tenantId, { added });
  return { added, ...listAudioLibrary(d, actor) };
}

// ---------- fotos de produto ----------
/** Envia a foto do produto (legenda com nome e preço do cadastro). */
export async function sendProductPhoto(d: Deps, tenantId: string, convId: string, productId: string): Promise<boolean> {
  const conv = d.repos.conversations.get(tenantId, convId);
  const inst = conv ? chipOf(d, tenantId, conv.instanceId) : null;
  const p = d.repos.products.get(tenantId, productId);
  const img = d.repos.media.getProductImage(tenantId, productId);
  if (!inst || inst.status !== 'connected' || !conv || !p || !img) return false;
  const cust = d.repos.customers.get(tenantId, conv.customerId)!;
  const caption = `${p.name} · ${formatBRL(p.priceCents)}${p.stock > 0 ? '' : ' · esgotado no momento'}`;
  let externalId: string | null = null; let failed = false;
  try { externalId = (await d.whatsapp.sendImage(inst.instanceName, cust.phone, Buffer.from(img.data).toString('base64'), caption, img.mime)).externalId; }
  catch (e) { failed = true; d.logger.error('whatsapp image send failed', { tenantId, err: String(e) }); }
  const msg = d.uow.transaction(() => {
    const c = d.repos.conversations.get(tenantId, convId)!;
    const m = addMessage(d, c, 'out_ai', 'image', caption, { productId, photo: true, ...(failed ? { failed: true } : {}) }, { externalId });
    c.lastMessageAt = m.createdAt; d.repos.conversations.update(c);
    return m;
  });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId: convId, messageId: msg.id, by: 'ai', at: d.clock.now() });
  return !failed;
}

/**
 * POST /products/:id/image — foto do produto (a IA envia quando o cliente pede). Com `applyToSizes`, a mesma foto vai
 * para as outras numerações da mesma cor/modelo (ex.: Runner Pro preto 37, 38, 39…), nunca para outra cor.
 */
export function uploadProductImage(d: Deps, actor: Actor, productId: string, i: { mime: string; dataBase64: string; applyToSizes?: boolean }) {
  const tenantId = tenantOf(actor);
  const p = requireFound(d.repos.products.get(tenantId, productId), 'Produto');
  const mime = String(i.mime).split(';')[0].trim().toLowerCase();
  if (!IMAGE_MIMES.includes(mime)) throw invalid('Use JPG, PNG ou WEBP');
  const data = Buffer.from(String(i.dataBase64).replace(/^data:[^,]+,/, ''), 'base64');
  if (!data.length || data.length > IMAGE_MAX_BYTES) throw invalid('Imagem vazia ou maior que 1 MB');
  const at = d.clock.now();
  const key = photoGroupKey(p);
  const targets = i.applyToSizes ? d.repos.products.all(tenantId).filter((x) => x.id === p.id || photoGroupKey(x) === key) : [p];
  d.uow.transaction(() => { for (const t of targets) d.repos.media.setProductImage(tenantId, t.id, { mime, data: new Uint8Array(data) }, at); });
  audit(d, actor, 'product.image', productId, { variants: targets.length });
  return { url: mediaUrl(d, 'product', tenantId, productId, at), applied: targets.length };
}

/** DELETE /products/:id/image — tira a foto (a IA deixa de oferecer foto deste produto). */
export function removeProductImage(d: Deps, actor: Actor, productId: string) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.products.get(tenantId, productId), 'Produto');
  d.repos.media.setProductImage(tenantId, productId, null, d.clock.now());
  audit(d, actor, 'product.image.remove', productId);
  return { ok: true };
}

export function assertAudioCategory(c: unknown): AudioCategory {
  if (!isAudioCategory(c)) throw new DomainError('VALIDATION', 'Categoria de áudio inválida');
  return c;
}
