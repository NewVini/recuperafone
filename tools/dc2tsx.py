#!/usr/bin/env python3
"""
Converte as telas do design (design/*.dc.html: template <x-dc> com holes {{x}}, <sc-for>, <sc-if>)
em (1) CSS com escopo por tela (frontend/src/styles/screens.css) e (2) um esqueleto TSX por tela
(frontend/src/screens/_gen/<Tela>.tsx) que serve de ponto de partida fiel para os componentes React.
Uso: python3 tools/dc2tsx.py --sobrescrever

APOSENTADO em 18/12/2026. O design/ congelou em 02/12 e as views/ passaram a ser editadas
à mão; a paleta das 33 telas saiu do screens.css e virou um bloco só em tokens.css.
Rodar isto de novo sobrescreve screens.css e os _gen, trazendo o visual antigo de volta —
por isso exige --sobrescrever. Ver DESIGN-SYSTEM.md.
"""
import re, os, sys, json
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESIGN = os.path.join(ROOT, 'design')
OUT_GEN = os.path.join(ROOT, 'frontend', 'src', 'screens', '_gen')
OUT_CSS = os.path.join(ROOT, 'frontend', 'src', 'styles', 'screens.css')

ROUTES = {
  'Main': '#/painel', 'Conversas': '#/conversas', 'Chat': '#/conversas/c_carla', 'Cliente': '#/clientes/cus_carla', 'Clientes': '#/clientes',
  'Filas': '#/filas', 'Config': '#/config', 'Estoque': '#/estoque', 'Assinatura': '#/assinatura', 'Perfil': '#/perfil', 'Login': '#/login',
  'Cadastro': '#/cadastro', 'OnbPlano': '#/onboarding/plano', 'OnbChip': '#/onboarding/chip', 'OnbIA': '#/onboarding/ia', 'OnbEstoque': '#/onboarding/estoque',
  'OnbPronto': '#/onboarding/pronto', 'Web-Painel': '#/painel', 'Web-Conversas': '#/conversas', 'Web-Clientes': '#/clientes', 'Web-Cliente': '#/clientes/cus_carla',
  'Web-Estoque': '#/estoque', 'Web-Filas': '#/filas', 'Web-Config': '#/config', 'Web-Assinatura': '#/assinatura', 'Web-Perfil': '#/perfil', 'Web-Login': '#/login',
  'Web-Cadastro': '#/cadastro', 'Web-Onboarding': '#/onboarding/plano', 'Admin': '#/admin', 'Admin-Loja': '#/admin/lojas/t_aurora', 'Admin-Chips': '#/admin/chips', 'Admin-Faturas': '#/admin/faturas',
}
VOID = {'input', 'br', 'img', 'meta', 'link', 'hr', 'source', 'col'}
NO_WS = {'table', 'thead', 'tbody', 'tr', 'select', 'colgroup', 'svg', 'g', 'defs'}
ATTR_MAP = {'class': 'className', 'for': 'htmlFor', 'tabindex': 'tabIndex', 'autocomplete': 'autoComplete', 'readonly': 'readOnly', 'maxlength': 'maxLength', 'colspan': 'colSpan', 'rowspan': 'rowSpan', 'viewbox': 'viewBox', 'onclick': 'onClick', 'oninput': 'onInput', 'onchange': 'onChange', 'srcset': 'srcSet', 'inputmode': 'inputMode', 'enterkeyhint': 'enterKeyHint', 'spellcheck': 'spellCheck', 'autofocus': 'autoFocus', 'preserveaspectratio': 'preserveAspectRatio', 'refx': 'refX', 'refy': 'refY', 'markerwidth': 'markerWidth', 'markerheight': 'markerHeight'}

class Node:
  def __init__(self, tag, attrs, parent=None):
    self.tag, self.attrs, self.parent, self.children = tag, attrs, parent, []

class P(HTMLParser):
  def __init__(self):
    super().__init__(convert_charrefs=True)
    self.root = Node('#root', [])
    self.cur = self.root
  def handle_starttag(self, tag, attrs):
    n = Node(tag, attrs, self.cur); self.cur.children.append(n)
    if tag not in VOID: self.cur = n
  def handle_startendtag(self, tag, attrs):
    self.cur.children.append(Node(tag, attrs, self.cur))
  def handle_endtag(self, tag):
    c = self.cur
    while c is not None and c.tag != tag: c = c.parent
    if c is not None and c.parent is not None: self.cur = c.parent
  def handle_data(self, data):
    self.cur.children.append(data)

