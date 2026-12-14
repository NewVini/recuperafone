// Início do programa: mostra a situação que o programa manda e devolve os cliques. Nada fica guardado nesta página.
const $ = (id) => document.getElementById(id);
const host = window.chrome.webview;
const send = (t, json = '') => host.postMessage({ t, json: String(json) });
const ago = (s) => (s == null ? 'Nenhum' : s < 5 ? 'agora' : s < 60 ? `há ${s} s` : s < 3600 ? `há ${Math.round(s / 60)} min` : `há ${Math.round(s / 3600)} h`);
const phone = (n) => { const d = String(n || '').replace(/\D/g, ''); const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(d); return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : d ? `+${d}` : ''; };
const put = (el, text) => { if (typeof el === 'string') el = $(el); if (el.textContent !== text) el.textContent = text; };
let main = null, lastStep = null, lastPicks = '';

function drawQr(c, q) {
  if (!q) { c.dataset.bits = ''; return; }
  if (q.bits === c.dataset.bits) return;
  c.dataset.bits = q.bits;
  const margin = 4, scale = Math.max(3, Math.floor(320 / (q.size + margin * 2))), px = (q.size + margin * 2) * scale;
  const g = c.getContext('2d');
  c.width = c.height = px;
  g.fillStyle = '#fff'; g.fillRect(0, 0, px, px); g.fillStyle = '#000';
  for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.bits[y * q.size + x] === '1') g.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
}

/** Um item por chip, atualizado no lugar (o QR só é redesenhado quando muda). */
function renderChips(s) {
  const list = $('chipList'), keep = new Set();
  const rows = [...s.chips, ...s.coming.map((c) => ({ ...c, id: 'vindo:' + c.id, kind: 'load', title: 'Esperando chegar', detail: 'O computador onde ele está precisa estar ligado para entregar.', coming: true }))];
  rows.forEach((c, i) => {
    keep.add(c.id);
    let li = list.querySelector(`li[data-chip="${CSS.escape(c.id)}"]`);
    if (!li) {
      li = $('chipTpl').content.firstElementChild.cloneNode(true);
      li.dataset.chip = c.id;
      li.querySelector('.act').addEventListener('click', () => li._cmd && send(li._cmd, li.dataset.chip));
      li.querySelector('.back').addEventListener('click', () => send('return', li.dataset.chip));
    }
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
    li.dataset.kind = c.kind;
    put(li.querySelector('.label'), c.label || 'Chip');
    put(li.querySelector('.num'), phone(c.number) || (c.coming ? '' : 'Sem número ainda'));
    put(li.querySelector('.t'), c.title); put(li.querySelector('.d'), c.detail || '');
    const act = li.querySelector('.act');
    li._cmd = c.action ? c.action.cmd : null;
    act.hidden = !c.action; if (c.action) put(act, c.action.label);
    act.classList.toggle('pri', !!c.action && c.action.cmd !== 'reset');
    li.querySelector('.back').hidden = !c.canReturn;
    const qr = li.querySelector('.qr'), canvas = qr.querySelector('canvas');
    qr.hidden = !c.qr;
    canvas.setAttribute('aria-label', `QR code para conectar ${c.label || 'o chip'}`);
    drawQr(canvas, c.qr);
  });
  for (const li of [...list.children]) if (!keep.has(li.dataset.chip)) li.remove();
  return rows.length;
}

/** Escolha dos chips ao ligar o computador (refeita só quando a lista muda, para não desmarcar o que a pessoa marcou). */
function renderPicks(r) {
  const key = JSON.stringify(r.chips.map((c) => [c.id, c.label, c.where]));
  if (key === lastPicks) return;
  lastPicks = key;
  put('cStore', r.store || 'Sua loja');
  if (!$('devName').value) $('devName').value = r.name || '';
  const box = $('cList'); box.textContent = '';
  for (const c of r.chips) {
    const l = document.createElement('label'); l.className = 'pick';
    const i = document.createElement('input'); i.type = 'checkbox'; i.value = c.id; i.checked = !!c.checked;
    const t = document.createElement('span'); const b = document.createElement('b'); const m = document.createElement('small');
    b.textContent = c.label + (c.number ? ` · ${phone(c.number)}` : '');
    m.textContent = c.where + (c.noQr ? '. Vem com a conexão, sem QR code' : '. O QR code aparece aqui');
    t.append(b, m); l.append(i, t); box.append(l);
  }
  $('cChips').querySelector('input[value=novo]').checked = r.chips.length === 0;
}

