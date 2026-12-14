import React, { useState } from 'react';
import { get, post, patch } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { WebSidebar } from '../components/WebSidebar';

/**
 * Equipe da loja (várias pessoas na mesma conta). A dona cria a conta de cada pessoa (e-mail e senha) e escolhe o que ela
 * atende: filas do fluxo e chips. Quem atende vê as conversas com a IA ou aguardando nas filas dela; quando alguém puxa
 * uma conversa, ela some para os outros (a dona continua vendo tudo). Conversas podem ser transferidas entre as pessoas.
 */
type Perms = { queues: string[] | null; chips: string[] | null; seeAll: boolean };
const ALL: Perms = { queues: null, chips: null, seeAll: false };

const back = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;

/** Escolha visual de filas ou chips: "Todas" ou as que a pessoa atende. */
function Pick({ label, all, items, value, onChange }: { label: string; all: string; items: { id: string; name: string; color?: string }[]; value: string[] | null; onChange: (v: string[] | null) => void }) {
  const toggle = (id: string) => {
    const cur = value ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    onChange(next);
  };
  return (
    <div className="tm-pick" role="group" aria-label={label}>
      <span className="sp-label">{label}</span>
      <div className="tm-pills">
        <button type="button" className={`tm-pill${value === null ? ' on' : ''}`} aria-pressed={value === null} onClick={() => onChange(value === null ? [] : null)}>{all}</button>
        {items.map((it) => {
          const on = value !== null && value.includes(it.id);
          return <button key={it.id} type="button" className={`tm-pill${on ? ' on' : ''}`} aria-pressed={on} disabled={value === null} onClick={() => toggle(it.id)}>{it.color ? <i style={{ background: it.color }} /> : null}{it.name}</button>;
        })}
      </div>
      {value !== null && !value.length ? <span className="tm-warn">Nenhuma escolhida: a pessoa só vê as conversas que forem passadas para ela.</span> : null}
    </div>
  );
}

function PermsEditor({ team, role, setRole, perms, setPerms }: { team: any; role: string; setRole: (r: string) => void; perms: Perms; setPerms: (p: Perms) => void }) {
  return (
    <div className="tm-perms">
      <div className="tm-pick" role="radiogroup" aria-label="Função">
        <span className="sp-label">Função</span>
        <div className="tm-pills">
          {[['agent', 'Atendente'], ['owner', 'Dona da loja (acesso total)']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={role === k} className={`tm-pill${role === k ? ' on' : ''}`} onClick={() => setRole(k)}>{l}</button>)}
        </div>
      </div>
      {role === 'agent' ? <>
        <Pick label="Filas que atende" all="Todas as filas" items={team.queues.map((q: any) => ({ id: q.key, name: q.name, color: q.color }))} value={perms.queues} onChange={(queues) => setPerms({ ...perms, queues })} />
        {team.chips.length > 1 ? <Pick label="Chips que atende" all="Todos os chips" items={team.chips.map((c: any) => ({ id: c.id, name: c.label }))} value={perms.chips} onChange={(chips) => setPerms({ ...perms, chips })} /> : null}
        <label className="tm-switch">
          <button type="button" role="switch" aria-checked={perms.seeAll} className={`tm-sw${perms.seeAll ? ' on' : ''}`} onClick={() => setPerms({ ...perms, seeAll: !perms.seeAll })}><i /></button>
          <span><b>Vê também as conversas dos outros</b><small>Para quem supervisiona: enxerga todas as conversas e clientes, inclusive as de outras pessoas.</small></span>
        </label>
      </> : <p className="sp-note">A dona vê e faz tudo: conversas de todos, fluxo, chips, equipe e assinatura.</p>}
    </div>
  );
}

