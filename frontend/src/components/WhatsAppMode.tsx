import React, { useEffect, useState } from 'react';
import { get, post, put } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';

/**
 * Onde o WhatsApp da loja roda.
 * - No computador da loja (recomendado): o programa do Windows leva a sessão para lá, com a internet (IP) da loja. Quem muda
 *   o modo é o próprio programa, depois de o dono entrar com a conta. Com centenas de lojas no mesmo IP de servidor, o
 *   WhatsApp bloquearia todas.
 * - No servidor: a sessão roda na nossa infraestrutura (QR code abaixo), atende 24 h mesmo com o computador desligado.
 * - No navegador da loja: a extensão "Recuperafone Conector" usa o WhatsApp Web do computador da loja.
 */
const EXT_ZIP = '/recuperafone-conector.zip';
const SETUP = '/downloads/Recuperafone-Instalador.exe';
type Choice = 'pc' | 'server' | 'browser';

/** A extensão se anuncia nas páginas do painel (app-content.js); o programa do Windows também ("… para Windows"). */
export function useExtension() {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === window && e.data?.source === 'recuperafone-ext' && e.data.type === 'present') setVersion(String(e.data.version ?? '1')); };
    window.addEventListener('message', on);
    const ping = () => window.postMessage({ source: 'recuperafone-app', type: 'ping' }, location.origin);
    ping();
    const t = setInterval(ping, 3000);
    return () => { window.removeEventListener('message', on); clearInterval(t); };
  }, []);
  return version;
}

const sendToExtension = (token: string) => new Promise<boolean>((resolve) => {
  const on = (e: MessageEvent) => {
    if (e.source !== window || e.data?.source !== 'recuperafone-ext' || !/^(paired|pair-failed)$/.test(e.data.type)) return;
    window.removeEventListener('message', on); clearTimeout(t); resolve(e.data.type === 'paired');
  };
  const t = setTimeout(() => { window.removeEventListener('message', on); resolve(false); }, 5000);
  window.addEventListener('message', on);
  window.postMessage({ source: 'recuperafone-app', type: 'connector-pair', token }, location.origin);
});

