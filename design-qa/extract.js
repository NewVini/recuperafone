() => {
  // Extrai texto visível + estilos computados (rodado igual no design e no app).
  const doc = document.documentElement;
  const W = Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const H = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0);
  const sx = window.scrollX, sy = window.scrollY;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TITLE', 'NOSCRIPT', 'TEMPLATE', 'OPTION', 'HEAD', 'X-DC-TEMPLATE']);

  function clipRect(el, r) {
    // intersecta r (viewport coords) com ancestrais que recortam (overflow != visible, clip)
    let a = el;
    let { left, top, right, bottom } = r;
    while (a && a.nodeType === 1 && a !== doc) {
      const cs = getComputedStyle(a);
      if (cs.clip && /^rect\(\s*0(px)?[ ,]+0(px)?[ ,]+0(px)?[ ,]+0(px)?\s*\)$/.test(cs.clip)) return { left: 0, top: 0, right: 0, bottom: 0, w: 0, h: 0 };
      if (cs.clipPath && /inset\(\s*50%/.test(cs.clipPath)) return { left: 0, top: 0, right: 0, bottom: 0, w: 0, h: 0 };
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const ar = a.getBoundingClientRect();
        if (cs.overflowX !== 'visible') { left = Math.max(left, ar.left); right = Math.min(right, ar.right); }
        if (cs.overflowY !== 'visible') { top = Math.max(top, ar.top); bottom = Math.min(bottom, ar.bottom); }
      }
      if (cs.position === 'fixed') break;
      a = a.parentElement;
    }
    // limites do documento
    left = Math.max(left, -sx); top = Math.max(top, -sy);
    right = Math.min(right, W - sx); bottom = Math.min(bottom, H - sy);
    return { left, top, right, bottom, w: right - left, h: bottom - top };
  }
  function elVisible(el) {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    let a = el;
    while (a && a.nodeType === 1) { const cs = getComputedStyle(a); if (parseFloat(cs.opacity) === 0) return false; a = a.parentElement; }
    return true;
  }
  function norm(s) { return s.replace(/[\s ]+/g, ' ').trim(); }
  function transform(s, el) {
    const tt = getComputedStyle(el).textTransform;
    if (tt === 'uppercase') return s.toUpperCase();
    if (tt === 'lowercase') return s.toLowerCase();
    if (tt === 'capitalize') return s.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
    return s;
  }
  function cssPath(el) {
    const parts = [];
    let a = el, depth = 0;
    while (a && a.nodeType === 1 && a !== document.body && depth < 5) {
      let p = a.tagName.toLowerCase();
      const al = a.getAttribute('aria-label');
      if (a.id) p += '#' + a.id;
      else if (al) p += '[aria-label="' + al.slice(0, 30) + '"]';
      else if (a.classList.length) p += '.' + Array.from(a.classList).slice(0, 2).join('.');
      parts.unshift(p);
      a = a.parentElement; depth++;
    }
    return parts.join(' > ');
  }
  function alpha(c) { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; }
  function boxOf(el) {
    let a = el, n = 0;
    while (a && a.nodeType === 1 && a !== document.body && n < 5) {
      const cs = getComputedStyle(a);
      const hasBg = alpha(cs.backgroundColor) > 0 || (cs.backgroundImage && cs.backgroundImage !== 'none');
      const hasBorder = parseFloat(cs.borderTopWidth) > 0 && alpha(cs.borderTopColor) > 0;
      const interactive = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL)$/.test(a.tagName) || a.getAttribute('role') === 'tab' || a.getAttribute('role') === 'button';
      if (hasBg || hasBorder || (interactive && (hasBg || hasBorder || parseFloat(cs.paddingLeft) > 0))) return a;
      a = a.parentElement; n++;
    }
    return null;
  }
  function styleOf(el, box) {
    const cs = getComputedStyle(el);
    const o = { color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight };
    if (box) {
      const bs = getComputedStyle(box);
      const br = box.getBoundingClientRect();
      o.box = {
        tag: box.tagName.toLowerCase(), path: cssPath(box),
        backgroundColor: bs.backgroundColor, borderRadius: bs.borderRadius,
        padding: bs.paddingTop + ' ' + bs.paddingRight + ' ' + bs.paddingBottom + ' ' + bs.paddingLeft,
        borderColor: parseFloat(bs.borderTopWidth) > 0 ? bs.borderTopColor : 'none', borderWidth: bs.borderTopWidth,
        x: Math.round(br.left + sx), y: Math.round(br.top + sy), w: Math.round(br.width), h: Math.round(br.height)
      };
    }
    return o;
  }

  const texts = [];
  function pushChunk(t, el, r, kind) {
    t = norm(t);
    if (!t) return;
    const c = clipRect(el, r);
    if (c.w < 2 || c.h < 2) return; // invisível, recortado ou sr-only
    texts.push({ t, kind, tag: el.tagName.toLowerCase(), path: cssPath(el),
      x: Math.round(c.left + sx), y: Math.round(c.top + sy), w: Math.round(c.w), h: Math.round(c.h),
      style: styleOf(el, kind === 'text' ? boxOf(el) : el) });
  }

  const walker = document.createTreeWalker(document.body || doc, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || SKIP.has(p.tagName)) return NodeFilter.FILTER_REJECT;
      if (p.closest('select,option,script,style,svg title')) return NodeFilter.FILTER_REJECT;
      return norm(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });
  const visCache = new Map();
  let node;
  while ((node = walker.nextNode())) {
    const p = node.parentElement;
    let v = visCache.get(p);
    if (v === undefined) { v = elVisible(p); visCache.set(p, v); }
    if (!v) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = Array.from(range.getClientRects()).filter(r => r.width > 0 && r.height > 0);
    if (!rects.length) continue;
    const r = rects.reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }));
    pushChunk(transform(node.nodeValue, p), p, r, 'text');
  }
  // campos de formulário
  document.querySelectorAll('input, textarea, select').forEach(el => {
    if (!elVisible(el)) return;
    const r = el.getBoundingClientRect();
    if (el.tagName === 'SELECT') { const o = el.options[el.selectedIndex]; if (o) pushChunk(o.text, el, r, 'select'); return; }
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (['hidden', 'checkbox', 'radio', 'range', 'color', 'file', 'submit', 'button', 'image', 'reset'].includes(type)) {
      if (['submit', 'button', 'reset'].includes(type) && el.value) pushChunk(el.value, el, r, 'value');
      return;
    }
    if (type === 'password') { if (el.value) pushChunk('•'.repeat(el.value.length), el, r, 'value'); else if (el.placeholder) pushChunk(el.placeholder, el, r, 'placeholder'); return; }
    if (el.value) pushChunk(el.value, el, r, 'value');
    else if (el.placeholder) pushChunk(el.placeholder, el, r, 'placeholder');
  });
  return { size: { w: W, h: H }, viewport: { w: innerWidth, h: innerHeight }, texts, title: document.title };
}
