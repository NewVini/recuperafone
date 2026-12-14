import React, { useEffect, useState } from 'react';
import { get, post, put, del } from '../lib/api';
import { useSession } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { navigate } from '../lib/router';
import { Shell, Drawer, F, Toggle, Pills, State, copy } from './adminSaas';
import { Select } from '../components/ui/Select';

/**
 * Painel admin → Segurança (postura, ataques, eventos, firewall, proteções, acessos e auditoria) e Infraestrutura
 * (servidor, aplicação, banco, WhatsApp, HTTPS, backups e sistema operacional).
 */
const tz = 'America/Sao_Paulo';
const when = (ms: number | null | undefined) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const ago = (ms: number | null | undefined) => {
  if (!ms) return '—';
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 60 ? 'agora' : s < 3600 ? `há ${Math.round(s / 60)} min` : s < 86400 ? `há ${Math.round(s / 3600)} h` : `há ${Math.round(s / 86400)} d`;
};
const left = (ms: number | null) => { if (!ms) return 'Permanente'; const s = Math.round((ms - Date.now()) / 1000); if (s <= 0) return 'Expirada'; return s < 3600 ? `${Math.ceil(s / 60)} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} dias`; };
const bytes = (n: number | null | undefined) => { if (n == null) return '—'; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; let v = n; while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; } return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${u[i]}`; };
const dur = (sec: number) => { const d = Math.floor(sec / 86400); const h = Math.floor((sec % 86400) / 3600); const m = Math.floor((sec % 3600) / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`; };
const tabOf = () => new URLSearchParams(location.hash.split('?')[1] ?? '').get('tab') ?? 'geral';
const SEV: Record<string, [string, string]> = { info: ['Info', 'muted'], warn: ['Atenção', 'warn'], high: ['Alto', 'bad'], critical: ['Crítico', 'bad'] };
const Sev = ({ s }: { s: string }) => <span className={`sec-chip ${SEV[s]?.[1] ?? 'muted'}`}>{SEV[s]?.[0] ?? s}</span>;
const Dot = ({ ok, warn, label }: { ok: boolean | null; warn?: boolean; label: string }) => <span className={`sec-chip ${ok == null ? 'muted' : ok ? 'ok' : warn ? 'warn' : 'bad'}`}><i />{label}</span>;

