import React, { useEffect, useState } from 'react';
import { get, post, put } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';
import { useAsync } from '../lib/hooks';
import { Modal } from '../components/Modal';
import { AudioLibrary } from '../components/AudioLibrary';
import { WhatsAppMode } from '../components/WhatsAppMode';
import { ChipsPanel } from '../components/ChipsManager';
import { QrModal } from '../components/QrModal';
import { ConfigView } from '../views/Config';
import { WebConfigView } from '../views/WebConfig';
import { formatPhone } from '../lib/format';
import { StoreLogoCard } from '../components/StoreLogoCard';
import { AgendaPanel } from '../components/Agenda';

const ONB = ['plano', 'chip', 'ia', 'estoque', 'pronto', 'done'];
const sw = (on: boolean) => ({ aria: on ? 'true' : 'false', swBg: on ? 'var(--ac)' : 'var(--line)', knob: on ? '21px' : '3px' });

function useConfig() {
  const { me, toast, reloadMe } = useSession();
  const settings = useAsync(() => get('/settings'), []);
  const profile = useAsync(() => get('/ai/profile'), []);
  const [modal, setModal] = useState<any>(null);
  useLiveEvent((e) => { if (e.type === 'InstanceStatusChanged') { void settings.reload(true); void reloadMe(); } });
  const chip = settings.data?.chip ?? me?.tenant?.chip ?? { status: 'disconnected' };
  const chipOk = chip.status === 'connected';
  const reloadAll = () => { void settings.reload(true); void profile.reload(true); };
  const disconnect = async () => {
    if (!chipOk) { setModal('qr-create'); return; }
    if (!confirm('Desconectar o chip? A IA para de atender até você conectar de novo.')) return;
    try { await post('/whatsapp/disconnect'); toast('Chip desconectado'); reloadAll(); void reloadMe(); } catch (x: any) { toast(x.message, true); }
  };
  const [syncing, setSyncing] = useState(false);
  // traz para o painel as conversas que o chip já tinha no WhatsApp (também roda sozinho ao conectar)
  const sync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const r: any = await post('/whatsapp/sync');
      const hidden = r.hidden ? ` · ${r.hidden} sem número visível no WhatsApp` : '';
      toast(r.messages ? `${r.messages} mensagens de ${r.conversations} conversas trazidas do WhatsApp${hidden}` : `Conversas em dia com o WhatsApp${hidden}`);
    } catch (e: any) { toast(e.message, true); } finally { setSyncing(false); }
  };
  const el = modal === 'qr' || modal === 'qr-create' ? <QrModal create={modal === 'qr-create' || !chipOk} onClose={() => { setModal(null); reloadAll(); }} /> : null;
  return { me, toast, settings, profile, chip, chipOk, reloadAll, disconnect, setModal, el, sync, syncing };
}

