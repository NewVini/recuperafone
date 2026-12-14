/* Página de vendas do Recuperafone: missões com XP, demo ao vivo roteirizada, carrossel, calculadora, preços do painel
   admin e cadastro rápido com CAPTCHA invisível (prova de trabalho). Sem dependências. */

// links antigos do painel (/#/login, /#/cadastro?ref=…, retornos da Lastlink) continuam funcionando
if (/^#\//.test(location.hash)) location.replace('/app' + location.search + location.hash);

(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var brl = function (n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var brl0 = function (n) { return 'R$ ' + Math.round(n).toLocaleString('pt-BR'); };
  var int = function (n) { return String(Math.round(n)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem storage */ } },
  };

  // ---------------- avisos e confete ----------------
  function toast(big, text) {
    var box = $('#toasts'); if (!box) return;
    var t = document.createElement('div'); t.className = 'toast';
    var b = document.createElement('b'); b.textContent = big; var s = document.createElement('span'); s.textContent = text;
    t.appendChild(b); t.appendChild(s); box.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 3600);
  }
  function confetti() {
    if (reduce) return;
    var colors = ['#2bd97c', '#f2f5f3', '#f5b544', '#7ab8ff'];
    for (var i = 0; i < 70; i++) {
      var c = document.createElement('i'); c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = colors[i % colors.length];
      c.style.animationDelay = Math.random() * 0.5 + 's'; c.style.animationDuration = 1.4 + Math.random() * 1.2 + 's';
      c.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      document.body.appendChild(c); setTimeout(c.remove.bind(c), 3500);
    }
  }

  // ---------------- missões (XP) ----------------
  var MISSIONS = { demo: 'Viu a IA recuperar uma venda', calc: 'Descobriu o dinheiro parado', plan: 'Comparou os planos' };
  var done = store.get('rf.lp.q', {});
  function renderQuests() {
    var n = Object.keys(MISSIONS).filter(function (k) { return done[k]; }).length;
    var xp = n * 100 + (done.su ? 50 : 0);
    $('#questCount').textContent = n + '/3';
    $('#questXp').textContent = xp + ' XP';
    $('.quest-ring').style.setProperty('--p', String(Math.round((n / 3) * 100)));
    $('#xpFill').style.width = Math.min(100, (xp / 350) * 100) + '%';
    $$('.quest-list li').forEach(function (li) { li.classList.toggle('done', !!done[li.getAttribute('data-q')]); });
    if (n === 3) $('#questReward').innerHTML = '<b>Missões completas!</b> Seu acesso de 7 dias grátis está liberado.';
  }
  function complete(k) {
    if (done[k]) return;
    done[k] = Date.now(); store.set('rf.lp.q', done); renderQuests();
    if (MISSIONS[k]) {
      toast('+100 XP', 'Missão: ' + MISSIONS[k]);
      var n = Object.keys(MISSIONS).filter(function (x) { return done[x]; }).length;
      if (n === 3) setTimeout(function () { confetti(); toast('3/3', 'Missões completas: 7 dias grátis liberados'); }, 900);
    }
  }

  // ---------------- cabeçalho ----------------
  function initHeader() {
    var qb = $('#questBtn'), qp = $('#questPop'), mb = $('#menuBtn'), mn = $('#mobileNav');
    qb.addEventListener('click', function (e) { e.stopPropagation(); var open = qp.hidden; qp.hidden = !open; qb.setAttribute('aria-expanded', String(open)); });
    document.addEventListener('click', function (e) { if (!qp.hidden && !qp.contains(e.target)) { qp.hidden = true; qb.setAttribute('aria-expanded', 'false'); } });
    mb.addEventListener('click', function () { var open = mn.hidden; mn.hidden = !open; mb.setAttribute('aria-expanded', String(open)); });
    $$('#mobileNav a').forEach(function (a) { a.addEventListener('click', function () { mn.hidden = true; mb.setAttribute('aria-expanded', 'false'); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { qp.hidden = true; mn.hidden = true; } });
  }

  // ---------------- hero: notificações que entram e saem ----------------
  function initHero() {
    var f = [$('#heroToast1'), $('#heroToast2'), $('#heroToast3')];
    if (reduce || !f[0]) return;
    var vals = ['+R$ 349,90', '+R$ 1.290,00', '+R$ 89,90', '+R$ 2.754,00'];
    var i = 0;
    setInterval(function () {
      var el = f[i % 3]; el.classList.add('hide');
      setTimeout(function () { if (el.id === 'heroToast1') el.querySelector('b').textContent = vals[(i / 3 | 0) % vals.length]; el.classList.remove('hide'); }, 700);
      i++;
    }, 2600);
  }

  // ---------------- demo ao vivo ----------------
  var SHOE = '<svg viewBox="0 0 64 40" width="50" height="32" aria-hidden="true"><path d="M3 30c0-5 2-9 6-11l9-6c2-1 4 0 5 2l2 4c3 3 8 4 13 4h8c6 0 12 3 14 8v3H3z" fill="#16191b"/><path d="M3 30h57v4H5c-1 0-2-1-2-2z" fill="#e9ecea"/><path d="M24 19l3-2M28 21l3-2M32 22l3-2" stroke="#2bd97c" stroke-width="2" stroke-linecap="round"/></svg>';
  var demo = { token: 0, paused: false, started: false, scene: 0 };
  var K0 = { conv: 47, ai: 46, sales: 12, rev: 4180 };
  function wait(ms, tok) {
    return new Promise(function (res, rej) {
      var left = ms;
      (function tick() {
        if (tok !== demo.token) return rej('cancel');
        if (demo.paused) return setTimeout(tick, 120);
        if (left <= 0) return res();
        var s = Math.min(120, left); left -= s; setTimeout(tick, s);
      })();
    });
  }
  function bubble(dir, html, time, tag) {
    var m = document.createElement('div'); m.className = 'msg ' + dir;
    m.innerHTML = (tag ? '<span class="tag">' + tag + '</span>' : '') + html + (time ? '<time>' + time + '</time>' : '');
    var chat = $('#chat'); chat.appendChild(m);
    while (chat.children.length > 9) chat.removeChild(chat.firstChild);
    return m;
  }
  function typing(dir) { var t = document.createElement('div'); t.className = 'msg typing ' + dir; t.innerHTML = '<i></i><i></i><i></i>'; $('#chat').appendChild(t); return t; }
  function countTo(el, from, to, fmt, ms) {
    if (reduce || ms <= 0) { el.textContent = fmt(to); return; }
    var t0 = performance.now(); el.classList.add('bump');
    (function step(t) { var p = Math.min(1, (t - t0) / ms); var e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); else setTimeout(function () { el.classList.remove('bump'); }, 600); })(t0);
  }
  function setScene(i) {
    demo.scene = i;
    $$('#scenes li').forEach(function (li, j) { li.classList.toggle('done', j < i); li.classList.toggle('now', j === i); });
  }
  function queue(state, text) { var q = $('#queue'); q.classList.remove('on', 'won'); if (state) q.classList.add(state); $('#queueTxt').textContent = text; }
  function resetDemo() {
    $('#chat').innerHTML = ''; $('#timelapse').hidden = true; $('#demoStatus').textContent = 'online'; $('#demoClock').textContent = '23:47';
    $('#kConv').textContent = K0.conv; $('#kAi').textContent = K0.ai; $('#kSales').textContent = K0.sales; $('#kRev').textContent = brl(K0.rev);
    queue('', 'Nenhum cliente esperando');
  }
  // cada passo sabe rodar "instantâneo" (para pular de cena)
  var STEPS = [
    { s: 0, run: async function (tok, fast) { await wait(fast ? 0 : 700, tok); bubble('in', 'Oi! Tem o Runner Pro preto no 38?', '23:47'); countTo($('#kConv'), K0.conv, K0.conv + 1, int, fast ? 0 : 500); } },
    { s: 1, run: async function (tok, fast) {
      if (!fast) { $('#demoStatus').textContent = 'online'; var t = typing('out'); await wait(1500, tok); t.remove(); }
      bubble('out', 'Oi, Marina! Tenho sim 😊', '23:47', 'IA · respondeu em 4 s');
      if (!fast) { var t2 = typing('out'); await wait(1300, tok); t2.remove(); }
      bubble('out', '<div class="pcard"><span class="shoe">' + SHOE + '</span><div><b>Runner Pro preto · 38</b><span>R$ 349,90 · no Pix R$ 332,40</span></div></div>Restam só 2 pares no 38. Quer que eu separe um pra você?', '23:47');
      countTo($('#kAi'), K0.ai, K0.ai + 1, int, fast ? 0 : 500);
    } },
    { s: 2, run: async function (tok, fast) {
      await wait(fast ? 0 : 1400, tok);
      bubble('in', 'Hum, vou pensar e te falo', '23:49');
      queue('on', 'Marina · follow-up em 24 h');
      await wait(fast ? 0 : 1500, tok);
      if (!fast) { $('#timelapse').hidden = false; await wait(2400, tok); $('#timelapse').hidden = true; }
      $('#demoClock').textContent = 'dia 2 · 23:47'; $('#demoStatus').textContent = 'visto por último ontem';
    } },
    { s: 3, run: async function (tok, fast) {
      var a = bubble('out', '<div class="audio"><span class="play"></span><span class="wave">' + new Array(27).join('<i></i>') + '</span><small>0:12</small></div>', '23:47', 'Áudio da loja · follow-up automático');
      $$('.wave i', a).forEach(function (b, i) { b.style.height = (20 + Math.round(Math.abs(Math.sin(i * 1.7)) * 80)) + '%'; });
      if (!fast) { var t = typing('out'); await wait(1400, tok); t.remove(); }
      bubble('out', 'Marina, separei o último 38 preto pra você até amanhã às 18h. Fechando no Pix fica R$ 332,40. Gero o Pix?', '23:48');
      queue('on', 'Follow-up enviado · aguardando a Marina');
    } },
    { s: 4, run: async function (tok, fast) {
      await wait(fast ? 0 : 1600, tok); $('#demoStatus').textContent = 'online';
      bubble('in', 'Que bom! Pode gerar sim 🙌', '23:51');
      if (!fast) { var t = typing('out'); await wait(1200, tok); t.remove(); }
      bubble('out', '<div class="pix"><span>Pix copia e cola</span><b>R$ 332,40</b><code>00020101021226850014br.gov.bcb.pix2563…</code></div>', '23:51');
      await wait(fast ? 0 : 1900, tok);
      var p = document.createElement('div'); p.className = 'paid'; p.textContent = 'Pagamento confirmado'; $('#chat').appendChild(p);
      bubble('out', 'Recebido! ✅ Seu Runner Pro já está separado. Obrigada, Marina!', '23:52');
      countTo($('#kSales'), K0.sales, K0.sales + 1, int, fast ? 0 : 600);
      countTo($('#kRev'), K0.rev, K0.rev + 332.4, brl, fast ? 0 : 1400);
      queue('won', 'Venda recuperada · +R$ 332,40');
      if (!fast) { confetti(); complete('demo'); }
    } },
  ];
  async function runDemo(from) {
    var tok = ++demo.token; demo.paused = false; $('#demoPause').textContent = 'Pausar';
    resetDemo();
    try {
      for (var i = 0; i < STEPS.length; i++) {
        var st = STEPS[i]; var fast = st.s < from;
        if (!fast) setScene(st.s);
        await st.run(tok, fast);
      }
      setScene(STEPS.length); $$('#scenes li').forEach(function (li) { li.classList.add('done'); });
      await wait(6500, tok);
      runDemo(0);
    } catch (e) { /* cancelado: outra execução assumiu */ }
  }
  function initDemo() {
    var sec = $('#demo');
    var start = function () { if (!demo.started) { demo.started = true; runDemo(0); } };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) start(); }); }, { threshold: 0.25 }).observe(sec);
    } else start();
    $('#demoPause').addEventListener('click', function () { if (!demo.started) return start(); demo.paused = !demo.paused; this.textContent = demo.paused ? 'Continuar' : 'Pausar'; });
    $('#demoRestart').addEventListener('click', function () { demo.started = true; runDemo(0); });
    $$('#scenes li').forEach(function (li) {
      li.setAttribute('tabindex', '0'); li.setAttribute('role', 'button');
      var go = function () { demo.started = true; runDemo(Number(li.getAttribute('data-s'))); };
      li.addEventListener('click', go); li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  // ---------------- carrossel ----------------
  function initCarousel() {
    var track = $('#carTrack'); if (!track) return;
    var slides = $$('.slide', track), tabs = $$('.car-tabs button'), dots = $$('#carDots i');
    var cur = 0, hold = 0;
    var go = function (i, user) {
      cur = (i + slides.length) % slides.length;
      track.scrollTo({ left: slides[cur].offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
      if (user) hold = Date.now();
      mark(cur);
    };
    var mark = function (i) { tabs.forEach(function (t, j) { t.setAttribute('aria-selected', String(j === i)); }); dots.forEach(function (d, j) { d.classList.toggle('on', j === i); }); };
    tabs.forEach(function (t, j) { t.addEventListener('click', function () { go(j, true); }); });
    $('.car-nav.prev').addEventListener('click', function () { go(cur - 1, true); });
    $('.car-nav.next').addEventListener('click', function () { go(cur + 1, true); });
    var to;
    track.addEventListener('scroll', function () { clearTimeout(to); to = setTimeout(function () { var i = Math.round(track.scrollLeft / track.clientWidth); if (i !== cur) { cur = i; mark(i); } }, 80); }, { passive: true });
    track.addEventListener('pointerdown', function () { hold = Date.now(); });
    track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') go(cur + 1, true); if (e.key === 'ArrowLeft') go(cur - 1, true); });
    track.setAttribute('tabindex', '0');
    var visible = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.4 }).observe(track);
    if (!reduce) setInterval(function () { if (visible && Date.now() - hold > 15000 && !track.matches(':hover')) go(cur + 1, false); }, 6000);
  }

  // ---------------- calculadora ----------------
  var planTable = [{ name: 'Start', cap: 300, price: 97 }, { name: 'Crescimento', cap: 1000, price: 247 }, { name: 'Escala', cap: 3000, price: 597 }];
  var lastRev = 0;
  function calc(user) {
    var conv = +$('#cConv').value, ticket = +$('#cTicket').value, lost = +$('#cLost').value;
    $$('.calc-form input').forEach(function (r) { r.style.setProperty('--fill', ((r.value - r.min) / (r.max - r.min)) * 100 + '%'); });
    $('#vConv').textContent = conv.toLocaleString('pt-BR'); $('#vTicket').textContent = brl0(ticket); $('#vLost').textContent = lost + '%';
    var gone = Math.round(conv * lost / 100), sales = Math.max(1, Math.round(gone * 0.1)), rev = sales * ticket;
    var plan = planTable.filter(function (p) { return p.cap >= conv; })[0] || planTable[planTable.length - 1];
    var roi = rev / plan.price;
    $('#oLost').textContent = gone.toLocaleString('pt-BR');
    $('#oSales').textContent = sales.toLocaleString('pt-BR');
    countTo($('#oRev'), lastRev, rev, brl0, user ? 500 : 0); lastRev = rev;
    var lvl = roi >= 15 ? 'Nível Diamante' : roi >= 5 ? 'Nível Ouro' : roi >= 1 ? 'Nível Prata' : 'Nível Bronze';
    $('#oLevel').textContent = lvl;
    $('#oRoi').textContent = roi >= 1 ? 'o plano se paga ' + (roi >= 10 ? Math.round(roi) : roi.toFixed(1).replace('.', ',')) + '×' : 'comece pelo plano Start';
    $('#oBar').style.width = Math.min(100, (roi / 20) * 100) + '%';
    $('#oPlan').textContent = 'Plano sugerido: ' + plan.name + ' (' + brl0(plan.price) + '/mês, até ' + plan.cap.toLocaleString('pt-BR') + ' leads)';
  }
  function coins() {
    if (reduce) return;
    var box = $('#coins');
    for (var i = 0; i < 14; i++) { var c = document.createElement('i'); c.className = 'coin'; c.style.left = 8 + Math.random() * 84 + '%'; c.style.animationDelay = Math.random() * 0.4 + 's'; box.appendChild(c); setTimeout(c.remove.bind(c), 2000); }
  }
  function initCalc() {
    var deb;
    $$('.calc-form input').forEach(function (r) { r.addEventListener('input', function () { calc(true); complete('calc'); clearTimeout(deb); deb = setTimeout(coins, 350); }); });
    calc(false);
  }

  // ---------------- preços (do painel admin) ----------------
  var pricing = null, months = 1;
  function money(v) { var m = /^R\$\s?([\d.]+),(\d{2})$/.exec(String(v).replace(/ /g, ' ')); return m ? '<small>R$</small><b>' + m[1] + '</b><em>,' + m[2] + '/mês</em>' : '<b>' + esc(v) + '</b>'; }
  function renderPlans() {
    var box = $('#plans');
    var html = pricing.plans.map(function (p, idx) {
      var per = p.periods.filter(function (x) { return x.months === months; })[0] || p.periods[0];
      var base = (p.periods.filter(function (x) { return x.months === 1; })[0] || per).card.total;
      var feat = featured(idx);
      var list = [(p.leadCap ? p.leadCap.toLocaleString('pt-BR') + ' leads atendidos por mês' : 'Leads sob medida')].concat(p.features || []);
      return '<article class="plan' + (feat ? ' pop' : '') + '"><div class="plan-top"><h3>' + esc(p.name) + '</h3>' + (feat ? '<span class="badge">Mais escolhido</span>' : '') + '</div>' +
        (p.description ? '<p class="plan-desc">' + esc(p.description) + '</p>' : '') +
        '<div><div class="price">' + money(per.card.monthly) + '</div><p class="price-sub">' + (per.months > 1 ? (per.discountPct ? '<s>' + base + '</s>' : '') + per.card.total + ' a cada ' + per.months + ' meses' : 'Cobrado todo mês') + '</p>' +
        (pricing.methods.pix && per.pix && per.pix.pct ? '<p class="price-pix">ou ' + per.pix.monthly + '/mês no Pix</p>' : '') + '</div>' +
        '<button type="button" class="btn ' + (feat ? 'pri' : '') + ' block" data-signup data-plan="' + esc(p.id) + '">Testar ' + pricing.trialDays + ' dias grátis</button>' +
        '<ul>' + list.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></article>';
    }).join('');
    box.innerHTML = html;
    $$('[data-signup]', box).forEach(bindSignup);
  }
  function featured(i) { return pricing.plans.length === 3 ? i === 1 : false; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function initPricing() {
    fetch('/api/v1/public/plans', { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      pricing = d;
      if (!d.plans || !d.plans.length) throw 0;
      planTable = d.plans.filter(function (p) { return p.leadCap; }).map(function (p) { var m = (p.periods.filter(function (x) { return x.months === 1; })[0] || p.periods[0]); return { name: p.name, cap: p.leadCap, price: m.card.totalCents / 100 / (m.months || 1) }; }).sort(function (a, b) { return a.cap - b.cap; });
      calc(false);
      var all = {}; d.plans.forEach(function (p) { p.periods.forEach(function (x) { var c = all[x.months] || (all[x.months] = { label: x.label, max: 0, n: 0 }); c.max = Math.max(c.max, x.discountPct || 0); c.n++; }); });
      var keys = Object.keys(all).map(Number).sort(function (a, b) { return a - b; });
      var cyc = $('#cycle');
      cyc.innerHTML = keys.length > 1 ? keys.map(function (k) { var c = all[k]; return '<button type="button" role="radio" aria-checked="' + (k === months) + '" class="' + (k === months ? 'on' : '') + '" data-m="' + k + '">' + esc(c.label) + (c.max ? '<i>' + (c.n === d.plans.length ? '' : 'até ') + '−' + c.max + '%</i>' : '') + '</button>'; }).join('') : '';
      cyc.hidden = keys.length <= 1;
      $$('button', cyc).forEach(function (b) { b.addEventListener('click', function () { months = Number(b.getAttribute('data-m')); $$('button', cyc).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); renderPlans(); complete('plan'); }); });
      renderPlans();
      $('#priceSub').textContent = d.trialDays + ' dias grátis em qualquer plano. Sem cartão para testar.';
      if (d.methods.pix && d.pixDiscountPct) $('#pixNote').textContent = 'No Pix, desconto automático de até ' + Math.max.apply(null, d.plans.map(function (p) { return (p.periods[0] && p.periods[0].pix && p.periods[0].pix.pct) || d.pixDiscountPct; })) + '%. No cartão, a cobrança renova sozinha. Cancele quando quiser.';
      if (d.custom) { $('#custom').hidden = false; $('#customName').textContent = d.custom.name; if (d.custom.description) $('#customDesc').textContent = d.custom.description; }
    }).catch(function () {
      $('#plans').innerHTML = '<p class="plans-load">Planos a partir de R$ 97/mês. <a href="/app#/cadastro">Crie sua conta</a> para ver todos.</p>';
    });
  }

  // ---------------- cadastro rápido ----------------
  var captcha = null, lastFocus = null;
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  async function solve(c) {
    var enc = new TextEncoder();
    for (var start = 0; start <= c.maxnumber; start += 1000) {
      var end = Math.min(c.maxnumber, start + 999), jobs = [];
      for (var n = start; n <= end; n++) jobs.push(crypto.subtle.digest('SHA-256', enc.encode(c.salt + n)).then(hex));
      var hs = await Promise.all(jobs), i = hs.indexOf(c.challenge);
      if (i >= 0) return btoa(JSON.stringify({ algorithm: c.algorithm, challenge: c.challenge, number: start + i, salt: c.salt, signature: c.signature }));
    }
    throw new Error('captcha');
  }
  function prepareCaptcha(force) {
    captcha = fetch('/api/v1/auth/captcha?for=register', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (r) { return r.challenge && (r.required || force) ? solve(r.challenge) : null; }).catch(function () { return null; });
    return captcha;
  }
  function openSignup() {
    var m = $('#signup'); lastFocus = document.activeElement;
    m.hidden = false; document.body.style.overflow = 'hidden';
    page(1); $('#suErr').hidden = true;
    if (!captcha) prepareCaptcha(false);
    if (!done.su) { done.su = Date.now(); store.set('rf.lp.q', done); renderQuests(); toast('+50 XP', 'Começou a criar a sua conta'); }
    setTimeout(function () { var f = $('#suForm [name=ownerName]'); if (f) f.focus(); }, 60);
  }
  function closeSignup() { $('#signup').hidden = true; document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function page(n) {
    $$('.su-page').forEach(function (p) { p.hidden = p.getAttribute('data-p') !== String(n); });
    $('#suStep').textContent = 'Passo ' + n + ' de 2'; $('#suBar').style.width = n === 1 ? '50%' : '100%'; $('#suXp').textContent = n === 1 ? '+50 XP' : '+100 XP';
  }
  function bindSignup(b) { b.addEventListener('click', function () { if (b.hasAttribute('data-plan')) complete('plan'); openSignup(); }); }
  function pwScore(v) { var s = 0; if (v.length >= 8) s++; if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^\w\s]/.test(v)) s++; if (v.length >= 12) s++; return s; }
  function initSignup() {
    $$('[data-signup]').forEach(bindSignup);
    $('#suClose').addEventListener('click', closeSignup);
    $('#signup').addEventListener('mousedown', function (e) { if (e.target === this) closeSignup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#signup').hidden) closeSignup(); });
    var form = $('#suForm');
    $('#suNext').addEventListener('click', function () {
      var ok = ['ownerName', 'storeName'].every(function (k) { var i = form.elements[k]; if (!i.value.trim() || i.value.trim().length < 2) { i.focus(); i.reportValidity && i.reportValidity(); return false; } return true; });
      if (ok) { page(2); setTimeout(function () { form.elements.phone.focus(); }, 30); }
    });
    $('#suBack').addEventListener('click', function () { page(1); });
    form.elements.password.addEventListener('input', function () {
      var s = pwScore(this.value), bar = $('#pwBar');
      bar.style.width = (s / 5) * 100 + '%'; bar.style.background = s >= 4 ? 'var(--ac)' : s >= 3 ? 'var(--or)' : 'var(--rd)';
      $('#pwTxt').textContent = s >= 4 ? 'Senha forte' : s >= 3 ? 'Quase lá: some um símbolo ou mais letras' : 'Use maiúsculas, minúsculas e números';
    });
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var err = $('#suErr'); err.hidden = true;
      var el = form.elements;
      if (!el.phone.value.trim() || !el.email.value.trim() || el.password.value.length < 8) { err.textContent = 'Preencha WhatsApp, e-mail e uma senha com pelo menos 8 caracteres.'; err.hidden = false; return; }
      if (!el.acceptTerms.checked) { err.textContent = 'É preciso aceitar os termos.'; err.hidden = false; return; }
      var btn = $('#suSubmit'); btn.disabled = true; btn.textContent = 'Criando sua conta…';
      var body = { ownerName: el.ownerName.value.trim(), storeName: el.storeName.value.trim(), segment: el.segment.value, phone: el.phone.value.trim(), email: el.email.value.trim(), password: el.password.value, acceptTerms: true };
      var send = async function (c) {
        var r = await fetch('/api/v1/auth/register', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c ? Object.assign({ captcha: c }, body) : body) });
        var j = await r.json().catch(function () { return {}; });
        return { ok: r.ok, j: j };
      };
      try {
        var c = await (captcha || prepareCaptcha(false)); captcha = null;
        var res = await send(c);
        if (!res.ok && res.j.error && res.j.error.details && res.j.error.details.captcha) { $('#suCaptcha').textContent = 'Verificando que você não é um robô…'; res = await send(await prepareCaptcha(true)); captcha = null; }
        if (!res.ok) throw new Error((res.j.error && res.j.error.message) || 'Não foi possível criar a conta agora.');
        btn.textContent = 'Conta criada!'; confetti(); toast('+100 XP', 'Conta criada. Bem-vinda ao Recuperafone!');
        setTimeout(function () { location.href = '/app#/onboarding/plano'; }, 900);
      } catch (x) {
        err.textContent = x && x.message ? x.message : 'Não foi possível criar a conta agora.'; err.hidden = false;
        btn.disabled = false; btn.textContent = 'Criar conta grátis'; prepareCaptcha(false);
      }
    });
  }

  // ---------- programa para Windows: versão e tamanho saem do arquivo publicado ----------
  function initDesk() {
    var btn = $('#deskBtn');
    if (!btn) return;
    if (!/Windows/i.test(navigator.userAgent)) { $('#deskPhone').hidden = false; btn.className = 'btn ghost lg'; }
    fetch('/downloads/versao.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      if (!v || !/^\d+\.\d+\.\d+$/.test(v.versao) || !/^[0-9a-f]{64}$/.test(v.sha256)) return;
      $('#deskMeta').textContent = 'Windows 10 e 11 (64 bits) · versão ' + v.versao + ' · ' + (v.bytes / 1048576).toFixed(1).replace('.', ',') + ' MB';
      $('#deskSha').textContent = v.sha256; $('#deskShaRow').hidden = false;
    }).catch(function () { /* fica o texto padrão */ });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initDesk(); renderQuests(); initHeader(); initHero(); initDemo(); initCarousel(); initCalc(); initPricing(); initSignup();
    // quem chega pelo link de afiliado ou com #cadastro já vê o formulário
    if (location.hash === '#cadastro' || /[?&]cadastro=1/.test(location.search)) openSignup();
  });
})();
