/**
 * Centro de segurança: regras puras (sem I/O). Ajustes padrão, gravidade dos eventos, casamento de IP/faixa (IPv4 e
 * IPv6) e assinaturas de varredura (robôs procurando WordPress, .env, phpMyAdmin…).
 */
export type Severity = 'info' | 'warn' | 'high' | 'critical';
export type CaptchaMode = 'adaptive' | 'always' | 'off';

export interface SecuritySettings {
  /** adaptativo: cadastro e código por WhatsApp sempre; login só para IP com falhas recentes (ou em modo ataque) */
  captchaMode: CaptchaMode;
  /** modo ataque: CAPTCHA mais difícil e obrigatório em tudo, limites mais rígidos e banimento mais rápido */
  lockdown: boolean;
  autoBan: boolean;
  /** limites do bloqueio automático (dentro da janela) */
  banFailedLogins: number; banScannerHits: number; banRateLimitHits: number; banCaptchaFailures: number;
  banMinutes: number;
  /** 2FA obrigatória para administradores (só liga se quem liga já tem 2FA) */
  requireAdminMfa: boolean;
  /** painel admin só a partir de IPs liberados (regras "permitir" com escopo admin) */
  adminIpAllowlist: boolean;
  eventRetentionDays: number;
}

export const DEFAULT_SECURITY: SecuritySettings = {
  captchaMode: 'adaptive', lockdown: false, autoBan: true,
  banFailedLogins: 10, banScannerHits: 4, banRateLimitHits: 25, banCaptchaFailures: 12, banMinutes: 60,
  requireAdminMfa: false, adminIpAllowlist: false, eventRetentionDays: 90,
};

/** janela dos contadores do bloqueio automático */
export const BAN_WINDOW_MS = 15 * 60_000;

export const EVENT_SEVERITY: Record<string, Severity> = {
  'auth.login': 'info', 'auth.failed': 'warn', 'auth.locked': 'high', 'auth.disabled': 'warn', 'auth.mfa_failed': 'high', 'auth.mfa_ok': 'info',
  'auth.admin_login': 'warn', 'captcha.failed': 'warn', 'firewall.blocked': 'warn', 'firewall.ban': 'high', 'firewall.unban': 'info',
  'firewall.rule': 'info', 'ratelimit.hit': 'warn', 'scanner.probe': 'high', 'session.reuse': 'critical', 'session.revoked': 'info',
  'mfa.enabled': 'info', 'mfa.disabled': 'high', 'mfa.recovery_used': 'high', 'settings.changed': 'warn', 'lockdown.on': 'critical',
  'lockdown.off': 'warn', 'admin.created': 'high', 'admin.disabled': 'high', 'admin.enabled': 'warn', 'admin.password_reset': 'high',
  'admin.ip_denied': 'high',
};
export const EVENT_LABEL: Record<string, string> = {
  'auth.login': 'Login', 'auth.failed': 'Senha errada', 'auth.locked': 'Conta travada por tentativas', 'auth.disabled': 'Login de conta desativada',
  'auth.mfa_failed': 'Código 2FA errado', 'auth.mfa_ok': 'Login com 2FA', 'auth.admin_login': 'Login de administrador', 'captcha.failed': 'CAPTCHA inválido',
  'firewall.blocked': 'Acesso bloqueado pelo firewall', 'firewall.ban': 'IP bloqueado', 'firewall.unban': 'IP liberado', 'firewall.rule': 'Regra de firewall',
  'ratelimit.hit': 'Excesso de requisições', 'scanner.probe': 'Varredura de vulnerabilidade', 'session.reuse': 'Token de sessão reutilizado (possível roubo)',
  'session.revoked': 'Sessão encerrada', 'mfa.enabled': '2FA ativada', 'mfa.disabled': '2FA desativada', 'mfa.recovery_used': 'Código de recuperação usado',
  'settings.changed': 'Proteções alteradas', 'lockdown.on': 'Modo ataque ligado', 'lockdown.off': 'Modo ataque desligado', 'admin.created': 'Administrador criado',
  'admin.disabled': 'Administrador desativado', 'admin.enabled': 'Administrador reativado', 'admin.password_reset': 'Senha de administrador redefinida',
  'admin.ip_denied': 'Painel admin acessado de IP não liberado',
};

