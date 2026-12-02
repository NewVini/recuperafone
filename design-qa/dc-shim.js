/*
 * dc-shim.js — renderizador local do formato *.dc.html (substitui ./support.js).
 *
 * Formato suportado:
 *   <x-dc> ... </x-dc>                 template (o conteúdo é lido do FONTE BRUTO da página,
 *                                      não do DOM já parseado, para não sofrer foster-parenting
 *                                      de <sc-for> dentro de <tbody> nem lowercase de onClick)
 *   <helmet> style/link </helmet>      movido para <head>
 *   {{a.b.c}}                          lookup pontilhado no retorno de renderVals() (+ escopo de loop)
 *   {{ true }} {{ false }} {{ 3 }}     literais
 *   attr="{{x}}"                       valor bruto quando o atributo é só o hole
 *   onClick="{{fn}}" onInput="{{fn}}"  eventos camelCase -> addEventListener
 *   <sc-for list="{{xs}}" as="it">     repete; {{it.*}} e {{$index}}
 *   <sc-if value="{{c}}">              renderiza se truthy
 *   <script type="text/x-dc" data-props='{"tema":{"default":..}}'> class Component extends DCLogic {...}
 *
 * Props: defaults de data-props; sobrescritos por query string (?tema=claro) e por
 * window.__DC_PROPS (objeto) se definido antes do DOMContentLoaded.
 *
 * Sinais para automação: window.__dcReady = true, window.__dcErrors = [...],
 * window.__dcWarnings = [...], evento 'dc:ready' em document.
 */
