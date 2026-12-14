import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { get, post, put } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';

/**
 * Notificações: conversa atribuída a mim, aguardando na minha fila e mensagem nova do cliente.
 * - aviso do Windows (Notification API do navegador) quando o painel está em segundo plano;
 * - aviso dentro do app (canto da tela) quando está na frente;
 * - som curto (dá para desligar);
 * - sininho com a lista: clicar abre a conversa.
 */
const LS = { sound: 'rf.notif.sound', desktop: 'rf.notif.desktop' };
const on = (k: string) => { try { return localStorage.getItem(k) !== 'off'; } catch { return true; } };
const setOn = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? 'on' : 'off'); } catch { /* sem storage */ } };
const canDesktop = () => typeof window !== 'undefined' && 'Notification' in window;

let audioCtx: AudioContext | null = null;
/** "Plim" de duas notas, gerado na hora (sem arquivo de áudio). */
export function playChime() {
  try {
    const AC = (window as any).AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    audioCtx ??= new AC();
    const ctx = audioCtx!;
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const [i, f] of [880, 1320].entries()) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const s = t0 + i * 0.13;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.18, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
      o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + 0.34);
    }
  } catch { /* sem áudio */ }
}

const KindIcon = ({ kind }: { kind: string }) => (
  <span className={`ntf-ic ${kind}`} aria-hidden="true">
    {kind === 'message'
      ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
      : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>}
  </span>
);

const viewing = (link: string) => location.hash === link || location.hash.startsWith(`${link}?`);

/** Fica montado o tempo todo (dentro da sessão): toca, avisa e mostra o card no canto da tela. */
export function NotificationAlerts() {
  const { me } = useSession();
  const [cards, setCards] = useState<any[]>([]);
  useLiveEvent((e) => {
    if (e.type !== 'NotificationCreated' || !me) return;
    const n = e.data;
    const focused = document.visibilityState === 'visible' && document.hasFocus();
    if (focused && viewing(n.link)) return; // já está olhando esta conversa
    if (on(LS.sound)) playChime();
    if (!focused && on(LS.desktop) && canDesktop() && Notification.permission === 'granted') {
      try {
        const w = new Notification(n.title, { body: n.body, tag: n.conversationId ?? n.notificationId, icon: '/favicon.png' } as any);
        w.onclick = () => { window.focus(); location.hash = n.link; void post('/notifications/read', { ids: [n.notificationId] }).catch(() => {}); w.close(); };
      } catch { /* navegador sem suporte */ }
    }
    if (focused) {
      setCards((c) => [{ ...n, key: `${n.notificationId}-${Date.now()}` }, ...c.filter((x) => x.notificationId !== n.notificationId)].slice(0, 3));
      setTimeout(() => setCards((c) => c.filter((x) => x.notificationId !== n.notificationId)), 7000);
    }
  });
  if (!cards.length) return null;
  // dentro da tela (.rf) para herdar as cores do tema
  const target = (document.querySelector('#root > .rf') as HTMLElement | null) ?? document.body;
  return createPortal(
    <div className="ntf-stack" role="region" aria-label="Avisos" aria-live="polite">
      {cards.map((n) => (
        <button key={n.key} type="button" className="ntf-card" onClick={() => { location.hash = n.link; setCards((c) => c.filter((x) => x.key !== n.key)); void post('/notifications/read', { ids: [n.notificationId] }).catch(() => {}); }}>
          <KindIcon kind={n.kind} />
          <span className="ntf-tx"><b>{n.title}</b><span>{n.body}</span></span>
        </button>
      ))}
    </div>, target,
  );
}

const Bell = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

