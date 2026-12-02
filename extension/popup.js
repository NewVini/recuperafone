// Popup do Recuperafone Conector: mostra se a loja está atendendo pelo navegador e permite conectar com código.
const $ = (id) => document.getElementById(id);
const send = (msg) => new Promise((r) => chrome.runtime.sendMessage(msg, (x) => r(x || {})));
const ago = (t) => { if (!t) return '—'; const s = Math.round((Date.now() - t) / 1000); return s < 60 ? `há ${s} s` : `há ${Math.round(s / 60)} min`; };

async function render() {
  const c = await send({ type: 'config:get' });
  const s = c.status || {};
  $('ver').textContent = `versão ${c.version || ''}`;
  let cls = 'warn', title = 'Abra o WhatsApp Web', detail = 'A IA atende pelo WhatsApp Web deste computador, com a internet da loja. Deixe a aba aberta.';
  if (!c.paired) { cls = 'err'; title = 'Não conectada a uma loja'; detail = 'No painel: Configuração → WhatsApp → No navegador → Conectar extensão.'; }
  else if (s.lastError && !s.online) { cls = 'err'; title = 'Sem contato com o Recuperafone'; detail = s.lastError; }
  else if (s.active === false) { cls = 'warn'; title = 'Extensão em espera'; detail = s.message || 'A loja está usando o WhatsApp no servidor.'; }
  else if (s.waState === 'connected') { cls = 'ok'; title = 'Atendendo pelo navegador'; detail = 'A IA responde por este WhatsApp Web. Mantenha esta aba aberta (pode minimizar).'; }
  else if (s.waState === 'qr') { cls = 'warn'; title = 'Escaneie o QR do WhatsApp Web'; detail = 'No celular da loja: Aparelhos conectados → Conectar um aparelho.'; }
  $('status').className = `status ${cls}`;
  $('title').textContent = title; $('detail').textContent = detail;
  const facts = [['Loja', s.store || '—'], ['WhatsApp', s.number ? `+${s.number}` : '—'], ['Painel', c.apiBase || '—'], ['Último contato', ago(s.lastOkAt)]];
  $('facts').innerHTML = '';
  for (const [k, v] of facts) { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; $('facts').append(dt, dd); }
  if (!$('api').value && c.apiBase) $('api').value = c.apiBase;
  $('manual').open = !c.paired;
  $('clear').hidden = !c.paired;
}

$('openwa').addEventListener('click', () => send({ type: 'open-wa' }));
$('save').addEventListener('click', async () => {
  $('err').textContent = '';
  const r = await send({ type: 'config:set', apiBase: $('api').value.trim(), token: $('token').value.trim() });
  if (!r.ok) { $('err').textContent = r.error || 'Não foi possível conectar'; return; }
  $('token').value = '';
  await send({ type: 'open-wa' });
  render();
});
$('clear').addEventListener('click', async () => { await send({ type: 'config:clear' }); render(); });
render();
setInterval(render, 2000);