// ============================================================ Segurança
export function AdminSegurancaScreen() {
  const [tab, setTabState] = useState(tabOf());
  useEffect(() => { const h = () => setTabState(tabOf()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const setTab = (t: string) => { navigate(`/admin/seguranca?tab=${t}`, true); setTabState(t); };
  const [ipFilter, setIpFilter] = useState('');
  return (
    <Shell active="#/admin/seguranca" title="Segurança" sub="Proteções da plataforma, ataques em tempo real, firewall e quem tem acesso ao painel.">
      <Pills value={tab} set={setTab} opts={[['geral', 'Visão geral'], ['eventos', 'Eventos'], ['firewall', 'Firewall'], ['protecoes', 'Proteções'], ['acesso', 'Acessos'], ['auditoria', 'Auditoria']]} />
      {tab === 'geral' ? <Overview openIp={(ip) => { setIpFilter(ip); setTab('eventos'); }} /> : null}
      {tab === 'eventos' ? <Events initialIp={ipFilter} /> : null}
      {tab === 'firewall' ? <Firewall /> : null}
      {tab === 'protecoes' ? <Protections /> : null}
      {tab === 'acesso' ? <Access /> : null}
      {tab === 'auditoria' ? <Audit /> : null}
    </Shell>
  );
}

function Overview({ openIp }: { openIp: (ip: string) => void }) {
  const { toast } = useSession();
  const o = useAsync(() => get('/admin/security/overview'), []);
  useEffect(() => { const t = setInterval(() => void o.reload(true), 20_000); return () => clearInterval(t); }, []);
  const block = async (ip: string) => {
    try { await post('/admin/security/rules', { cidr: ip, action: 'block', reason: 'Bloqueado pela visão geral', hours: 24 * 7 }); toast(`${ip} bloqueado por 7 dias`); void o.reload(true); } catch (x: any) { toast(x.message, true); }
  };
  const lock = async (on: boolean) => { try { await put('/admin/security/settings', { lockdown: on }); toast(on ? 'Modo ataque ligado' : 'Modo ataque desligado'); void o.reload(true); } catch (x: any) { toast(x.message, true); } };
  const O = o.data;
  const max = Math.max(1, ...(O?.series ?? []).map((x: any) => x.n));
  return (
    <State a={o}>
      {O ? (
        <>
          <section className={`sec-alert${O.lockdown ? ' on' : ''}`}>
            <div><b>{O.lockdown ? 'Modo ataque LIGADO' : 'Modo ataque'}</b><span>{O.lockdown ? 'CAPTCHA mais difícil em todos os acessos, limites pela metade e bloqueio automático mais rápido.' : 'Ligue se perceber um ataque em andamento: endurece todas as proteções na hora.'}</span></div>
            <button type="button" className={`sa-btn${O.lockdown ? '' : ' danger'}`} onClick={() => void lock(!O.lockdown)}>{O.lockdown ? 'Desligar modo ataque' : 'Ligar modo ataque'}</button>
          </section>
          <div className="sec-top">
            <section className="sa-card sec-score">
              <div className={`sec-grade g${O.grade}`} style={{ ['--p' as any]: `${O.score}%` }}><b>{O.grade}</b><span>{O.score}/100</span></div>
              <div className="sec-score-txt"><h2>Postura de segurança</h2><p>{O.checks.filter((c: any) => c.ok).length} de {O.checks.length} proteções em dia{O.hostAt ? ` · servidor conferido ${ago(O.hostAt)}` : ''}.</p></div>
              <ul className="sec-checks">
                {O.checks.map((c: any) => (
                  <li key={c.key} className={c.ok ? 'ok' : 'bad'}><i aria-hidden="true">{c.ok ? '✓' : '!'}</i><div><b>{c.label}</b><span>{c.hint}</span></div></li>
                ))}
              </ul>
            </section>
            <div className="sec-side">
              <section className="sa-kpis sec-kpis">
                {[
                  ['Senhas erradas (24 h)', O.counters.failedLogins, O.counters.failedLogins > 20],
                  ['Acessos bloqueados', O.counters.blocked, false],
                  ['IPs bloqueados agora', O.counters.activeBans, false],
                  ['Varreduras de falhas', O.counters.scanners, O.counters.scanners > 0],
                  ['Excesso de requisições', O.counters.rateLimited, false],
                  ['CAPTCHA reprovados', O.counters.captchaFailed, false],
                  ['Logins com sucesso', O.counters.logins, false],
                  ['Bloqueados no sistema (fail2ban)', O.counters.hostBanned ?? '—', false],
                ].map(([k, v, hot]) => <div key={String(k)} className={`sa-kpi${hot ? ' hot' : ''}`}><span>{k}</span><b className="num">{String(v)}</b></div>)}
              </section>
              <section className="sa-card">
                <h2>Tentativas de ataque por hora</h2>
                <div className="sec-bars" role="img" aria-label="Eventos de ataque nas últimas 24 horas">
                  {O.series.map((x: any) => <span key={x.at} title={`${when(x.at)} · ${x.n}`} style={{ height: `${Math.max(2, (x.n / max) * 100)}%` }} className={x.n ? 'on' : ''} />)}
                </div>
                <div className="sec-bars-ax"><span>24 h atrás</span><span>agora</span></div>
              </section>
            </div>
          </div>
          <div className="sa-cols">
            <section className="sa-card">
              <h2>IPs mais agressivos (24 h)</h2>
              {O.topIps.length ? (
                <table className="sa-table"><thead><tr><th>IP</th><th className="r">Eventos</th><th>Último</th><th /></tr></thead>
                  <tbody>{O.topIps.map((x: any) => (
                    <tr key={x.ip}><td className="num"><button type="button" className="sec-link" onClick={() => openIp(x.ip)}>{x.ip}</button></td><td className="r num">{x.n}</td><td>{ago(x.last)}</td>
                      <td className="r">{x.banned ? <span className="sec-chip bad">Bloqueado</span> : <button type="button" className="sa-btn sm" onClick={() => void block(x.ip)}>Bloquear</button>}</td></tr>
                  ))}</tbody></table>
              ) : <p className="sa-empty">Nenhuma tentativa de ataque nas últimas 24 horas.</p>}
            </section>
            <section className="sa-card">
              <h2>Alertas importantes (7 dias)</h2>
              {O.recent.length ? <ul className="sec-feed">{O.recent.map((e: any) => (
                <li key={e.id}><Sev s={e.severity} /><div><b>{e.label}</b><span>{[e.ip, e.email, e.detail?.reason].filter(Boolean).join(' · ') || '—'}</span></div><em>{ago(e.at)}</em></li>
              ))}</ul> : <p className="sa-empty">Nenhum alerta alto ou crítico.</p>}
            </section>
          </div>
        </>
      ) : null}
    </State>
  );
}

function Events({ initialIp }: { initialIp: string }) {
  const [f, setF] = useState({ type: '', severity: '', ip: initialIp, q: '' });
  const [items, setItems] = useState<any[]>([]); const [next, setNext] = useState<number | null>(null); const [types, setTypes] = useState<any[]>([]); const [busy, setBusy] = useState(false);
  const load = async (before?: number) => {
    setBusy(true);
    const qs = new URLSearchParams(Object.entries({ ...f, ...(before ? { before: String(before) } : {}) }).filter(([, v]) => v) as [string, string][]);
    try { const r = await get(`/admin/security/events?limit=60&${qs}`); setTypes(r.types); setItems((cur) => (before ? [...cur, ...r.items] : r.items)); setNext(r.items.length === 60 ? r.next : null); } finally { setBusy(false); }
  };
  useEffect(() => { const t = setTimeout(() => void load(), 250); return () => clearTimeout(t); }, [f.type, f.severity, f.ip, f.q]);
  return (
    <section className="sa-card sa-table-wrap">
      <div className="sec-filters">
        <Select className="sa-in" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Tipo de evento"><option value="">Todos os eventos</option>{types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</Select>
        <Select className="sa-in" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })} aria-label="Gravidade"><option value="">Toda gravidade</option>{Object.entries(SEV).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</Select>
        <input className="sa-in num" placeholder="IP" value={f.ip} onChange={(e) => setF({ ...f, ip: e.target.value.trim() })} aria-label="Filtrar por IP" />
        <input className="sa-in" placeholder="Buscar e-mail, caminho, motivo…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Buscar" />
      </div>
      <table className="sa-table">
        <thead><tr><th>Quando</th><th>Gravidade</th><th>Evento</th><th>IP</th><th>Conta</th><th>Detalhe</th></tr></thead>
        <tbody>{items.map((e) => (
          <tr key={e.id}><td className="sa-nowrap">{when(e.at)}</td><td><Sev s={e.severity} /></td><td><b>{e.label}</b></td><td className="num">{e.ip ? <button type="button" className="sec-link" onClick={() => setF({ ...f, ip: e.ip })}>{e.ip}</button> : '—'}</td>
            <td>{e.email ?? '—'}</td><td className="sec-detail">{[e.path, ...Object.entries(e.detail ?? {}).filter(([k]) => !['ua'].includes(k)).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)].filter(Boolean).join(' · ') || '—'}</td></tr>
        ))}{!items.length && !busy ? <tr><td colSpan={6} className="sa-empty">Nenhum evento com estes filtros.</td></tr> : null}</tbody>
      </table>
      {next ? <div className="sa-row" style={{ padding: 12 }}><button type="button" className="sa-btn" disabled={busy} onClick={() => void load(next)}>{busy ? 'Carregando…' : 'Carregar mais'}</button></div> : null}
    </section>
  );
}

