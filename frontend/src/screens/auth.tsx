import React, { useEffect, useState } from 'react';
import { post, setToken, ApiError } from '../lib/api';
import { useSession } from '../lib/session';
import { navigate } from '../lib/router';
import { Modal } from '../components/Modal';
import { home } from '../lib/nav';
import { withCaptcha, prepareCaptcha } from '../lib/captcha';
import { LoginView } from '../views/Login';
import { WebLoginView } from '../views/WebLogin';
import { CadastroView } from '../views/Cadastro';
import { WebCadastroView } from '../views/WebCadastro';

function useForm<T extends Record<string, string>>(init: T) {
  const [values, setValues] = useState<T>(init);
  const f = (name: keyof T) => ({ name, value: values[name], onChange: (e: any) => setValues((v) => ({ ...v, [name]: e.target.value })) });
  return { values, f };
}

/** Depois da senha (ou do código do WhatsApp): abre a sessão, ou pede o código do app autenticador. */
function useFinishLogin() {
  const { loginWith, toast } = useSession();
  return async (r: any, askMfa: (token: string) => void) => {
    if (r?.mfaRequired) { askMfa(r.mfaToken); return; }
    const me = await loginWith(r.accessToken);
    if (r.mfaSetupRequired) { toast('Ative a verificação em 2 etapas para usar o painel admin.'); navigate('/admin/seguranca?tab=acesso'); return; }
    if (/^#\/login/.test(location.hash)) navigate(home(me)); /* o guard do App normalmente já redirecionou */
  };
}

/** Segunda etapa: código de 6 dígitos do app autenticador (ou um código de recuperação). */
function MfaModal({ token, onClose }: { token: string; onClose: () => void }) {
  const finish = useFinishLogin();
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [recovery, setRecovery] = useState(false);
  const submit = async (e: any) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await finish(await post('/auth/mfa', { mfaToken: token, code: code.trim() }), () => undefined); }
    catch (x: any) { setErr(x.message); setCode(''); } finally { setBusy(false); }
  };
  return (
    <Modal title="Verificação em 2 etapas" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--mu)' }}>{recovery ? 'Digite um dos códigos de recuperação que você guardou (cada um vale uma vez).' : 'Abra o app autenticador (Google Authenticator, Authy…) e digite o código de 6 dígitos do Recuperafone.'}</p>
        <label>{recovery ? 'Código de recuperação' : 'Código'}
          <input className="mfld" autoFocus autoComplete="one-time-code" inputMode={recovery ? 'text' : 'numeric'} maxLength={recovery ? 9 : 6} value={code} placeholder={recovery ? 'xxxx-xxxx' : '000000'}
            onChange={(e: any) => setCode(recovery ? e.target.value.toLowerCase() : e.target.value.replace(/\D/g, ''))} required style={{ letterSpacing: recovery ? '.08em' : '.3em', fontSize: 18 }} />
        </label>
        <button type="button" className="mbtn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => { setRecovery(!recovery); setCode(''); setErr(''); }}>{recovery ? 'Usar o app autenticador' : 'Perdi o celular: usar código de recuperação'}</button>
        {err ? <p className="merr" role="alert">{err}</p> : null}
        <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri" disabled={busy || code.length < 6}>{busy ? 'Conferindo…' : 'Entrar'}</button></div>
      </form>
    </Modal>
  );
}

