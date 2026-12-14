import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Role } from '../../domain/entities';
import type { Actor } from '../../application/shared';

/** Roteador HTTP próprio: padrões com :params, método, opções de auth/RBAC/limites por rota. */
export interface Ctx {
  req: IncomingMessage; res: ServerResponse;
  params: Record<string, string>; query: URLSearchParams; body: any; rawBody: string;
  actor: Actor | null; ip: string; headers: Record<string, string | undefined>;
  cookies: Record<string, string>;
  setCookie(name: string, value: string, opts: { httpOnly?: boolean; maxAge?: number; path?: string }): void;
}
export interface RouteOptions {
  auth?: 'none' | 'user';
  roles?: Role[];
  /** limite de corpo em bytes (padrão 1 MB) */
  bodyLimit?: number;
  /** content-types aceitos (padrão application/json) */
  contentTypes?: string[];
  rateLimit?: 'login' | 'otp' | 'webhook' | 'register' | 'refresh';
  raw?: boolean;
  /** conferência só com o cabeçalho, antes de ler o corpo (recusa quem não tem acesso sem receber o arquivo) */
  before?: (headers: IncomingMessage['headers']) => void;
}
export type Handler = (ctx: Ctx) => Promise<unknown> | unknown;
export interface Route { method: string; segments: string[]; handler: Handler; opts: RouteOptions }

export class Router {
  readonly routes: Route[] = [];
  add(method: string, path: string, handler: Handler, opts: RouteOptions = {}) {
    this.routes.push({ method, segments: path.split('/').filter(Boolean), handler, opts: { auth: 'user', ...opts } });
    return this;
  }
  get(p: string, h: Handler, o?: RouteOptions) { return this.add('GET', p, h, o); }
  post(p: string, h: Handler, o?: RouteOptions) { return this.add('POST', p, h, o); }
  put(p: string, h: Handler, o?: RouteOptions) { return this.add('PUT', p, h, o); }
  patch(p: string, h: Handler, o?: RouteOptions) { return this.add('PATCH', p, h, o); }
  delete(p: string, h: Handler, o?: RouteOptions) { return this.add('DELETE', p, h, o); }

  match(method: string, path: string): { route: Route; params: Record<string, string> } | { allowed: string[] } | null {
    const segs = path.split('/').filter(Boolean);
    const allowed: string[] = [];
    for (const r of this.routes) {
      if (r.segments.length !== segs.length) continue;
      const params: Record<string, string> = {};
      let ok = true;
      for (let i = 0; i < segs.length; i++) {
        const rs = r.segments[i];
        if (rs.startsWith(':')) {
          let v: string;
          try { v = decodeURIComponent(segs[i]); } catch { ok = false; break; }
          if (!/^[\w.-]{1,100}$/.test(v)) { ok = false; break; }
          params[rs.slice(1)] = v;
        } else if (rs !== segs[i]) { ok = false; break; }
      }
      if (!ok) continue;
      if (r.method === method) return { route: r, params };
      allowed.push(r.method);
    }
    return allowed.length ? { allowed } : null;
  }
}
