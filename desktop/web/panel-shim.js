// Roda no painel do Recuperafone aberto dentro do programa: faz o papel da extensão (avisa que está instalado e recebe o
// código da loja quando o dono clica em "Conectar extensão"). Mesmo protocolo do extension/app-content.js.
(() => {
  if (window.__rfPanel || window.top !== window || location.origin !== '__PANEL__') return;
  window.__rfPanel = true;
  const host = window.chrome.webview;
  const announce = () => window.postMessage({ source: 'recuperafone-ext', type: 'present', version: '__VERSION__' }, location.origin);
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || !e.data || e.data.source !== 'recuperafone-app') return;
    if (e.data.type === 'ping') announce();
    else if (e.data.type === 'connector-pair' && /^rfc_[\w-]{20,}$/.test(String(e.data.token || ''))) host.postMessage({ t: 'pair', json: e.data.token });
    else if (e.data.type === 'open-wa') host.postMessage({ t: 'open-wa', json: '' });
  });
  host.addEventListener('message', (e) => {
    const t = e.data && e.data.type;
    if (t === 'paired' || t === 'pair-failed') window.postMessage({ source: 'recuperafone-ext', type: t }, location.origin);
  });
  announce();
})();
