/** Telefones são guardados em E.164 (+5585988124471). */
export function normalizeE164(raw: string, defaultCountry = '55'): string | null {
  if (!raw) return null;
  const jid = String(raw).split('@')[0];
  let digits = jid.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) digits = defaultCountry + digits;
  if (digits.length < 12 || digits.length > 15) return null;
  return '+' + digits;
}

/** "+55 85 98812-4471" */
export function formatIntl(e164: string): string {
  const d = e164.replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 13 || d.length === 12)) {
    const ddd = d.slice(2, 4); const rest = d.slice(4);
    const a = rest.length === 9 ? rest.slice(0, 5) : rest.slice(0, 4);
    const b = rest.slice(a.length);
    return `+55 ${ddd} ${a}-${b}`;
  }
  return e164;
}

/** "(85) 98812-4471" */
export function formatLocal(e164: string): string {
  const d = e164.replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 13 || d.length === 12)) {
    const ddd = d.slice(2, 4); const rest = d.slice(4);
    const a = rest.length === 9 ? rest.slice(0, 5) : rest.slice(0, 4);
    return `(${ddd}) ${a}-${rest.slice(a.length)}`;
  }
  return e164;
}

/** Para logs: "+55 85 9****-**71" */
export function maskPhone(e164: string): string {
  const d = String(e164).replace(/\D/g, '');
  if (d.length < 6) return '***';
  return '+' + d.slice(0, 4) + '*'.repeat(Math.max(0, d.length - 6)) + d.slice(-2);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : (parts[0][1] ?? '');
  return (first + last).toUpperCase();
}
