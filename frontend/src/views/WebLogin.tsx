// Entrar (web): a vitrine à esquerda, o formulário à direita.
import React from 'react';
import { BrandLogo } from '../components/Brand';

const FILAS = [
  { cor: 'var(--bl)', nome: 'Novos', n: '12' },
  { cor: 'var(--or)', nome: 'Em recuperação', n: '21' },
  { cor: 'var(--mu)', nome: 'Sem resposta', n: '9' },
];

export function WebLoginView(v: any) {
  return (
    <div className={`rf s-Web-Login ${v.tema}`} style={{ minHeight: '100vh', boxSizing: 'border-box', padding: 'var(--s5)', display: 'flex', flexWrap: 'wrap', gap: 'var(--s5)', alignItems: 'stretch' }}>
      <section className="ds-card" style={{ flex: '1 1 520px', minWidth: 0, padding: 'var(--s8)', justifyContent: 'space-between', gap: 'var(--s8)', minHeight: '820px' }}>
        <BrandLogo height={64} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s5)', maxWidth: '560px' }}>
          <h1 style={{ margin: 0, fontSize: '52px', lineHeight: '58px', fontWeight: 'var(--w3)', letterSpacing: '-.035em' }}>
            Cada conversa parada no WhatsApp é uma venda esperando.
          </h1>
          <p style={{ margin: 0, fontSize: 'var(--t5)', lineHeight: '28px', color: 'var(--mu)' }}>
            A IA atende na hora, organiza seus clientes em filas e volta a falar com quem sumiu, usando o estoque real da sua loja.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s4)' }}>
          <div className="ds-card raise" style={{ flex: '1 1 220px' }}>
            <span className="ds-chip ok">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
              Venda recuperada
            </span>
            <span style={{ fontSize: 'var(--t4)', fontWeight: 'var(--w2)' }}>Carla M. · Runner Pro 38</span>
            <span className="num" style={{ fontSize: 'var(--t7)', fontWeight: 'var(--w3)' }}>R$ 349,90</span>
            <span style={{ fontSize: 'var(--t2)', color: 'var(--mu)', fontWeight: 'var(--w1)' }}>Sem resposta há 1 dia → follow-up da IA → pix confirmado</span>
          </div>

          <div className="ds-card raise" style={{ flex: '1 1 220px' }}>
            <span className="ds-card-h">Filas agora</span>
            {FILAS.map((f) => (
              <span key={f.nome} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--s3)', fontSize: 'var(--t3)', fontWeight: 'var(--w2)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--s2)' }}>
                  <i style={{ width: '8px', height: '8px', borderRadius: '50%', background: f.cor }} />
                  {f.nome}
                </span>
                <span className="num">{f.n}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      <section style={{ flex: '1 1 420px', maxWidth: '560px', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--s6)', boxSizing: 'border-box' }}>
        <div style={{ width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: 'var(--s6)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s2)' }}>
            <h2 style={{ margin: 0, fontSize: 'var(--t8)', fontWeight: 'var(--w3)', letterSpacing: '-.02em' }}>Entrar</h2>
            <p style={{ margin: 0, fontSize: 'var(--t4)', color: 'var(--mu)' }}>Bem-vindo de volta. Sua IA não parou de atender.</p>
          </div>

          <form onSubmit={v.onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s4)', margin: 0 }}>
            <label className="ds-field">
              E-mail
              <input className="fld" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" required {...v.f('email')} />
            </label>
            <label className="ds-field">
              <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                Senha
                <a href="#/login" onClick={v.forgot} style={{ textDecoration: 'none', fontWeight: 'var(--w3)' }}>Esqueci a senha</a>
              </span>
              <input className="fld" type="password" placeholder="•••••••••••" autoComplete="current-password" required {...v.f('password')} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)', fontSize: 'var(--t3)', fontWeight: 'var(--w1)', color: 'var(--mu)' }}>
              <input type="checkbox" defaultChecked style={{ width: '18px', height: '18px', margin: 0, accentColor: 'var(--ac)' }} />
              Manter conectado neste computador
            </label>
            {v.error ? <p role="alert" className="ds-note er">{v.error}</p> : null}
            <button type="submit" disabled={v.busy} className="ds-btn pri" style={{ height: '48px', fontSize: 'var(--t4)' }}>
              {v.busy ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s3)', color: 'var(--mu)', fontSize: 'var(--t2)', fontWeight: 'var(--w2)' }}>
            <span style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
            ou
            <span style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
          </div>

          <div className="ds-grid">
            <button type="button" onClick={v.emailLink} className="ds-btn">Link por e-mail</button>
            <button type="button" onClick={v.whatsapp} className="ds-btn">Código no WhatsApp</button>
          </div>

          <p style={{ margin: 0, textAlign: 'center', fontSize: 'var(--t3)', color: 'var(--mu)', fontWeight: 'var(--w1)' }}>
            Ainda não tem conta? <a href="#/cadastro" style={{ fontWeight: 'var(--w3)', textDecoration: 'none' }}>Criar conta</a>
          </p>
          <p style={{ margin: 0, textAlign: 'center', fontSize: 'var(--t2)', color: 'var(--mu)' }}>
            Acesso da equipe Recuperafone: <a href="#/admin" style={{ fontWeight: 'var(--w2)', textDecoration: 'none' }}>painel admin</a>
          </p>
        </div>
      </section>
    </div>
  );
}
