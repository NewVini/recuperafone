import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { get, post, put, setToken, refreshSession, connectEvents, getToken } from './api';
import { globalParam } from './router';
import { NotificationAlerts } from '../components/Notifications';
import { ReleaseModal } from '../components/ReleaseModal';

/** Sessão: usuário, loja, tema e eventos em tempo real. */
export interface Me { user: any; tenant: any; release?: { version: string; date: string; title: string; highlights: string[]; unseen: boolean } }
interface Ctx {
  me: Me | null; ready: boolean; theme: 'escuro' | 'claro';
  setTheme(t: 'escuro' | 'claro', persist?: boolean): void;
  loginWith(accessToken: string): Promise<Me>; logout(): Promise<void>; reloadMe(): Promise<void>;
  toast(msg: string, err?: boolean): void;
}
type LiveEvent = { type: string; data: any };
/**
 * Eventos em tempo real (SSE) num barramento fora do estado do React: só quem assina recebe. Antes cada evento mudava o
 * contexto da sessão e o app inteiro renderizava de novo — com o WhatsApp movimentado, eram renders em cascata.
 */
const listeners = new Set<(e: LiveEvent) => void>();
const emit = (e: LiveEvent) => { for (const l of [...listeners]) { try { l(e); } catch { /* um assinante com erro não derruba os outros */ } } };
/** Assina os eventos em tempo real enquanto o componente estiver na tela. */
export function useLiveEvent(handler: (e: LiveEvent) => void) {
  const ref = useRef(handler); ref.current = handler;
  useEffect(() => { const l = (e: LiveEvent) => ref.current(e); listeners.add(l); return () => { listeners.delete(l); }; }, []);
}
const SessionCtx = createContext<Ctx>(null as any);
export const useSession = () => useContext<Ctx>(SessionCtx);

function forcedTheme(): 'escuro' | 'claro' | null { const t = globalParam('tema'); return t === 'claro' || t === 'escuro' ? t : null; }

/** Versão com que este bundle foi compilado (injetada pelo frontend/build.mjs). */
declare const __RF_BUILD__: string;
/**
 * Depois de um deploy, a aba que já estava aberta continua rodando o JavaScript antigo: o app.html é `no-cache`,
 * mas ninguém o relê enquanto a página não recarrega. Aqui o painel compara a versão que ele carregou com a que a
 * API responde e, se ficou para trás, recarrega uma vez só — a recarga relê o app.html e pega o bundle novo.
 */
function atualizaSeVelho(doServidor?: string) {
  if (!doServidor || doServidor === __RF_BUILD__) return;
  // uma recarga por versão do servidor: se o dist publicado estiver atrasado em relação ao backend, não vira laço
  try {
    if (sessionStorage.getItem('rf.recarregou') === doServidor) return;
    sessionStorage.setItem('rf.recarregou', doServidor);
  } catch { return; }  // sem sessionStorage não dá para garantir a trava: melhor não recarregar
  location.reload();
}

export function SessionProvider({ children }: { children: any }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [theme, setThemeState] = useState<'escuro' | 'claro'>(forcedTheme() ?? ((localStorage.getItem('rf_tema') as any) || 'escuro'));
  const [toastMsg, setToastMsg] = useState<{ msg: string; err: boolean } | null>(null);

  const toast = useCallback((msg: string, err = false) => { setToastMsg({ msg, err }); setTimeout(() => setToastMsg(null), 3200); }, []);
  const applyMe = (m: Me) => { atualizaSeVelho(m.release?.version); setMe(m); const f = forcedTheme(); if (!f && m.user?.theme) { setThemeState(m.user.theme); localStorage.setItem('rf_tema', m.user.theme); } };
  const reloadMe = useCallback(async () => { applyMe(await get('/me')); }, []);

  useEffect(() => {
    (async () => {
      try {
        const qa = globalParam('qa_login');
        if (qa) { const r = await post('/auth/qa-login', { role: qa }); setToken(r.accessToken); }
        else await refreshSession();
        if (getToken()) applyMe(await get('/me'));
      } catch { /* sem sessão */ }
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!me) return;
    return connectEvents((type, data) => emit({ type, data }));
  }, [me?.user?.id]);

  const meRef = useRef(me); meRef.current = me;
  const setTheme = useCallback((t: 'escuro' | 'claro', persist = true) => {
    setThemeState(t); localStorage.setItem('rf_tema', t);
    if (persist && meRef.current) void put('/me/preferences', { theme: t }).catch(() => {});
  }, []);
  const loginWith = useCallback(async (accessToken: string) => { setToken(accessToken); const m = await get('/me'); applyMe(m); return m; }, []);
  const logout = useCallback(async () => { try { await post('/auth/logout'); } catch { /* ok */ } setToken(null); setMe(null); }, []);
  // valor estável: o toast (estado daqui) não re-renderiza as telas
  const value = useMemo(() => ({ me, ready, theme, setTheme, loginWith, logout, reloadMe, toast }), [me, ready, theme]);

  return (
    <SessionCtx.Provider value={value}>
      {children}
      {me ? <NotificationAlerts /> : null}
      {me ? <ReleaseModal /> : null}
      {toastMsg ? <div className={`rf toast${toastMsg.err ? ' err' : ''}`} role="status" aria-live="polite">{toastMsg.msg}</div> : null}
    </SessionCtx.Provider>
  );
}

/**
 * Chama fn quando chegar algum evento que satisfaça pred, agrupando rajadas: espera 150 ms (mensagem + status chegam
 * juntos) e no máximo uma recarga a cada 1,2 s; o que chegar no meio entra na próxima.
 */
export function useEventReload(pred: (e: LiveEvent) => boolean, fn: () => void) {
  const fnRef = useRef(fn); fnRef.current = fn;
  const predRef = useRef(pred); predRef.current = pred;
  const last = useRef(0); const timer = useRef<any>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useLiveEvent((e) => {
    if (!predRef.current(e) || timer.current) return;
    timer.current = setTimeout(() => { timer.current = null; last.current = Date.now(); fnRef.current(); }, Math.max(150, 1200 - (Date.now() - last.current)));
  });
}