function Firewall() {
  const { toast } = useSession();
  const r = useAsync(() => get('/admin/security/rules'), []);
  const st = useAsync(() => get('/admin/security/settings'), []);
  const [filter, setFilter] = useState('all');
  const [ed, setEd] = useState<any>(null);
  const save = async () => {
    try { await post('/admin/security/rules', { cidr: ed.cidr.trim(), action: ed.action, scope: ed.scope, reason: ed.reason || undefined, hours: Number(ed.hours) || undefined }); toast(ed.action === 'block' ? 'Bloqueio criado' : 'Liberação criada'); setEd(null); void r.reload(true); }
    catch (x: any) { toast(x.message, true); }
  };
  const remove = async (x: any) => { if (!confirm(`Remover a regra ${x.cidr}?`)) return; try { await del(`/admin/security/rules/${x.id}`); toast('Regra removida'); void r.reload(true); } catch (e: any) { toast(e.message, true); } };
  const items = (r.data?.items ?? []).filter((x: any) => filter === 'all' || (filter === 'auto' ? x.source === 'auto' : x.action === filter));
  const myIp = st.data?.myIp;
  return (
    <>
      <section className="sa-card sec-explain">
        <p>O firewall da aplicação barra IPs e faixas antes de qualquer página ou API. Bloqueios automáticos vêm das proteções (senhas erradas, varreduras, excesso de requisições) e expiram sozinhos; reincidentes ficam 4× mais tempo. Uma regra <b>Permitir</b> vence qualquer bloqueio. Seu IP agora: <b className="num">{myIp ?? '—'}</b>.</p>
        <div className="sa-row">
          <button type="button" className="sa-btn danger" onClick={() => setEd({ cidr: '', action: 'block', scope: 'all', reason: '', hours: '' })}>Bloquear IP ou faixa</button>
          <button type="button" className="sa-btn" onClick={() => setEd({ cidr: '', action: 'allow', scope: 'all', reason: '', hours: '' })}>Liberar IP</button>
          {myIp ? <button type="button" className="sa-btn" onClick={() => setEd({ cidr: myIp, action: 'allow', scope: 'admin', reason: 'Meu acesso ao painel', hours: '' })}>Liberar meu IP no painel</button> : null}
        </div>
      </section>
      <Pills value={filter} set={setFilter} opts={[['all', 'Todas'], ['block', 'Bloqueios'], ['allow', 'Liberações'], ['auto', 'Automáticas']]} />
      <section className="sa-card sa-table-wrap">
        <State a={r}>
          <table className="sa-table">
            <thead><tr><th>IP ou faixa</th><th>Ação</th><th>Origem</th><th>Motivo</th><th>Validade</th><th className="r">Acessos barrados</th><th>Criada</th><th /></tr></thead>
            <tbody>{items.map((x: any) => (
              <tr key={x.id} className={x.active ? '' : 'sec-off'}><td className="num"><b>{x.cidr}</b></td>
                <td>{x.action === 'block' ? <span className="sec-chip bad">Bloquear</span> : <span className="sec-chip ok">Permitir{x.scope === 'admin' ? ' · painel' : ''}</span>}</td>
                <td>{x.source === 'auto' ? 'Automática' : 'Manual'}</td><td>{x.reason ?? '—'}</td><td>{left(x.expiresAt)}</td><td className="r num">{x.hits}</td><td>{when(x.createdAt)}</td>
                <td className="r"><button type="button" className="sa-btn sm" onClick={() => void remove(x)}>Remover</button></td></tr>
            ))}{!items.length ? <tr><td colSpan={8} className="sa-empty">Nenhuma regra aqui.</td></tr> : null}</tbody>
          </table>
        </State>
      </section>
      {ed ? (
        <Drawer title={ed.action === 'block' ? 'Bloquear IP ou faixa' : 'Liberar IP ou faixa'} onClose={() => setEd(null)} foot={<button type="button" className={`sa-btn ${ed.action === 'block' ? 'danger' : 'pri'}`} onClick={() => void save()}>{ed.action === 'block' ? 'Bloquear' : 'Liberar'}</button>}>
          <F label="IP ou faixa (CIDR)" hint="Ex.: 203.0.113.7, 203.0.113.0/24 ou 2001:db8::/48"><input className="sa-in num" value={ed.cidr} onChange={(e) => setEd({ ...ed, cidr: e.target.value })} autoFocus /></F>
          {ed.action === 'allow' ? <F label="Vale para"><Pills value={ed.scope} set={(v) => setEd({ ...ed, scope: v })} opts={[['all', 'Todo o site (ignora bloqueios)'], ['admin', 'Só o painel admin']]} /></F> : null}
          <F label="Motivo"><input className="sa-in" value={ed.reason} onChange={(e) => setEd({ ...ed, reason: e.target.value })} placeholder={ed.action === 'block' ? 'Ex.: tentativa de invasão' : 'Ex.: escritório'} /></F>
          <F label="Validade"><Select className="sa-in" value={ed.hours} onChange={(e) => setEd({ ...ed, hours: e.target.value })}><option value="">Permanente</option><option value="1">1 hora</option><option value="24">24 horas</option><option value="168">7 dias</option><option value="720">30 dias</option></Select></F>
        </Drawer>
      ) : null}
    </>
  );
}

