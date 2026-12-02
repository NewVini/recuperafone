/** Rota inicial conforme o papel e o onboarding. */
export function home(me: any): string {
  if (!me) return '/login';
  if (me.user.role === 'platform_admin') return '/admin';
  if (me.user.role === 'owner' && me.tenant && !me.tenant.onboarding?.completed && me.tenant.onboarding?.step === 'plano') return '/onboarding/plano';
  return '/painel';
}