/** Robôs que varrem a internet atrás de falhas conhecidas: nenhuma rota legítima do app tem esses caminhos. */
const SCANNER = /\.(php\d?|aspx?|jsp|cgi|pl|sh|bak|sql|ini|env|log|old|swp)(\?|$)|\/(wp-admin|wp-login|wp-content|wp-includes|wp-json|xmlrpc|wordpress|phpmyadmin|pma|myadmin|adminer|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.docker|\.vscode|\.DS_Store|cgi-bin|vendor\/phpunit|actuator|server-status|boaform|hnap1|owa\/|autodiscover|ecp\/|solr|jenkins|manager\/html|telescope|_ignition|debug\/default|console|api\/v1\/pods|containers\/json|\.well-known\/security\.txt\.bak)/i;
export function isScannerPath(path: string): boolean {
  if (path.startsWith('/api/v1/') || path === '/' || path.startsWith('/r/')) return false;
  return SCANNER.test(path);
}

// ---------- IP e faixas (CIDR) ----------
export function normalizeIp(ip: string): string {
  const s = String(ip ?? '').trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  return m ? m[1] : s;
}
function v4(ip: string): bigint | null {
  const p = ip.split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255)) return null;
  return p.reduce((a, x) => (a << 8n) + BigInt(Number(x)), 0n);
}
function v6(ip: string): bigint | null {
  if (!ip.includes(':')) return null;
  let s = ip;
  const tail4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (tail4) { const n = v4(tail4[1]); if (n == null) return null; s = s.slice(0, -tail4[1].length) + ((n >> 16n) & 0xffffn).toString(16) + ':' + (n & 0xffffn).toString(16); }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : []; const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - left.length - right.length : 0;
  const parts = [...left, ...Array(Math.max(0, fill)).fill('0'), ...right];
  if (parts.length !== 8 || parts.some((x) => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return parts.reduce((a, x) => (a << 16n) + BigInt(parseInt(x, 16)), 0n);
}
export function parseCidr(input: string): { family: 4 | 6; base: bigint; bits: number; text: string } | null {
  const [rawIp, rawBits] = String(input ?? '').trim().split('/');
  const ip = normalizeIp(rawIp);
  const n4 = v4(ip); const n6 = n4 == null ? v6(ip) : null;
  const family = n4 != null ? 4 : n6 != null ? 6 : 0;
  if (!family) return null;
  const max = family === 4 ? 32 : 128;
  const bits = rawBits == null || rawBits === '' ? max : Number(rawBits);
  if (!Number.isInteger(bits) || bits < (family === 4 ? 8 : 16) || bits > max) return null;
  const n = (family === 4 ? n4 : n6)!;
  const mask = bits === 0 ? 0n : ((1n << BigInt(bits)) - 1n) << BigInt(max - bits);
  const base = n & mask;
  const ipText = family === 4 ? [24n, 16n, 8n, 0n].map((s) => String((base >> s) & 255n)).join('.') : ip;
  return { family, base, bits, text: bits === max ? ipText : `${ipText}/${bits}` };
}
export function ipInCidr(ip: string, cidr: { family: 4 | 6; base: bigint; bits: number }): boolean {
  const n = cidr.family === 4 ? v4(normalizeIp(ip)) : v6(normalizeIp(ip));
  if (n == null) return false;
  const max = cidr.family === 4 ? 32 : 128;
  const mask = cidr.bits === 0 ? 0n : ((1n << BigInt(cidr.bits)) - 1n) << BigInt(max - cidr.bits);
  return (n & mask) === cidr.base;
}
export const isPrivateIp = (ip: string) => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd)/.test(normalizeIp(ip));
