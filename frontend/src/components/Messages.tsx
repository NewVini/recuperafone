import React, { useEffect, useRef, useState } from 'react';
import { post, del } from '../lib/api';
import { useSession } from '../lib/session';
import { Modal } from './Modal';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const dur = (s: number | null | undefined) => (s ? clock(s) : '');
const SPEEDS = [1, 1.5, 2];

/** Ações de uma mensagem (precisam da conversa): buscar mídia antiga, abrir contato, apagar para todos. */
type Ctx = { convId?: string; onChanged?: () => void };

/**
 * Player de áudio como o do WhatsApp: play/pausa, barra de posição, tempo e velocidade. Sem o arquivo guardado
 * (mensagem antiga, áudio do celular), o play busca o áudio no WhatsApp primeiro.
 */
function AudioPlayer({ src, seconds, label, m, ctx }: { src?: string | null; seconds?: number | null; label: string; m: any; ctx: Ctx }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const { toast } = useSession();
  const [url, setUrl] = useState<string | null>(src ?? null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [total, setTotal] = useState<number>(seconds || 0);
  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const wantPlay = useRef(false);
  useEffect(() => { if (src) setUrl(src); }, [src]);
  useEffect(() => {
    const a = ref.current;
    if (a && url && wantPlay.current) { wantPlay.current = false; void a.play().catch(() => undefined); }
  }, [url]);
  const toggle = async () => {
    const a = ref.current;
    if (!url) {
      if (!m.mediaMissing || !ctx.convId) return;
      setBusy(true);
      try {
        const r: any = await post(`/conversations/${ctx.convId}/messages/${m.id}/media`);
        wantPlay.current = true; setUrl(r.url); ctx.onChanged?.();
      } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
      return;
    }
    if (!a) return;
    if (a.paused) void a.play().catch(() => toast('Não deu para tocar este áudio neste navegador', true)); else a.pause();
  };
  const next = () => { const s = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; setSpeed(s); if (ref.current) ref.current.playbackRate = s; };
  const max = total || 1;
  return (
    <span className="ap" data-testid="audio-player">
      <button type="button" className={`ap-play${playing ? ' on' : ''}`} onClick={() => void toggle()} disabled={busy || (!url && !m.mediaMissing)} aria-label={busy ? 'Carregando o áudio' : playing ? 'Pausar' : `Tocar ${label}`}>
        {busy ? <span className="ap-spin" aria-hidden="true" /> : playing
          ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>}
      </button>
      <span className="ap-mid">
        <input type="range" className="ap-bar" min={0} max={max} step={0.1} value={Math.min(t, max)} disabled={!url}
          style={{ ['--p' as any]: `${Math.round((Math.min(t, max) / max) * 100)}%` }}
          onChange={(e) => { const v = Number(e.target.value); setT(v); if (ref.current) ref.current.currentTime = v; }} aria-label={`Posição de ${label}`} />
        <span className="ap-time num">{playing || t > 0 ? `${clock(t)} / ${total ? clock(total) : '–:––'}` : total ? clock(total) : url ? '' : 'Toque para buscar'}</span>
      </span>
      <button type="button" className="ap-speed num" onClick={next} aria-label={`Velocidade ${speed}x`}>{`${speed}x`}</button>
      {url ? (
        <audio ref={ref} src={url} preload="metadata"
          onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setTotal(d); e.currentTarget.playbackRate = speed; }}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onEnded={(e) => { setPlaying(false); setT(0); e.currentTarget.currentTime = 0; }} />
      ) : null}
    </span>
  );
}

