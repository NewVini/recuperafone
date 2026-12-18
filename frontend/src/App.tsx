import React, { useEffect } from 'react';
import { useLocation, match, navigate, readLoc } from './lib/router';
import { useSession } from './lib/session';
import { useIsDesktop } from './lib/hooks';
import * as S from './screens';
import { home } from './lib/nav';

/**
 * Rotas. Abaixo de 1024 px usa as telas mobile do design; a partir de 1024 px, as telas Web-*.
 * O admin da plataforma usa as telas Admin*.
 */
type R = { path: string; auth: 'public' | 'tenant' | 'admin' | 'owner'; mobile: any; web: any };
const ROUTES: R[] = [
  { path: '/login', auth: 'public', mobile: S.LoginScreen, web: S.WebLoginScreen },
  { path: '/cadastro', auth: 'public', mobile: S.CadastroScreen, web: S.WebCadastroScreen },
  { path: '/onboarding/:step', auth: 'owner', mobile: S.OnboardingMobileScreen, web: S.WebOnboardingScreen },
  { path: '/painel', auth: 'tenant', mobile: S.MainScreen, web: S.WebPainelScreen },
  { path: '/conversas', auth: 'tenant', mobile: S.ConversasScreen, web: S.WebConversasScreen },
  { path: '/conversas/:id', auth: 'tenant', mobile: S.ChatScreen, web: S.WebConversasScreen },
  { path: '/clientes', auth: 'tenant', mobile: S.ClientesScreen, web: S.WebClientesScreen },
  { path: '/clientes/:id', auth: 'tenant', mobile: S.ClienteScreen, web: S.WebClienteScreen },
  { path: '/estoque', auth: 'tenant', mobile: S.EstoqueScreen, web: S.WebEstoqueScreen },
  { path: '/filas', auth: 'tenant', mobile: S.FilasScreen, web: S.WebFilasScreen },
  { path: '/galeria', auth: 'tenant', mobile: S.GaleriaScreen, web: S.WebGaleriaScreen },
  { path: '/config', auth: 'tenant', mobile: S.ConfigScreen, web: S.WebConfigScreen },
  { path: '/assinatura', auth: 'owner', mobile: S.AssinaturaScreen, web: S.WebAssinaturaScreen },
  { path: '/equipe', auth: 'tenant', mobile: S.EquipeScreen, web: S.WebEquipeScreen },
  { path: '/disparos', auth: 'owner', mobile: S.DisparosScreen, web: S.WebDisparosScreen },
  { path: '/disparos/:id', auth: 'owner', mobile: S.DisparosScreen, web: S.WebDisparosScreen },
  { path: '/perfil', auth: 'tenant', mobile: S.PerfilScreen, web: S.WebPerfilScreen },
  { path: '/admin', auth: 'admin', mobile: S.AdminScreen, web: S.AdminScreen },
  { path: '/admin/lojas', auth: 'admin', mobile: S.AdminScreen, web: S.AdminScreen },
  { path: '/admin/lojas/:id', auth: 'admin', mobile: S.AdminLojaScreen, web: S.AdminLojaScreen },
  { path: '/admin/chips', auth: 'admin', mobile: S.AdminChipsScreen, web: S.AdminChipsScreen },
  { path: '/admin/faturas', auth: 'admin', mobile: S.AdminFaturasScreen, web: S.AdminFaturasScreen },
  { path: '/admin/cobranca', auth: 'admin', mobile: S.AdminCobrancaScreen, web: S.AdminCobrancaScreen },
  { path: '/admin/planos', auth: 'admin', mobile: S.AdminPlanosScreen, web: S.AdminPlanosScreen },
  { path: '/admin/assinaturas', auth: 'admin', mobile: S.AdminAssinaturasScreen, web: S.AdminAssinaturasScreen },
  { path: '/admin/cupons', auth: 'admin', mobile: S.AdminCuponsScreen, web: S.AdminCuponsScreen },
  { path: '/admin/afiliados', auth: 'admin', mobile: S.AdminAfiliadosScreen, web: S.AdminAfiliadosScreen },
  { path: '/admin/seguranca', auth: 'admin', mobile: S.AdminSegurancaScreen, web: S.AdminSegurancaScreen },
  { path: '/admin/infra', auth: 'admin', mobile: S.AdminInfraScreen, web: S.AdminInfraScreen },
];

export function App() {
  const loc = useLocation();
  const { me, ready, theme } = useSession();
  const desktop = useIsDesktop();
  let found: { r: R; params: Record<string, string> } | null = null;
  for (const r of ROUTES) { const p = match(r.path, loc.path); if (p) { found = { r, params: p }; break; } }

  useEffect(() => {
    if (!ready) return;
    // render atrasado: a URL já mudou de novo (ex.: outra navegação logo após o login) — o próximo render decide
    if (readLoc().path !== loc.path) return;
    if (!found) { navigate(home(me), true); return; }
    const a = found.r.auth;
    if (a !== 'public' && !me) navigate('/login', true);
    else if (a === 'public' && me) navigate(home(me), true);
    else if (a === 'admin' && me && me.user.role !== 'platform_admin') navigate(home(me), true);
    else if ((a === 'tenant' || a === 'owner') && me && me.user.role === 'platform_admin') navigate('/admin', true);
    else if (a === 'owner' && me && me.user.role !== 'owner') navigate('/painel', true);
  }, [ready, loc.path, me?.user?.id]);

  useEffect(() => { document.body.style.background = theme === 'claro' ? '#E6EAE8' : '#070908'; /* = --bg de tokens.css */ }, [theme]);

  if (!ready || !found) return null;
  const a = found.r.auth;
  if (a !== 'public' && !me) return null;
  if (a === 'public' && me) return null;
  const C = desktop ? found.r.web : found.r.mobile;
  return <C params={found.params} query={loc.query} theme={theme} key={desktop ? 'w' : 'm'} />;
}
