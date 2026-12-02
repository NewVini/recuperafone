/** Valores monetários sempre em centavos (inteiros). Formatação pt-BR feita à mão para ser determinística. */
export function groupThousands(n: number): string {
  const s = String(Math.trunc(Math.abs(n)));
  const out = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '-' : '') + out;
}

/** "R$ 349,90" */
export function formatBRL(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const reais = Math.floor(abs / 100);
  const cent = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}R$ ${groupThousands(reais)},${cent}`;
}

/** "R$ 18.420" (sem centavos, arredondado) */
export function formatBRLShort(cents: number): string {
  return `R$ ${groupThousands(Math.round(cents / 100))}`;
}

/** "R$ 1,92 mi" para valores grandes */
export function formatBRLCompact(cents: number): string {
  const reais = cents / 100;
  if (reais >= 1_000_000) return `R$ ${(reais / 1_000_000).toFixed(2).replace('.', ',')} mi`;
  return formatBRLShort(cents);
}

export function formatInt(n: number): string { return groupThousands(n); }

/** "1,24 mi" */
export function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace('.', ',')} mi`;
  return groupThousands(n);
}

export function formatPercent(ratio: number, decimals = 0): string {
  return `${(ratio * 100).toFixed(decimals).replace('.', ',')}%`;
}

/** Aceita "349,90", "R$ 1.349,90", "349.90", 349.9 → centavos */
export function parseBRL(input: string | number): number {
  if (typeof input === 'number') return Math.round(input * 100);
  let s = String(input).replace(/R\$\s?/i, '').trim();
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
