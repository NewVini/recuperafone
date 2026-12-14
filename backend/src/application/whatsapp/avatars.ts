import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Deps } from '../shared';
import type * as E from '../../domain/entities';
import { TIME } from '../../domain/time';
import { chipOf } from '../conversations/ops';

/** Foto de perfil é consultada de novo depois de uma semana (o cliente pode ter trocado). */
export const AVATAR_TTL = 7 * TIME.DAY;

interface AvatarQueue { pending: Map<string, string>; running: boolean }
const queues = new WeakMap<Deps, AvatarQueue>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Agenda a busca da foto de perfil. Uma por vez, com intervalo (`avatarDelayMs`): o WhatsApp vê o ritmo de alguém
 * rolando a lista de conversas, não uma varredura. Quem foi consultado há menos de uma semana fica de fora.
 */
export function queueAvatarRefresh(d: Deps, tenantId: string, customerIds: string[]) {
  if (!d.whatsapp.fetchProfilePicture || !customerIds.length) return;
  const now = d.clock.now();
  let q = queues.get(d);
  if (!q) { q = { pending: new Map(), running: false }; queues.set(d, q); }
  for (const id of customerIds) {
    const c = d.repos.customers.get(tenantId, id);
    if (!c || (c.avatarCheckedAt && now - c.avatarCheckedAt < AVATAR_TTL)) continue;
    q.pending.set(id, tenantId);
  }
  void drain(d, q);
}

async function drain(d: Deps, q: AvatarQueue) {
  if (q.running) return;
  q.running = true;
  try {
    while (q.pending.size) {
      const [customerId, tenantId] = q.pending.entries().next().value as [string, string];
      q.pending.delete(customerId);
      await refreshAvatar(d, tenantId, customerId).catch((e) => d.logger.warn('avatar refresh failed', { tenantId, err: String(e) }));
      if (q.pending.size) await sleep(d.config.avatarDelayMs ?? 4000);
    }
  } finally { q.running = false; }
}

/** Busca e guarda a foto agora. Sem foto (ou foto privada) remove a antiga e fica com as iniciais. */
export async function refreshAvatar(d: Deps, tenantId: string, customerId: string): Promise<boolean> {
  const c = d.repos.customers.get(tenantId, customerId);
  if (!c || !d.whatsapp.fetchProfilePicture) return false;
  // pelo chip em que o cliente falou por último; se ele estiver fora do ar, qualquer chip conectado da loja serve
  const last = d.repos.conversations.byCustomer(tenantId, customerId)[0];
  const own = chipOf(d, tenantId, last?.instanceId);
  const inst = own?.status === 'connected' ? own : d.repos.instances.listByTenant(tenantId).find((i) => i.status === 'connected') ?? null;
  if (!inst) return false;
  // contas com número oculto só mostram a foto pelo "@lid"
  const pic = await d.whatsapp.fetchProfilePicture(inst.instanceName, c.waJid ?? c.phone.replace(/\D/g, ''));
  const now = d.clock.now();
  d.repos.customers.setAvatar(tenantId, customerId, pic, now);
  if (pic || c.avatarAt) d.events.publish({ type: 'CustomerAvatarUpdated', tenantId, customerId, at: now });
  return !!pic;
}

const sign = (d: Deps, tenantId: string, customerId: string, v: number) => createHmac('sha256', d.config.leadPepper).update(`avatar:${tenantId}:${customerId}:${v}`).digest('hex').slice(0, 32);

/**
 * Link da foto para o navegador. A tag <img> não manda o token de acesso, então o link é assinado: só quem recebeu
 * o link pela API (logado na loja) consegue abrir, e ele muda quando a foto muda (cache do navegador).
 */
export function avatarUrl(d: Deps, c: Pick<E.Customer, 'id' | 'tenantId'> & { avatarAt?: number | null }): string | null {
  return c.avatarAt ? `/api/v1/media/avatars/${encodeURIComponent(c.id)}?t=${encodeURIComponent(c.tenantId)}&v=${c.avatarAt}&s=${sign(d, c.tenantId, c.id, c.avatarAt)}` : null;
}

/** Imagem da foto, se a assinatura do link confere. */
export function avatarImage(d: Deps, tenantId: string, customerId: string, v: string, s: string): { mime: string; data: Uint8Array } | null {
  const ver = Number(v);
  if (!tenantId || !Number.isFinite(ver) || !/^[0-9a-f]{32}$/.test(s)) return null;
  if (!timingSafeEqual(Buffer.from(sign(d, tenantId, customerId, ver)), Buffer.from(s))) return null;
  return d.repos.customers.getAvatar(tenantId, customerId);
}
