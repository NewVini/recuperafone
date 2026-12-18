import React, { useEffect, useState } from 'react';
import { useSession } from '../lib/session';
import { BrandLogo, BrandMark, StoreLogo } from './Brand';
import { NotificationBell } from './Notifications';
import { LogoutButton } from './LogoutButton';

const KEY = 'rf.sidebar';
const NARROW = '(max-width: 1279px)';
const readMin = () => { try { return localStorage.getItem(KEY) === 'min'; } catch { return false; } };

const I = (d: any) => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const ITEMS: { key: string; href: string; label: string; icon: any }[] = [
  { key: 'painel', href: '#/painel', label: 'Painel', icon: I(<><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></>) },
  { key: 'conversas', href: '#/conversas', label: 'Conversas', icon: I(<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />) },
  { key: 'clientes', href: '#/clientes', label: 'Clientes', icon: I(<><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" /></>) },
  { key: 'estoque', href: '#/estoque', label: 'Estoque', icon: I(<><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></>) },
  { key: 'filas', href: '#/filas', label: 'Filas e regras', icon: I(<><circle cx="5" cy="12" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M7.5 12h3a3 3 0 0 0 3-3V7.5a2.5 2.5 0 0 1 2.5-2.5M10.5 12a3 3 0 0 1 3 3v1.5a2.5 2.5 0 0 0 2.5 2.5" /></>) },
  { key: 'galeria', href: '#/galeria', label: 'Galeria de mídia', icon: I(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10 9.5v5l4-2.5z" /></>) },
  { key: 'disparos', href: '#/disparos', label: 'Disparos', icon: I(<><path d="M3 11l17-7-7 17-2.5-7.5L3 11z" /><path d="M10.5 13.5L20 4" /></>) },
  { key: 'equipe', href: '#/equipe', label: 'Equipe', icon: I(<><circle cx="8" cy="9" r="3.2" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M2.5 20a5.5 5.5 0 0 1 11 0" /><path d="M14 15.2a4.6 4.6 0 0 1 7.5 3.8" /></>) },
  { key: 'config', href: '#/config', label: 'Configuração', icon: I(<><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>) },
  { key: 'assinatura', href: '#/assinatura', label: 'Assinatura', icon: I(<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></>) },
  { key: 'perfil', href: '#/perfil', label: 'Meu perfil', icon: I(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>) },
];

/**
 * Menu lateral único de todas as telas da loja (web). Recolhe para só os ícones; a escolha fica salva no navegador
 * e vale para todas as telas. Fica fixo ao rolar a página.
 */
export function WebSidebar({ active }: { active: string }) {
  const { me } = useSession();
  const [min, setMin] = useState(readMin);
  // tela estreita (notebook pequeno): o menu fica só com os ícones para sobrar espaço; abrir vale só nesta visita
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(NARROW).matches);
  const [openNarrow, setOpenNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(NARROW);
    const f = () => { setNarrow(m.matches); setOpenNarrow(false); };
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  useEffect(() => {
    const open = narrow && openNarrow;
    document.body.classList.toggle('rf-sb-open', open);
    if (!open) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && !t.closest?.('.sb')) setOpenNarrow(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenNarrow(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.body.classList.remove('rf-sb-open'); document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [narrow, openNarrow]);
  const leads = me?.tenant?.leads ?? { label: '—', pct: 0 };
  const chipOk = me?.tenant?.chip?.status === 'connected';
  const owner = me?.user?.role === 'owner';
  const toggleSaved = () => { const v = !min; setMin(v); try { localStorage.setItem(KEY, v ? 'min' : 'full'); } catch { /* sem storage: só nesta tela */ } };
  const toggle = () => (narrow ? setOpenNarrow(!openNarrow) : toggleSaved());
  const collapsed = narrow ? !openNarrow : min;
  return (
    <aside className={`g sb${collapsed ? ' min' : ''}`} aria-label="Menu">
      <div className="sb-top">
        {collapsed ? <StoreLogo height={40} compact /> : <StoreLogo height={52} />}
        {me ? <NotificationBell className="sb-ntf" /> : null}
        <button type="button" className="sb-tog" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir menu' : 'Recolher menu'}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
      </div>
      <nav className="nav sb-nav" aria-label="Navegação principal">
        {ITEMS.filter((it) => (it.key !== 'assinatura' && it.key !== 'disparos') || owner || !me).map((it) => (
          <a key={it.key} href={it.href} className={it.key === active ? 'on' : undefined} aria-current={it.key === active ? 'page' : undefined} title={collapsed ? it.label : undefined}>
            {it.icon}
            <span className="sb-label">{it.label}</span>
            {it.key === 'conversas' && (me?.tenant?.conversations ?? 0) > 0 ? <span className="sb-badge num">{me.tenant.conversations}</span> : null}
          </a>
        ))}
      </nav>
      <div className="sb-foot" title={collapsed ? `${chipOk ? 'Chip conectado' : 'Chip desconectado'} · Leads do mês ${leads.label}` : undefined}>
        <span className="sb-meter">
          <span className="sb-meter-row"><span>Leads do mês</span><span className="num">{leads.label}</span></span>
          <span className="sb-bar"><span style={{ width: `${Math.min(100, leads.pct)}%`, ['--holo-c' as any]: leads.pct >= 90 ? 'var(--or)' : 'var(--ac)' }} /></span>
        </span>
        <span className={`sb-chip${chipOk ? ' ok' : ''}`}><span className="sb-dot" /><span className="sb-label">{chipOk ? 'Chip conectado' : 'Chip desconectado'}</span></span>
      </div>
      <LogoutButton />
      <a className="sb-brand" href="/" target="_blank" rel="noopener noreferrer" aria-label="Recuperafone" title="Recuperafone">
        {collapsed ? <BrandMark size={22} /> : <BrandLogo height={24} />}
      </a>
      {me?.release?.version && !collapsed ? <span className="ws-version" title={`Última entrega: ${me.release.title}`}>Versão <b>{me.release.version}</b></span> : null}
    </aside>
  );
}
