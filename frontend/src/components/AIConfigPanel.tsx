import React, { useEffect, useState } from 'react';
import { get, put, post, del } from '../lib/api';
import { useSession } from '../lib/session';
import { AgendaPanel } from './Agenda';
import { MediaLibraryPanel } from './MediaLibrary';
import { Select } from './ui/Select';

/**
 * Configuração completa da IA (SPEC §5): tudo o que define como a IA se porta, em abas, + sandbox.
 * Persona, tom, emojis, tamanho, tratamento, contexto, sempre/nunca, limites, proibidos, transferência humana,
 * exemplos, mensagens padrão, arquivos de referência, imagem → texto (Google), provedor/modelo/chave/temperatura.
 */
export const AI_TABS: [string, string][] = [['id', 'Identidade e tom'], ['ctx', 'Contexto'], ['rules', 'Regras e limites'], ['handoff', 'Transferência humana'], ['ex', 'Exemplos'], ['msgs', 'Mensagens padrão'], ['img', 'Imagem e áudio'], ['agenda', 'Agenda e reuniões'], ['prov', 'Provedor']];

function Sw({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="sw" role="switch" aria-checked={on ? 'true' : 'false'} aria-label={label} onClick={() => onChange(!on)} style={{ background: on ? 'var(--ac)' : 'var(--line)' }}><span style={{ left: on ? 21 : 3 }} /></button>;
}
/**
 * Interruptor "usar minha própria chave do Google": ligado, a IA (texto e leitura de imagens) usa a chave da loja;
 * desligado, usa a IA do Recuperafone. Salva na hora; ligar sem chave abre o campo para colar.
 */
function OwnKeyCard({ prov, setProv }: { prov: any; setProv: (p: any) => void }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false); const [key, setKey] = useState(''); const [busy, setBusy] = useState(false);
  const on = !!prov.useOwnKey;
  const sys = `${prov.system?.provider === 'gemini' ? 'Gemini' : prov.system?.provider ?? 'IA'} · ${prov.system?.model ?? ''}`;
  const send = async (body: any, ok: string) => {
    setBusy(true);
    try { setProv(await put('/ai/providers', body)); toast(ok); setKey(''); setOpen(false); }
    catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const flip = () => {
    if (busy) return;
    if (on) void send({ useOwnKey: false }, 'Pronto: a IA do Recuperafone voltou a atender');
    else if (prov.hasKey) void send({ useOwnKey: true }, 'Pronto: a IA agora usa a sua chave');
    else setOpen(true);
  };
  const saveKey = (e: any) => { e.preventDefault(); if (key.trim().length < 8) { toast('Cole a chave completa (começa com AIza…)', true); return; } void send({ apiKey: key.trim(), useOwnKey: true }, 'Chave salva: a IA agora usa a sua chave'); };
  return (
    <section className={`aip-key${on ? ' on' : ''}`} aria-labelledby="aip-key-t">
      <div className="aip-key-top">
        <span className="aip-key-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4" /><path d="m10.8 12.2 8.7-8.7M17 6l2.5 2.5M14.5 8.5 17 11" /></svg></span>
        <span className="aip-key-txt">
          <b id="aip-key-t">Usar minha própria chave do Google</b>
          <span>{on ? `Ligado: respostas e leitura de imagens usam a sua chave ${prov.apiKey ?? ''} (${prov.effectiveModel}). O custo fica na sua conta Google.` : `Desligado: a loja usa a IA do Recuperafone (${sys}), já inclusa no plano.`}</span>
        </span>
        <button type="button" className={`aip-key-sw${on ? ' on' : ''}`} role="switch" aria-checked={on ? 'true' : 'false'} aria-labelledby="aip-key-t" disabled={busy} onClick={flip}><i /></button>
      </div>
      {open || (on && !prov.hasKey) ? (
        <form className="aip-key-form" onSubmit={saveKey}>
          <label className="f"><span>Chave de API do Google (Gemini)</span><input className="in" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e: any) => setKey(e.target.value)} placeholder="AIza…" autoFocus /></label>
          <div className="aip-key-acts">
            <button className="btn2 pri" disabled={busy}>{busy ? 'Salvando…' : 'Salvar e usar'}</button>
            <button type="button" className="btn2" onClick={() => { setOpen(false); setKey(''); }}>Cancelar</button>
          </div>
          <span className="hint">Gere a chave em aistudio.google.com → Get API key. Ela fica cifrada e nunca é exibida de novo.</span>
        </form>
      ) : prov.hasKey ? (
        <div className="aip-key-meta">
          <span className="hint">Chave salva {prov.apiKey}</span>
          <button type="button" className="aip-key-link" onClick={() => setOpen(true)}>Trocar chave</button>
          <button type="button" className="aip-key-link" disabled={busy} onClick={() => { if (confirm('Remover a sua chave? A loja volta a usar a IA do Recuperafone.')) void send({ apiKey: null }, 'Chave removida'); }}>Remover</button>
        </div>
      ) : null}
    </section>
  );
}

