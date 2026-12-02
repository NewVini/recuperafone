/** "+5585991042280" → "+55 85 99104-2280" */
export function formatPhone(e164: string): string {
  const d = String(e164).replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 13 || d.length === 12)) { const r = d.slice(4); const a = r.length === 9 ? r.slice(0, 5) : r.slice(0, 4); return `+55 ${d.slice(2, 4)} ${a}-${r.slice(a.length)}`; }
  return e164;
}