/** Foto ou vídeo sem o arquivo guardado: botão para buscar no WhatsApp. */
function LoadMedia({ m, ctx, what }: { m: any; ctx: Ctx; what: 'foto' | 'vídeo' | 'figurinha' }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  if (!m.mediaMissing || !ctx.convId) return null;
  const go = async () => {
    setBusy(true);
    try { await post(`/conversations/${ctx.convId}/messages/${m.id}/media`); ctx.onChanged?.(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  return (
    <button type="button" className="msg-load" onClick={() => void go()} disabled={busy}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
      {busy ? 'Buscando…' : `Carregar ${what}`}{m.meta?.video?.seconds ? ` · ${dur(m.meta.video.seconds)}` : ''}
    </button>
  );
}

function VideoBody({ m, ctx }: { m: any; ctx: Ctx }) {
  const caption = String(m.text ?? '').replace(/^\[Vídeo\]\s*/, '');
  return (
    <span className="msg-video">
      {m.videoUrl ? <video controls preload="metadata" src={m.videoUrl} aria-label="Vídeo" /> : <LoadMedia m={m} ctx={ctx} what="vídeo" />}
      {!m.videoUrl && !m.mediaMissing ? <span className="msg-audio-t">{'Vídeo'}</span> : null}
      {caption ? <span>{caption}</span> : null}
    </span>
  );
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
/** Cartão de contato compartilhado: já salvo nos clientes; "Conversar" abre a conversa com ele. */
function ContactCards({ m, ctx }: { m: any; ctx: Ctx }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(-1);
  const open = async (i: number) => {
    if (!ctx.convId) return;
    setBusy(i);
    try {
      const r: any = await post(`/conversations/${ctx.convId}/messages/${m.id}/contacts/${i}/open`);
      if (r.created) toast('Conversa aberta com o contato');
      location.hash = `#/conversas/${r.conversationId}`;
    } catch (e: any) { toast(e.message, true); } finally { setBusy(-1); }
  };
  return (
    <span className="msg-contacts">
      {(m.contacts ?? []).map((c: any) => (
        <span key={c.i} className="msg-contact" data-testid="contact-card">
          <span className="msg-contact-av" aria-hidden="true">{initials(c.name)}</span>
          <span className="msg-contact-id">
            <b>{c.name}</b>
            <span className="num">{c.phone ?? 'Sem número de WhatsApp'}</span>
            {c.customerId ? <span className="msg-contact-s">{'Salvo nos clientes'}</span> : null}
          </span>
          {c.phone && ctx.convId ? <button type="button" className="msg-contact-btn" onClick={() => void open(c.i)} disabled={busy === c.i} aria-label={`Conversar com ${c.name}`}>{busy === c.i ? 'Abrindo…' : 'Conversar'}</button> : null}
        </span>
      ))}
    </span>
  );
}

/** Figurinha: a imagem sem balão, como no WhatsApp; sem o arquivo, botão para buscar. */
function Sticker({ m, ctx }: { m: any; ctx: Ctx }) {
  if (m.imageUrl) return <img className="msg-sticker" src={m.imageUrl} alt="Figurinha" loading="lazy" />;
  return <span className="msg-photo">{m.mediaMissing ? <LoadMedia m={m} ctx={ctx} what="figurinha" /> : null}<span className="msg-audio-t">{'Figurinha'}</span></span>;
}

function Deleted({ m }: { m: any }) {
  return (
    <span className="msg-deleted">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg>
      {m.text}
    </span>
  );
}

/** Conteúdo de uma mensagem enviada (texto, áudio, foto, vídeo, contato). */
function OutBody({ m, ctx }: { m: any; ctx: Ctx }) {
  if (m.deleted) return <Deleted m={m} />;
  if (m.kind === 'audio') {
    // áudio pré-gravado da IA (com o texto falado) ou gravado no celular da loja
    const said = String(m.text).replace(/^\[Áudio\]\s*/, '');
    const secs = m.meta?.durationMs ? m.meta.durationMs / 1000 : m.meta?.audio?.seconds;
    return (
      <span className="msg-audio">
        <AudioPlayer src={m.audioUrl} seconds={secs} label="o áudio enviado" m={m} ctx={ctx} />
        {said ? <span className="msg-audio-t">{said}</span> : null}
      </span>
    );
  }
  if (m.kind === 'video') return <VideoBody m={m} ctx={ctx} />;
  if (m.kind === 'sticker' || m.mediaMissing === 'sticker') return <Sticker m={m} ctx={ctx} />;
  if (m.kind === 'contact' && m.contacts) return <ContactCards m={m} ctx={ctx} />;
  if (m.kind === 'document') {
    return (
      <span className="msg-photo">
        {m.docUrl ? <a className="msg-load" href={m.docUrl} target="_blank" rel="noopener noreferrer">{`Abrir ${m.meta?.libraryName ?? 'documento'}`}</a> : null}
        <span>{m.text}</span>
      </span>
    );
  }
  if (m.kind === 'image' && m.imageUrl) return <span className="msg-photo"><img src={m.imageUrl} alt={m.text} loading="lazy" /><span>{m.text}</span></span>;
  if (m.mediaMissing === 'audio') return <span className="msg-audio"><AudioPlayer seconds={null} label="o áudio enviado" m={m} ctx={ctx} /></span>;
  if (m.mediaMissing) return <span className="msg-photo"><LoadMedia m={m} ctx={ctx} what={m.mediaMissing === 'video' ? 'vídeo' : 'foto'} /><span>{m.text}</span></span>;
  return <>{m.text}</>;
}

/** Conteúdo de uma mensagem do cliente: áudio (para ouvir, com o que a IA entendeu), foto, vídeo ou contato. */
function InBody({ m, ctx }: { m: any; ctx: Ctx }) {
  if (m.deleted) return <Deleted m={m} />;
  if (m.kind === 'audio' || m.mediaMissing === 'audio') {
    const heard = !!m.meta?.audio?.transcribed;
    return (
      <span className="msg-audio in" data-audio>
        <span className="msg-audio-h">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          {heard ? 'Áudio · transcrito' : 'Áudio'}{m.meta?.audio?.seconds ? ` · ${dur(m.meta.audio.seconds)}` : ''}
        </span>
        <AudioPlayer src={m.audioUrl} seconds={m.meta?.audio?.seconds} label="o áudio do cliente" m={m} ctx={ctx} />
        {heard ? <span className="msg-audio-tr">{m.text}</span> : m.audioUrl || m.mediaMissing ? null : <span className="msg-audio-t">{'Áudio recebido.'}</span>}
      </span>
    );
  }
  if (m.kind === 'video' || m.mediaMissing === 'video') return <VideoBody m={m} ctx={ctx} />;
  if (m.kind === 'sticker' || m.mediaMissing === 'sticker') return <Sticker m={m} ctx={ctx} />;
  if (m.kind === 'contact' && m.contacts) return <ContactCards m={m} ctx={ctx} />;
  if (m.kind === 'image' || m.mediaMissing === 'image') {
    return (
      <span className="msg-photo in">
        {m.imageUrl ? <a href={m.imageUrl} target="_blank" rel="noopener noreferrer"><img src={m.imageUrl} alt="Foto enviada pelo cliente" loading="lazy" /></a> : m.mediaMissing ? <LoadMedia m={m} ctx={ctx} what="foto" /> : <span className="sr-only">{'Imagem enviada pelo cliente. '}</span>}
        <span>{m.text}</span>
      </span>
    );
  }
  return <>{m.text}</>;
}

/** "Apagar para todos" (como no WhatsApp): só no que a loja enviou, até 2 dias. */
function DeleteButton({ m, ctx }: { m: any; ctx: Ctx }) {
  const { toast } = useSession();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!m.canDelete || !ctx.convId) return null;
  const go = async () => {
    setBusy(true);
    try { await del(`/conversations/${ctx.convId}/messages/${m.id}`); toast('Mensagem apagada para todos'); setAsk(false); ctx.onChanged?.(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  return (
    <>
      <button type="button" className="msg-del" onClick={() => setAsk(true)} aria-label="Apagar para todos" title="Apagar para todos">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
      </button>
      {ask ? (
        <Modal title="Apagar para todos?" onClose={() => setAsk(false)}>
          <p className="msg-del-q">{'A mensagem some do WhatsApp do cliente e aqui fica "Mensagem apagada".'}</p>
          <div className="row"><button type="button" className="mbtn" onClick={() => setAsk(false)}>Cancelar</button><button type="button" className="mbtn pri" disabled={busy} onClick={() => void go()}>{busy ? 'Apagando…' : 'Apagar para todos'}</button></div>
        </Modal>
      ) : null}
    </>
  );
}

/** Lista de mensagens. Web: balões opacos por classe (estilo em app.css, .cv); mobile: estilos do design do Chat. */
export function Messages({ items, web = false, convId, onChanged }: { items: any[]; web?: boolean; convId?: string; onChanged?: () => void }) {
  const ctx: Ctx = { convId, onChanged };
  const out: any[] = [];
  let lastDay = '';
  for (const m of items) {
    // o separador de dia entra quando uma pessoa (cliente ou atendente) retoma a conversa: avisos e follow-ups automáticos da IA
    // ficam junto do bloco anterior, sem quebrar a sequência (ex.: "Ontem … follow-up 10:15 · Hoje · cliente 11:03")
    if (m.day !== lastDay && (m.direction === 'in' || m.direction === 'out_agent' || !lastDay)) {
      lastDay = m.day;
      out.push(web
        ? <span key={'d' + m.id} className="msg-day">{m.day}</span>
        : <span key={'d' + m.id} className="g" style={{ alignSelf: 'center', fontSize: 'var(--t1)', fontWeight: "var(--w2)", color: 'var(--mu)', padding: 'var(--s1) var(--s3)', borderRadius: 'var(--rp)' }}>{m.day}</span>);
    } else if (m.direction === 'system' && !lastDay) lastDay = m.day;

    if (m.direction === 'in') {
      out.push(web ? (
        <div key={m.id} className="msg-in">
          <InBody m={m} ctx={ctx} />
          <span className="msg-t">{m.time}</span>
        </div>
      ) : (
        <div key={m.id} className="g" style={{ alignSelf: 'flex-start', maxWidth: '270px', padding: 'var(--s3) var(--s3)', borderRadius: 'var(--r3) var(--r3) var(--r3) var(--r0)', fontSize: 'var(--t3)', lineHeight: '20px', overflowWrap: 'anywhere' }}>
          <InBody m={m} ctx={ctx} />
          <span style={{ display: 'block', textAlign: 'right', fontSize: 'var(--t1)', color: 'var(--mu)', marginTop: '2px' }}>{m.chip ? <span className="msg-chip" title={`Recebida pelo ${m.chip}`}>via {m.chip} · </span> : null}{m.time}</span>
        </div>
      ));
    } else if (m.direction === 'out_ai' || m.direction === 'out_agent') {
      const who = <span className="msg-who" style={web ? undefined : { fontWeight: "var(--w3)", color: m.direction === 'out_ai' ? 'var(--act)' : 'var(--bl)' }}>{m.label}</span>;
      const chipTag = m.chip ? <span className="msg-chip" title={`Enviada pelo ${m.chip}`}>via {m.chip}</span> : null;
      const failed = m.meta?.failed ? <span style={{ color: 'var(--rd)', fontWeight: "var(--w3)" }} title="Não foi possível enviar pelo WhatsApp">!</span> : null;
      out.push(web ? (
        <div key={m.id} className={`msg-out${m.direction === 'out_agent' ? ' agent' : ''}${m.deleted ? ' gone' : ''}`}>
          <OutBody m={m} ctx={ctx} />
          <span className="msg-t"><DeleteButton m={m} ctx={ctx} />{who}{chipTag}{failed}{m.time}</span>
        </div>
      ) : (
        <div key={m.id} style={{ alignSelf: 'flex-end', maxWidth: '280px', padding: 'var(--s3) var(--s3)', borderRadius: 'var(--r3) var(--r3) var(--r0) var(--r3)', fontSize: 'var(--t3)', lineHeight: '20px', background: 'var(--acs)', border: '1px solid var(--gb)', overflowWrap: 'anywhere' }}>
          <OutBody m={m} ctx={ctx} />
          <span style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--s2)', alignItems: 'center', marginTop: '2px', fontSize: 'var(--t1)', color: 'var(--mu)' }}><DeleteButton m={m} ctx={ctx} />{who}{failed}{m.time}</span>
        </div>
      ));
    } else if (m.kind === 'sale') {
      out.push(
        <span key={m.id} role="status" className={web ? 'msg-sale' : undefined} style={web ? undefined : { alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 'var(--s2)', fontSize: 'var(--t1)', fontWeight: "var(--w3)", color: 'var(--onac)', background: 'var(--ac)', padding: 'var(--s1) var(--s3)', borderRadius: 'var(--rp)' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
          {web ? `Pagamento confirmado · estoque atualizado (−${m.meta?.units ?? 0})` : m.text}
        </span>,
      );
    } else {
      const rec = /recupera/i.test(m.text);
      out.push(web
        ? <span key={m.id} className={`msg-sys${rec ? ' rec' : ''}`}>{m.text}</span>
        : rec
          ? <span key={m.id} style={{ alignSelf: 'center', fontSize: 'var(--t1)', fontWeight: "var(--w2)", color: 'var(--or)', background: 'var(--ors)', padding: 'var(--s1) var(--s3)', borderRadius: 'var(--rp)', textAlign: 'center' }}>{m.text}</span>
          : <span key={m.id} style={{ alignSelf: 'center', fontSize: 'var(--t1)', fontWeight: "var(--w2)", color: 'var(--mu)', background: 'var(--line)', padding: 'var(--s1) var(--s3)', borderRadius: 'var(--rp)', textAlign: 'center' }}>{m.text}</span>);
    }
  }
  return <>{out}</>;
}
