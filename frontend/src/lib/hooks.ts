import { useCallback, useEffect, useRef, useState } from 'react';

export function useAsync<T>(fn: () => Promise<T>, deps: any[]) {
  const [state, setState] = useState<{ data: T | null; error: any; loading: boolean }>({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const run = useCallback(async (silent = false) => {
    const my = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try { const data = await fn(); if (my === seq.current) setState({ data, error: null, loading: false }); }
    catch (error) { if (my === seq.current) setState((s) => ({ data: silent ? s.data : null, error, loading: false })); }
  }, deps);
  useEffect(() => { void run(); }, [run]);
  return { ...state, reload: run, setData: (d: T) => setState((s) => ({ ...s, data: d })) };
}

export function useIsDesktop(): boolean {
  const q = () => window.innerWidth >= 1024;
  const [d, setD] = useState(q());
  useEffect(() => { const f = () => setD(q()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return d;
}

export function useDebounced<T>(v: T, ms = 250): T {
  const [x, setX] = useState(v);
  useEffect(() => { const t = setTimeout(() => setX(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return x;
}
