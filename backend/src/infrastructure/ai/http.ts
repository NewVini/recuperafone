import { DomainError } from '../../domain/errors';

/** fetch com timeout e erro padronizado (nunca vaza a chave na mensagem). */
export async function postJson(fetchImpl: typeof fetch, url: string, headers: Record<string, string>, body: unknown, timeoutMs = 30_000): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const text = await res.text();
    let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 200) }; }
    if (!res.ok) throw new DomainError('UPSTREAM', `Provedor respondeu ${res.status}: ${data?.error?.message ?? 'erro'}`.slice(0, 300));
    return data;
  } catch (e) {
    if (e instanceof DomainError) throw e;
    throw new DomainError('UPSTREAM', `Falha ao chamar o provedor: ${(e as Error).message}`);
  } finally { clearTimeout(t); }
}
