import { useEffect, useState } from 'react';

/** Roteador por hash próprio: #/caminho/:param?query */
export interface Loc { path: string; query: URLSearchParams }
export function readLoc(): Loc {
  const h = location.hash.replace(/^#/, '') || '/';
  const [p, q] = h.split('?');
  return { path: p || '/', query: new URLSearchParams(q ?? '') };
}
export function useLocation(): Loc {
  const [loc, setLoc] = useState(readLoc());
  useEffect(() => { const f = () => setLoc(readLoc()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return loc;
}
export function navigate(path: string, replace = false) {
  const url = '#' + path;
  if (replace) history.replaceState(null, '', location.pathname + location.search + url), window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = path;
}
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean); const b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}
/** Parâmetros globais (?tema=, ?qa_login=) aceitos tanto na query da página quanto na do hash. */
export function globalParam(name: string): string | null {
  return new URLSearchParams(location.search).get(name) ?? readLoc().query.get(name);
}
