import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { invalid } from '../../domain/errors';
import { mediaUrl } from '../media/media';

/** Logo da loja: aparece no topo do painel (a marca Recuperafone fica só no rodapé do menu). PNG, JPG ou WEBP até 1 MB. */
export const LOGO_MIMES = ['image/png', 'image/jpeg', 'image/webp'];
export const LOGO_MAX_BYTES = 1_000_000;

export function logoUrl(d: Deps, tenantId: string): string | null {
  const v = d.repos.media.logoVersion(tenantId);
  return v ? mediaUrl(d, 'logo', tenantId, tenantId, v) : null;
}

/** PUT /settings/logo */
export function setStoreLogo(d: Deps, actor: Actor, i: { mime: string; dataBase64: string }) {
  const tenantId = tenantOf(actor);
  const mime = String(i.mime).split(';')[0]!.trim().toLowerCase();
  if (!LOGO_MIMES.includes(mime)) throw invalid('Use uma imagem PNG, JPG ou WEBP');
  const data = Buffer.from(String(i.dataBase64).replace(/^data:[^,]+,/, ''), 'base64');
  if (!data.length) throw invalid('Imagem vazia');
  if (data.length > LOGO_MAX_BYTES) throw invalid('Logo maior que 1 MB: reduza a imagem');
  d.repos.media.setLogo(tenantId, { mime, data: new Uint8Array(data) }, d.clock.now());
  audit(d, actor, 'settings.logo', tenantId);
  return { logoUrl: logoUrl(d, tenantId) };
}

/** DELETE /settings/logo — volta a mostrar o nome da loja no topo. */
export function removeStoreLogo(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  d.repos.media.setLogo(tenantId, null, d.clock.now());
  audit(d, actor, 'settings.logo_remove', tenantId);
  return { logoUrl: null };
}
