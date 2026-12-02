import { TIME } from './time';

/**
 * Horário de atendimento da loja ("08:00 às 20:00"; sábado próprio ou "Fechado"; domingo fechado).
 * Mensagens automáticas (follow-up de recuperação) só saem com a loja aberta: mensagem de madrugada é padrão de robô.
 */
export interface StoreHours { weekdays: string; saturday: string }

function range(s: string): [number, number] | null {
  const m = String(s ?? '').match(/(\d{1,2})(?::(\d{2}))?\s*(?:h)?\s*(?:às|as|a|-|–|até)\s*(\d{1,2})(?::(\d{2}))?/i);
  if (!m) return null;
  const a = Number(m[1]) * 60 + Number(m[2] ?? 0), b = Number(m[3]) * 60 + Number(m[4] ?? 0);
  return a < b && b <= 24 * 60 ? [a, b] : null;
}

/** Agora, se a loja está aberta; senão, o próximo horário de abertura (até 7 dias à frente). Sem horário legível, agora. */
export function nextOpening(now: number, hours: StoreHours | null | undefined, tzOffsetMin = -180): number {
  const week = range(hours?.weekdays ?? '');
  if (!week) return now;
  const sat = /fechad/i.test(hours?.saturday ?? '') ? null : range(hours?.saturday ?? '') ?? null;
  const local = now + tzOffsetMin * TIME.MIN;
  const dayStart = Math.floor(local / TIME.DAY) * TIME.DAY;
  for (let i = 0; i < 8; i++) {
    const start = dayStart + i * TIME.DAY;
    const wd = new Date(start).getUTCDay(); // 0 = domingo
    const r = wd === 0 ? null : wd === 6 ? sat : week;
    if (!r) continue;
    const open = start + r[0] * TIME.MIN, close = start + r[1] * TIME.MIN;
    if (local < close) return Math.max(local, open) - tzOffsetMin * TIME.MIN;
  }
  return now;
}
