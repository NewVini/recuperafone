// Recuperafone Conector — roda nas páginas do painel do Recuperafone. Avisa o painel que a extensão está instalada e
// recebe o código de conexão quando o dono clica em "Conectar extensão" (sem copiar e colar nada).
(() => {
  const announce = () => window.postMessage({ source: 'recuperafone-ext', type: 'present', version: chrome.runtime.getManifest().version }, location.origin);
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || !e.data || e.data.source !== 'recuperafone-app') return;
    if (e.data.type === 'ping') announce();
    else if (e.data.type === 'connector-pair' && /^rfc_[\w-]{20,}$/.test(String(e.data.token || ''))) {
      // o servidor é o próprio endereço do painel
      chrome.runtime.sendMessage({ type: 'config:set', apiBase: location.origin, token: e.data.token }, (r) => {
        window.postMessage({ source: 'recuperafone-ext', type: r && r.ok ? 'paired' : 'pair-failed' }, location.origin);
      });
    } else if (e.data.type === 'open-wa') chrome.runtime.sendMessage({ type: 'open-wa' });
  });
  announce();
})();