/** Sininho com a lista de notificações (e as preferências de aviso). */
export function NotificationBell({ className = '', placement = 'right' }: { className?: string; placement?: 'right' | 'left' }) {
  const { me, reloadMe, toast } = useSession();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: any[]; unread: number } | null>(null);
  const [unread, setUnread] = useState<number>(me?.tenant?.unreadNotifications ?? 0);
  const [, force] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);
  const load = async () => { try { const r: any = await get('/notifications'); setData(r); setUnread(r.unread); } catch { /* offline */ } };
  useEffect(() => { setUnread(me?.tenant?.unreadNotifications ?? 0); }, [me?.tenant?.unreadNotifications]);
  useLiveEvent((e) => { if (e.type === 'NotificationCreated') { setUnread((u) => u + 1); if (open) void load(); } });
  // abrir uma conversa marca os avisos dela como lidos no servidor; voltar para a aba e a cada minuto confere a contagem
  // (o que chegou com o tempo real desconectado também aparece)
  useEffect(() => {
    const f = () => setTimeout(() => void load(), 900);
    const vis = () => { if (document.visibilityState === 'visible') void load(); };
    window.addEventListener('hashchange', f); document.addEventListener('visibilitychange', vis);
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000);
    const first = setTimeout(() => void load(), 2500);
    return () => { window.removeEventListener('hashchange', f); document.removeEventListener('visibilitychange', vis); clearInterval(t); clearTimeout(first); };
  }, []);
  useEffect(() => {
    if (!open) return;
    void load();
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const go = async (n: any) => {
    setOpen(false);
    location.hash = n.link;
    if (n.unread) { try { const r: any = await post('/notifications/read', { ids: [n.id] }); setUnread(r.unread); } catch { /* ok */ } }
  };
  const readAll = async () => { try { const r: any = await post('/notifications/read', {}); setUnread(r.unread); void load(); } catch (e: any) { toast(e.message, true); } };
  const askDesktop = async () => {
    if (!canDesktop()) { toast('Este navegador não mostra avisos do Windows', true); return; }
    const p = await Notification.requestPermission();
    if (p === 'granted') { setOn(LS.desktop, true); toast('Avisos do Windows ligados'); try { new Notification('Recuperafone', { body: 'Pronto: os avisos aparecem aqui.', icon: '/favicon.png' }); } catch { /* ok */ } }
    else toast('O navegador bloqueou os avisos: libere no cadeado ao lado do endereço', true);
    force((x) => x + 1);
  };
  const prefs = me?.user?.notifications ?? {};
  const setPref = async (k: string, v: boolean) => { try { await put('/me/preferences', { notifications: { [k]: v } }); await reloadMe(); } catch (e: any) { toast(e.message, true); } };
  const desktopState = !canDesktop() ? 'none' : Notification.permission;

  return (
    <div className={`ntf ${className}`} ref={box}>
      <button type="button" className="ntf-bell" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={unread ? `Notificações: ${unread} ${unread === 1 ? 'nova' : 'novas'}` : 'Notificações'} title="Notificações">
        <Bell />
        {unread > 0 ? <span className="ntf-badge num">{unread > 99 ? '99+' : unread}</span> : null}
      </button>
      {open ? (
        <div className={`ntf-pop ${placement}`} role="dialog" aria-label="Notificações">
          <div className="ntf-head">
            <b>Notificações</b>
            {unread > 0 ? <button type="button" className="ntf-link" onClick={() => void readAll()}>Marcar todas como lidas</button> : null}
          </div>
          {desktopState !== 'granted' && desktopState !== 'none' ? (
            <button type="button" className="ntf-enable" onClick={() => void askDesktop()}>{'Ligar avisos do Windows'}</button>
          ) : null}
          <ul className="ntf-list app-scroll">
            {!data ? <li className="ntf-empty">Carregando…</li> : !data.items.length ? <li className="ntf-empty">{'Nenhuma notificação por enquanto.'}</li> : data.items.map((n) => (
              <li key={n.id}>
                <button type="button" className={`ntf-item${n.unread ? ' unread' : ''}`} onClick={() => void go(n)}>
                  <KindIcon kind={n.kind} />
                  <span className="ntf-tx"><b>{n.title}</b><span>{n.body}</span></span>
                  <span className="ntf-time num">{n.time}</span>
                  {n.unread ? <span className="ntf-dot" aria-label="não lida" /> : null}
                </button>
              </li>
            ))}
          </ul>
          <details className="ntf-prefs">
            <summary>Preferências de aviso</summary>
            <label><input type="checkbox" checked={prefs.atribuida !== false} onChange={(e) => void setPref('atribuida', e.target.checked)} />{' Conversa atribuída a mim ou aguardando na minha fila'}</label>
            <label><input type="checkbox" checked={prefs.mensagens !== false} onChange={(e) => void setPref('mensagens', e.target.checked)} />{' Mensagem nova nas minhas conversas'}</label>
            <label><input type="checkbox" checked={prefs.mensagensIa !== false} onChange={(e) => void setPref('mensagensIa', e.target.checked)} />{' Mensagem nova nas conversas com a IA'}</label>
            <label><input type="checkbox" checked={on(LS.sound)} onChange={(e) => { setOn(LS.sound, e.target.checked); force((x) => x + 1); if (e.target.checked) playChime(); }} />{' Tocar som'}</label>
            <label><input type="checkbox" checked={on(LS.desktop) && desktopState === 'granted'} disabled={desktopState === 'none' || desktopState === 'denied'} onChange={(e) => { if (e.target.checked && desktopState !== 'granted') void askDesktop(); else { setOn(LS.desktop, e.target.checked); force((x) => x + 1); } }} />{' Aviso do Windows'}{desktopState === 'denied' ? ' (bloqueado no navegador)' : ''}</label>
          </details>
        </div>
      ) : null}
    </div>
  );
}
