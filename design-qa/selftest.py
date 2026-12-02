#!/usr/bin/env python3
"""Autoteste do harness (não precisa do app):

 1. identidade: design renderizado × referências  -> todas as telas 100% (SSIM 1, 0 px, 0 divergências)
 2. mutação leve (selftest-mutations.json)          -> cada alteração é detectada no lugar certo, e as
                                                       exceções aprovadas do SPEC não reprovam a tela.

  python3 design-qa/selftest.py        (ou: pytest design-qa/selftest.py)
Relatórios: design-qa/report-selftest/{identidade,mutacao}/index.html
"""
from __future__ import annotations

import json
import sys

from compare import main as compare_main
from qa_common import HERE

OUT = HERE / "report-selftest"


def _run(name, extra):
    code = compare_main(["--target", "design", "--out", str(OUT / name)] + extra)
    data = json.loads((OUT / name / "results.json").read_text(encoding="utf-8"))
    return code, {r["name"]: r for r in data["screens"]}


def test_identity():
    code, res = _run("identidade", [])
    assert code == 0, f"exit {code}"
    for n, r in res.items():
        assert r["status"] == "APROVADA", (n, r.get("reasons"), r.get("error"))
        assert r["ssim"] >= 0.99999, (n, r["ssim"])
        assert r["diff_pct"] == 0, (n, r["diff_pct"])
        assert not (r["missing"] or r["swapped"] or r["style"] or r["extra"]), (n, r["missing"], r["swapped"], r["style"][:3], r["extra"])
        assert r["matched"] + r["regrouped"] == r["ref_texts"], n


MUT = ["Login", "Main", "OnbChip", "Web-Painel", "Admin-Faturas", "Web-Clientes", "Config", "Web-Conversas", "Filas"]


def test_mutations():
    code, r = _run("mutacao", ["--mutate", str(HERE / "selftest-mutations.json"), "--screens", ",".join(MUT)])
    assert code == 1  # há reprovadas

    # Login: botão "Entrar" virou "Acessar" e "Esqueci a senha" sumiu
    L = r["Login"]
    assert L["status"] == "REPROVADA"
    missing = {m["text"] for m in L["missing"]} | {s["expected"] for s in L["swapped"]}
    assert {"Entrar", "Esqueci a senha"} <= missing, missing
    assert any(e["text"] == "Acessar" for e in L["extra"]) or any(s["got"] == "Acessar" for s in L["swapped"])

    # Main: h1 22px -> 24px (sutil: SSIM continua alto, mas a propriedade computada acusa)
    M = r["Main"]
    assert any(d["text"] == "Painel" and d["prop"] == "font-size" and d["expected"] == "22px" and d["got"] == "24px" for d in M["style"]), M["style"]

    # OnbChip: cor do título
    O = r["OnbChip"]
    assert any(d["text"] == "Conecte o chip da loja" and d["prop"] == "cor do texto" for d in O["style"]), O["style"]

    # Web-Painel: texto trocado detectado como troca (esperado × obtido)
    P = r["Web-Painel"]
    assert P["status"] == "REPROVADA"
    assert any(s["expected"] == "Relatório de recuperação" and s["got"] == "Relatório de recuperações" for s in P["swapped"]), P["swapped"]

    # Admin-Faturas: padding das células 12 -> 15px: SSIM cai abaixo do limiar e o padding aparece
    A = r["Admin-Faturas"]
    assert A["status"] == "REPROVADA" and A["ssim"] < 0.95, A["ssim"]
    assert any(d["prop"] == "padding" for d in A["style"]), A["style"][:3]
    assert A["regions_bad"], "deveria apontar regiões"

    # Web-Clientes: cor de destaque levemente diferente -> divergência de cor de fundo
    C = r["Web-Clientes"]
    assert any(d["prop"] == "cor de fundo" and "43, 217, 124" in d["expected"] for d in C["style"]), C["style"]

    # Config: exceção (b)/(c) — card da IA cresceu 126px com abas -> aprovado, deslocamento detectado
    G = r["Config"]
    assert G["status"] == "APROVADA", G.get("reasons")
    assert G["bands"] and abs(G["bands"][0]["app_offset"] - 126) <= 2, G["bands"]

    # Web-Conversas: exceção (a) — botão "Marcar venda recuperada feita" no painel direito -> aprovado
    W = r["Web-Conversas"]
    assert W["status"] == "APROVADA" and not W["extra"], (W.get("reasons"), W["extra"])

    # controle sem mutação
    F = r["Filas"]
    assert F["status"] == "APROVADA" and F["ssim"] >= 0.99999


if __name__ == "__main__":
    ok = True
    for t in (test_identity, test_mutations):
        try:
            t()
            print(f"PASSOU  {t.__name__}")
        except AssertionError as e:
            ok = False
            print(f"FALHOU  {t.__name__}: {e}")
    print(f"Relatórios: {OUT}/identidade/index.html e {OUT}/mutacao/index.html")
    sys.exit(0 if ok else 1)