export function ConfigScreen() {
  const { theme } = useSession();
  const x = useConfig();
  const p = x.profile.data;
  const [name, setName] = useState(''); const [context, setContext] = useState('');
  useEffect(() => { if (p) { setName(p.assistantName); setContext(p.businessContext ?? ''); } }, [p]);
  const counts = useAsync(() => Promise.all([get('/products?limit=1'), get('/queues'), get('/team')]), []);
  const saveProfile = async (patch: any) => { try { await put('/ai/profile', patch); void x.profile.reload(true); } catch (e: any) { x.toast(e.message, true); } };
  const setRecovery = async (patch: any) => { try { await put('/settings', { recovery: patch }); void x.settings.reload(true); } catch (e: any) { x.toast(e.message, true); } };
  const rec = x.settings.data?.recovery ?? { couponOnSecond: true, humanAfterThird: false, firstFollowupHours: 24, maxAttempts: 3 };
  const step = ONB.indexOf(x.me?.tenant?.onboarding?.step ?? 'done');
  const [prods, queues, team] = counts.data ?? [];
  return <>{ConfigView({
    tema: theme, logoCard: <StoreLogoCard />, steps: x.me?.tenant?.onboarding?.completed || step >= 5 ? '5 de 5 etapas' : `${Math.max(1, step)} de 5 etapas`,
    chipNumber: x.chip.number ? formatPhone(x.chip.number) : 'Nenhum chip conectado', chipOk: x.chipOk, chipLabel: x.chipOk ? 'Conectado' : 'Desconectado',
    showQr: () => x.setModal(x.chipOk ? 'qr' : 'qr-create'), changeChip: x.disconnect,
    name, setName, context, setContext, saveBasics: () => { if (p && (name !== p.assistantName || context !== (p.businessContext ?? ''))) void saveProfile({ assistantName: name, businessContext: context }); },
    attach: () => (document.querySelector('[data-testid="ai-config"] [role="tab"]:nth-child(2)') as HTMLElement | null)?.click(),
    tons: [['amigavel', 'Amigável'], ['formal', 'Formal'], ['direto', 'Direto']].map(([k, label]) => { const on = (p?.tone ?? 'amigavel') === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'var(--glass2)', fg: on ? 'var(--onac)' : 'var(--tx)', pick: () => saveProfile({ tone: k }) }; }),
    iaToggles: [
      { label: 'Responder automaticamente', hint: '24h por dia, inclusive fora do horário', ...sw(p?.limits?.autoReply ?? true), toggle: () => saveProfile({ limits: { autoReply: !p?.limits?.autoReply } }) },
      { label: 'Pode negociar frete', hint: 'Dentro do limite definido no contexto', ...sw(p?.limits?.canNegotiateShipping ?? true), toggle: () => saveProfile({ limits: { canNegotiateShipping: !p?.limits?.canNegotiateShipping } }) },
    ],
    recToggles: [
      { label: 'Cupom na 2ª tentativa', hint: `Oferece ${p?.limits?.maxDiscountPct != null ? Math.min(5, p.limits.maxDiscountPct) : 5}% se o cliente não responder`, ...sw(rec.couponOnSecond), toggle: () => setRecovery({ couponOnSecond: !rec.couponOnSecond }) },
      { label: 'Chamar atendente após 3ª', hint: 'Passa a conversa para a equipe', ...sw(rec.humanAfterThird), toggle: () => setRecovery({ humanAfterThird: !rec.humanAfterThird }) },
    ],
    firstFu: String(rec.firstFollowupHours), maxAtt: String(rec.maxAttempts), setRecovery, reloadAll: x.reloadAll,
    navProducts: prods ? `${prods.summary.totalLabel} itens ›` : '›', navQueues: queues ? `${queues.items.filter((q: any) => q.active).length} ativas ›` : '›', navTeam: team ? `${team.members.length} pessoas ›` : '›',
  })}{x.el}</>;
}

function QuickModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [s, setS] = useState('/'); const [t, setT] = useState(''); const [err, setErr] = useState('');
  return <Modal title="Nova resposta rápida" onClose={onClose}><form onSubmit={async (e: any) => { e.preventDefault(); try { await post('/quick-replies', { shortcut: s, text: t }); onDone(); } catch (x: any) { setErr(x.message); } }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <label>Atalho<input className="mfld" value={s} onChange={(e: any) => setS(e.target.value)} required /></label>
    <label>Mensagem<input className="mfld" value={t} onChange={(e: any) => setT(e.target.value)} required /></label>
    {err ? <p className="merr">{err}</p> : null}<div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri">Salvar</button></div></form></Modal>;
}