function Protections() {
  const { toast } = useSession();
  const a = useAsync(() => get('/admin/security/settings'), []);
  const [f, setF] = useState<any>(null);
  useEffect(() => { if (a.data) setF(a.data); }, [a.data]);
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const save = async () => {
    const { myIp: _a, myIpAllowed: _b, myMfa: _c, ...body } = f;
    try { const r = await put('/admin/security/settings', body); setF(r); toast('Proteções salvas'); } catch (x: any) { toast(x.message, true); void a.reload(true); }
  };
  const allowMe = async () => { try { await post('/admin/security/rules', { cidr: f.myIp, action: 'allow', scope: 'admin', reason: 'Meu acesso ao painel' }); toast('Seu IP foi liberado no painel'); void a.reload(true); } catch (x: any) { toast(x.message, true); } };
  const num = (k: string, label: string, hint: string, min: number, max: number) => <F label={label} hint={hint}><input className="sa-in num" type="number" min={min} max={max} value={f[k]} onChange={(e) => set(k, Number(e.target.value))} /></F>;
  return (
    <State a={a}>
      {f ? (
        <>
          <div className="sa-cols">
            <section className="sa-card">
              <h2>CAPTCHA anti-robô</h2>
              <p className="sa-mu">Invisível para pessoas: o navegador resolve um desafio criptográfico em cerca de 1 segundo, sem clicar em imagens. Para robôs em massa fica caro.</p>
              <Pills value={f.captchaMode} set={(v) => set('captchaMode', v)} opts={[['adaptive', 'Adaptativo'], ['always', 'Sempre'], ['off', 'Desligado']]} />
              <p className="sa-mu">{f.captchaMode === 'adaptive' ? 'Cadastro e código por WhatsApp sempre; login só depois de 2 senhas erradas do mesmo IP. Recomendado.' : f.captchaMode === 'always' ? 'Todo login, cadastro e código por WhatsApp passam pelo desafio.' : 'Sem CAPTCHA (o modo ataque religa).'}</p>
            </section>
            <section className="sa-card">
              <h2>Bloqueio automático de atacantes</h2>
              <Toggle on={f.autoBan} set={(v) => set('autoBan', v)} label={f.autoBan ? 'Ligado' : 'Desligado'} />
              <div className="sa-grid">
                {num('banFailedLogins', 'Senhas erradas', 'em 15 min, por IP', 3, 100)}
                {num('banScannerHits', 'Varreduras de falhas', '/.env, /wp-login…', 2, 50)}
                {num('banRateLimitHits', 'Excesso de requisições', 'em 15 min', 5, 500)}
                {num('banCaptchaFailures', 'CAPTCHA reprovados', 'em 15 min', 3, 100)}
                {num('banMinutes', 'Duração do 1º bloqueio (min)', 'reincidente: 4× mais, até 30 dias', 5, 10080)}
                {num('eventRetentionDays', 'Guardar eventos por (dias)', 'depois disso são apagados', 7, 365)}
              </div>
            </section>
          </div>
          <div className="sa-cols">
            <section className="sa-card">
              <h2>2FA obrigatória para administradores</h2>
              <p className="sa-mu">Com isso ligado, nenhum administrador usa o painel sem o código do app autenticador. Quem ainda não tem 2FA só consegue ativá-la.</p>
              <Toggle on={f.requireAdminMfa} set={(v) => set('requireAdminMfa', v)} label={f.requireAdminMfa ? 'Obrigatória' : 'Opcional'} />
              {!f.myMfa ? <p className="sa-err">Ative a sua 2FA em Acessos antes de exigir dos outros.</p> : null}
            </section>
            <section className="sa-card">
              <h2>Painel admin só por IP liberado</h2>
              <p className="sa-mu">O painel admin (e a API dele) só responde para IPs com regra "Permitir". Ideal com IP fixo no escritório. Seu IP: <b className="num">{f.myIp ?? '—'}</b> {f.myIpAllowed ? '(liberado)' : '(não liberado)'}.</p>
              <Toggle on={f.adminIpAllowlist} set={(v) => set('adminIpAllowlist', v)} label={f.adminIpAllowlist ? 'Restrito' : 'Qualquer IP (com senha + 2FA)'} />
              {!f.myIpAllowed && f.myIp ? <div className="sa-row"><button type="button" className="sa-btn" onClick={() => void allowMe()}>Liberar meu IP</button></div> : null}
            </section>
          </div>
          <div className="sa-row"><button type="button" className="sa-btn pri" onClick={() => void save()}>Salvar proteções</button></div>
        </>
      ) : null}
    </State>
  );
}