function render(s) {
  $('status').dataset.kind = s.kind;
  put('title', s.title); put('detail', s.detail);
  main = s.main;
  $('main').hidden = !main;
  if (main) put('main', main.label);

  $('join').hidden = !s.step;
  $('loginForm').hidden = s.step !== 'login'; $('mfaForm').hidden = s.step !== 'mfa'; $('confirm').hidden = s.step !== 'confirm'; $('busy').hidden = s.step !== 'busy';
  for (const id of ['loginMsg', 'mfaMsg', 'cMsg']) put(id, s.stepError || '');
  if (s.step === 'confirm' && s.register) renderPicks(s.register);
  if (s.step !== lastStep) {
    if (s.step !== 'busy') $('password').value = '';
    if (s.step === 'mfa') { $('mfa').value = ''; $('mfa').focus(); }
    if (s.step === 'login' && lastStep === 'busy' && s.stepError) $('password').focus();
    if (s.step !== 'confirm' && s.step !== 'busy') { lastPicks = ''; $('devName').value = ''; }
    lastStep = s.step;
  }

  const n = renderChips(s);
  $('chipsCard').hidden = !s.device && n === 0;
  $('pickChips').hidden = !s.device;

  put('fStore', s.store || 'Nenhuma');
  put('fDev', s.device ? s.deviceName || 'Na lista da loja' : s.paired ? 'Versão antiga, um chip' : 'Fora da loja');
  put('fNum', s.chips.length === 0 ? 'Nenhum' : s.chips.length === 1 ? (phone(s.chips[0].number) || s.chips[0].label) : `${s.chips.length} chips`);
  put('fLast', s.paired ? ago(s.lastOk) : 'Nenhum');
  put('fVer', s.version);
  $('unpair').hidden = !s.paired || s.moving;
  put('unpair', s.device ? 'Desligar da loja' : 'Desconectar da loja');
  $('codeBox').hidden = s.paired;
  $('auto').checked = s.autostart;
  $('awake').checked = s.awake;
  $('update').hidden = !s.update;
  put('updVer', s.update || '');
}

host.addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.t === 'state') render(m);
  else if (m.t === 'code') {
    $('codeMsg').className = m.ok ? 'msg ok' : 'msg';
    $('codeMsg').textContent = m.ok ? 'Loja conectada.' : 'Código inválido. Copie de novo no painel (começa com rfc_).';
    if (m.ok) $('code').value = '';
  }
});
$('loginForm').addEventListener('submit', (e) => { e.preventDefault(); send('login', JSON.stringify({ email: $('email').value.trim(), password: $('password').value })); });
$('mfaForm').addEventListener('submit', (e) => { e.preventDefault(); send('mfa', $('mfa').value.trim()); });
for (const b of document.querySelectorAll('.cancel')) b.addEventListener('click', () => send('cancel'));
$('claim').addEventListener('click', () => {
  const chips = [...$('cChips').querySelectorAll('input:checked')].map((i) => i.value);
  send('claim', JSON.stringify({ name: $('devName').value.trim(), chips }));
});
$('main').addEventListener('click', () => { if (!main) return; if (main.cmd === 'chips') send('panel', 'config'); else send(main.cmd, main.chip); });
$('goPanel').addEventListener('click', () => send('panel'));
$('pickChips').addEventListener('click', () => send('panel', 'config'));
$('unpair').addEventListener('click', () => send('unpair'));
$('site').addEventListener('click', () => send('site'));
$('updBtn').addEventListener('click', () => send('update'));
$('auto').addEventListener('change', (e) => send('autostart', e.target.checked ? 1 : 0));
$('awake').addEventListener('change', (e) => send('awake', e.target.checked ? 1 : 0));
$('codeForm').addEventListener('submit', (e) => { e.preventDefault(); $('codeMsg').textContent = ''; send('code', $('code').value.trim()); });
send('ready');
