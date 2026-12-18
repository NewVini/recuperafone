// Entrar (celular).
import React from 'react';
import { BrandLogo } from '../components/Brand';

const EMAIL = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" />
  </svg>
);
const ZAP = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
  </svg>
);

export function LoginView(v: any) {
  return (
    <div className={`rf s-Login ${v.tema}`} style={{ position: 'relative', width: '100%', height: '100vh', overflow: 'hidden', boxSizing: 'border-box' }}>
      <main className="app-scroll" style={{ position: 'absolute', inset: 0, overflowY: 'auto', padding: '48px var(--s6) 110px', display: 'flex', flexDirection: 'column', gap: 'var(--s6)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s5)' }}>
          <BrandLogo height={64} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s2)' }}>
            <h1 style={{ margin: 0, fontSize: 'var(--t8)', lineHeight: '36px', fontWeight: 'var(--w3)', letterSpacing: '-.03em' }}>
              Recupere vendas no WhatsApp, no automático.
            </h1>
            <p style={{ margin: 0, fontSize: 'var(--t4)', lineHeight: '22px', color: 'var(--mu)', fontWeight: 'var(--w0)' }}>
              Entre para ver suas conversas, filas e o que a IA já recuperou hoje.
            </p>
          </div>
        </div>

        <form onSubmit={v.onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s3)', margin: 0 }}>
          <label className="ds-field">
            E-mail
            <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" required {...v.f('email')} />
          </label>
          <label className="ds-field">
            Senha
            <input className="fld" type="password" placeholder="•••••••••••" autoComplete="current-password" required {...v.f('password')} />
          </label>
          <a href="#/login" onClick={v.forgot} style={{ alignSelf: 'flex-end', fontSize: 'var(--t3)', fontWeight: 'var(--w2)', textDecoration: 'none' }}>
            Esqueci a senha
          </a>
          {v.error ? <p role="alert" className="ds-note er">{v.error}</p> : null}
          <button type="submit" disabled={v.busy} className="ds-btn pri" style={{ width: '100%', height: '50px', fontSize: 'var(--t4)' }}>
            {v.busy ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)', color: 'var(--mu)', fontSize: 'var(--t2)', fontWeight: 'var(--w2)' }}>
          <span style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
          ou
          <span style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s3)' }}>
          <button type="button" onClick={v.emailLink} className="ds-btn" style={{ width: '100%', height: '48px', fontSize: 'var(--t4)' }}>
            {EMAIL}Receber link de acesso por e-mail
          </button>
          <button type="button" onClick={v.whatsapp} className="ds-btn" style={{ width: '100%', height: '48px', fontSize: 'var(--t4)' }}>
            {ZAP}Receber código no WhatsApp
          </button>
        </div>
      </main>

      <p style={{ position: 'absolute', left: 0, right: 0, bottom: '40px', margin: 0, textAlign: 'center', fontSize: 'var(--t3)', color: 'var(--mu)', fontWeight: 'var(--w1)' }}>
        Ainda não usa o Recuperafone? <a href="#/cadastro" style={{ fontWeight: 'var(--w3)', textDecoration: 'none' }}>Criar conta grátis</a>
      </p>
    </div>
  );
}
