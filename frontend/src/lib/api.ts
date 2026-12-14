/** Cliente da API: access token em memória, refresh por cookie httpOnly + CSRF double-submit, erros padronizados. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: any) { super(message); }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

export const getToken = () => accessToken;
export function setToken(t: string | null) { accessToken = t; listeners.forEach((l) => l()); }
export function onTokenChange(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); }

function cookie(name: string): string | null {
  const m = document.cookie.split('; ').find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}

export async function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  const csrf = cookie('rf_csrf');
  if (!csrf) return false;
  refreshing = (async () => {
    try {
      const r = await fetch('/api/v1/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: '{}', credentials: 'same-origin' });
      if (!r.ok) { setToken(null); return false; }
      const j = await r.json(); setToken(j.accessToken); return true;
    } catch { return false; } finally { setTimeout(() => (refreshing = null), 0); }
  })();
  return refreshing;
}

export interface ApiOpts { method?: string; body?: unknown; headers?: Record<string, string>; rawBody?: string }

export async function api<T = any>(path: string, o: ApiOpts = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { ...(o.headers ?? {}) };
  if (o.body !== undefined && !headers['content-type']) headers['content-type'] = 'application/json';
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  const res = await fetch('/api/v1' + path, { method: o.method ?? (o.body !== undefined || o.rawBody !== undefined ? 'POST' : 'GET'), headers, body: o.rawBody ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined), credentials: 'same-origin' });
  if (res.status === 401 && !retried && !path.startsWith('/auth/')) {
    if (await refreshSession()) return api<T>(path, o, true);
  }
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? 'HTTP_' + res.status, json?.error?.message ?? 'Não foi possível completar a ação', json?.error?.details);
  return json as T;
}

export const get = <T = any>(p: string) => api<T>(p);
export const post = <T = any>(p: string, body: unknown = {}) => api<T>(p, { method: 'POST', body });
export const put = <T = any>(p: string, body: unknown = {}) => api<T>(p, { method: 'PUT', body });
export const patch = <T = any>(p: string, body: unknown = {}) => api<T>(p, { method: 'PATCH', body });
export const del = <T = any>(p: string) => api<T>(p, { method: 'DELETE' });

/** Tempo real: SSE com o token na query (EventSource não envia headers). Reconecta após renovar o token. */
export function connectEvents(onEvent: (type: string, data: any) => void): () => void {
  let es: EventSource | null = null; let closed = false; let timer: any = null;
  const TYPES = ['MessageReceived', 'MessageSent', 'ConversationStatusChanged', 'ConversationAssigned', 'SaleRecovered', 'SaleRegistered', 'LeadCounted', 'StockChanged', 'InstanceStatusChanged', 'QrUpdated', 'HumanHandoffRequested', 'ConversationsSynced', 'CustomerAvatarUpdated', 'CampaignUpdated', 'NotificationCreated'];
  const open = () => {
    if (closed || !accessToken) return;
    es = new EventSource(`/api/v1/events?access_token=${encodeURIComponent(accessToken)}`);
    TYPES.forEach((t) => es!.addEventListener(t, (ev: any) => { try { onEvent(t, JSON.parse(ev.data)); } catch { /* ignora */ } }));
    es.onerror = () => { es?.close(); es = null; if (!closed) timer = setTimeout(async () => { await refreshSession(); open(); }, 3000); };
  };
  // atraso inicial: não compete com o carregamento da tela
  timer = setTimeout(open, 1500);
  return () => { closed = true; clearTimeout(timer); es?.close(); };
}
