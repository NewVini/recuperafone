// Recuperafone Conector — ponte entre o WhatsApp Web (wa-page.js, mundo da página) e a extensão (background.js).
// Busca as ordens do servidor e entrega uma de cada vez à página (ritmo humano, na ordem certa); repassa estado,
// mensagens e resultados ao servidor.
(() => {
  const SRC = 'rf-bridge';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const toPage = (msg) => window.postMessage({ source: SRC, dir: 'in', ...msg }, location.origin);
  const bg = (msg) => new Promise((res) => {
    try {
      chrome.runtime.sendMessage(msg, (r) => res(chrome.runtime.lastError ? { ok: false, error: chrome.runtime.lastError.message } : r || { ok: false }));
    } catch (e) { res({ ok: false, error: String(e) }); } // extensão recarregada: esta aba precisa ser recarregada
  });

  const pending = new Map();
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.source !== SRC || e.data.dir !== 'out') return;
    const { type, payload } = e.data;
    if (type === 'state') void bg({ type: 'hello', state: payload });
    else if (type === 'events') void bg({ type: 'events', events: payload });
    else if (type === 'result') { const done = pending.get(payload && payload.id); if (done) { pending.delete(payload.id); done(payload); } }
  });

  // a página pode ter avisado o estado antes deste script subir: pede de novo
  toPage({ type: 'state?' });

  const exec = (cmd) => new Promise((resolve) => {
    pending.set(cmd.id, resolve);
    toPage({ type: 'command', cmd });
    setTimeout(() => { if (pending.has(cmd.id)) { pending.delete(cmd.id); resolve({ id: cmd.id, ok: false, error: 'o WhatsApp Web não respondeu a tempo' }); } }, 120_000);
  });

  (async function loop() {
    for (;;) {
      const r = await bg({ type: 'poll' });
      if (!r || !r.ok) { await sleep(r && r.status === 401 ? 30_000 : 5_000); continue; }
      for (const cmd of r.commands || []) {
        let res = await exec(cmd);
        // foto de perfil: a página só sabe o link; quem baixa é a extensão (sem bloqueio de CORS)
        if (cmd.type === 'avatar' && res.ok && res.data && res.data.url) {
          const f = await bg({ type: 'fetchB64', url: res.data.url });
          res = { id: cmd.id, ok: true, data: f && f.ok ? { mime: f.mime, base64: f.base64 } : null };
        }
        await bg({ type: 'results', results: [res] });
      }
    }
  })();
})();