function Access() {
  const { toast, me } = useSession();
  const mfa = useAsync(() => get('/me/mfa'), []);
  const admins = useAsync(() => get('/admin/security/admins'), []);
  const [scope, setScope] = useState('admins');
  const sessions = useAsync(() => get(`/admin/security/sessions?scope=${scope}`), [scope]);
  const [setup, setSetup] = useState<any>(null); const [code, setCode] = useState(''); const [codes, setCodes] = useState<string[] | null>(null);
  const [newAdmin, setNewAdmin] = useState<any>(null); const [secret, setSecret] = useState<any>(null);
  const [ask, setAsk] = useState<{ kind: 'disable' | 'recovery' } | null>(null);
  const startSetup = async () => { try { setSetup(await post('/me/mfa/setup', {})); setCode(''); } catch (x: any) { toast(x.message, true); } };
  const confirmSetup = async () => { try { const r = await post('/me/mfa/confirm', { code }); setCodes(r.recoveryCodes); setSetup(null); toast('Verificação em 2 etapas ativada'); void mfa.reload(true); void admins.reload(true); } catch (x: any) { toast(x.message, true); } };
  const confirmAsk = async () => {
    try {
      if (ask?.kind === 'disable') { await post('/me/mfa/disable', { code }); toast('2FA desativada'); }
      else { const r = await post('/me/mfa/recovery', { code }); setCodes(r.recoveryCodes); }
      setAsk(null); setCode(''); void mfa.reload(true); void admins.reload(true);
    } catch (x: any) { toast(x.message, true); }
  };
  const create = async () => { try { const r = await post('/admin/security/admins', { name: newAdmin.name, email: newAdmin.email }); setNewAdmin(null); setSecret({ title: 'Administrador criado', ...r }); void admins.reload(true); } catch (x: any) { toast(x.message, true); } };
  const reset = async (a: any) => { if (!confirm(`Gerar uma nova senha para ${a.email}? As sessões dele serão encerradas.`)) return; try { const r = await post(`/admin/security/admins/${a.id}/reset`, {}); setSecret({ title: 'Nova senha gerada', ...r }); } catch (x: any) { toast(x.message, true); } };
  const toggle = async (a: any) => { if (!confirm(a.disabled ? `Reativar ${a.email}?` : `Desativar ${a.email}? Ele perde o acesso na hora.`)) return; try { await post(`/admin/security/admins/${a.id}/disable`, { disabled: !a.disabled }); toast(a.disabled ? 'Reativado' : 'Desativado'); void admins.reload(true); void sessions.reload(true); } catch (x: any) { toast(x.message, true); } };
  const revoke = async (s: any) => { try { await del(`/admin/security/sessions/${s.id}`); toast('Sessão encerrada'); void sessions.reload(true); } catch (x: any) { toast(x.message, true); } };
  const revokeAll = async () => { if (!confirm(scope === 'all' ? 'Encerrar TODAS as sessões (lojas e admins)? Todo mundo terá de entrar de novo.' : 'Encerrar as sessões de todos os administradores (inclusive a sua)?')) return; try { const r = await post('/admin/security/sessions/revoke-all', { scope }); toast(`${r.revoked} sessão(ões) encerrada(s)`); void sessions.reload(true); } catch (x: any) { toast(x.message, true); } };
  const M = mfa.data;
  return (
    <>
      <section className="sa-card sec-mfa">
        <div className="sec-mfa-head">
          <div><h2>Sua verificação em 2 etapas</h2><p className="sa-mu">{me?.user?.email} · além da senha, um código de 6 dígitos do app autenticador (Google Authenticator, Authy, 1Password).</p></div>
          {M ? <Dot ok={M.enabled} label={M.enabled ? `Ativa · ${M.recoveryLeft} códigos de recuperação` : 'Desativada'} /> : null}
        </div>
        {M && !M.enabled && !setup ? <div className="sa-row"><button type="button" className="sa-btn pri" onClick={() => void startSetup()}>Ativar verificação em 2 etapas</button></div> : null}
        {setup ? (
          <div className="sec-setup">
            <img src={setup.qr} alt="QR code para o app autenticador" width={190} height={190} />
            <ol>
              <li>Abra o app autenticador e toque em <b>adicionar</b> → <b>ler QR code</b>.</li>
              <li>Sem câmera? Digite a chave: <code className="num">{setup.secret}</code> <button type="button" className="sa-btn sm" onClick={() => void copy(setup.secret.replace(/\s/g, ''), toast)}>Copiar</button></li>
              <li>Digite o código de 6 dígitos que aparecer:
                <div className="sa-row"><input className="sa-in num sec-code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" autoFocus />
                  <button type="button" className="sa-btn pri" disabled={code.length !== 6} onClick={() => void confirmSetup()}>Confirmar e ativar</button><button type="button" className="sa-btn" onClick={() => setSetup(null)}>Cancelar</button></div></li>
            </ol>
          </div>
        ) : null}
        {codes ? (
          <div className="sec-codes">
            <b>Guarde estes códigos de recuperação agora.</b><span>Cada um entra uma vez se você perder o celular. Eles não aparecem de novo.</span>
            <div className="sec-codes-grid">{codes.map((c) => <code key={c} className="num">{c}</code>)}</div>
            <div className="sa-row"><button type="button" className="sa-btn" onClick={() => void copy(codes.join('\n'), toast)}>Copiar todos</button><button type="button" className="sa-btn pri" onClick={() => setCodes(null)}>Já guardei</button></div>
          </div>
        ) : null}
        {M?.enabled && !codes ? (
          <div className="sa-row">
            <button type="button" className="sa-btn" onClick={() => { setAsk({ kind: 'recovery' }); setCode(''); }}>Gerar novos códigos de recuperação</button>
            {!M.required ? <button type="button" className="sa-btn danger" onClick={() => { setAsk({ kind: 'disable' }); setCode(''); }}>Desativar 2FA</button> : <span className="sa-mu">Obrigatória para administradores.</span>}
          </div>
        ) : null}
        {ask ? (
          <div className="sa-row"><input className="sa-in num sec-code" value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder={ask.kind === 'disable' ? 'código ou recuperação' : 'código do app'} autoFocus />
            <button type="button" className={`sa-btn ${ask.kind === 'disable' ? 'danger' : 'pri'}`} disabled={code.length < 6} onClick={() => void confirmAsk()}>{ask.kind === 'disable' ? 'Desativar' : 'Gerar códigos'}</button><button type="button" className="sa-btn" onClick={() => setAsk(null)}>Cancelar</button></div>
        ) : null}
      </section>

      <section className="sa-card sa-table-wrap">
        <div className="sec-sec-head"><h2>Administradores</h2><button type="button" className="sa-btn pri" onClick={() => setNewAdmin({ name: '', email: '' })}>+ Novo administrador</button></div>
        <State a={admins}>
          <table className="sa-table">
            <thead><tr><th>Nome</th><th>E-mail</th><th>2FA</th><th>Situação</th><th>Último acesso</th><th /></tr></thead>
            <tbody>{(admins.data?.items ?? []).map((a: any) => (
              <tr key={a.id}><td><b>{a.name}</b>{a.me ? <i className="sa-badge">você</i> : null}</td><td>{a.email}</td><td><Dot ok={a.mfa} label={a.mfa ? 'Ativa' : 'Sem 2FA'} /></td>
                <td>{a.disabled ? <span className="sec-chip bad">Desativado</span> : <span className="sec-chip ok">Ativo</span>}</td><td>{ago(a.lastSeenAt)}</td>
                <td className="r sa-nowrap">{!a.me ? <><button type="button" className="sa-btn sm" onClick={() => void reset(a)}>Nova senha</button> <button type="button" className={`sa-btn sm${a.disabled ? '' : ' danger'}`} onClick={() => void toggle(a)}>{a.disabled ? 'Reativar' : 'Desativar'}</button></> : null}</td></tr>
            ))}</tbody>
          </table>
        </State>
      </section>

      <section className="sa-card sa-table-wrap">
        <div className="sec-sec-head"><h2>Sessões ativas</h2><div className="sa-row"><Pills value={scope} set={setScope} opts={[['admins', 'Administradores'], ['all', 'Todas']]} /><button type="button" className="sa-btn danger" onClick={() => void revokeAll()}>Encerrar todas</button></div></div>
        <State a={sessions}>
          <table className="sa-table">
            <thead><tr><th>Pessoa</th><th>Dispositivo</th><th>IP</th><th>2FA</th><th>Entrou</th><th>Expira</th><th /></tr></thead>
            <tbody>{(sessions.data?.items ?? []).map((s: any) => (
              <tr key={s.id}><td><b>{s.name}</b>{s.mine ? <i className="sa-badge">você</i> : null}<em className="sa-mu">{s.email}{s.role !== 'platform_admin' ? ' · loja' : ''}</em></td><td>{s.device}</td><td className="num">{s.ip ?? '—'}</td>
                <td>{s.mfa ? <span className="sec-chip ok">Sim</span> : <span className="sec-chip muted">Não</span>}</td><td>{when(s.createdAt)}</td><td>{when(s.expiresAt)}</td>
                <td className="r"><button type="button" className="sa-btn sm" onClick={() => void revoke(s)}>Encerrar</button></td></tr>
            ))}{sessions.data && !sessions.data.items.length ? <tr><td colSpan={7} className="sa-empty">Nenhuma sessão ativa.</td></tr> : null}</tbody>
          </table>
        </State>
      </section>

      {newAdmin ? (
        <Drawer title="Novo administrador" onClose={() => setNewAdmin(null)} foot={<button type="button" className="sa-btn pri" onClick={() => void create()}>Criar e gerar senha</button>}>
          <F label="Nome"><input className="sa-in" value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} autoFocus /></F>
          <F label="E-mail" hint="A senha forte é gerada agora e mostrada uma vez só."><input className="sa-in" type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} /></F>
        </Drawer>
      ) : null}
      {secret ? (
        <Drawer title={secret.title} onClose={() => setSecret(null)} foot={<button type="button" className="sa-btn pri" onClick={() => setSecret(null)}>Já anotei</button>}>
          <p className="sa-mu">Passe por um canal seguro. A senha não aparece de novo; o administrador deve ativar a 2FA no primeiro acesso.</p>
          <F label="E-mail"><code className="sec-secret">{secret.email}</code></F>
          <F label="Senha"><code className="sec-secret num">{secret.password}</code></F>
          <div className="sa-row"><button type="button" className="sa-btn" onClick={() => void copy(`${secret.email}\n${secret.password}`, toast)}>Copiar e-mail e senha</button></div>
        </Drawer>
      ) : null}
    </>
  );
}