export function WebConfigScreen() {
  const { theme } = useSession();
  const x = useConfig();
  const owner = x.me?.user?.role === 'owner';
  const [t, setT] = useState('wa');
  const [hours, setHoursS] = useState<any>({ weekdays: '', saturday: '', outOfHours: 'normal' });
  useEffect(() => { if (x.settings.data) setHoursS(x.settings.data.hours); }, [x.settings.data]);
  const quick = useAsync(() => get('/quick-replies'), []);
  const [qm, setQm] = useState(false);
  const [sb, setSb] = useState<any>({ q: '', res: null, msg: '', busy: false });
  // o teste só chama a IA quando a pessoa envia uma pergunta (abrir a tela não gasta cota do provedor)
  const send = async (e: any) => {
    e.preventDefault(); if (!sb.msg.trim()) return; setSb({ ...sb, busy: true });
    try { const res = await post('/ai/test', { message: sb.msg }); setSb({ q: sb.msg, res, msg: '', busy: false }); } catch (er: any) { x.toast(er.message, true); setSb({ ...sb, busy: false }); }
  };
  const save = async () => { try { await put('/settings', { hours }); x.toast('Alterações salvas'); void x.settings.reload(true); } catch (e: any) { x.toast(e.message, true); } };
  const since = x.settings.data ? (x.chipOk ? 'Conectado · sincronizado pela Evolution API' : 'Desconectado · conecte pelo QR code') : '';
  return <>{WebConfigView({
    tema: theme, save, isWa: t === 'wa', isIa: t === 'ia', isResp: t === 'resp', isInt: t === 'int', isAud: t === 'aud', browserMode: x.chip.mode === 'browser', multiChip: owner,
    // dona: todos os chips e onde cada um roda; a extensão do Chrome fica como outra forma de conectar o principal
    waModePanel: t !== 'wa' ? null : owner ? <ChipsPanel onChanged={() => { x.reloadAll(); }} /> : <WhatsAppMode canEdit={false} onChanged={() => { x.reloadAll(); }} />, audioPanel: t === 'aud' ? <AudioLibrary canEdit={x.me?.user?.role === 'owner'} /> : null,
    isLoja: t === 'loja', logoPanel: t === 'loja' ? <StoreLogoCard /> : null,
    // agenda de reuniões (Google Agenda e Calendly) também nas Integrações: é onde a loja procura
    agendaPanel: t === 'int' ? (
      <section className="g aip int-agenda" aria-labelledby="int-ag-t" data-testid="int-agenda">
        <h2 id="int-ag-t">{'Agenda de reuniões · Google Agenda e Calendly'}</h2>
        <span className="hint">{'A IA lê os horários livres da agenda ligada, oferece só horário vago (com dia da semana e data) e marca a reunião com a duração escolhida.'}</span>
        <AgendaPanel owner={owner} />
      </section>
    ) : null,
    tabs: [['wa', 'WhatsApp e horário'], ['ia', 'Assistente de IA'], ['aud', 'Áudios'], ['resp', 'Respostas rápidas'], ['int', 'Integrações'], ['loja', 'Logo da loja']].map(([k, label]) => { const on = t === k; return { label, on: on ? 'true' : 'false', bg: on ? 'var(--ac)' : 'transparent', fg: on ? 'var(--onac)' : 'var(--mu)', pick: () => setT(k) }; }),
    chipNumber: x.chip.number ? formatPhone(x.chip.number) : 'Nenhum chip conectado', chipSince: x.settings.data?.chipSince ?? since, chipLabel: x.chipOk ? 'Conectado' : 'Desconectado', chipOk: x.chipOk,
    showQr: () => x.setModal(x.chipOk ? 'qr' : 'qr-create'), disconnect: x.disconnect, sync: x.sync, syncing: x.syncing,
    hours, setHours: (p: any) => setHoursS({ ...hours, ...p }),
    quick: quick.data?.items ?? [], newQuick: () => setQm(true),
    integration: () => x.toast('Integração disponível em breve. Pagamentos já são confirmados pelo webhook assinado (HMAC).'),
    sb: { ...sb, send, setMsg: (m: string) => setSb({ ...sb, msg: m }) },
  })}{x.el}{qm ? <div className={`rf s-Web-Config ${theme}`}><QuickModal onClose={() => setQm(false)} onDone={() => { setQm(false); void quick.reload(true); }} /></div> : null}</>;
}