/** Fluxo de código pelo WhatsApp (POST /auth/otp/whatsapp). */
function OtpModal({ onClose, askMfa }: { onClose: () => void; askMfa: (t: string) => void }) {
  const finish = useFinishLogin();
  useEffect(() => { void prepareCaptcha('otp'); }, []);
  const [phone, setPhone] = useState(''); const [code, setCode] = useState(''); const [sent, setSent] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: any) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (!sent) { await withCaptcha('otp', (captcha) => post('/auth/otp/whatsapp', { phone, ...(captcha ? { captcha } : {}) })); setSent(true); }
      else await finish(await post('/auth/otp/whatsapp', { phone, code }), (t) => { onClose(); askMfa(t); });
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Entrar com código no WhatsApp" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label>WhatsApp cadastrado<input className="mfld" type="tel" value={phone} onChange={(e: any) => setPhone(e.target.value)} placeholder="(85) 99999-0000" required disabled={sent} /></label>
        {sent ? <label>Código de 6 dígitos<input className="mfld" inputMode="numeric" maxLength={6} value={code} onChange={(e: any) => setCode(e.target.value.replace(/\D/g, ''))} required /></label> : null}
        {sent ? <p style={{ margin: 0, fontSize: 13, color: 'var(--mu)' }}>Se o número tiver conta, enviamos um código pelo WhatsApp. Ele vale por 5 minutos.</p> : null}
        {err ? <p className="merr" role="alert">{err}</p> : null}
        <div className="row"><button type="button" className="mbtn" onClick={onClose}>Cancelar</button><button className="mbtn pri" disabled={busy}>{sent ? 'Entrar' : 'Enviar código'}</button></div>
      </form>
    </Modal>
  );
}

function useLogin() {
  const { toast, theme } = useSession();
  const finish = useFinishLogin();
  const { values, f } = useForm({ email: '', password: '' });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [otp, setOtp] = useState(false); const [mfa, setMfa] = useState<string | null>(null);
  useEffect(() => { void prepareCaptcha('login'); }, []);
  const onSubmit = async (e: any) => {
    e.preventDefault(); setError('');
    if (!values.email || !values.password) { setError('Informe e-mail e senha.'); return; }
    setBusy(true);
    try { await finish(await withCaptcha('login', (captcha) => post('/auth/login', { ...values, ...(captcha ? { captcha } : {}) })), setMfa); }
    catch (x: any) { setError(x instanceof ApiError ? x.message : 'Falha ao entrar'); } finally { setBusy(false); }
  };
  return {
    v: { tema: theme, f, onSubmit, error, busy,
      forgot: (e: any) => { e.preventDefault(); toast('Use “Receber código no WhatsApp” para entrar e depois troque a senha no perfil.'); },
      emailLink: () => toast('Link mágico por e-mail ainda não está disponível. Use o código no WhatsApp.'),
      whatsapp: () => setOtp(true) },
    modal: mfa ? <MfaModal token={mfa} onClose={() => setMfa(null)} /> : otp ? <OtpModal onClose={() => setOtp(false)} askMfa={setMfa} /> : null,
  };
}

export function LoginScreen() { const { v, modal } = useLogin(); return <>{LoginView(v)}{modal}</>; }
export function WebLoginScreen() { const { v, modal } = useLogin(); return <>{WebLoginView(v)}{modal}</>; }

function useCadastro() {
  const { loginWith, theme } = useSession();
  const { values, f } = useForm({ ownerName: '', storeName: '', segment: 'Moda e calçados', phone: '', email: '', password: '' });
  const [terms, setTerms] = useState(true); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { void prepareCaptcha('register'); }, []);
  const onSubmit = async (e: any) => {
    e.preventDefault(); setError('');
    if (Object.entries(values).some(([k, x]) => k !== 'segment' && !String(x).trim())) { setError('Preencha todos os campos.'); return; }
    if (!terms) { setError('É preciso aceitar os termos.'); return; }
    setBusy(true);
    try { const r = await withCaptcha('register', (captcha) => post('/auth/register', { ...values, acceptTerms: terms, ...(captcha ? { captcha } : {}) })); await loginWith(r.accessToken); navigate('/onboarding/plano'); }
    catch (x: any) { setError(x.message); } finally { setBusy(false); }
  };
  return { tema: theme, f, terms, setTerms, onSubmit, error, busy };
}
export function CadastroScreen() { return CadastroView(useCadastro()); }
export function WebCadastroScreen() { return WebCadastroView(useCadastro()); }
void setToken;
