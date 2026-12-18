import React, { useState } from 'react';
import { SubscriptionPage } from '../components/Subscription';
import { WebSidebar } from '../components/WebSidebar';
import { get, post, put } from '../lib/api';
import { useSession } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { navigate } from '../lib/router';
import { Modal } from '../components/Modal';
import { formatPhone } from '../lib/format';
import { PerfilView } from '../views/Perfil';
import { WebPerfilView } from '../views/WebPerfil';

const fmtInt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const back = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
);

/** Celular: barra com voltar + a tela "Plano e cobrança". */
export function AssinaturaScreen() {
  const { theme } = useSession();
  return (
    <div className={`rf s-Assinatura sp-mob ${theme}`}>
      <main className="app-scroll sp-mob-main">
        <header className="sp-mhead">
          <a href="#/perfil" aria-label="Voltar para o perfil" className="sp-back">{back}</a>
          <h1>Plano e cobrança</h1>
          <span aria-hidden="true" />
        </header>
        <SubscriptionPage showTitle={false} />
      </main>
    </div>
  );
}

/** Web: sidebar + a tela "Plano e cobrança". */
export function WebAssinaturaScreen() {
  const { theme } = useSession();
  return (
    <div className={`rf s-Web-Assinatura sp-web ${theme}`}>
      <WebSidebar active="assinatura" />
      <main className="sp-web-main"><SubscriptionPage /></main>
    </div>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const { toast, logout } = useSession();
  const [c, setC] = useState(''); const [n, setN] = useState(''); const [err, setErr] = useState('');
  return <Modal title="Alterar senha" onClose={onClose}><form onSubmit={async (e: any) => { e.preventDefault(); try { await put('/me/password', { current: c, next: n }); toast('Senha alterada. Entre novamente.'); await logout(); navigate('/login'); } catch (x: any) { setErr(x.message); } }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <label>Senha atual<input className="mfld" type="password" value={c} onChange={(e: any) => setC(e.target.value)} required autoComplete="current-password" /></label>
    <label>Nova senha<input className="mfld" type="password" value={n} onChange={(e: any) => setN(e.target.value)} required autoComplete="new-password" /></label>
    {err ? <p className="merr">{err}</p> : null}<div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri">Salvar</button></div></form></Modal>;
}
function InviteModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [e, setE] = useState(''); const [err, setErr] = useState('');
  return <Modal title="Convidar atendente" onClose={onClose}><form onSubmit={async (ev: any) => { ev.preventDefault(); try { await post('/team', { email: e, role: 'agent' }); onDone(); } catch (x: any) { setErr(x.message); } }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <label>E-mail<input className="mfld" type="email" value={e} onChange={(x: any) => setE(x.target.value)} required /></label>
    {err ? <p className="merr">{err}</p> : null}<div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri">Convidar</button></div></form></Modal>;
}

function usePerfil() {
  const { me, theme, setTheme, logout, toast, reloadMe } = useSession();
  const team = useAsync(() => get('/team'), []);
  const settings = useAsync(() => get('/settings'), []);
  const [modal, setModal] = useState<string | null>(null);
  const [name, setName] = useState(me?.user?.name ?? '');
  const notifs = me?.user?.notifications ?? {};
  const toggleNotif = async (k: string) => { try { await put('/me/preferences', { notifications: { [k]: !notifs[k] } }); await reloadMe(); } catch (x: any) { toast(x.message, true); } };
  const doLogout = async (e: any) => { e.preventDefault(); await logout(); navigate('/login'); };
  const el = modal === 'pw' ? <PasswordModal onClose={() => setModal(null)} /> : modal === 'invite' ? <InviteModal onClose={() => setModal(null)} onDone={() => { setModal(null); toast('Convite enviado'); void team.reload(true); }} /> : null;
  return { me, theme, setTheme, toast, team, settings, setModal, name, setName, notifs, toggleNotif, doLogout, el, reloadMe };
}

export function PerfilScreen() {
  const x = usePerfil(); const u = x.me.user; const t = x.me.tenant;
  const sw = (on: boolean) => ({ aria: on ? 'true' : 'false', swBg: on ? 'var(--ac)' : 'var(--line)', knob: on ? '21px' : '3px' });
  return <>{PerfilView({
    tema: x.theme, u, storeName: t?.name ?? '', edit: () => navigate('/perfil'), logout: x.doLogout, owner: u?.role === 'owner',
    planLine: t?.plan ? `${t.plan.name} · ${t.leads.used} de ${t.plan.cap ? fmtInt(t.plan.cap) : '∞'} leads` : '—',
    teamLine: `${x.team.data ? x.team.data.members.length : '—'} atendentes · verificação em 2 etapas`,
    temas: [['escuro', 'Escuro', '#070908'], ['claro', 'Claro', '#E6EAE8']].map(([k, label, swc]) => { const on = x.theme === k; return { label, sw: swc, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass2)', fg: on ? 'var(--onac)' : 'var(--tx)', border: on ? 'var(--ac)' : 'transparent', pick: () => x.setTheme(k as any) }; }),
    notifs: [['venda', 'Avisar a cada venda recuperada'], ['chip', 'Avisar se o chip desconectar'], ['limite', 'Avisar aos 90% dos leads']].map(([k, label]) => ({ label, ...sw(!!x.notifs[k]), toggle: () => x.toggleNotif(k) })),
  })}{x.el}</>;
}

export function WebPerfilScreen() {
  const x = usePerfil(); const u = x.me.user; const t = x.me.tenant;
  const sw = (on: boolean) => ({ aria: on ? 'true' : 'false', swBg: on ? 'var(--ac)' : 'var(--line)', knob: on ? '21px' : '3px' });
  return <>{WebPerfilView({
    tema: x.theme, u, storeName: t?.name ?? '', logout: x.doLogout, name: x.name, setName: x.setName,
    saveName: async () => { if (x.name.trim() && x.name !== u.name) { try { await put('/me/preferences', { name: x.name }); await x.reloadMe(); x.toast('Nome atualizado'); } catch (e: any) { x.toast(e.message, true); } } },
    phone: u.phone ? formatPhone(u.phone).replace(/^\+55 (\d\d) /, '($1) ') : '', cnpj: x.settings.data?.cnpj ?? '12.345.678/0001-90',
    photo: () => x.toast('Fotos de perfil chegam em breve.'), twofa: () => x.toast('A verificação em 2 etapas usa o código enviado ao seu WhatsApp.'),
    changePw: () => x.setModal('pw'), invite: () => navigate('/equipe'), team: x.team.data?.members ?? [],
    temas: [['escuro', 'Escuro', '#070908'], ['claro', 'Claro', '#E6EAE8']].map(([k, label, swc]) => { const on = x.theme === k; return { label, sw: swc, on: on ? 'true' : 'false', border: on ? 'var(--ac)' : 'transparent', pick: () => x.setTheme(k as any) }; }),
    notifs: [['venda', 'Venda recuperada'], ['chip', 'Chip desconectado'], ['limite', '90% dos leads do plano'], ['resumo', 'Resumo diário por e-mail']].map(([k, label]) => ({ label, ...sw(!!x.notifs[k]), toggle: () => x.toggleNotif(k) })),
  })}{x.el}</>;
}
