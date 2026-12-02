/**
 * Tamanho de uma letra no fim do nome ("Legging Fitness Aurora G"). Palavras de 1 letra eram descartadas na
 * comparação, então P, M e G viravam o mesmo produto e valia a primeira variante (P).
 */
const SIZE_LETTER = /^(p|m|g|u)$/i;

export function sizeLetter(productName: string): string | null {
  const last = productName.trim().split(/\s+/).pop() ?? '';
  return SIZE_LETTER.test(last) ? last.toLowerCase() : null;
}

/** O texto cita esse tamanho como palavra solta ("tamanho M", "a G", "M?"), sem confundir com "p/ mim". */
export function mentionsSizeOf(textLower: string, productName: string): boolean {
  const s = sizeLetter(productName);
  if (!s) return false;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${s}(?![\\p{L}\\p{N}/])`, 'u').test(textLower);
}

/** Numeração/tamanho no fim do nome: calçado (33–48, 38,5), roupa (PP…XGG, U) ou número de roupa infantil (2–16). */
const SIZE_TOKEN = /^((1[0-6]|[2-9])|(3[3-9]|4[0-8])([.,]5)?|pp|p|m|g|gg|xg|xgg|eg|u|[uú]nico)$/i;

/** "Runner Pro preto 38" → "38"; sem numeração no fim → null. */
export function sizeToken(productName: string): string | null {
  const parts = productName.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? '';
  return parts.length > 2 && SIZE_TOKEN.test(last) ? last : null;
}

/**
 * Variações que dividem a mesma foto: mesmo modelo e mesmo nome tirando a numeração do fim
 * ("Runner Pro preto 38" e "Runner Pro preto 39" sim; "Runner Pro azul 38" não, é outra cor).
 */
export function photoGroupKey(p: { name: string; model?: string | null }): string {
  const parts = p.name.trim().toLowerCase().split(/\s+/);
  if (sizeToken(p.name)) parts.pop();
  return `${(p.model ?? '').trim().toLowerCase()}|${parts.join(' ')}`;
}