def camel(prop):
  if prop.startswith('--'): return json.dumps(prop)
  if prop.startswith('-webkit-'): prop = 'Webkit-' + prop[8:]
  parts = prop.split('-')
  return parts[0] + ''.join(p[:1].upper() + p[1:] for p in parts[1:])

HOLE = re.compile(r'\{\{\s*([^}]+?)\s*\}\}')

def expr(name, loopvars):
  name = name.strip()
  head = re.split(r'[.\[]', name)[0]
  return name if head in loopvars else 'v.' + name

def value_expr(s, loopvars):
  """string possivelmente com holes → expressão JS"""
  ms = list(HOLE.finditer(s))
  if not ms: return json.dumps(s, ensure_ascii=False)
  if len(ms) == 1 and ms[0].group(0) == s.strip(): return expr(ms[0].group(1), loopvars)
  out = '`'
  last = 0
  for m in ms:
    out += s[last:m.start()].replace('`', '\\`').replace('${', '\\${') + '${' + expr(m.group(1), loopvars) + '}'
    last = m.end()
  return out + s[last:].replace('`', '\\`') + '`'

def style_obj(s, loopvars):
  items = []
  for decl in [d for d in re.split(r';(?![^(]*\))', s) if d.strip()]:
    if ':' not in decl: continue
    k, v = decl.split(':', 1)
    items.append(f"{camel(k.strip())}: {value_expr(v.strip(), loopvars)}")
  return '{ ' + ', '.join(items) + ' }'

def attr_jsx(tag, k, v, loopvars):
  if k.startswith('hint-'): return None
  if v is None:
    if tag == 'input' and k == 'checked': return 'defaultChecked'
    return ATTR_MAP.get(k, k)
  if k == 'style': return f"style={{{style_obj(v, loopvars)}}}"
  if k == 'href' and v.endswith('.dc.html'):
    v = ROUTES.get(v[:-8], '#/' + v[:-8].lower())
  if tag in ('input',) and k == 'value': k = 'defaultValue'
  if tag in ('input',) and k == 'checked': return 'defaultChecked'
  name = ATTR_MAP.get(k, k)
  if not (name.startswith('aria-') or name.startswith('data-')) and '-' in name: name = camel(name)
  if name == 'xmlns:xlink': name = 'xmlnsXlink'
  e = value_expr(v, loopvars)
  return f'{name}={e}' if e.startswith('"') else f'{name}={{{e}}}'

def esc_text(t):
  return '{' + json.dumps(t, ensure_ascii=False) + '}'

def text_jsx(t, loopvars, parent_tag):
  t = re.sub(r'\s+', ' ', t)
  if t.strip() == '':
    return '' if parent_tag in NO_WS else "{' '}"
  parts, last = [], 0
  for m in HOLE.finditer(t):
    if m.start() > last: parts.append(esc_text(t[last:m.start()]))
    parts.append('{' + expr(m.group(1), loopvars) + '}')
    last = m.end()
  if last < len(t): parts.append(esc_text(t[last:]))
  return ''.join(parts)

def render(n, loopvars, ind):
  pad = '  ' * ind
  if isinstance(n, str): return None
  a = dict(n.attrs)
  if n.tag == 'sc-for':
    lst = HOLE.search(a.get('list', '')).group(1)
    var = a.get('as', 'item')
    lv = loopvars | {var}
    inner = render_children(n, lv, ind + 2)
    return f"{pad}{{({expr(lst, loopvars)} as any[]).map(({var}: any, i{ind}: number) => (\n{pad}  <React.Fragment key={{i{ind}}}>\n{inner}\n{pad}  </React.Fragment>\n{pad}))}}"
  if n.tag == 'sc-if':
    cond = HOLE.search(a.get('value', '')).group(1)
    inner = render_children(n, loopvars, ind + 2)
    return f"{pad}{{{expr(cond, loopvars)} ? (\n{pad}  <>\n{inner}\n{pad}  </>\n{pad}) : null}}"
  attrs = [x for x in (attr_jsx(n.tag, k, v, loopvars) for k, v in n.attrs) if x]
  if n.tag == 'textarea':
    txt = ''.join(c for c in n.children if isinstance(c, str))
    attrs.append('defaultValue=' + '{' + json.dumps(txt, ensure_ascii=False) + '}')
    return f"{pad}<textarea {' '.join(attrs)} />"
  if n.tag == 'select':
    sel = [c for c in n.children if not isinstance(c, str) and c.tag == 'option' and any(k == 'selected' for k, _ in c.attrs)]
    for c in n.children:
      if not isinstance(c, str): c.attrs = [(k, v) for k, v in c.attrs if k != 'selected']
    if sel: attrs.append('defaultValue={' + json.dumps(''.join(x for x in sel[0].children if isinstance(x, str))) + '}')
  open_ = f"<{n.tag}{(' ' + ' '.join(attrs)) if attrs else ''}"
  if n.tag in VOID or not n.children: return f"{pad}{open_} />"
  inner = render_children(n, loopvars, ind + 1)
  if not inner.strip(): return f"{pad}{open_} />"
  return f"{pad}{open_}>\n{inner}\n{pad}</{n.tag}>"