(function () {
  'use strict';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
  var RAW = { script: 1, style: 1, textarea: 1, title: 1 };
  var errors = (window.__dcErrors = window.__dcErrors || []);
  var warnings = (window.__dcWarnings = window.__dcWarnings || []);
  window.__dcReady = false;

  function err(msg, e) { errors.push(String(msg) + (e ? ': ' + (e && e.stack || e) : '')); console.error('[dc-shim]', msg, e || ''); }
  function warn(msg) { warnings.push(String(msg)); console.warn('[dc-shim]', msg); }

  /* ---------------- entidades ---------------- */
  var decoder = null;
  function decode(s) {
    if (s.indexOf('&') < 0) return s;
    if (!decoder) decoder = document.createElement('textarea');
    decoder.innerHTML = s;
    return decoder.value;
  }

  /* ---------------- parser HTML mínimo (case-preserving) ---------------- */
  // Nó: {type:'el', tag, tagLower, attrs:[[name,value]], children:[]} | {type:'text', value} | {type:'comment'}
  function parse(src) {
    var root = { type: 'el', tag: '#root', tagLower: '#root', attrs: [], children: [] };
    var stack = [root];
    var i = 0, n = src.length;
    function top() { return stack[stack.length - 1]; }
    function pushText(t) { if (t) top().children.push({ type: 'text', value: decode(t) }); }
    while (i < n) {
      var lt = src.indexOf('<', i);
      if (lt < 0) { pushText(src.slice(i)); break; }
      if (lt > i) pushText(src.slice(i, lt));
      i = lt;
      if (src.startsWith('<!--', i)) {
        var ce = src.indexOf('-->', i + 4);
        i = ce < 0 ? n : ce + 3;
        continue;
      }
      if (src.startsWith('<!', i)) { var de = src.indexOf('>', i); i = de < 0 ? n : de + 1; continue; }
      if (src[i + 1] === '/') {
        var m = /^<\/\s*([A-Za-z][\w:-]*)\s*>/.exec(src.slice(i, i + 200));
        if (!m) { pushText('<'); i++; continue; }
        i += m[0].length;
        var name = m[1].toLowerCase();
        var k = stack.length - 1;
        while (k > 0 && stack[k].tagLower !== name) k--;
        if (k === 0) { warn('tag de fechamento sem abertura: </' + m[1] + '>'); continue; }
        if (k !== stack.length - 1) warn('fechamento implícito de <' + stack.slice(k + 1).map(function (x) { return x.tag; }).join('>, <') + '> por </' + m[1] + '>');
        stack.length = k;
        continue;
      }
      var tm = /^<([A-Za-z][\w:-]*)/.exec(src.slice(i, i + 100));
      if (!tm) { pushText('<'); i++; continue; }
      var tag = tm[1];
      i += tm[0].length;
      var attrs = [];
      var selfClose = false;
      // atributos
      while (i < n) {
        while (i < n && /\s/.test(src[i])) i++;
        if (src[i] === '>') { i++; break; }
        if (src[i] === '/' && src[i + 1] === '>') { selfClose = true; i += 2; break; }
        var am = /^[^\s"'>\/=]+/.exec(src.slice(i, i + 200));
        if (!am) { i++; continue; }
        var an = am[0];
        i += an.length;
        while (i < n && /\s/.test(src[i])) i++;
        var av = '';
        if (src[i] === '=') {
          i++;
          while (i < n && /\s/.test(src[i])) i++;
          var q = src[i];
          if (q === '"' || q === "'") {
            var end = src.indexOf(q, i + 1);
            if (end < 0) end = n;
            av = src.slice(i + 1, end);
            i = end + 1;
          } else {
            var um = /^[^\s>]+/.exec(src.slice(i, i + 500));
            av = um ? um[0] : '';
            i += av.length;
          }
          av = decode(av);
        }
        attrs.push([an, av]);
      }
      var lower = tag.toLowerCase();
      var node = { type: 'el', tag: tag, tagLower: lower, attrs: attrs, children: [] };
      top().children.push(node);
      if (selfClose || VOID[lower]) continue;
      if (RAW[lower]) {
        var re = new RegExp('</' + lower + '\\s*>', 'i');
        var rest = src.slice(i);
        var rm = re.exec(rest);
        var body = rm ? rest.slice(0, rm.index) : rest;
        node.children.push({ type: 'text', value: lower === 'textarea' || lower === 'title' ? decode(body) : body, raw: true });
        i += rm ? rm.index + rm[0].length : rest.length;
        continue;
      }
      stack.push(node);
    }
    if (stack.length > 1) warn('tags não fechadas: ' + stack.slice(1).map(function (x) { return x.tag; }).join(', '));
    return root;
  }

  /* ---------------- holes ---------------- */
  var HOLE = /\{\{([\s\S]*?)\}\}/g;
  var ONLY_HOLE = /^\s*\{\{([\s\S]*?)\}\}\s*$/;

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (expr === 'undefined' || expr === '') return undefined;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^(['"]).*\1$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.');
    var cur = scope;
    for (var p = 0; p < parts.length; p++) {
      if (cur == null) return undefined;
      cur = cur[parts[p].trim()];
    }
    return cur;
  }
  function toText(v) {
    if (v === null || v === undefined || v === false || typeof v === 'function') return '';
    return String(v);
  }
  function interp(s, scope) {
    if (s.indexOf('{{') < 0) return s;
    return s.replace(HOLE, function (_, e) { return toText(lookup(e, scope)); });
  }

  /* ---------------- render ---------------- */
  var EVENT = /^on([A-Z][A-Za-z]*)$/;
  var loopStats = [], ifStats = [];
  window.__dcStats = { loops: loopStats, ifs: ifStats, renders: 0 };

  function renderChildren(nodes, scope, parent, inSvg) {
    for (var c = 0; c < nodes.length; c++) renderNode(nodes[c], scope, parent, inSvg);
  }

  function renderNode(node, scope, parent, inSvg) {
    if (node.type === 'text') {
      parent.appendChild(document.createTextNode(node.raw ? node.value : interp(node.value, scope)));
      return;
    }
    if (node.type !== 'el') return;
    var t = node.tagLower;
    if (t === 'sc-for') {
      var la = attr(node, 'list');
      var list = la != null ? (ONLY_HOLE.test(la) ? lookup(ONLY_HOLE.exec(la)[1], scope) : undefined) : undefined;
      var as = attr(node, 'as') || 'item';
      if (list == null) list = [];
      if (!Array.isArray(list)) {
        if (typeof list === 'object') list = Object.keys(list).map(function (k) { return list[k]; });
        else { warn('sc-for list não é array: ' + la); list = []; }
      }
      loopStats.push({ list: la, as: as, hint: attr(node, 'hint-placeholder-count'), count: list.length });
      for (var ix = 0; ix < list.length; ix++) {
        var s2 = Object.create(scope);
        s2[as] = list[ix];
        s2.$index = ix;
        renderChildren(node.children, s2, parent, inSvg);
      }
      return;
    }
    if (t === 'sc-if') {
      var va = attr(node, 'value');
      var v = va == null ? undefined : (ONLY_HOLE.test(va) ? lookup(ONLY_HOLE.exec(va)[1], scope) : interp(va, scope));
      ifStats.push({ value: va, hint: attr(node, 'hint-placeholder-val'), truthy: !!v });
      if (v) renderChildren(node.children, scope, parent, inSvg);
      return;
    }
    if (t === 'helmet') return; // tratado à parte
    var svg = inSvg || t === 'svg';
    var el = svg ? document.createElementNS(SVG_NS, node.tag) : document.createElement(node.tag);
    for (var a = 0; a < node.attrs.length; a++) {
      var name = node.attrs[a][0], raw = node.attrs[a][1];
      if (/^hint-/.test(name)) continue;
      var em = EVENT.exec(name);
      var only = ONLY_HOLE.exec(raw);
      if (em) {
        var fn = only ? lookup(only[1], scope) : null;
        if (typeof fn === 'function') {
          (function (f) { el.addEventListener(em[1].toLowerCase(), function (ev) { try { f.call(null, ev); } catch (e) { err('erro no handler ' + name, e); } }); })(fn);
        } else if (raw && !only) {
          el.setAttribute(name.toLowerCase(), raw); // handler inline comum
        }
        continue;
      }
      var val;
      if (only) {
        val = lookup(only[1], scope);
        if (/^(aria|data)-/i.test(name)) {
          if (val === null || val === undefined) continue;
          val = String(val);
        } else {
          if (val === null || val === undefined || val === false) continue;
          if (val === true) val = '';
          else val = typeof val === 'function' ? '' : String(val);
        }
      } else {
        val = interp(raw, scope);
      }
      try {
        if (svg) el.setAttribute(name, val); else el.setAttribute(name, val);
      } catch (e) { warn('atributo inválido ' + name + ' em <' + node.tag + '>'); }
      if (!svg && name.toLowerCase() === 'value' && ('value' in el)) {
        try { el.value = val; } catch (e) { /* range etc */ }
      }
    }
    if (t === 'textarea') {
      var tv = node.children.length ? interp(node.children[0].value, scope) : '';
      el.value = tv; el.textContent = tv;
    } else {
      renderChildren(node.children, scope, t === 'template' ? el.content : el, svg && t !== 'foreignobject');
    }
    parent.appendChild(el);
  }

  function attr(node, name) {
    for (var a = 0; a < node.attrs.length; a++) if (node.attrs[a][0].toLowerCase() === name) return node.attrs[a][1];
    return null;
  }

  function findFirst(node, tagLower) {
    if (node.type !== 'el') return null;
    if (node.tagLower === tagLower) return node;
    for (var c = 0; c < node.children.length; c++) { var r = findFirst(node.children[c], tagLower); if (r) return r; }
    return null;
  }

  /* ---------------- DCLogic ---------------- */
  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (partial, cb) {
    var self = this;
    var next = typeof partial === 'function' ? partial(self.state, self.props) : partial;
    self.state = Object.assign({}, self.state, next || {});
    if (self.__host) self.__host.schedule(cb);
  };
  DCLogic.prototype.forceUpdate = function (cb) { if (this.__host) this.__host.schedule(cb); };
  DCLogic.prototype.renderVals = function () { return {}; };
  window.DCLogic = DCLogic;

  /* ---------------- fonte bruta ---------------- */
  function getSource() {
    var href = location.href.split('#')[0];
    return fetch(href, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).catch(function (e) {
      warn('não foi possível ler o fonte bruto (' + e + '); usando DOM parseado (pode divergir em tabelas)');
      var x = document.querySelector('x-dc');
      var s = document.querySelector('script[data-dc-script]');
      return '<x-dc>' + (x ? x.__dcOriginal || x.innerHTML : '') + '</x-dc>' + (s ? s.outerHTML : '');
    });
  }

  function extract(src, re) { var m = re.exec(src); return m ? m : null; }

  /* ---------------- boot ---------------- */
  function boot() {
    var xdcLive = document.querySelector('x-dc');
    if (xdcLive) { xdcLive.__dcOriginal = xdcLive.innerHTML; }
    getSource().then(function (src) {
      var xm = extract(src, /<x-dc\b[^>]*>([\s\S]*)<\/x-dc\s*>/i);
      if (!xm) { err('<x-dc> não encontrado'); return finish(); }
      var sm = extract(src, /<script\b([^>]*\btype\s*=\s*["']text\/x-dc["'][^>]*)>([\s\S]*?)<\/script\s*>/i);
      var tree = parse(xm[1]);

      // props
      var props = {};
      var schema = {};
      if (sm) {
        var pm = /data-props\s*=\s*'([^']*)'/.exec(sm[1]) || /data-props\s*=\s*"([^"]*)"/.exec(sm[1]);
        if (pm) { try { schema = JSON.parse(decode(pm[1])); } catch (e) { err('data-props inválido', e); } }
      }
      Object.keys(schema).forEach(function (k) {
        if (k.charAt(0) === '$') return;
        var d = schema[k];
        props[k] = d && typeof d === 'object' && 'default' in d ? d['default'] : d;
      });
      var qs = new URLSearchParams(location.search);
      qs.forEach(function (v, k) {
        if (k.charAt(0) === '_' ) return;
        var cur = props[k];
        if (typeof cur === 'number') props[k] = Number(v);
        else if (typeof cur === 'boolean') props[k] = v === 'true' || v === '1';
        else props[k] = v;
      });
      if (window.__DC_PROPS && typeof window.__DC_PROPS === 'object') Object.assign(props, window.__DC_PROPS);
      window.__dcProps = props;
      window.__dcPreview = schema.$preview || null;

      // componente
      var Comp = DCLogic;
      if (sm) {
        try {
          Comp = new Function('DCLogic', sm[2] + '\n;return typeof Component !== "undefined" ? Component : DCLogic;')(DCLogic);
        } catch (e) { err('erro ao avaliar o script do componente', e); }
      }
      var inst;
      try { inst = new Comp(props); } catch (e) { err('erro no construtor', e); inst = new DCLogic(props); }
      if (!inst.props) inst.props = props;
      if (!inst.state) inst.state = {};

      // helmet -> head
      var helmet = findFirst(tree, 'helmet');
      if (helmet) {
        var frag = document.createDocumentFragment();
        renderChildren(helmet.children, {}, frag, false);
        document.head.appendChild(frag);
      }

      // host
      var host = xdcLive || document.body.appendChild(document.createElement('x-dc'));
      host.style.display = 'contents';
      var pending = null, cbs = [];
      var hostApi = {
        schedule: function (cb) {
          if (cb) cbs.push(cb);
          if (pending) return;
          pending = Promise.resolve().then(function () { pending = null; render(); var l = cbs; cbs = []; l.forEach(function (f) { try { f(); } catch (e) { err('callback setState', e); } }); if (typeof inst.componentDidUpdate === 'function') { try { inst.componentDidUpdate(); } catch (e) { err('componentDidUpdate', e); } } });
        }
      };
      inst.__host = hostApi;

      function pathOf(el) {
        var p = [];
        while (el && el !== host) { var par = el.parentNode; if (!par) return null; p.unshift(Array.prototype.indexOf.call(par.childNodes, el)); el = par; }
        return el === host ? p : null;
      }
      function nodeAt(p) { var el = host; for (var i = 0; i < p.length && el; i++) el = el.childNodes[p[i]]; return el; }

      function render() {
        var vals;
        try { vals = inst.renderVals() || {}; } catch (e) { err('erro em renderVals()', e); vals = {}; }
        var active = document.activeElement, ap = active && host.contains(active) ? pathOf(active) : null;
        var selS = null, selE = null;
        try { if (ap) { selS = active.selectionStart; selE = active.selectionEnd; } } catch (e) { /* */ }
        var frag = document.createDocumentFragment();
        var scope = Object.create(null);
        Object.keys(vals).forEach(function (k) { scope[k] = vals[k]; });
        var body = tree.children.filter(function (c) { return !(c.type === 'el' && c.tagLower === 'helmet'); });
        loopStats.length = 0; ifStats.length = 0; window.__dcStats.renders++;
        try { renderChildren(body, scope, frag, false); } catch (e) { err('erro ao renderizar template', e); }
        host.replaceChildren(frag);
        if (ap) {
          var el = nodeAt(ap);
          if (el && el.focus) { el.focus(); try { if (selS != null) el.setSelectionRange(selS, selE); } catch (e) { /* */ } }
        }
      }

      // limpa o DOM parseado pelo navegador (estilos de helmet duplicados, onclick inválidos)
      host.replaceChildren();
      render();
      if (typeof inst.componentDidMount === 'function') { try { inst.componentDidMount(); } catch (e) { err('componentDidMount', e); } }
      return finish();
    }).catch(function (e) { err('falha no boot', e); finish(); });
  }

  function finish() {
    // espera microtasks de setState do componentDidMount e fontes
    return Promise.resolve().then(function () { return new Promise(function (r) { setTimeout(r, 0); }); }).then(function () {
      var f = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      return Promise.race([f, new Promise(function (r) { setTimeout(r, 1500); })]);
    }).then(function () {
      window.__dcReady = true;
      document.documentElement.setAttribute('data-dc-ready', '1');
      document.dispatchEvent(new Event('dc:ready'));
    });
  }

  // Esconde o template cru enquanto o shim não renderiza.
  var hide = document.createElement('style');
  hide.textContent = 'x-dc:not([style]){display:none}';
  (document.head || document.documentElement).appendChild(hide);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // API de depuração
  window.__dcShim = { parse: parse, lookup: lookup, version: 1 };
})();