export function WhatsAppMode({ canEdit, onChanged }: { canEdit: boolean; onChanged: () => void }) {
  const { toast } = useSession();
  const [st, setSt] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const present = useExtension();
  const inApp = !!present && /Windows/.test(present); // painel aberto dentro do programa
  const ext = inApp ? null : present;
  const [picked, setPicked] = useState<'pc' | null>(null);
  const load = async () => { try { setSt(await get('/whatsapp/status')); } catch { /* sem instância */ } };
  useEffect(() => { void load(); const t = setInterval(load, 10_000); return () => clearInterval(t); }, []);
  useLiveEvent((e) => { if (e.type === 'InstanceStatusChanged') void load(); });

  const mode: 'server' | 'browser' = st?.mode ?? 'server';
  const c = st?.connector ?? {};
  const program = mode === 'browser' && (!!st?.device || (!!c.paired && / Windows$/.test(String(c.version ?? ''))));
  const now: Choice = program ? 'pc' : mode;
  const shown: Choice = picked ?? now;
  const choose = async (m: Choice) => {
    if (!canEdit) return;
    if (m === 'pc') { setPicked('pc'); return; }
    setPicked(null);
    if (m === now) return;
    const msg = program
      ? `Tirar o WhatsApp do computador da loja por aqui? ${m === 'server' ? 'Vai precisar ler o QR code de novo. Para voltar ao servidor sem QR, abra o programa e clique em Devolver ao servidor.' : 'A IA passa a atender pelo WhatsApp Web, com a extensão.'}`
      : m === 'browser'
      ? 'Usar o WhatsApp no navegador da loja? A IA passa a atender pelo WhatsApp Web deste computador (com a internet da loja). A sessão no servidor para de responder.'
      : 'Voltar o WhatsApp para o servidor? A extensão do navegador para de responder e você conecta pelo QR code.';
    if (!confirm(msg)) return;
    setBusy(true);
    try { setSt(await put('/whatsapp/mode', { mode: m })); toast(m === 'browser' ? 'WhatsApp no navegador da loja' : 'WhatsApp no servidor'); onChanged(); }
    catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const connect = async () => {
    setBusy(true);
    try {
      const r: any = await post('/whatsapp/bridge/pair', {});
      if (ext && await sendToExtension(r.token)) { setCode(null); toast('Extensão conectada à loja'); window.postMessage({ source: 'recuperafone-app', type: 'open-wa' }, location.origin); }
      else { setCode(r.token); toast('Copie o código e cole na extensão'); }
      void load();
    } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  };
  const openWa = () => { if (present) window.postMessage({ source: 'recuperafone-app', type: 'open-wa' }, location.origin); else window.open('https://web.whatsapp.com/', '_blank', 'noopener'); };
  const copy = async () => { try { await navigator.clipboard.writeText(code ?? ''); toast('Código copiado'); } catch { /* seleciona manualmente */ } };

  const live = c.online && c.waState === 'connected';
  const step3 = !c.paired ? 'Conecte a extensão primeiro.' : !c.online ? 'Abra o WhatsApp Web neste computador (a extensão avisa quando estiver pronta).' : c.waState === 'qr' ? 'Escaneie o QR no WhatsApp Web: no celular, Aparelhos conectados → Conectar um aparelho.' : c.waState === 'connected' ? `Atendendo pelo navegador${st?.number ? ` · ${st.number}` : ''}${c.ip ? ` · internet da loja (${c.ip})` : ''}` : 'Carregando o WhatsApp Web…';

  return (
    <section className="g wam" aria-label="Onde o WhatsApp roda">
      <header className="wam-h">
        <h2>Onde o WhatsApp roda</h2>
        <p>Com muitas lojas no mesmo servidor, o WhatsApp pode bloquear todas de uma vez. No computador da loja, cada uma usa a própria internet.</p>
      </header>
      <div className="wam-opts" role="radiogroup" aria-label="Onde o WhatsApp roda">
        <button type="button" role="radio" aria-checked={shown === 'pc'} className={`wam-opt${shown === 'pc' ? ' on' : ''}`} disabled={busy || !canEdit} onClick={() => void choose('pc')}>
          <b>No computador da loja <em>recomendado</em></b>
          <span>Programa para Windows: usa a internet da loja, sem WhatsApp Web e sem extensão. O computador fica ligado.</span>
        </button>
        <button type="button" role="radio" aria-checked={shown === 'server'} className={`wam-opt${shown === 'server' ? ' on' : ''}`} disabled={busy || !canEdit} onClick={() => void choose('server')}>
          <b>No servidor</b>
          <span>Atende 24 h mesmo com o computador desligado. A conexão sai do servidor do Recuperafone.</span>
        </button>
        {inApp ? null : <button type="button" role="radio" aria-checked={shown === 'browser'} className={`wam-opt${shown === 'browser' ? ' on' : ''}`} disabled={busy || !canEdit} onClick={() => void choose('browser')}>
          <b>No navegador da loja</b>
          <span>Extensão do Chrome: a IA atende pelo WhatsApp Web deste computador. Precisa do Chrome aberto.</span>
        </button>}
      </div>
      {shown === 'pc' ? (
        <ol className="wam-steps">
          <li className={inApp || program ? 'done' : ''}>
            <i>{inApp || program ? '✓' : '1'}</i>
            <div><b>Instale o programa no computador da loja</b><span>{inApp ? 'Você já está nele.' : 'Windows 10 ou 11 (64 bits). Não pede senha de administrador.'}</span></div>
            {inApp ? null : <a className="btn" href={SETUP} download>Baixar para Windows</a>}
          </li>
          <li className={program ? 'done' : ''}>
            <i>{program ? '✓' : '2'}</i>
            <div><b>Entre com a conta do dono e clique em Usar neste computador</b><span>{mode === 'server' && st?.status === 'connected' ? 'A conexão que está no servidor vai junto: não precisa ler QR code.' : 'Se ainda não houver conexão, o QR code aparece no programa.'}</span></div>
            {inApp ? <button type="button" className="btn" onClick={openWa}>Ir para o Início</button> : null}
          </li>
          <li className={program && live ? 'done live' : ''}>
            <i>{program && live ? '✓' : '3'}</i>
            <div>
              <b>Deixe o computador ligado</b>
              <span>{program ? (live ? `Atendendo pelo computador da loja${st?.number ? ` · ${st.number}` : ''}${c.ip ? ` · internet da loja (${c.ip})` : ''}` : c.online ? 'O programa está aberto e conectando ao WhatsApp.' : 'O programa está fechado ou sem internet: a IA não responde até ele voltar.') : 'O programa pode ficar com a janela fechada, perto do relógio.'}</span>
              <span className="wam-note">Para voltar ao servidor sem ler QR code, use Devolver ao servidor no próprio programa.</span>
            </div>
          </li>
        </ol>
      ) : null}
      {shown === 'browser' ? (
        <ol className="wam-steps">
          <li className={ext ? 'done' : ''}>
            <i>{ext ? '✓' : '1'}</i>
            <div>
              <b>Instale a extensão Recuperafone Conector</b>
              {ext ? <span>{`Instalada neste navegador (versão ${ext}).`}</span> : <span>Baixe, extraia o .zip e no Chrome abra <code>chrome://extensions</code> → ative o Modo do desenvolvedor → Carregar sem compactação → escolha a pasta extraída. Depois recarregue esta página.</span>}
            </div>
            {!ext ? <a className="btn" href={EXT_ZIP} download>Baixar extensão</a> : null}
          </li>
          <li className={c.paired ? 'done' : ''}>
            <i>{c.paired ? '✓' : '2'}</i>
            <div>
              <b>Conecte a extensão a esta loja</b>
              <span>{c.paired ? `Conectada${c.version ? ` (v${c.version})` : ''}. Gerar de novo desconecta a anterior.` : 'Um clique: a extensão recebe o código da loja.'}</span>
              {code ? <span className="wam-code"><code>{code}</code><button type="button" className="btn" onClick={() => void copy()}>Copiar código</button></span> : null}
            </div>
            {canEdit ? <button type="button" className="btn" disabled={busy} onClick={() => void connect()}>{c.paired ? 'Reconectar' : 'Conectar extensão'}</button> : null}
          </li>
          <li className={live ? 'done live' : ''}>
            <i>{live ? '✓' : '3'}</i>
            <div>
              <b>Abra o WhatsApp Web e deixe aberto</b>
              <span>{step3}</span>
              <span className="wam-note">Com a aba fechada a IA não responde; os follow-ups esperam e as mensagens desse tempo aparecem no painel quando você reabrir.</span>
            </div>
            <button type="button" className="btn" onClick={openWa}>Abrir WhatsApp Web</button>
          </li>
        </ol>
      ) : null}
    </section>
  );
}
