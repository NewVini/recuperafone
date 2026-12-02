import { get, ApiError } from './api';

/**
 * CAPTCHA invisível (prova de trabalho): o servidor manda um desafio assinado e o navegador acha, em segundo plano, o
 * número cujo SHA-256 bate. Para pessoas leva ~1 s sem clicar em nada; para robôs em massa fica caro.
 * O desafio é pedido assim que a tela abre e a solução vai junto do formulário.
 */
type Challenge = { algorithm: string; challenge: string; salt: string; maxnumber: number; signature: string };
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();

export async function solve(c: Challenge): Promise<string> {
  const BATCH = 1000;
  for (let start = 0; start <= c.maxnumber; start += BATCH) {
    const end = Math.min(c.maxnumber, start + BATCH - 1);
    const jobs: Promise<string>[] = [];
    for (let n = start; n <= end; n++) jobs.push(crypto.subtle.digest('SHA-256', enc.encode(c.salt + n)).then(hex));
    const hs = await Promise.all(jobs);
    const i = hs.indexOf(c.challenge);
    if (i >= 0) return btoa(JSON.stringify({ algorithm: c.algorithm, challenge: c.challenge, number: start + i, salt: c.salt, signature: c.signature }));
  }
  throw new Error('Não foi possível concluir a verificação anti-robô. Recarregue a página.');
}

const ready = new Map<string, Promise<string | null>>();
/** Busca e resolve o desafio em segundo plano (só quando o servidor vai cobrar). */
export function prepareCaptcha(kind: 'login' | 'register' | 'otp', force = false): Promise<string | null> {
  const p = (async () => {
    const r = await get<{ required: boolean; challenge: Challenge | null }>(`/auth/captcha?for=${kind}`);
    return r.challenge && (r.required || force) ? solve(r.challenge) : null;
  })().catch(() => null);
  ready.set(kind, p);
  return p;
}

/** Envia com a solução pronta; se o servidor pedir CAPTCHA (ex.: depois de senhas erradas), resolve e tenta de novo. */
export async function withCaptcha<T>(kind: 'login' | 'register' | 'otp', call: (captcha?: string) => Promise<T>): Promise<T> {
  const pending = ready.get(kind) ?? Promise.resolve(null);
  ready.delete(kind);
  const first = await pending;
  try { return await call(first ?? undefined); }
  catch (x) {
    if (!(x instanceof ApiError && x.details?.captcha)) throw x;
    const again = await prepareCaptcha(kind, true); ready.delete(kind);
    if (!again) throw x;
    return call(again);
  }
  finally { void prepareCaptcha(kind); }
}