function NewMember({ team, onDone, onCancel }: { team: any; onDone: () => void; onCancel: () => void }) {
  const { toast } = useSession();
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [role, setRole] = useState('agent'); const [perms, setPerms] = useState<Perms>(ALL);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const save = async (e: any) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await post('/team/members', { name, email, password: pw, role, perms }); toast(`${name.split(' ')[0]} já pode entrar com o e-mail e a senha`); onDone(); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form className="sp-card tm-new" onSubmit={save} aria-label="Adicionar pessoa">
      <div className="sp-card-head"><h2>Nova pessoa na equipe</h2><span className="sp-muted">Passe o e-mail e a senha para ela entrar no painel ou no celular.</span></div>
      <div className="tm-fields">
        <label className="tm-f"><span className="sp-label">Nome</span><input value={name} onChange={(e: any) => setName(e.target.value)} required maxLength={80} placeholder="Miguel Souza" /></label>
        <label className="tm-f"><span className="sp-label">E-mail</span><input type="email" value={email} onChange={(e: any) => setEmail(e.target.value)} required placeholder="miguel@sualoja.com.br" autoComplete="off" /></label>
        <label className="tm-f"><span className="sp-label">Senha</span><input type="text" value={pw} onChange={(e: any) => setPw(e.target.value)} required minLength={8} placeholder="8+ com maiúscula, minúscula e número" autoComplete="new-password" /></label>
      </div>
      <PermsEditor team={team} role={role} setRole={setRole} perms={perms} setPerms={setPerms} />
      {err ? <p className="tm-err" role="alert">{err}</p> : null}
      <div className="tm-row"><button type="button" className="sp-btn" onClick={onCancel}>Cancelar</button><button className="sp-btn pri" disabled={busy}>{busy ? 'Criando…' : 'Criar conta'}</button></div>
    </form>
  );
}

function Member({ m, team, owner, onChanged }: { m: any; team: any; owner: boolean; onChanged: () => void }) {
  const { toast } = useSession();
  const [edit, setEdit] = useState(false);
  const [role, setRole] = useState(m.role); const [perms, setPerms] = useState<Perms>(m.perms ?? ALL);
  const [pw, setPw] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<any>, ok: string) => { setBusy(true); try { await fn(); toast(ok); onChanged(); return true; } catch (x: any) { toast(x.message, true); return false; } finally { setBusy(false); } };
  const qName = (k: string) => team.queues.find((q: any) => q.key === k)?.name ?? k;
  const cName = (id: string) => team.chips.find((c: any) => c.id === id)?.label ?? 'chip';
  const p: Perms = m.perms ?? ALL;
  const scope = m.role === 'owner' ? 'Tudo' : p.seeAll ? 'Todas as conversas' : `${p.queues === null ? 'Todas as filas' : p.queues.length ? p.queues.map(qName).join(', ') : 'Nenhuma fila'}${team.chips.length > 1 ? ` · ${p.chips === null ? 'todos os chips' : p.chips.length ? p.chips.map(cName).join(', ') : 'nenhum chip'}` : ''}`;
  return (
    <li className={`tm-m${m.active ? '' : ' off'}`} data-member={m.email}>
      <div className="tm-top">
        <span className="tm-av" aria-hidden="true">{m.initials}</span>
        <div className="tm-id">
          <span className="tm-l1"><b>{m.name}</b>{m.me ? <span className="sp-chip muted">você</span> : null}<span className={`sp-chip ${m.role === 'owner' ? 'info' : 'muted'}`}>{m.role === 'owner' ? 'Dona' : 'Atendente'}</span>{m.active ? <span className={`sp-chip ${m.online ? 'ok' : 'muted'}`}><i />{m.online ? 'Online' : 'Ausente'}</span> : <span className="sp-chip bad">Desativada</span>}</span>
          <span className="sp-muted">{m.email} · {m.open === 1 ? '1 conversa aberta' : `${m.open} conversas abertas`} · {m.conversations} no mês</span>
          <span className="tm-scope"><span className="sp-label">Atende</span> {scope}</span>
        </div>
        {owner && !m.me ? <div className="tm-acts">
          {m.active ? <button type="button" className="sp-btn sm" onClick={() => { setEdit(!edit); setRole(m.role); setPerms(m.perms ?? ALL); }} aria-expanded={edit}>{edit ? 'Fechar' : 'Editar'}</button> : null}
          {m.active ? <button type="button" className="sp-btn sm" onClick={() => setPw(pw === null ? '' : null)}>Trocar senha</button> : null}
          <button type="button" className="sp-link" disabled={busy} onClick={() => { if (m.active && !confirm(`Desativar ${m.name}? A pessoa sai do painel e as conversas dela ficam aguardando alguém puxar.`)) return; void act(() => patch(`/team/members/${m.id}`, { active: !m.active }), m.active ? `${m.name.split(' ')[0]} desativada` : `${m.name.split(' ')[0]} reativada`); }}>{m.active ? 'Desativar' : 'Reativar'}</button>
        </div> : null}
      </div>
      {pw !== null ? (
        <form className="tm-pw" onSubmit={async (e: any) => { e.preventDefault(); if (await act(() => post(`/team/members/${m.id}/password`, { password: pw }), `Senha nova de ${m.name.split(' ')[0]} salva: ela sai dos aparelhos e entra com a nova`)) setPw(null); }}>
          <label className="tm-f"><span className="sp-label">Senha nova para {m.name.split(' ')[0]}</span><input type="text" value={pw} onChange={(e: any) => setPw(e.target.value)} minLength={8} required autoComplete="new-password" autoFocus /></label>
          <button className="sp-btn sm pri" disabled={busy}>Salvar senha</button>
        </form>
      ) : null}
      {edit ? (
        <div className="tm-edit">
          <PermsEditor team={team} role={role} setRole={setRole} perms={perms} setPerms={setPerms} />
          <div className="tm-row"><button type="button" className="sp-btn" onClick={() => setEdit(false)}>Cancelar</button><button type="button" className="sp-btn pri" disabled={busy} onClick={async () => { if (await act(() => patch(`/team/members/${m.id}`, { role, perms }), 'Equipe atualizada')) setEdit(false); }}>Salvar</button></div>
        </div>
      ) : null}
    </li>
  );
}

