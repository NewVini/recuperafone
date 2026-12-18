// View derivada (tools/dc2tsx.py) de design/Chat.dc.html — esqueleto fiel ao design.
import React from 'react';
import { TagEditor } from '../components/Tags';
import { Face } from '../components/Face';
import { Messages } from '../components/Messages';
import { RecoveryControl } from '../components/Recovery';
import { VoiceRecorder } from '../components/VoiceRecorder';

export function ChatView(v: any) {
  return (
    <div className={`rf s-Chat ${v.tema}`} style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      {' '}
      <div className="glow" style={{ width: "300px", height: "300px", left: "-140px", top: "200px", background: "var(--glow2)" }} />
      {' '}
      <div className="glow" style={{ width: "320px", height: "320px", left: "200px", top: "560px", background: "var(--glow)" }} />
      {' '}
      <header style={{ position: "relative", padding: "var(--s6) var(--s4) 0", display: "flex", alignItems: "center", gap: "var(--s3)" }}>
        {' '}
        <a href="#/conversas" aria-label="Voltar para conversas" className="g" style={{ flex: "none", width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </a>
        {' '}
        <a href={`#/clientes/${v.c.customer.id}`} style={{ flex: "1", minWidth: "0", display: "flex", alignItems: "center", gap: "var(--s3)", textDecoration: "none", color: "var(--tx)" }}>
          {' '}
          <span style={{ flex: "none", width: "42px", height: "42px", borderRadius: "50%", background: "var(--acs)", color: "var(--act)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "var(--w3)", fontSize: "var(--t3)" }}>
            <Face src={v.c.customer.avatar} initials={v.c.customer.initials} />
          </span>
          {' '}
          <span style={{ display: "flex", flexDirection: "column", minWidth: "0" }}>
            <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t4)" }}>
              {v.c.customer.name}
            </span>
            <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
              {`${v.c.customer.phone} · Ver ficha`}
            </span>
            <span style={{ marginTop: 'var(--s1)' }} onClick={(e: any) => e.preventDefault()}><TagEditor conversationId={v.c.id} tags={v.c.tags ?? []} onChanged={v.reload} /></span>
          </span>
          {' '}
        </a>
        {' '}
        <a href={`#/clientes/${v.c.customer.id}`} aria-label="Ficha do cliente" className="g" style={{ flex: "none", width: "44px", height: "44px", borderRadius: "var(--r2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v6" />
            <path d="M12 7.5v.01" />
          </svg>
        </a>
        {' '}
      </header>
      {' '}
      {v.sale ? <div role="status" aria-label="Status: Recuperado com sucesso" style={{ position: "relative", margin: "var(--s3) var(--s4) 0", padding: "var(--s3) var(--s4)", borderRadius: "var(--r3)", background: "var(--acs)", border: "1px solid var(--ac)", display: "flex", alignItems: "center", gap: "var(--s3)" }}>
        {' '}
        <span style={{ flex: "none", width: "36px", height: "36px", borderRadius: "50%", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L20 7" />
          </svg>
        </span>
        {' '}
        <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span style={{ fontWeight: "var(--w3)", fontSize: "var(--t3)", color: "var(--act)" }}>
            {"Venda recuperada · "}
            <span className="num">
              {v.sale?.amount}
            </span>
          </span>
          <span style={{ fontSize: "var(--t2)", color: "var(--mu)", fontWeight: "var(--w1)" }}>
            {v.saleLine}
          </span>
        </span>
        {' '}
      </div> : <div className="g" style={{ position: "relative", margin: "var(--s3) var(--s4) 0", padding: "var(--s3) var(--s4)", borderRadius: "var(--r3)" }}><RecoveryControl conv={v.c} onChanged={v.reload} compact /></div>}
      {' '}
      <section aria-label="Mensagens" className="app-scroll" ref={v.listRef} style={{ position: "relative", padding: "var(--s4) var(--s4) 170px", display: "flex", flexDirection: "column", gap: "var(--s2)", flex: "1", minHeight: "0", overflowY: "auto" }}>
        <Messages items={v.c.messages} convId={v.c.id} onChanged={v.reload} />
        <div ref={v.endRef} />
</section>
      {' '}
      <footer className="g" style={{ position: "absolute", left: "0", right: "0", bottom: "0", padding: "var(--s3) var(--s4) var(--s6)", borderRadius: "var(--r4) var(--r4) 0 0", borderBottom: "0", display: "flex", flexDirection: "column", gap: "var(--s3)", boxSizing: "border-box" }}>
        {' '}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s3)", fontSize: "var(--t3)", fontWeight: "var(--w2)" }}>
            {' '}
            <button role="switch" aria-checked={v.iaAria} aria-label="IA atende automaticamente" onClick={v.toggle} style={{ position: "relative", width: "46px", height: "28px", borderRadius: "var(--r2)", border: "0", cursor: "pointer", padding: "0", background: v.swBg }}>
              <span style={{ position: "absolute", top: "3px", left: v.knob, width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
            </button>
            {" "}{v.modo}{" "}
          </span>
          {' '}
          <span style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
          {v.transfer}
          <button onClick={v.toggle} style={{ height: "34px", padding: "0 var(--s3)", borderRadius: "var(--r1)", border: "1px solid var(--gb)", background: "var(--glass2)", color: "var(--tx)", fontSize: "var(--t2)", fontWeight: "var(--w3)", cursor: "pointer" }}>
            {v.acao}
          </button>
          </span>
          {' '}
        </div>
        {' '}
        <form onSubmit={v.send} style={{ display: "flex", gap: "var(--s2)", margin: "0", position: "relative" }}>
          <label style={{ flex: "1", display: "flex", alignItems: "center", height: "48px", padding: "0 var(--s4)", borderRadius: "var(--r2)", background: "var(--line)", boxSizing: "border-box" }}>
            {' '}
            <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
              {"Mensagem"}
            </span>
            {' '}
            <input type="text" placeholder={v.ph} value={v.text} onChange={(e: any) => v.setText(e.target.value)} maxLength={4000} style={{ flex: "1", border: "0", background: "transparent", outline: "none", fontSize: "var(--t3)", color: "var(--tx)" }} />
            {' '}
          </label>
          {' '}
          {String(v.text ?? '').trim() ? (
          <button type="submit" aria-label="Enviar" disabled={v.sending} style={{ flex: "none", width: "48px", height: "48px", borderRadius: "var(--r2)", border: "0", background: "var(--ac)", color: "var(--onac)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2L11 13" />
              <path d="M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
          ) : <VoiceRecorder convId={v.c.id} onSent={v.reload} className="vr-mob" />}
          {' '}
        </form>
        {' '}
      </footer>
      {' '}
    </div>
  );
}