def render_children(n, loopvars, ind):
  out = []
  for c in n.children:
    if isinstance(c, str):
      t = text_jsx(c, loopvars, n.tag)
      if t: out.append('  ' * ind + t)
    else:
      r = render(c, loopvars, ind)
      if r: out.append(r)
  return '\n'.join(out)

def scope_css(css, scope):
  out_global, out_scoped = [], []
  i = 0
  # tokeniza regras de topo (com suporte a @keyframes/@media aninhados)
  rules = []
  depth, start, sel_start = 0, 0, 0
  buf = ''
  j = 0
  while j < len(css):
    ch = css[j]
    if ch == '{':
      if depth == 0: sel = css[start:j].strip(); body_start = j + 1
      depth += 1
    elif ch == '}':
      depth -= 1
      if depth == 0:
        rules.append((sel, css[body_start:j])); start = j + 1
    j += 1
  for sel, body in rules:
    if sel.startswith('@keyframes'): out_global.append(f'{sel}{{{body}}}'); continue
    if sel.startswith('@media'):
      inner = scope_css(body, scope)
      out_scoped.append(f'{sel}{{{inner[1]}}}'); continue
    if sel == 'body': out_global.append(f'{sel}{{{body}}}'); continue
    sels = []
    for s in [x.strip() for x in sel.split(',')]:
      if s.startswith('.rf'): sels.append('.rf.' + scope + s[3:])
      else: sels.append(f'.{scope} {s}')
    out_scoped.append(f"{','.join(sels)}{{{body}}}")
  return '\n'.join(out_global), '\n'.join(out_scoped)

def main():
  if '--sobrescrever' not in sys.argv:
    print('dc2tsx.py está aposentado: sobrescreveria screens.css e traria a paleta antiga de volta.')
    print('Se é isso mesmo que você quer, rode com --sobrescrever. Ver DESIGN-SYSTEM.md.')
    return
  os.makedirs(OUT_GEN, exist_ok=True)
  globals_, scoped = set(), []
  names = sorted(f[:-8] for f in os.listdir(DESIGN) if f.endswith('.dc.html') and f != 'Fluxo.dc.html')
  for name in names:
    html = open(os.path.join(DESIGN, name + '.dc.html'), encoding='utf-8').read()
    css = '\n'.join(re.findall(r'<style>(.*?)</style>', html, re.S))
    scope = 's-' + name
    g, s = scope_css(css, scope)
    for line in g.split('\n'):
      if line.strip(): globals_.add(line.strip())
    scoped.append(f'/* {name} */\n{s}')
    body = html.split('</helmet>', 1)[1].split('</x-dc>', 1)[0]
    p = P(); p.feed(body)
    root = next(c for c in p.root.children if not isinstance(c, str))
    # raiz: classe de escopo da tela
    root.attrs = [(k, (v.replace('rf {{tema}}', f'rf {scope} {{{{tema}}}}') if k == 'class' else v)) for k, v in root.attrs]
    jsx = render(root, set(), 2)
    comp = re.sub(r'[^A-Za-z0-9]', '', name)
    src = f"""// GERADO por tools/dc2tsx.py a partir de design/{name}.dc.html — esqueleto fiel ao design.
import React from 'react';

export function {comp}View(v: any) {{
  return (
{jsx}
  );
}}
"""
    open(os.path.join(OUT_GEN, comp + '.tsx'), 'w', encoding='utf-8').write(src)
  os.makedirs(os.path.dirname(OUT_CSS), exist_ok=True)
  open(OUT_CSS, 'w', encoding='utf-8').write('/* GERADO por tools/dc2tsx.py — CSS do design com escopo por tela (.s-<Tela>) */\n' + '\n'.join(sorted(globals_)) + '\n' + '\n'.join(scoped) + '\n')
  print(f'{len(names)} telas convertidas → {OUT_GEN}')

if __name__ == '__main__':
  main()
