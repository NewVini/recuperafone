#!/usr/bin/env python3
"""Renderiza as referências do design com o dc-shim.

  python3 design-qa/render_refs.py            # todas as telas do SPEC + teste do shim em todos os .dc.html
  python3 design-qa/render_refs.py --screens Login,Main

Saídas:
  design-qa/ref/<Tela>.png   screenshot (viewport e tema do SPEC, full page)
  design-qa/ref/<Tela>.json  texto visível + estilos computados (usado pelo compare)
  design-qa/ref/_shim/*.png  telas fora da tabela (Fluxo) e variações de tema
  design-qa/ref/shim-check.json  verificação do shim (erros, holes não resolvidos, tamanho, interações)
"""
from __future__ import annotations

import argparse
import json
import sys

from playwright.sync_api import sync_playwright

from qa_common import (ALL_DESIGN_FILES, REF_DIR, SCREEN_BY_NAME, DesignServer, Screen, capture, launch,
                       new_context, save_json, select_screens)

SANITY_JS = r"""() => {
  const html = document.body.innerHTML;
  const leftovers = (html.match(/\{\{[^}]*\}\}/g) || []).slice(0, 10);
  const scTags = document.querySelectorAll('sc-for, sc-if, helmet').length;
  const root = document.querySelector('x-dc > *');
  const r = root ? root.getBoundingClientRect() : null;
  const inlineHandlers = Array.from(document.querySelectorAll('[onclick],[oninput]')).length;
  return { leftovers, scTags, inlineHandlers, rootSize: r ? [Math.round(r.width), Math.round(r.height)] : null,
           elements: document.querySelectorAll('x-dc *').length, stats: window.__dcStats,
           preview: window.__dcPreview, props: window.__dcProps };
}"""

# Clica em todos os elementos com handler e confere que o shim re-renderiza sem erro.
INTERACT_JS = r"""async () => {
  const errs0 = (window.__dcErrors || []).length;
  const r0 = window.__dcStats.renders;
  let clicked = 0;
  const n = document.querySelectorAll('button, [role=tab], [role=switch], [role=radio], [aria-pressed], [aria-checked], [aria-selected]').length;
  for (let i = 0; i < Math.min(n, 60); i++) {
    const els = document.querySelectorAll('button, [role=tab], [role=switch], [role=radio], [aria-pressed], [aria-checked], [aria-selected]');
    const el = els[i];
    if (!el) break;
    el.click(); clicked++;
    await new Promise(r => setTimeout(r, 0));
  }
  document.querySelectorAll('input[type=range], input[type=search]').forEach(el => {
    el.value = el.type === 'range' ? String(el.max || 100) : 'car';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await new Promise(r => setTimeout(r, 0));
  return { clicked, renders: window.__dcStats.renders - r0, newErrors: (window.__dcErrors || []).slice(errs0),
           leftovers: (document.body.innerHTML.match(/\{\{[^}]*\}\}/g) || []).slice(0, 5) };
}"""


