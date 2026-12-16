import React, { useEffect, useState } from 'react';
import { get, post, patch, del } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';
import { QrModal } from './QrModal';
import { WhatsAppMode, useExtension } from './WhatsAppMode';

/**
 * Chips do WhatsApp da loja e onde cada um roda: no servidor (QR code aqui) ou num computador da loja com o programa do
 * Windows (um computador pode rodar vários chips; a sessão muda de lugar sem QR). A dona escolhe tudo por aqui; o
 * programa só recebe os chips que ela colocou nele.
 */
const SETUP = '/downloads/Recuperafone-Instalador.exe';

const STATUS: Record<string, [string, string]> = {
  connected: ['Conectado', 'ok'], qr_pending: ['Aguardando QR', 'warn'], disconnected: ['Desconectado', 'bad'], banned: ['Bloqueado', 'bad'],
};
const ago = (t: number | null) => {
  if (!t) return 'nunca';
  const m = Math.round((Date.now() - t) / 60_000);
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias`;
};

function Inline({ value, onSave, label }: { value: string; onSave: (v: string) => Promise<void>; label: string }) {
  const [edit, setEdit] = useState(false); const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  if (!edit) return <button type="button" className="chm-name" onClick={() => setEdit(true)} title={`Renomear ${label}`}>{value}<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></svg></button>;
  const done = async () => { setEdit(false); if (v.trim() && v.trim() !== value) await onSave(v.trim()); else setV(value); };
  return <input className="chm-input" autoFocus aria-label={`Nome do ${label}`} value={v} maxLength={40} onChange={(e: any) => setV(e.target.value)} onBlur={() => void done()} onKeyDown={(e: any) => { if (e.key === 'Enter') void done(); if (e.key === 'Escape') { setV(value); setEdit(false); } }} />;
}

/** Configuração › WhatsApp da dona: chips e computadores; fora do programa, também as outras formas (extensão). */
export function ChipsPanel({ onChanged }: { onChanged: () => void }) {
  const present = useExtension();
  const inApp = !!present && /Windows/.test(present);
  return (
    <>
      <ChipsManager inApp={inApp} />
      {inApp ? null : <details className="sp-card chm-more"><summary>Outras formas de conectar o chip principal (extensão do Chrome)</summary><WhatsAppMode canEdit onChanged={onChanged} /></details>}
    </>
  );
}

export function ChipsManager({ inApp = false }: { inApp?: boolean }) {
  const { toast, reloadMe } = useSession();
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [qr, setQr] = useState<{ id: string; create: boolean; label: string } | null>(null);
  const load = async () => { try { setData(await get('/whatsapp/chips')); } catch (e: any) { if (e.status !== 403) toast(e.message, true); } };
  useEffect(() => { void load(); const t = setInterval(load, 15_000); return () => clearInterval(t); }, []);
  useLiveEvent((e) => { if (e.type === 'InstanceStatusChanged') void load(); });
  if (!data) return null;
  const chips: any[] = data.chips; const devices: any[] = data.devices; const members: any[] = data.members ?? [];

  const run = async (key: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(key);
    try { const r = await fn(); if (r?.chips) setData(r); else await load(); if (ok) toast(ok); void reloadMe(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(null); }
  };
  const add = () => run('add', () => post('/whatsapp/chips', { label: `Chip ${chips.length + 1}` }), 'Chip adicionado: escolha onde ele roda e conecte');
  const place = (c: any, runner: string) => {
    if (runner === (c.moving ? (c.moving.to === 'server' ? 'server' : c.moving.deviceId) : c.runner === 'server' ? 'server' : c.deviceId)) return;
    const dev = devices.find((x) => x.id === runner);
    const msg = runner === 'server'
      ? (c.runner === 'device' ? `Levar "${c.label}" de volta para o servidor? ${c.deviceName} entrega a conexão quando estiver ligado${c.serverSession ? '' : ' e o servidor vai pedir o QR code'}.` : `Rodar "${c.label}" no servidor? Você conecta pelo QR code.`)
      : `Rodar "${c.label}" em ${dev?.name}? ${c.runner === 'server' && c.status === 'connected' ? 'A conexão vai junto, sem QR code, quando o programa estiver aberto lá.' : c.runner === 'device' ? `${c.deviceName} entrega a conexão para ${dev?.name}.` : 'O QR code aparece no programa.'}`;
    if (!confirm(msg)) return;
    void run('place' + c.id, () => post(`/whatsapp/chips/${c.id}/place`, { runner }), runner === 'server' ? 'Mudança para o servidor pedida' : `Mudança para ${dev?.name} pedida`);
  };
  const remove = (c: any) => { if (confirm(`Remover "${c.label}"? Ele sai do WhatsApp e as conversas dele continuam no painel pelo chip principal.`)) void run('rm' + c.id, () => del(`/whatsapp/chips/${c.id}`), 'Chip removido'); };
  const disconnect = (c: any) => { if (confirm(`Desconectar "${c.label}"? A IA para de atender por ele até conectar de novo.`)) void run('dc' + c.id, () => post(`/whatsapp/chips/${c.id}/disconnect`), 'Chip desconectado'); };
  const sync = (c: any) => run('sy' + c.id, async () => { const r: any = await post(`/whatsapp/chips/${c.id}/sync`); toast(r.messages ? `${r.messages} mensagens de ${r.conversations} conversas trazidas do WhatsApp` : 'Conversas em dia com o WhatsApp'); });
  const revoke = (x: any) => {
    const n = x.chips.length;
    if (!confirm(n ? `${x.name} ainda roda ${n === 1 ? '1 chip' : `${n} chips`}. Desligar assim mesmo? ${n === 1 ? 'O chip volta' : 'Os chips voltam'} para o servidor e vai precisar ler o QR code.` : `Desligar ${x.name} da loja? O programa nesse computador sai da conta.`)) return;
    void run('dv' + x.id, () => del(`/devices/${x.id}${n ? '?force=1' : ''}`), `${x.name} desligado da loja`);
  };

  return (
    <section className="sp-card chm" aria-label="Chips do WhatsApp">
      <div className="sp-card-head">
        <div className="chm-h"><h2>Chips do WhatsApp</h2><p className="sp-note">Cada chip roda no servidor ou num computador da loja (com a internet da loja). Um computador pode rodar vários chips.</p></div>
        {chips.length < data.limits.chips ? <button type="button" className="sp-btn pri sm" disabled={busy === 'add'} onClick={() => void add()}>+ Adicionar chip</button> : null}
      </div>
      <ul className="chm-list">
        {chips.map((c) => {
          const [stLabel, stCls] = STATUS[c.status] ?? [c.status, 'muted'];
          const where = c.moving ? (c.moving.to === 'server' ? 'server' : c.moving.deviceId) : c.runner === 'server' ? 'server' : c.deviceId;
          return (
            <li key={c.id} className="chm-chip" data-chip={c.id}>
              <div className="chm-top">
                <span className="chm-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg></span>
                <div className="chm-id">
                  <span className="chm-l1"><Inline value={c.label} label="chip" onSave={(label) => run('lb' + c.id, () => patch(`/whatsapp/chips/${c.id}`, { label }))} />{c.primary ? <span className="sp-chip muted">principal</span> : null}</span>
                  <span className="sp-muted num">{c.number ?? 'Sem número ainda'}{c.runner === 'device' && c.deviceName ? ` · roda em ${c.deviceName}` : c.runner === 'legacy' ? ' · extensão ou programa antigo' : c.runner === 'server' ? ' · no servidor' : ''}</span>
                </div>
                <span className={`sp-chip ${stCls}`}><i />{stLabel}</span>
              </div>
              <div className="chm-where" role="radiogroup" aria-label={`Onde ${c.label} roda`}>
                <span className="sp-label">Onde roda</span>
                <button type="button" role="radio" aria-checked={where === 'server'} className={`chm-opt${where === 'server' ? ' on' : ''}`} disabled={!!busy} onClick={() => place(c, 'server')}>Servidor</button>
                {devices.map((x) => <button key={x.id} type="button" role="radio" aria-checked={where === x.id} className={`chm-opt${where === x.id ? ' on' : ''}`} disabled={!!busy} onClick={() => place(c, x.id)}><i className={x.online ? 'on' : ''} />{x.name}</button>)}
                {devices.length ? null : <span className="sp-muted">Nenhum computador ainda (veja abaixo)</span>}
              </div>
              {c.moving ? (
                <div className="chm-moving" role="status">
                  <span className="chm-spin" aria-hidden="true" />
                  <span><b>Mudando para {c.moving.to === 'server' ? 'o servidor' : c.moving.deviceName}</b> · {c.moving.step}</span>
                  <button type="button" className="sp-link" onClick={() => void run('cm' + c.id, () => post(`/whatsapp/chips/${c.id}/cancel-move`), 'Mudança cancelada')}>Cancelar</button>
                </div>
              ) : null}
              <div className="chm-owner">
                <label className="chm-owner-l">
                  <span className="sp-label">Dono do chip</span>
                  <select className="chm-owner-sel" value={c.ownerUserId ?? ''} disabled={!!busy} onChange={(e: any) => void run('ow' + c.id, () => patch(`/whatsapp/chips/${c.id}`, { ownerUserId: e.target.value || null }))}>
                    <option value="">Sem dono (toda equipe envia)</option>
                    {members.map((u) => <option key={u.id} value={u.id}>{u.name}{u.email ? ` · ${u.email}` : ''}</option>)}
                  </select>
                  <span className="sp-note">{'Quem baixa o programa do Windows com esse e-mail usa este chip, e ele vira o chip padrão de envio nas conversas.'}</span>
                </label>
              </div>
              <div className="chm-ai" role="group" aria-label={`IA do ${c.label}`}>
                <label className="chm-ai-opt">
                  <input type="checkbox" checked={c.aiInbound !== false} disabled={!!busy} onChange={(e: any) => void run('ai1' + c.id, () => patch(`/whatsapp/chips/${c.id}`, { aiInbound: e.target.checked }))} />
                  <span><b>Mensagem receptiva</b><small>A IA responde quando um cliente novo escreve pela 1ª vez.</small></span>
                </label>
                <label className="chm-ai-opt">
                  <input type="checkbox" checked={c.aiOngoing !== false} disabled={!!busy} onChange={(e: any) => void run('ai2' + c.id, () => patch(`/whatsapp/chips/${c.id}`, { aiOngoing: e.target.checked }))} />
                  <span><b>Mensagem de conversa</b><small>A IA continua as conversas em andamento (filas, follow-ups).</small></span>
                </label>
              </div>
              <div className="chm-actions">
                {c.runner === 'server' && !c.moving ? (c.status === 'connected'
                  ? <button type="button" className="sp-btn sm" disabled={!!busy} onClick={() => disconnect(c)}>Desconectar</button>
                  : <button type="button" className="sp-btn sm pri" onClick={() => setQr({ id: c.id, create: c.status !== 'qr_pending', label: c.label })}>Conectar pelo QR code</button>) : null}
                {c.runner === 'server' && c.status === 'qr_pending' ? <button type="button" className="sp-btn sm" onClick={() => setQr({ id: c.id, create: false, label: c.label })}>Ver QR code</button> : null}
                {c.runner === 'device' && c.status !== 'connected' && !c.moving ? <span className="sp-muted">Abra o programa em {c.deviceName}: o QR code aparece lá.</span> : null}
                {c.status === 'connected' ? <button type="button" className="sp-btn sm" disabled={busy === 'sy' + c.id} onClick={() => void sync(c)} title="Traz para o painel as conversas que o chip já tem no WhatsApp">{busy === 'sy' + c.id ? 'Sincronizando…' : 'Sincronizar conversas'}</button> : null}
                {c.primary ? null : <button type="button" className="sp-link chm-rm" onClick={() => remove(c)}>Remover chip</button>}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="chm-devs">
        <div className="chm-h"><h3>Computadores da loja</h3><p className="sp-note">Instale o programa do Windows, entre com a conta da dona e escolha os chips que esse computador vai rodar. Deixe o programa aberto (ele fica perto do relógio).</p></div>
        {devices.length ? (
          <ul className="chm-list">
            {devices.map((x) => (
              <li key={x.id} className="chm-dev" data-device={x.id}>
                <span className="chm-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg></span>
                <div className="chm-id">
                  <span className="chm-l1"><Inline value={x.name} label="computador" onSave={(name) => run('rn' + x.id, () => patch(`/devices/${x.id}`, { name }))} /></span>
                  <span className="sp-muted">{x.chips.length ? `Roda ${x.chips.map((id: string) => chips.find((c) => c.id === id)?.label ?? 'chip').join(', ')}` : 'Nenhum chip neste computador'}{x.version ? ` · programa ${x.version}` : ''}{x.ip ? ` · internet ${x.ip}` : ''}</span>
                </div>
                <span className={`sp-chip ${x.online ? 'ok' : 'muted'}`}><i />{x.online ? 'Ligado' : `Desligado · ${ago(x.lastSeenAt)}`}</span>
                <button type="button" className="sp-link" disabled={!!busy} onClick={() => revoke(x)}>Desligar da loja</button>
              </li>
            ))}
          </ul>
        ) : null}
        {inApp ? <p className="sp-note">Este computador já está com o programa: os chips dele aparecem na aba Início do programa.</p> : <a className="sp-btn sm chm-dl" href={SETUP} download>Baixar o programa para Windows</a>}
      </div>
      {qr ? <QrModal chipId={qr.id} create={qr.create} title={`Conectar ${qr.label}`} onClose={() => { setQr(null); void load(); }} /> : null}
    </section>
  );
}
