import React, { useEffect, useState } from 'react';
import { get, post, put } from '../lib/api';
import { useSession, useLiveEvent } from '../lib/session';

/**
 * Onde o WhatsApp da loja roda.
 * - No navegador da loja (recomendado): a extensão "Recuperafone Conector" usa o WhatsApp Web do computador da loja,
 *   com a internet (IP) dela. Com centenas de lojas no mesmo IP de servidor, o WhatsApp bloquearia todas.
 * - No servidor: a sessão roda na nossa infraestrutura (QR code abaixo), atende 24 h mesmo com o computador desligado.
 */
const EXT_ZIP = '/recuperafone-conector.zip';

/** A extensão se anuncia nas páginas do painel (app-content.js). */
function useExtension() {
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
  const ext = useExtension();
  const load = async () => { try { setSt(await get('/whatsapp/status')); } catch { /* sem instância */ } };
  useEffect(() => { void load(); const t = setInterval(load, 10_000); return () => clearInterval(t); }, []);
  useLiveEvent((e) => { if (e.type === 'InstanceStatusChanged') void load(); });

  const mode: 'server' | 'browser' = st?.mode ?? 'server';
  const c = st?.connector ?? {};
  const choose = async (m: 'server' | 'browser') => {
    if (m === mode || !canEdit) return;
    const msg = m === 'browser'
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
  const openWa = () => { if (ext) window.postMessage({ source: 'recuperafone-app', type: 'open-wa' }, location.origin); else window.open('https://web.whatsapp.com/', '_blank', 'noopener'); };
  const copy = async () => { try { await navigator.clipboard.writeText(code ?? ''); toast('Código copiado'); } catch { /* seleciona manualmente */ } };

  const live = c.online && c.waState === 'connected';
  const step3 = !c.paired ? 'Conecte a extensão primeiro.' : !c.online ? 'Abra o WhatsApp Web neste computador (a extensão avisa quando estiver pronta).' : c.waState === 'qr' ? 'Escaneie o QR no WhatsApp Web: no celular, Aparelhos conectados → Conectar um aparelho.' : c.waState === 'connected' ? `Atendendo pelo navegador${st?.number ? ` · ${st.number}` : ''}${c.ip ? ` · internet da loja (${c.ip})` : ''}` : 'Carregando o WhatsApp Web…';

  return (
    <section className="g wam" aria-label="Onde o WhatsApp roda">
      <header className="wam-h">
        <h2>Onde o WhatsApp roda</h2>
        <p>Com muitas lojas no mesmo servidor, o WhatsApp pode bloquear todas de uma vez. No navegador, cada loja usa a própria internet.</p>
      </header>
      <div className="wam-opts" role="radiogroup" aria-label="Onde o WhatsApp roda">
        <button type="button" role="radio" aria-checked={mode === 'browser'} className={`wam-opt${mode === 'browser' ? ' on' : ''}`} disabled={busy || !canEdit} onClick={() => void choose('browser')}>
          <b>No navegador da loja <em>recomendado</em></b>
          <span>A IA atende pelo WhatsApp Web deste computador, com a internet da loja. Precisa do Chrome aberto.</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === 'server'} className={`wam-opt${mode === 'server' ? ' on' : ''}`} disabled={busy || !canEdit} onClick={() => void choose('server')}>
          <b>No servidor</b>
          <span>Atende 24 h mesmo com o computador desligado. A conexão sai do servidor do Recuperafone.</span>
        </button>
      </div>
      {mode === 'browser' ? (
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