const lines = (a: string[]) => (a ?? []).join('\n');
const unlines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

export function Sandbox({ compact = false }: { compact?: boolean }) {
  const [msg, setMsg] = useState(''); const [res, setRes] = useState<any>(null); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const send = async (e: any) => {
    e.preventDefault(); if (!msg.trim()) return; setBusy(true); setErr('');
    try { const r = await post('/ai/test', { message: msg }); setQ(msg); setRes(r); setMsg(''); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="aip" data-testid="ai-sandbox">
      {compact ? <span style={{ fontSize: 13, fontWeight: "var(--w3)" }}>Teste a IA <span className="chip" style={{ background: 'var(--acs)', color: 'var(--act)' }}>Sandbox</span></span> : null}
      {res ? <>
        <div className="bubble" style={{ alignSelf: 'flex-start', maxWidth: '85%', background: 'var(--line)', borderRadius: 'var(--r2) var(--r2) var(--r2) var(--r0)' }}>{q}</div>
        <div className="bubble" style={{ alignSelf: 'flex-end', maxWidth: '85%', background: 'var(--acs)', border: '1px solid var(--gb)', borderRadius: 'var(--r2) var(--r2) var(--r0) var(--r2)' }} data-testid="ai-reply">{res.reply}</div>
        <span className="hint" data-testid="ai-sources">Usou: {res.sources.join(' · ')}{res.transfer ? ' · transferiria para humano' : ''}{res.blocked ? ' · saída bloqueada pelo validador' : ''} · provedor {res.provider}</span>
      </> : null}
      {err ? <span className="hint" style={{ color: 'var(--rd)' }}>{err}</span> : null}
      <form onSubmit={send} style={{ display: 'flex', gap: 8 }}>
        <label style={{ flex: 1 }}><span className="sr-only">Mensagem de teste</span><input className="in" value={msg} onChange={(e: any) => setMsg(e.target.value)} placeholder="Escreva como se fosse um cliente…" /></label>
        <button className="btn2 pri" disabled={busy}>Enviar</button>
      </form>
    </div>
  );
}

export function AIConfigPanel({ initialTab = 'id', showSandbox = true, allowNoTab = false, onSaved }: { initialTab?: string | null; showSandbox?: boolean; allowNoTab?: boolean; onSaved?: () => void }) {
  const { me, toast } = useSession();
  const owner = me?.user?.role === 'owner';
  const [tab, setTab] = useState<string | null>(initialTab);
  const [p, setP] = useState<any>(null); const [prov, setProv] = useState<any>(null);
  const [keyIn, setKeyIn] = useState(''); const [visionKeyIn, setVisionKeyIn] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const load = async () => { setP(await get('/ai/profile')); if (owner) setProv(await get('/ai/providers').catch(() => null)); };
  useEffect(() => { void load(); }, []);
  if (!p) return <div className="aip"><span className="hint">Carregando configuração da IA…</span></div>;
  const set = (patch: any) => setP({ ...p, ...patch });
  const setIn = (k: string, patch: any) => setP({ ...p, [k]: { ...p[k], ...patch } });
  const T = (label: string, val: string, on: (v: string) => void, opts: any = {}) => (
    <label className="f">{label}{opts.area ? <textarea className="in" rows={opts.rows ?? 3} value={val ?? ''} onChange={(e: any) => on(e.target.value)} placeholder={opts.ph} /> : <input className="in" value={val ?? ''} onChange={(e: any) => on(e.target.value)} placeholder={opts.ph} inputMode={opts.mode} />}</label>
  );
  const S = (label: string, on: boolean, change: (v: boolean) => void, hint?: string) => (
    <div className="row"><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{label}{hint ? <span className="hint">{hint}</span> : null}</span><Sw on={!!on} onChange={change} label={label} /></div>
  );
  const save = async () => {
    setBusy(true); setErr('');
    try {
      const { references, ...rest } = p;
      await put('/ai/profile', rest);
      if (owner && prov) {
        const body: any = { provider: prov.provider, model: prov.model, temperature: Number(prov.temperature), baseUrl: prov.baseUrl || null, visionProvider: p.imageToText.provider === 'mock' ? 'mock' : p.imageToText.provider };
        if (keyIn) body.apiKey = keyIn; if (visionKeyIn) body.visionApiKey = visionKeyIn;
        setProv(await put('/ai/providers', body)); setKeyIn(''); setVisionKeyIn('');
      }
      toast('Configuração da IA salva'); onSaved?.();
    } catch (x: any) { setErr(x.message); toast(x.message, true); } finally { setBusy(false); }
  };
  const upload = async (e: any) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (f.size > 7 * 1024 * 1024) { toast('Arquivo grande demais (máx. 7 MB)', true); return; }
    try {
      const isImg = /^image\//.test(f.type);
      const body: any = { name: f.name, kind: /cat/i.test(f.name) ? 'catalogo' : /pol|troca/i.test(f.name) ? 'politicas' : 'outro', mimeType: f.type || 'text/plain' };
      if (isImg) { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; b.forEach((x) => (s += String.fromCharCode(x))); body.base64 = btoa(s); } else body.text = await f.text();
      await post('/ai/references', body); toast('Arquivo de referência adicionado'); void load();
    } catch (x: any) { toast(x.message, true); }
  };
  const body = () => {
    switch (tab) {
      case 'id': return <>
        <div className="aip-grid">{T('Nome do assistente', p.assistantName, (v) => set({ assistantName: v }))}
          <label className="f">Tamanho das respostas<Select className="in" value={p.length} onChange={(e: any) => set({ length: e.target.value })}><option value="curtas">Curtas</option><option value="medias">Médias</option><option value="detalhadas">Detalhadas</option></Select></label>
          <label className="f">Tratamento<Select className="in" value={p.address} onChange={(e: any) => set({ address: e.target.value })}><option value="voce">Você</option><option value="senhor">Senhor / senhora</option></Select></label></div>
        {T('Persona', p.persona, (v) => set({ persona: v }), { area: true, rows: 2 })}
        {T('Descrição da loja', p.storeDescription, (v) => set({ storeDescription: v }), { area: true, rows: 2 })}
        <div role="radiogroup" aria-label="Tom" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>{[['amigavel', 'Amigável'], ['formal', 'Formal'], ['direto', 'Direto']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={p.tone === k ? 'true' : 'false'} className="aip-tab" onClick={() => set({ tone: k })} style={p.tone === k ? { background: 'var(--ac)', color: 'var(--onac)' } : {}}>{l}</button>)}</div>
        {S('Usar emojis', p.useEmojis, (v) => set({ useEmojis: v }))}
      </>;
      case 'ctx': return <>
        <label className="f">Contexto do negócio<textarea className="in" rows={10} maxLength={8000} value={p.businessContext ?? ''} onChange={(e: any) => set({ businessContext: e.target.value })} /></label>
        <span className="hint" data-testid="ctx-count">{`${(p.businessContext ?? '').length.toLocaleString('pt-BR')} de 8.000 caracteres · a IA lê o texto inteiro a cada resposta`}</span>
        <div className="aip-grid">{T('O que vende', p.business.sells, (v) => setIn('business', { sells: v }))}{T('Prazos', p.business.deadlines, (v) => setIn('business', { deadlines: v }))}{T('Frete', p.business.shipping, (v) => setIn('business', { shipping: v }))}{T('Pagamento', p.business.payment, (v) => setIn('business', { payment: v }))}{T('Trocas', p.business.exchanges, (v) => setIn('business', { exchanges: v }))}{T('Horário', p.business.hours, (v) => setIn('business', { hours: v }))}{T('Endereço', p.business.address, (v) => setIn('business', { address: v }))}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><span className="hint">Arquivos de referência:</span>
          {(p.references ?? []).map((r: any) => <span key={r.id} className="chip" title={r.text.slice(0, 200)}>{`${r.name} · ${r.text.length.toLocaleString('pt-BR')} caracteres`}{owner ? <button type="button" aria-label={`Remover ${r.name}`} onClick={async () => { await del(`/ai/references/${r.id}`); void load(); }} style={{ border: 0, background: 'transparent', color: 'var(--mu)', cursor: 'pointer', fontWeight: "var(--w3)" }}>×</button> : null}</span>)}
          {owner ? <label className="btn2" style={{ display: 'inline-flex', alignItems: 'center', height: 30, fontSize: 12, borderStyle: 'dashed', color: 'var(--act)' }}>+ Anexar<input type="file" accept=".txt,.csv,.md,.json,image/png,image/jpeg,image/webp" onChange={upload} style={{ display: 'none' }} /></label> : null}</div>
        <span className="hint">Texto, Markdown e CSV são lidos direto; imagens passam pelo imagem → texto do Google.</span>
        {(p.references ?? []).length ? (() => {
          const total = (p.references ?? []).reduce((s: number, r: any) => s + r.text.length, 0);
          return <span className="hint" data-testid="ref-usage" style={total > 60000 ? { color: 'var(--or)' } : undefined}>{total > 60000 ? `Os arquivos somam ${total.toLocaleString('pt-BR')} caracteres: a IA lê os primeiros 60.000. Deixe o mais importante no começo ou divida o conteúdo.` : `A IA lê os arquivos inteiros (${total.toLocaleString('pt-BR')} de 60.000 caracteres) a cada resposta.`}</span>;
        })() : null}
        <MediaLibraryPanel owner={owner} />
      </>;
      case 'rules': return <>
        <div className="aip-grid">{T('Sempre faça (uma por linha)', lines(p.alwaysDo), (v) => set({ alwaysDo: v.split('\n') }), { area: true })}{T('Nunca faça (uma por linha)', lines(p.neverDo), (v) => set({ neverDo: v.split('\n') }), { area: true })}</div>
        <div className="aip-grid">{T('Desconto máximo (%)', String(p.limits.maxDiscountPct), (v) => setIn('limits', { maxDiscountPct: Number(v.replace(',', '.')) || 0 }), { mode: 'decimal' })}{T('Tempo de reserva (horas)', String(p.limits.reserveHours), (v) => setIn('limits', { reserveHours: Number(v) || 0 }), { mode: 'numeric' })}</div>
        {S('Responder automaticamente', p.limits.autoReply, (v) => setIn('limits', { autoReply: v }), '24h por dia, inclusive fora do horário')}
        {S('Pode negociar frete', p.limits.canNegotiateShipping, (v) => setIn('limits', { canNegotiateShipping: v }))}
        {S('Pode reservar produto', p.limits.canReserve, (v) => setIn('limits', { canReserve: v }))}
        {S('Pode enviar chave pix', p.limits.canSendPix, (v) => setIn('limits', { canSendPix: v }))}
        {S('Pode oferecer cupom', p.limits.canOfferCoupon, (v) => setIn('limits', { canOfferCoupon: v }))}
        {T('Assuntos proibidos (um por linha)', lines(p.forbiddenTopics), (v) => set({ forbiddenTopics: v.split('\n') }), { area: true, rows: 2 })}
      </>;
      case 'handoff': return <>
        {S('Quando o cliente pedir para falar com uma pessoa', true, () => toast('Pedido explícito de humano sempre transfere (regra de segurança).'), 'Sempre ativo')}
        {S('Quando houver reclamação', p.handoff.onComplaint, (v) => setIn('handoff', { onComplaint: v }))}
        {S('Quando o cliente estiver irritado', p.handoff.onAngry, (v) => setIn('handoff', { onAngry: v }))}
        <div className="aip-grid">{T('Valor do pedido acima de (R$)', p.handoff.aboveValueCents != null ? String(p.handoff.aboveValueCents / 100) : '', (v) => setIn('handoff', { aboveValueCents: v.trim() ? Math.round(Number(v.replace(/\./g, '').replace(',', '.')) * 100) || 0 : null }), { mode: 'decimal', ph: 'sem limite' })}
          {T('Palavras-gatilho (separadas por vírgula)', (p.handoff.keywords ?? []).join(', '), (v) => setIn('handoff', { keywords: v.split(',').map((x: string) => x.trim()).filter(Boolean) }))}</div>
      </>;
      case 'ex': return <>
        {(p.examples ?? []).map((e: any, i: number) => <div key={i} className="aip-grid" style={{ alignItems: 'end' }}>
          {T(`Cliente pergunta #${i + 1}`, e.q, (v) => set({ examples: p.examples.map((x: any, k: number) => (k === i ? { ...x, q: v } : x)) }))}
          {T('IA responde', e.a, (v) => set({ examples: p.examples.map((x: any, k: number) => (k === i ? { ...x, a: v } : x)) }))}
          <button type="button" className="btn2" onClick={() => set({ examples: p.examples.filter((_: any, k: number) => k !== i) })}>Remover</button></div>)}
        <button type="button" className="btn2" style={{ alignSelf: 'flex-start' }} onClick={() => set({ examples: [...(p.examples ?? []), { q: '', a: '' }] })}>+ Adicionar exemplo</button>
      </>;
      case 'msgs': return <>
        {T('Saudação', p.messages.greeting, (v) => setIn('messages', { greeting: v }), { area: true, rows: 2 })}
        {T('Fora do horário', p.messages.outOfHours, (v) => setIn('messages', { outOfHours: v }), { area: true, rows: 2 })}
        {T('Follow-up 1', p.messages.followup1, (v) => setIn('messages', { followup1: v }), { area: true, rows: 2 })}
        {T('Follow-up 2', p.messages.followup2, (v) => setIn('messages', { followup2: v }), { area: true, rows: 2 })}
        {T('Follow-up 3', p.messages.followup3, (v) => setIn('messages', { followup3: v }), { area: true, rows: 2 })}
      </>;
      case 'img': return <>
        {S('Entender imagens enviadas pelo cliente', p.imageToText.enabled, (v) => setIn('imageToText', { enabled: v }), 'Comprovante pix, foto de produto ou print: a IA vê o que é e responde; a foto fica na conversa')}
        {S('Ouvir os áudios do cliente', p.audioToText?.enabled !== false, (v) => setIn('audioToText', { enabled: v }), 'A mensagem de voz vira texto na conversa e a IA responde ao que foi falado; o áudio fica para ouvir')}
        <label className="f">Provedor de imagem → texto (Google)<Select className="in" value={p.imageToText.provider} onChange={(e: any) => setIn('imageToText', { provider: e.target.value })}><option value="gemini_vision">Gemini Vision (descreve a imagem)</option><option value="google_vision">Google Cloud Vision (OCR + rótulos)</option><option value="mock">Simulado (demonstração)</option></Select></label>
        {owner ? <label className="f">Chave da API de imagem {prov?.visionKey ? `(atual ${prov.visionKey})` : prov?.useOwnKey ? '(vazio = a sua chave do Google)' : '(vale com a sua chave ligada)'}<input className="in" type="password" autoComplete="off" value={visionKeyIn} onChange={(e: any) => setVisionKeyIn(e.target.value)} placeholder="Cole para trocar" /></label> : null}
      </>;
      case 'agenda': return <AgendaPanel owner={owner} />;
      case 'prov': return owner && prov ? <>
        <span className="hint">{prov.useOwnKey ? 'Provedor e modelo abaixo valem enquanto "Usar minha própria chave" estiver ligado.' : `Com a chave própria desligada, a loja usa a IA do Recuperafone (${prov.system?.model ?? 'padrão'}). Provedor e modelo abaixo passam a valer quando você ligar a sua chave.`}</span>
        <div className="aip-grid">
          <label className="f">Provedor de IA<Select className="in" value={prov.provider} onChange={(e: any) => setProv({ ...prov, provider: e.target.value, model: e.target.value === 'env' ? prov.model : prov.available.models[e.target.value]?.[0] ?? prov.model })}><option value="env">Padrão do servidor ({prov.effectiveProvider})</option><option value="gemini">Google Gemini</option><option value="openai_compatible">Compatível com OpenAI</option><option value="mock">Simulado (testes)</option></Select></label>
          <label className="f">Modelo<input className="in" list="ai-models" value={prov.model} onChange={(e: any) => setProv({ ...prov, model: e.target.value })} /><datalist id="ai-models">{(prov.available.models[prov.provider] ?? prov.available.models.gemini).map((m: string) => <option key={m} value={m} />)}</datalist></label>
          <label className="f">Temperatura ({Number(prov.temperature).toFixed(1)})<input type="range" min="0" max="1.5" step="0.1" value={prov.temperature} onChange={(e: any) => setProv({ ...prov, temperature: Number(e.target.value) })} /></label>
        </div>
        <label className="f">Chave de API {prov.apiKey ? `(atual ${prov.apiKey})` : '(salvar uma chave liga o uso da sua chave)'}<input className="in" type="password" autoComplete="off" value={keyIn} onChange={(e: any) => setKeyIn(e.target.value)} placeholder="Cole a chave para trocar (fica cifrada; nunca é exibida)" /></label>
        {prov.provider === 'openai_compatible' ? <label className="f">Base URL<input className="in" value={prov.baseUrl ?? ''} onChange={(e: any) => setProv({ ...prov, baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" /></label> : null}
      </> : <span className="hint">Somente a dona da loja altera provedor e chave.</span>;
      default: return null;
    }
  };
  return (
    <div className="aip" data-testid="ai-config">
      {owner && prov ? <OwnKeyCard prov={prov} setProv={setProv} /> : null}
      <div className="aip-tabs" role="tablist" aria-label="Configuração da IA">{AI_TABS.map(([k, l]) => <button key={k} type="button" role="tab" className="aip-tab" aria-selected={tab === k ? 'true' : 'false'} onClick={() => setTab(allowNoTab && tab === k ? null : k)}>{l}</button>)}</div>
      {tab ? <div className="aip-body" role="tabpanel">{body()}
        {err ? <span className="hint" style={{ color: 'var(--rd)' }}>{err}</span> : null}
        {owner && tab !== 'agenda' ? <button type="button" className="btn2 pri" style={{ alignSelf: 'flex-start' }} onClick={save} disabled={busy}>{busy ? 'Salvando…' : 'Salvar ajustes da IA'}</button> : null}
        {showSandbox ? <Sandbox compact /> : null}</div> : null}
    </div>
  );
}