function Audit() {
  const a = useAsync(() => get('/admin/security/audit?limit=300'), []);
  const [q, setQ] = useState('');
  const items = (a.data?.items ?? []).filter((x: any) => !q || JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="sa-card sa-table-wrap">
      <div className="sec-filters"><input className="sa-in" placeholder="Buscar ação, pessoa, IP…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar na auditoria" /></div>
      <State a={a}>
        <table className="sa-table">
          <thead><tr><th>Quando</th><th>Ação</th><th>Quem</th><th>Alvo</th><th>IP</th></tr></thead>
          <tbody>{items.map((x: any) => <tr key={x.id}><td className="sa-nowrap">{x.when}</td><td><b>{x.action}</b></td><td>{x.actor ?? '—'}</td><td className="sec-detail">{x.target ?? '—'}</td><td className="num">{x.ip ?? '—'}</td></tr>)}
            {!items.length ? <tr><td colSpan={5} className="sa-empty">Nada registrado.</td></tr> : null}</tbody>
        </table>
      </State>
    </section>
  );
}

// ============================================================ Infraestrutura
const Meter = ({ pct, label, sub }: { pct: number; label: string; sub: string }) => (
  <div className="sec-meter"><div className="sec-meter-top"><span>{label}</span><b className="num">{Math.round(pct)}%</b></div><div className={`sec-meter-bar${pct >= 90 ? ' bad' : pct >= 75 ? ' warn' : ''}`}><i style={{ width: `${Math.min(100, Math.max(1, pct))}%` }} /></div><em>{sub}</em></div>
);
export function AdminInfraScreen() {
  const { toast } = useSession();
  const a = useAsync(() => get('/admin/infra/overview'), []);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const t = setInterval(() => void a.reload(true), 15_000); return () => clearInterval(t); }, []);
  const backup = async () => { setBusy(true); try { const r = await post('/admin/infra/backup', {}); toast(`Backup feito: ${r.file} (${bytes(r.size)})`); void a.reload(true); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); } };
  const I = a.data;
  const H = I?.host;
  const mem = I ? (1 - I.server.memory.available / I.server.memory.total) * 100 : 0;
  const disk = I?.server.disk ? (1 - I.server.disk.free / I.server.disk.total) * 100 : 0;
  const swap = I?.server.memory.swapTotal ? (1 - I.server.memory.swapFree / I.server.memory.swapTotal) * 100 : 0;
  const http = I?.app.http;
  const maxN = Math.max(1, ...(http?.series ?? []).map((x: any) => x.n));
  const lastBackup = I?.backups.app[0]?.at ?? null;
  return (
    <Shell active="#/admin/infra" title="Infraestrutura" sub="Saúde do servidor, da aplicação e dos serviços. Atualiza sozinha a cada 15 segundos." actions={<button type="button" className="sa-btn" onClick={() => void a.reload(true)}>Atualizar</button>}>
      <State a={a}>
        {I ? (
          <>
            <section className="sec-status">
              <Dot ok label={`Aplicação · ${dur(I.app.uptimeSec)} no ar`} />
              <Dot ok={I.whatsapp.evolution.ok} label={`WhatsApp (Evolution)${I.whatsapp.evolution.ok ? ` · ${I.whatsapp.evolution.ms} ms` : ' fora do ar'}`} />
              <Dot ok={I.database.quickCheck === 'ok'} label={`Banco ${I.database.quickCheck === 'ok' ? 'íntegro' : 'com problema'}`} />
              <Dot ok={I.tls.daysLeft == null ? null : I.tls.daysLeft > 14} warn label={I.tls.daysLeft == null ? 'HTTPS sem dados' : `HTTPS · ${I.tls.daysLeft} dias`} />
              <Dot ok={H ? H.ufw?.active === true : null} label={`Firewall do servidor${H?.ufw?.active ? ' ativo' : ''}`} />
              <Dot ok={H ? H.fail2ban?.active === true : null} label={`fail2ban${H?.fail2ban ? ` · ${H.fail2ban.banned ?? 0} bloqueados` : ''}`} />
              <Dot ok={lastBackup ? Date.now() - lastBackup < 26 * 3600_000 : false} warn label={lastBackup ? `Backup ${ago(lastBackup)}` : 'Sem backup'} />
              <Dot ok={H ? (H.updates?.security ?? 0) === 0 : null} warn label={H ? `${H.updates?.security ?? 0} atualizações de segurança${H.updates?.rebootRequired ? ' · reinício pendente' : ''}` : 'Atualizações sem dados'} />
            </section>
            <div className="sa-cols">
              <section className="sa-card">
                <h2>Servidor</h2>
                <p className="sa-mu">{I.server.hostname} · {I.server.os} · {I.server.cpus} vCPU · ligado há {dur(I.server.uptimeSec)}</p>
                <Meter pct={I.server.loadPct} label="CPU (carga de 1 min)" sub={`carga ${I.server.load.join(' / ')}`} />
                <Meter pct={mem} label="Memória" sub={`${bytes(I.server.memory.total - I.server.memory.available)} de ${bytes(I.server.memory.total)}`} />
                {I.server.disk ? <Meter pct={disk} label="Disco" sub={`${bytes(I.server.disk.total - I.server.disk.free)} de ${bytes(I.server.disk.total)} · ${bytes(I.server.disk.free)} livres`} /> : null}
                {I.server.memory.swapTotal ? <Meter pct={swap} label="Swap" sub={`${bytes(I.server.memory.swapTotal - I.server.memory.swapFree)} de ${bytes(I.server.memory.swapTotal)}`} /> : null}
              </section>
              <section className="sa-card">
                <h2>Aplicação</h2>
                <dl className="sec-dl">
                  <div><dt>Node.js</dt><dd className="num">{I.app.node} · {I.app.env}</dd></div>
                  <div><dt>Memória do processo</dt><dd className="num">{bytes(I.app.rss)}</dd></div>
                  <div><dt>Requisições/min</dt><dd className="num">{http?.perMinute ?? 0}</dd></div>
                  <div><dt>Tempo de resposta</dt><dd className="num">p50 {http?.p50 ?? 0} ms · p95 {http?.p95 ?? 0} ms</dd></div>
                  <div><dt>Erros (15 min)</dt><dd className="num">{http?.errors5xx15m ?? 0} de servidor · {http?.errors4xx15m ?? 0} de cliente</dd></div>
                  <div><dt>Atraso do event loop</dt><dd className="num">{I.app.loopP99Ms ?? '—'} ms (p99)</dd></div>
                  <div><dt>Painéis ao vivo</dt><dd className="num">{I.app.sse} conexões</dd></div>
                  <div><dt>Rotina de jobs</dt><dd>{ago(I.app.lastJobTickAt)}</dd></div>
                </dl>
                <h3 className="sa-h3">Requisições na última hora</h3>
                <div className="sec-bars sm" role="img" aria-label="Requisições por minuto na última hora">
                  {(http?.series ?? []).map((x: any) => <span key={x.minute} title={`${when(x.minute)} · ${x.n} req${x.errors ? ` · ${x.errors} erros` : ''}`} className={x.errors ? 'err' : x.n ? 'on' : ''} style={{ height: `${Math.max(2, (x.n / maxN) * 100)}%` }} />)}
                </div>
              </section>
            </div>
            <div className="sa-cols">
              <section className="sa-card">
                <h2>Banco de dados</h2>
                <dl className="sec-dl">
                  <div><dt>Tamanho</dt><dd className="num">{bytes(I.database.sizeBytes)} · WAL {bytes(I.database.walBytes)}</dd></div>
                  <div><dt>Integridade</dt><dd>{I.database.quickCheck === 'ok' ? 'OK' : I.database.quickCheck}</dd></div>
                  {Object.entries(I.database.counts).map(([k, v]) => <div key={k}><dt>{({ tenants: 'Lojas', users: 'Usuários', customers: 'Clientes', conversations: 'Conversas', messages: 'Mensagens', products: 'Produtos', invoices: 'Faturas', security_events: 'Eventos de segurança', audit_log: 'Auditoria' } as any)[k] ?? k}</dt><dd className="num">{Number(v).toLocaleString('pt-BR')}</dd></div>)}
                </dl>
              </section>
              <section className="sa-card">
                <h2>WhatsApp e HTTPS</h2>
                <dl className="sec-dl">
                  <div><dt>Evolution API</dt><dd>{I.whatsapp.evolution.ok ? `Online${I.whatsapp.evolution.version ? ` · v${I.whatsapp.evolution.version}` : ''} · ${I.whatsapp.evolution.ms} ms` : 'Fora do ar'}</dd></div>
                  <div><dt>Chips conectados</dt><dd className="num">{I.whatsapp.instances.connected} de {I.whatsapp.instances.total}{I.whatsapp.instances.browser ? ` · ${I.whatsapp.instances.browser} no navegador da loja` : ''}</dd></div>
                  <div><dt>Domínio</dt><dd>{I.tls.host ?? '—'}</dd></div>
                  <div><dt>Certificado</dt><dd>{I.tls.validTo ? `${I.tls.issuer ?? ''} · vence ${new Date(I.tls.validTo).toLocaleDateString('pt-BR')} (renova sozinho)` : '—'}</dd></div>
                </dl>
              </section>
            </div>
            <div className="sa-cols">
              <section className="sa-card">
                <div className="sec-sec-head"><h2>Backups</h2><button type="button" className="sa-btn pri" disabled={busy} onClick={() => void backup()}>{busy ? 'Fazendo backup…' : 'Fazer backup agora'}</button></div>
                <p className="sa-mu">Banco do app: cópia consistente e comprimida todo dia (14 mais recentes). WhatsApp (Evolution): cópia diária feita pelo servidor (7 mais recentes).</p>
                <table className="sa-table"><thead><tr><th>Arquivo</th><th>Quando</th><th className="r">Tamanho</th></tr></thead>
                  <tbody>{[...I.backups.app.map((b: any) => ({ ...b, k: 'app' })), ...I.backups.evolution.map((b: any) => ({ ...b, k: 'evo' }))].slice(0, 12).map((b: any) => (
                    <tr key={b.k + b.file}><td className="num">{b.file}</td><td>{when(b.at)}</td><td className="r num">{bytes(b.size)}</td></tr>
                  ))}{!I.backups.app.length && !I.backups.evolution.length ? <tr><td colSpan={3} className="sa-empty">Nenhum backup ainda.</td></tr> : null}</tbody></table>
              </section>
              <section className="sa-card">
                <h2>Sistema operacional</h2>
                {H ? (
                  <dl className="sec-dl">
                    <div><dt>Firewall (ufw)</dt><dd>{H.ufw?.active ? `Ativo · portas ${H.ufw.ports ?? '—'}` : 'Desligado'}</dd></div>
                    <div><dt>fail2ban</dt><dd>{H.fail2ban?.active ? (H.fail2ban.jails ?? []).map((j: any) => `${j.name}: ${j.banned} agora / ${j.total} no total`).join(' · ') || 'Ativo' : 'Desligado'}</dd></div>
                    <div><dt>SSH</dt><dd>{H.ssh ? `${H.ssh.passwordAuth ? 'Aceita senha' : 'Só chave (senha recusada)'} · root: ${H.ssh.rootLogin}` : '—'}</dd></div>
                    <div><dt>Atualizações</dt><dd>{H.updates ? `${H.updates.security} de segurança · ${H.updates.total} no total${H.updates.rebootRequired ? ' · reinício pendente' : ''} (instalam sozinhas)` : '—'}</dd></div>
                    <div><dt>Proxy HTTPS (Caddy)</dt><dd>{H.caddy?.active ? 'Ativo' : 'Parado'}</dd></div>
                    {(H.docker ?? []).map((c: any) => <div key={c.name}><dt>Contêiner {c.name}</dt><dd>{c.status}</dd></div>)}
                    <div><dt>Conferido</dt><dd>{ago(H.at)}{H.stale ? ' (desatualizado)' : ''}</dd></div>
                  </dl>
                ) : <p className="sa-empty">Sem dados do sistema (o coletor do servidor ainda não rodou).</p>}
              </section>
            </div>
          </>
        ) : null}
      </State>
    </Shell>
  );
}