function TeamPage({ showTitle = true }: { showTitle?: boolean }) {
  const { me } = useSession();
  const owner = me?.user?.role === 'owner';
  const team = useAsync(() => get('/team'), []);
  const [adding, setAdding] = useState(false);
  useLiveEvent((e) => { if (e.type === 'ConversationAssigned') void team.reload(true); });
  const t = team.data;
  const active = t ? t.members.filter((m: any) => m.active) : [];
  return (
    <div className="sp-page tm">
      {showTitle ? <header className="sp-head"><h1>Equipe</h1><p>Cada pessoa entra com o próprio e-mail e senha. A dona escolhe as filas e os chips que cada uma atende.</p></header> : null}
      {t ? <>
        <section className="sp-card tm-sum">
          <div className="tm-stats">
            <span><b className="num">{active.length}</b><small>{active.length === 1 ? 'pessoa' : 'pessoas'}</small></span>
            <span><b className="num">{active.filter((m: any) => m.online).length}</b><small>online agora</small></span>
            <span><b className="num">{t.waiting}</b><small>{t.waiting === 1 ? 'conversa aguardando' : 'conversas aguardando'}</small></span>
          </div>
          <p className="sp-note">Conversas com a IA aparecem para todo mundo que atende a fila. Quem <b>puxa</b> a conversa fica com ela e ela some para os outros. Dá para <b>transferir</b> pelo topo da conversa. Nas filas marcadas como <b>quem puxar primeiro</b> (no Fluxo), quando a IA chama alguém a conversa fica aguardando até uma pessoa puxar.</p>
          {owner && !adding ? <button type="button" className="sp-btn pri" onClick={() => setAdding(true)}>+ Adicionar pessoa</button> : null}
        </section>
        {adding ? <NewMember team={t} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); void team.reload(true); }} /> : null}
        <ul className="tm-list" aria-label="Pessoas da equipe">
          {t.members.map((m: any) => <Member key={m.id + JSON.stringify(m.perms) + m.role + m.active} m={m} team={t} owner={owner} onChanged={() => void team.reload(true)} />)}
        </ul>
        {t.invites.length ? <p className="sp-note">Convites antigos ainda abertos: {t.invites.map((i: any) => i.email).join(', ')}. Agora é só criar a conta da pessoa acima.</p> : null}
      </> : <p className="sp-note">Carregando a equipe…</p>}
    </div>
  );
}

/** Celular: barra com voltar + a equipe. */
export function EquipeScreen() {
  const { theme } = useSession();
  return (
    <div className={`rf s-Assinatura sp-mob ${theme}`}>
      <main className="app-scroll sp-mob-main">
        <header className="sp-mhead"><a href="#/perfil" aria-label="Voltar para o perfil" className="sp-back">{back}</a><h1>Equipe</h1><span aria-hidden="true" /></header>
        <TeamPage showTitle={false} />
      </main>
    </div>
  );
}

/** Web: menu lateral + a equipe. */
export function WebEquipeScreen() {
  const { theme } = useSession();
  return (
    <div className={`rf s-Web-Assinatura sp-web ${theme}`}>
      <WebSidebar active="equipe" />
      <main className="sp-web-main"><TeamPage /></main>
    </div>
  );
}
