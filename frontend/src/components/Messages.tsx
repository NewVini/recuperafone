import React from 'react';

/** Conteúdo de uma mensagem enviada (texto, áudio pré-gravado ou foto de produto). */
function OutBody({ m }: { m: any }) {
  if (m.kind === 'audio') {
    // áudio pré-gravado enviado pela IA: dá para ouvir o que o cliente recebeu
    return (
      <span className="msg-audio">
        {m.audioUrl ? <audio controls preload="none" src={m.audioUrl} aria-label="Áudio enviado" /> : null}
        <span className="msg-audio-t">{String(m.text).replace(/^\[Áudio\]\s*/, '')}</span>
      </span>
    );
  }
  if (m.kind === 'image' && m.imageUrl) return <span className="msg-photo"><img src={m.imageUrl} alt={m.text} loading="lazy" /><span>{m.text}</span></span>;
  return <>{m.text}</>;
}

/** Lista de mensagens. Web: balões opacos por classe (estilo em app.css, .cv); mobile: estilos do design do Chat. */
export function Messages({ items, web = false }: { items: any[]; web?: boolean }) {
  const out: any[] = [];
  let lastDay = '';
  for (const m of items) {
    // o separador de dia entra quando uma pessoa (cliente ou atendente) retoma a conversa: avisos e follow-ups automáticos da IA
    // ficam junto do bloco anterior, sem quebrar a sequência (ex.: "Ontem … follow-up 10:15 · Hoje · cliente 11:03")
    if (m.day !== lastDay && (m.direction === 'in' || m.direction === 'out_agent' || !lastDay)) {
      lastDay = m.day;
      out.push(web
        ? <span key={'d' + m.id} className="msg-day">{m.day}</span>
        : <span key={'d' + m.id} className="g" style={{ alignSelf: 'center', fontSize: '11px', fontWeight: '700', color: 'var(--mu)', padding: '4px 10px', borderRadius: '999px' }}>{m.day}</span>);
    } else if (m.direction === 'system' && !lastDay) lastDay = m.day;

    if (m.direction === 'in') {
      out.push(web ? (
        <div key={m.id} className="msg-in">
          {m.kind === 'image' ? <span className="sr-only">{'Imagem enviada pelo cliente. '}</span> : null}
          {m.text}
          <span className="msg-t">{m.time}</span>
        </div>
      ) : (
        <div key={m.id} className="g" style={{ alignSelf: 'flex-start', maxWidth: '270px', padding: '10px 12px', borderRadius: '18px 18px 18px 6px', fontSize: '14px', lineHeight: '20px', overflowWrap: 'anywhere' }}>
          {m.kind === 'image' ? <span className="sr-only">{'Imagem enviada pelo cliente. '}</span> : null}
          {m.text}
          <span style={{ display: 'block', textAlign: 'right', fontSize: '11px', color: 'var(--mu)', marginTop: '2px' }}>{m.time}</span>
        </div>
      ));
    } else if (m.direction === 'out_ai' || m.direction === 'out_agent') {
      const who = <span className="msg-who" style={web ? undefined : { fontWeight: '800', color: m.direction === 'out_ai' ? 'var(--act)' : 'var(--bl)' }}>{m.label}</span>;
      const failed = m.meta?.failed ? <span style={{ color: 'var(--rd)', fontWeight: 800 }} title="Não foi possível enviar pelo WhatsApp">!</span> : null;
      out.push(web ? (
        <div key={m.id} className={`msg-out${m.direction === 'out_agent' ? ' agent' : ''}`}>
          <OutBody m={m} />
          <span className="msg-t">{who}{failed}{m.time}</span>
        </div>
      ) : (
        <div key={m.id} style={{ alignSelf: 'flex-end', maxWidth: '280px', padding: '10px 12px', borderRadius: '18px 18px 6px 18px', fontSize: '14px', lineHeight: '20px', background: 'var(--acs)', border: '1px solid var(--gb)', overflowWrap: 'anywhere' }}>
          <OutBody m={m} />
          <span style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', alignItems: 'center', marginTop: '2px', fontSize: '11px', color: 'var(--mu)' }}>{who}{failed}{m.time}</span>
        </div>
      ));
    } else if (m.kind === 'sale') {
      out.push(
        <span key={m.id} role="status" className={web ? 'msg-sale' : undefined} style={web ? undefined : { alignSelf: 'center', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: '800', color: 'var(--onac)', background: 'var(--ac)', padding: '5px 10px', borderRadius: '999px' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
          {web ? `Pagamento confirmado · estoque atualizado (−${m.meta?.units ?? 0})` : m.text}
        </span>,
      );
    } else {
      const rec = /recupera/i.test(m.text);
      out.push(web
        ? <span key={m.id} className={`msg-sys${rec ? ' rec' : ''}`}>{m.text}</span>
        : rec
          ? <span key={m.id} style={{ alignSelf: 'center', fontSize: '11px', fontWeight: '700', color: 'var(--or)', background: 'var(--ors)', padding: '5px 10px', borderRadius: '999px', textAlign: 'center' }}>{m.text}</span>
          : <span key={m.id} style={{ alignSelf: 'center', fontSize: '11px', fontWeight: '700', color: 'var(--mu)', background: 'var(--line)', padding: '5px 10px', borderRadius: '999px', textAlign: 'center' }}>{m.text}</span>);
    }
  }
  return <>{out}</>;
}