def screen_for_file(fname: str) -> Screen:
    name = fname[: -len(".dc.html")]
    if name in SCREEN_BY_NAME:
        return SCREEN_BY_NAME[name]
    return Screen(name, "", 2240, 1664, "escuro", None)  # Fluxo


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--screens", help="lista separada por vírgula (padrão: todas)")
    ap.add_argument("--no-shim-check", action="store_true", help="não roda o teste do shim nos 34 arquivos")
    args = ap.parse_args(argv)

    screens = select_screens(args.screens)
    REF_DIR.mkdir(parents=True, exist_ok=True)
    checks = {}
    failed = []
    with DesignServer() as srv, sync_playwright() as pw:
        browser = launch(pw)
        # 1) referências oficiais
        for s in screens:
            ctx = new_context(browser, s)
            page = ctx.new_page()
            data = capture(page, srv.url(s.design_file, s.tema), REF_DIR / f"{s.name}.png", design=True)
            sanity = page.evaluate(SANITY_JS)
            data["sanity"] = sanity
            data["screen"] = s.__dict__
            save_json(REF_DIR / f"{s.name}.json", data)
            ok = _judge(s, data, sanity)
            checks[s.name] = {"ok": not ok, "problems": ok, "sanity": _short(sanity), "shim": data["shim"], "console": data["console"]}
            if ok:
                failed.append(s.name)
            print(f"[ref] {s.name:16s} {s.width}x{s.height} {s.tema:6s} -> {data['size']['w']}x{data['size']['h']}"
                  f" textos={len(data['texts'])} {'OK' if not ok else 'PROBLEMA: ' + '; '.join(ok)}")
            ctx.close()

        # 2) teste do shim em todos os arquivos (inclui Fluxo), nos dois temas, com interação
        if not args.no_shim_check and not args.screens:
            for fname in ALL_DESIGN_FILES:
                s = screen_for_file(fname)
                for tema in ("escuro", "claro"):
                    ctx = new_context(browser, Screen(s.name, s.route, s.width, s.height, tema, None))
                    page = ctx.new_page()
                    out = REF_DIR / "_shim" / f"{s.name}.{tema}.png"
                    data = capture(page, srv.url(fname, tema), out, design=True)
                    sanity = page.evaluate(SANITY_JS)
                    inter = page.evaluate(INTERACT_JS)
                    probs = _judge(s, data, sanity)
                    if inter["newErrors"]:
                        probs.append(f"erros após interação: {inter['newErrors'][:3]}")
                    if inter["leftovers"]:
                        probs.append(f"holes não resolvidos após interação: {inter['leftovers']}")
                    key = f"{s.name}.{tema}"
                    checks[key] = {"ok": not probs, "problems": probs, "sanity": _short(sanity), "interaction": inter,
                                   "shim": data["shim"], "console": data["console"]}
                    if probs:
                        failed.append(key)
                    print(f"[shim] {key:24s} cliques={inter['clicked']:2d} re-renders={inter['renders']:2d} "
                          f"{'OK' if not probs else 'PROBLEMA: ' + '; '.join(probs)}")
                    ctx.close()
        browser.close()
    save_json(REF_DIR / "shim-check.json", checks)
    print(f"\n{len(checks) - len(failed)}/{len(checks)} verificações OK. Referências em {REF_DIR}")
    if failed:
        print("Falharam:", ", ".join(failed))
        return 1
    return 0


def _short(sanity):
    st = sanity.get("stats") or {}
    return {"rootSize": sanity["rootSize"], "elements": sanity["elements"], "leftovers": sanity["leftovers"],
            "scTags": sanity["scTags"], "loops": st.get("loops"), "ifs": st.get("ifs")}


def _judge(s: Screen, data, sanity) -> list[str]:
    probs = []
    shim = data.get("shim", {})
    if shim.get("errors"):
        probs.append(f"erros do shim: {shim['errors'][:3]}")
    if shim.get("warnings"):
        probs.append(f"avisos do parser: {shim['warnings'][:3]}")
    if [c for c in data.get("console", []) if "pageerror" in c]:
        probs.append(f"erros JS: {data['console'][:3]}")
    if sanity["leftovers"]:
        probs.append(f"holes não resolvidos: {sanity['leftovers']}")
    if sanity["scTags"]:
        probs.append("tags sc-*/helmet sobraram no DOM")
    if sanity["inlineHandlers"]:
        probs.append("atributos onclick/oninput crus no DOM")
    pv = sanity.get("preview") or {}
    if pv and sanity["rootSize"]:
        w, h = sanity["rootSize"]
        if w != pv.get("width"):
            probs.append(f"largura do root {w} != $preview {pv.get('width')}")
        if h < pv.get("height", 0) - 1:
            probs.append(f"altura do root {h} < $preview {pv.get('height')}")
    if pv and (pv.get("width"), pv.get("height")) != (s.width, s.height):
        probs.append(f"viewport do SPEC {s.width}x{s.height} != $preview {pv}")
    return probs


if __name__ == "__main__":
    sys.exit(main())
