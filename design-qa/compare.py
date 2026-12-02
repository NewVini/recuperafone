#!/usr/bin/env python3
"""Compara o app (ou o próprio design, no autoteste) com as referências do design.

Uso:
  BASE_URL=http://localhost:8090 python3 design-qa/compare.py            # todas as telas do SPEC
  python3 design-qa/compare.py --base-url http://localhost:8090 --screens Login,Main
  python3 design-qa/compare.py --target design                          # referências × elas mesmas (deve dar 100%)
  python3 design-qa/compare.py --target design --mutate design-qa/selftest-mutations.json --out /tmp/r

Saídas (padrão design-qa/report/): index.html, report.md, results.json, img/<Tela>-{design,app,diff}.png
Código de saída: 0 = todas aprovadas; 1 = alguma reprovada; 2 = erro de captura/infra.
"""
from __future__ import annotations

import argparse
import difflib
import html
import json
import math
import os
import re
import shutil
import sys
import time
import unicodedata
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from skimage.metrics import structural_similarity

from qa_common import (HERE, REF_DIR, REPORT_DIR, DesignServer, Screen, capture, launch, load_json, new_context,
                       save_json, select_screens)


# ----------------------------------------------------------------- limiares (configuráveis)
def _env(name, default, cast=float):
    v = os.environ.get(name)
    return cast(v) if v not in (None, "") else default


SSIM_MIN = _env("QA_SSIM_MIN", 0.95)                # aprovação: SSIM global mínimo
REGION_SSIM_MIN = _env("QA_REGION_SSIM_MIN", 0.90)  # célula da grade abaixo disso vira divergência listada
PIXEL_TOL = _env("QA_PIXEL_TOL", 24, int)           # diferença máx. por canal (0-255) para o pixel contar como igual
COLOR_TOL = _env("QA_COLOR_TOL", 6, int)            # tolerância por canal ao comparar cores computadas
ALPHA_TOL = _env("QA_ALPHA_TOL", 0.03)
PX_TOL = _env("QA_PX_TOL", 1.0)                     # tolerância em px para font-size, padding, radius
FAIL_ON_STYLE = bool(_env("QA_FAIL_ON_STYLE", 0, int))  # 1 = divergência de estilo também reprova
SWAP_RATIO_MIN = _env("QA_SWAP_RATIO_MIN", 0.6)     # similaridade mínima para chamar de "texto trocado"
GRID_CELL_MOBILE = 130
GRID_CELL_DESKTOP = 180
MAX_LIST = 60                                       # máx. de itens por lista no relatório

EXC_FILE = HERE / "exceptions.json"


# ----------------------------------------------------------------- imagem
def load_rgb(p: Path) -> np.ndarray:
    return np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)


def pad_to(a: np.ndarray, h: int, w: int) -> np.ndarray:
    if a.shape[0] == h and a.shape[1] == w:
        return a
    out = np.zeros((h, w, 3), dtype=np.uint8)
    hh, ww = min(h, a.shape[0]), min(w, a.shape[1])
    out[:hh, :ww] = a[:hh, :ww]
    return out


def align_bands(ref: np.ndarray, app: np.ndarray, bands: list) -> tuple[np.ndarray, list]:
    """Faixas que podem mudar de altura: copia o design na faixa e realinha o app abaixo dela."""
    if not bands:
        return app, []
    notes = []
    y0, y1 = (int(v) for v in sorted(bands)[0])
    rh = ref.shape[0]
    S = min(160, rh - y1)
    if S <= 10:
        return app, notes
    strip = ref[y1:y1 + S].astype(np.int16)

    def err_at(a0):
        if a0 < 0:
            return None
        cand = app[a0:a0 + S].astype(np.int16)
        if cand.shape != strip.shape:
            return None
        return float(np.abs(cand - strip).mean())

    hi = max(y0, app.shape[0] - S)
    best, best_a = err_at(y1), y1  # sem deslocamento é o palpite inicial (desempate)
    for a0 in range(y0, hi + 1, 4):
        e = err_at(a0)
        if e is not None and (best is None or e < best):
            best, best_a = e, a0
    for a0 in range(best_a - 4, best_a + 5):  # refinamento fino
        e = err_at(a0)
        if e is not None and best is not None and e < best:
            best, best_a = e, a0
    out = np.zeros_like(ref)
    top = pad_to(app, max(y0, 1), ref.shape[1])[:y0]
    out[:y0] = top
    out[y0:y1] = ref[y0:y1]
    shift = best_a - y1
    # Realinhamento elástico abaixo da faixa: cada tira de STRIP px escolhe o melhor deslocamento
    # entre 0 (elementos fixos/absolutos no rodapé) e o deslocamento da faixa (conteúdo que desceu).
    STRIP = 32
    lo, hi_off = min(0, shift) - 8, max(0, shift) + 8
    offs = []
    for y in range(y1, rh, STRIP):
        h = min(STRIP, rh - y)
        tgt = ref[y:y + h].astype(np.int16)
        cand_best, cand_off = None, shift
        for off in sorted(set([shift, 0] + list(range(lo, hi_off + 1, 2)))):
            a = y + off
            if a < 0 or a + h > app.shape[0]:
                continue
            e = float(np.abs(app[a:a + h].astype(np.int16) - tgt).mean())
            e_adj = e - (0.5 if off in (shift, 0) else 0)  # leve preferência pelos deslocamentos "naturais"
            if cand_best is None or e_adj < cand_best:
                cand_best, cand_off = e_adj, off
        a = y + cand_off
        if 0 <= a and a + h <= app.shape[0]:
            out[y:y + h] = app[a:a + h]
        offs.append(cand_off)
    notes.append({"band": [y0, y1], "app_offset": shift, "match_err": round(best or 0, 2),
                  "strip_offsets": sorted(set(offs))})
    return out, notes


def _prepare(ref, app, bands, masks):
    W = ref.shape[1]
    app_w = pad_to(app, app.shape[0], W) if app.shape[1] != W else app
    app_al, band_notes = align_bands(ref, app_w, bands)
    if not band_notes:
        H = max(ref.shape[0], app_al.shape[0])
        ref_c, app_c = pad_to(ref, H, W), pad_to(app_al, H, W)
    else:
        ref_c, app_c = ref, app_al
    H = ref_c.shape[0]
    mask = np.zeros((H, W), dtype=bool)
    for (x, y, w, h) in masks:
        mask[max(0, y):y + h, max(0, x):x + w] = True
    for (y0, y1) in bands:
        if y1 - y0 > 2:  # faixas de inserção (altura ~0) não mascaram nada
            mask[y0:y1, :] = True
    app_c = app_c.copy()
    app_c[mask] = ref_c[mask]
    score, smap = structural_similarity(ref_c, app_c, channel_axis=2, data_range=255, full=True)
    return {"ref_c": ref_c, "app_c": app_c, "mask": mask, "bands": band_notes, "score": float(score),
            "smap": smap.mean(axis=2)}


def image_metrics(ref_p: Path, app_p: Path, exc: dict, screen: Screen, out_diff: Path, approved_rects=None):
    """approved_rects: caixas (coords do app) de elementos aprovados como exceção que existem só no app.
    Tenta duas leituras e fica com a melhor: (A) o elemento sobrepõe sem deslocar -> máscara no lugar;
    (B) o elemento foi inserido e empurrou o conteúdo -> faixa de inserção + realinhamento elástico."""
    ref = load_rgb(ref_p)
    app = load_rgb(app_p)
    sizes = {"design": [ref.shape[1], ref.shape[0]], "app": [app.shape[1], app.shape[0]]}
    W = ref.shape[1]
    bands = list(exc.get("bands", []))
    masks = list(exc.get("masks", []))
    variants = [("base", _prepare(ref, app, bands, masks))]
    strategy = None
    if approved_rects:
        rects = [[x, y, w, h] for (x, y, w, h) in approved_rects]
        variants.append(("máscara no lugar", _prepare(ref, app, bands, masks + rects)))
        if not bands:
            y_top = min(r[1] for r in rects)
            variants.append(("inserção + realinhamento", _prepare(ref, app, [[y_top, y_top + 1]], masks)))
        name, best = max(variants[1:], key=lambda v: v[1]["score"])
        strategy = {"used": name, "rects": rects, "scores": {n: round(v["score"], 4) for n, v in variants}}
    else:
        best = variants[0][1]
    ref_c, app_c, mask, band_notes, score, smap = (best[k] for k in ("ref_c", "app_c", "mask", "bands", "score", "smap"))
    H = ref_c.shape[0]
    d = np.abs(ref_c.astype(np.int16) - app_c.astype(np.int16)).max(axis=2)
    diffpx = d > PIXEL_TOL
    valid = ~mask
    pct = float(diffpx[valid].mean() * 100) if valid.any() else 0.0

    cell = GRID_CELL_MOBILE if W < 700 else GRID_CELL_DESKTOP
    cols, rows = math.ceil(W / cell), math.ceil(H / cell)
    regions = []
    for r in range(rows):
        for c in range(cols):
            x0, y0 = c * cell, r * cell
            x1, y1 = min(W, x0 + cell), min(H, y0 + cell)
            sub_valid = valid[y0:y1, x0:x1]
            if sub_valid.mean() < 0.25:
                continue
            s = float(smap[y0:y1, x0:x1][sub_valid].mean())
            p = float(diffpx[y0:y1, x0:x1][sub_valid].mean() * 100)
            regions.append({"cell": f"L{r + 1}C{c + 1}", "x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0,
                            "ssim": round(s, 4), "diff_pct": round(p, 2)})

    # heatmap: design esmaecido + vermelho proporcional à diferença; células ruins contornadas; azul = exceção
    gray = (ref_c.astype(np.float32) @ np.array([0.299, 0.587, 0.114], dtype=np.float32)) * 0.35
    heat = np.stack([gray, gray, gray], axis=2)
    inten = np.clip(d.astype(np.float32) / 96.0, 0, 1)
    heat[..., 0] = np.clip(heat[..., 0] + inten * 255, 0, 255)
    heat[..., 1] = heat[..., 1] * (1 - inten * 0.6)
    heat[..., 2] = heat[..., 2] * (1 - inten * 0.6)
    heat[mask] = heat[mask] * 0.5 + np.array([40, 40, 120], dtype=np.float32) * 0.5
    img = Image.fromarray(heat.astype(np.uint8))
    dr = ImageDraw.Draw(img)
    for g in regions:
        if g["ssim"] < REGION_SSIM_MIN:
            dr.rectangle([g["x"], g["y"], g["x"] + g["w"] - 1, g["y"] + g["h"] - 1], outline=(255, 215, 0), width=2)
            dr.text((g["x"] + 4, g["y"] + 3), f'{g["cell"]} {g["ssim"]:.2f}', fill=(255, 215, 0))
    out_diff.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_diff)
    return {"ssim": float(score), "diff_pct": pct, "sizes": sizes, "regions": regions, "bands": band_notes,
            "masked_pct": float(mask.mean() * 100), "grid_cell": cell, "approved": strategy}


# ----------------------------------------------------------------- texto
def norm(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace(" ", " ")).strip()


def nospace(s: str) -> str:
    return re.sub(r"\s+", "", s)


def fold(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def _any(patterns, text):
    return any(re.search(p, text) for p in patterns)


def in_rect(t, rect):
    x, y, w, h = rect
    cx, cy = t["x"] + t["w"] / 2, t["y"] + t["h"] / 2
    return x <= cx <= x + w and y <= cy <= y + h


def overlap(a, b) -> float:
    """IoU das caixas de dois textos (mesmo lugar na tela = provável troca de texto)."""
    x0, y0 = max(a["x"], b["x"]), max(a["y"], b["y"])
    x1, y1 = min(a["x"] + a["w"], b["x"] + b["w"]), min(a["y"] + a["h"], b["y"] + b["h"])
    inter = max(0, x1 - x0) * max(0, y1 - y0)
    union = a["w"] * a["h"] + b["w"] * b["h"] - inter
    return inter / union if union > 0 else 0.0


def text_diff(ref_texts, app_texts, exc):
    allow_extra = exc.get("allow_extra_text", [])
    allow_missing = exc.get("allow_missing_text", [])
    band_rects = [(0, b[0], 10 ** 6, b[1] - b[0]) for b in exc.get("bands", [])] if exc.get("allow_missing_in_bands") else []
    app_used = [False] * len(app_texts)
    by_text: dict[str, list[int]] = {}
    for i, t in enumerate(app_texts):
        by_text.setdefault(norm(t["t"]), []).append(i)
    pairs, unmatched = [], []
    for rt in ref_texts:
        key = norm(rt["t"])
        cands = [i for i in by_text.get(key, []) if not app_used[i]]
        if len(key) <= 4:  # textos curtos ("6", "IA", "Ok") só pareiam perto da posição do design
            cands = [i for i in cands if abs(app_texts[i]["x"] - rt["x"]) + abs(app_texts[i]["y"] - rt["y"]) <= 120]
        if cands:
            i = min(cands, key=lambda i: abs(app_texts[i]["x"] - rt["x"]) + abs(app_texts[i]["y"] - rt["y"]))
            app_used[i] = True
            pairs.append((rt, app_texts[i]))
        else:
            unmatched.append(rt)
    ref_concat_ns = nospace(" ".join(norm(t["t"]) for t in ref_texts))
    app_all = " ".join(norm(t["t"]) for t in app_texts)
    missing, swapped, allowed, contained = [], [], [], []
    for rt in unmatched:
        key = norm(rt["t"])
        # existe no app, só que em nós de texto agrupados/divididos de outro jeito? Só vale se estiver
        # perto da posição do design e como palavra(s) inteira(s) ("Conectado" não casa "Desconectado").
        g = 16
        near = [t for t in app_texts if t["x"] < rt["x"] + rt["w"] + g and rt["x"] - g < t["x"] + t["w"]
                and t["y"] < rt["y"] + rt["h"] + g and rt["y"] - g < t["y"] + t["h"]]
        near_txt = " ".join(norm(t["t"]) for t in near)
        word = re.compile(r"(?<!\w)" + re.escape(key) + r"(?!\w)")
        if word.search(near_txt) or (len(key) >= 12 and (nospace(key) in nospace(near_txt) or word.search(app_all))):
            contained.append(rt)
            for i, at in enumerate(app_texts):
                if not app_used[i] and at in near and nospace(norm(at["t"])) in nospace(key):
                    app_used[i] = True
            continue
        if _any(allow_missing, key) or any(in_rect(rt, r) for r in band_rects):
            allowed.append(rt)
            continue
        missing.append(rt)
    # trocados: textos faltando com par parecido (ou no mesmo lugar) entre os textos do app não usados
    free = [i for i, u in enumerate(app_used) if not u]
    still_missing = []
    for rt in missing:
        best, bi = 0.0, None
        for i in free:
            at = app_texts[i]
            r = difflib.SequenceMatcher(None, fold(norm(rt["t"])), fold(norm(at["t"]))).ratio()
            dist = abs(at["x"] - rt["x"]) + abs(at["y"] - rt["y"])
            r_adj = r - min(dist, 2000) / 20000  # desempate por proximidade
            same_place = overlap(rt, at) >= 0.3
            if (r >= SWAP_RATIO_MIN or same_place) and r_adj + (1 if same_place else 0) > best:
                best, bi = r_adj + (1 if same_place else 0), i
        if bi is not None:
            free.remove(bi)
            app_used[bi] = True
            swapped.append((rt, app_texts[bi]))
        else:
            still_missing.append(rt)
    extra = []
    for i, at in enumerate(app_texts):
        if app_used[i]:
            continue
        k = norm(at["t"])
        if nospace(k) in ref_concat_ns or _any(allow_extra, k):
            continue
        extra.append(at)
    return {"pairs": pairs, "missing": still_missing, "swapped": swapped, "allowed_missing": allowed,
            "regrouped": contained, "extra": extra}


def approved_element_rects(app_texts, td, exc, pad=10):
    """Caixas (coords do app) dos elementos aprovados como exceção que só existem no app
    (textos do app que casam 'approved_elements' e não pareiam com nenhum texto do design)."""
    pats = exc.get("approved_elements", [])
    if not pats:
        return []
    paired = {id(a) for _, a in td["pairs"]} | {id(a) for _, a in td["swapped"]}
    boxes = []
    for t in app_texts:
        if id(t) in paired or not _any(pats, norm(t["t"])):
            continue
        b = t["style"].get("box") or {}
        x, y, w, h = (b["x"], b["y"], b["w"], b["h"]) if b.get("w") else (t["x"], t["y"], t["w"], t["h"])
        boxes.append([x - pad, y - pad, w + 2 * pad, h + 2 * pad])
    # junta caixas que se tocam verticalmente (ex.: os dois botões de um seletor de status)
    boxes.sort(key=lambda r: r[1])
    merged = []
    for r in boxes:
        if merged and r[1] <= merged[-1][1] + merged[-1][3]:
            m = merged[-1]
            x0, y0 = min(m[0], r[0]), min(m[1], r[1])
            x1, y1 = max(m[0] + m[2], r[0] + r[2]), max(m[1] + m[3], r[1] + r[3])
            merged[-1] = [x0, y0, x1 - x0, y1 - y0]
        else:
            merged.append(list(r))
    return merged


def layout_shifts(pairs, tol=3, limit=25):
    """Pontos onde o deslocamento (app − design) de um texto muda em relação ao texto pareado logo
    acima/à esquerda: é onde começa uma diferença de layout (altura, margem, largura de coluna)."""
    rows = sorted(pairs, key=lambda p: (p[0]["y"], p[0]["x"]))
    out = []
    prev = []
    for rt, at in rows:
        dx, dy = at["x"] - rt["x"], at["y"] - rt["y"]
        # referência: texto pareado mais próximo acima que se sobrepõe horizontalmente, senão o último
        ref_d = None
        for prt, pdx, pdy in reversed(prev):
            if prt["y"] < rt["y"] and prt["x"] < rt["x"] + rt["w"] and rt["x"] < prt["x"] + prt["w"]:
                ref_d = (pdx, pdy)
                break
        if ref_d is None:
            ref_d = (0, 0)
        if abs(dy - ref_d[1]) > tol or abs(dx - ref_d[0]) > tol:
            if abs(dx) > tol or abs(dy) > tol or abs(dy - ref_d[1]) > tol:
                out.append({"text": rt["t"], "where_design": [rt["x"], rt["y"]], "where_app": [at["x"], at["y"]],
                            "dx": dx, "dy": dy, "rel_dx": dx - ref_d[0], "rel_dy": dy - ref_d[1]})
        prev.append((rt, dx, dy))
    return out[:limit]


# ----------------------------------------------------------------- estilos
_num = re.compile(r"-?\d+(\.\d+)?")


def parse_color(c: str):
    if not c or c == "none":
        return None
    m = re.match(r"rgba?\(([^)]+)\)", c)
    if not m:
        return c
    parts = [p for p in re.split(r"[ ,/]+", m.group(1)) if p]
    vals = [float(p) for p in parts[:4]]
    if len(vals) == 3:
        vals.append(1.0)
    return tuple(vals)


def color_eq(a, b):
    ca, cb = parse_color(a), parse_color(b)
    if ca is None or cb is None or isinstance(ca, str) or isinstance(cb, str):
        return ca == cb
    if ca[3] == 0 and cb[3] == 0:
        return True
    return all(abs(ca[i] - cb[i]) <= COLOR_TOL for i in range(3)) and abs(ca[3] - cb[3]) <= ALPHA_TOL


def px_eq(a, b):
    na = [float(x.group()) for x in _num.finditer(a or "")]
    nb = [float(x.group()) for x in _num.finditer(b or "")]
    if len(na) != len(nb):
        if na and nb and len(set(na)) == 1 and len(set(nb)) == 1:  # "8px" × "8px 8px 8px 8px"
            return abs(na[0] - nb[0]) <= PX_TOL
        return False
    return all(abs(x - y) <= PX_TOL for x, y in zip(na, nb))


STYLE_PROPS = [
    ("color", "cor do texto", "own", color_eq),
    ("fontSize", "font-size", "own", px_eq),
    ("fontWeight", "font-weight", "own", lambda a, b: str(a) == str(b)),
    ("backgroundColor", "cor de fundo", "box", color_eq),
    ("borderRadius", "border-radius", "box", px_eq),
    ("padding", "padding", "box", px_eq),
    ("w", "largura da caixa", "box", lambda a, b: abs(float(a) - float(b)) <= 2),
    ("h", "altura da caixa", "box", lambda a, b: abs(float(a) - float(b)) <= 2),
    ("borderColor", "cor da borda", "box", lambda a, b: (a == "none") == (b == "none") and (a == "none" or color_eq(a, b))),
]


def style_diff(pairs, exc):
    out = []
    seen = set()  # a mesma caixa (ex.: um card com vários textos) só é reportada uma vez por propriedade
    masks = exc.get("masks", [])
    for rt, at in pairs:
        rs, as_ = rt["style"], at["style"]
        for key, label, scope, eq in STYLE_PROPS:
            if scope == "own":
                a, b = rs.get(key), as_.get(key)
            else:
                rb, ab = rs.get("box"), as_.get("box")
                if not rb and not ab:
                    continue
                if (rb is None) != (ab is None):
                    if key != "backgroundColor":
                        continue
                    a = rb.get(key) if rb else "rgba(0, 0, 0, 0)"
                    b = ab.get(key) if ab else "rgba(0, 0, 0, 0)"
                    if color_eq(a, b):
                        continue
                else:
                    a, b = rb.get(key), ab.get(key)
            if a is None and b is None:
                continue
            if a is None or b is None:
                continue
            if scope == "box" and rs.get("box"):
                rb_ = rs["box"]
                k = (rb_["x"], rb_["y"], rb_["w"], rb_["h"], key)
                if k in seen:
                    continue
            if not eq(a, b):
                if scope == "box" and rs.get("box"):
                    seen.add(k)
                if key in ("w", "h"):
                    a, b = f"{a}px", f"{b}px"
                out.append({"text": rt["t"], "prop": label, "expected": a, "got": b,
                            "where_design": [rt["x"], rt["y"]], "where_app": [at["x"], at["y"]],
                            "masked": any(in_rect(rt, m) for m in masks),
                            "box_design": (rs.get("box") or {}).get("path") if scope == "box" else rt.get("path"),
                            "box_app": (as_.get("box") or {}).get("path") if scope == "box" else at.get("path")})
    return out


# ----------------------------------------------------------------- exceções
def load_exceptions(name: str) -> dict:
    if not EXC_FILE.exists():
        return {}
    data = json.loads(EXC_FILE.read_text(encoding="utf-8"))
    g, s = data.get("*", {}), data.get(name, {})
    out = {}
    for k in set(g) | set(s):
        if k.startswith("_"):
            continue
        a, b = g.get(k), s.get(k)
        if isinstance(a, list) or isinstance(b, list):
            out[k] = (a or []) + (b or [])
        else:
            out[k] = b if b is not None else a
    return out


# ----------------------------------------------------------------- URLs
def app_url(base: str, s: Screen) -> str:
    base = base.rstrip("/")
    path, _, frag = s.route.partition("#")
    q = []
    if s.login:
        q.append(f"qa_login={s.login}")
    q.append(f"tema={s.tema}")
    return f"{base}{path or '/'}?{'&'.join(q)}#{frag}"


def where_cell(t, cell):
    return f"L{int((t['y'] + t['h'] / 2) // cell) + 1}C{int((t['x'] + t['w'] / 2) // cell) + 1}"


# ----------------------------------------------------------------- execução
def run(args) -> int:
    screens = select_screens(args.screens)
    out = Path(args.out)
    imgdir = out / "img"
    if out.exists() and args.clean:
        shutil.rmtree(out)
    imgdir.mkdir(parents=True, exist_ok=True)
    refs = Path(args.refs)
    missing_refs = [s.name for s in screens if not (refs / f"{s.name}.png").exists()]
    if missing_refs:
        print(f"Referências faltando: {missing_refs}. Rode: python3 {HERE / 'render_refs.py'}", file=sys.stderr)
        return 2
    mutations = json.loads(Path(args.mutate).read_text(encoding="utf-8")) if args.mutate else {}
    mutations = {k: [tuple(x) for x in v] for k, v in mutations.items() if not k.startswith("_")}

    results = []
    from playwright.sync_api import sync_playwright
    srv = DesignServer(mutations) if args.target == "design" else None
    t0 = time.time()
    with sync_playwright() as pw:
        if srv:
            srv.__enter__()
        browser = launch(pw)
        try:
            for s in screens:
                res = compare_screen(browser, s, args, refs, imgdir, srv)
                results.append(res)
                print(f"[{res['status']:9s}] {s.name:16s} SSIM={res.get('ssim', 0):.4f} px≠={res.get('diff_pct', 0):5.2f}% "
                      f"faltando={len(res.get('missing', []))} trocados={len(res.get('swapped', []))} "
                      f"estilo={len(res.get('style', []))} extra={len(res.get('extra', []))}"
                      + (f"  ERRO: {res['error']}" if res.get("error") else ""), flush=True)
        finally:
            browser.close()
            if srv:
                srv.__exit__()
    meta = {"target": args.target, "base_url": args.base_url if args.target == "app" else "design (local)",
            "mutate": args.mutate, "when": time.strftime("%Y-%m-%d %H:%M:%S"), "secs": round(time.time() - t0, 1),
            "thresholds": {"SSIM_MIN": SSIM_MIN, "REGION_SSIM_MIN": REGION_SSIM_MIN, "PIXEL_TOL": PIXEL_TOL,
                           "COLOR_TOL": COLOR_TOL, "ALPHA_TOL": ALPHA_TOL, "PX_TOL": PX_TOL,
                           "SWAP_RATIO_MIN": SWAP_RATIO_MIN, "FAIL_ON_STYLE": FAIL_ON_STYLE}}
    save_json(out / "results.json", {"meta": meta, "screens": results})
    (out / "report.md").write_text(render_md(meta, results), encoding="utf-8")
    (out / "index.html").write_text(render_html(meta, results), encoding="utf-8")
    n_ok = sum(r["status"] == "APROVADA" for r in results)
    n_err = sum(r["status"] == "ERRO" for r in results)
    print(f"\n{n_ok}/{len(results)} telas aprovadas ({n_err} com erro). Relatório: {out / 'index.html'} e {out / 'report.md'}")
    if n_err:
        return 2
    return 0 if n_ok == len(results) else 1


def compare_screen(browser, s: Screen, args, refs: Path, imgdir: Path, srv) -> dict:
    exc = load_exceptions(s.name)
    res = {"name": s.name, "route": s.route, "viewport": f"{s.width}x{s.height}", "tema": s.tema, "login": s.login,
           "exceptions": exc}
    ref_png, ref_json = refs / f"{s.name}.png", refs / f"{s.name}.json"
    d_png, a_png, x_png = imgdir / f"{s.name}-design.png", imgdir / f"{s.name}-app.png", imgdir / f"{s.name}-diff.png"
    shutil.copyfile(ref_png, d_png)
    url = srv.url(s.design_file, s.tema) if srv else app_url(args.base_url, s)
    res["url"] = url
    ctx = new_context(browser, s)
    try:
        page = ctx.new_page()
        app = capture(page, url, a_png, design=srv is not None)
        app["final_url"] = page.url
    except Exception as e:  # app fora do ar, timeout etc.
        res.update(status="ERRO", error=f"{type(e).__name__}: {str(e).splitlines()[0][:300]}")
        return res
    finally:
        ctx.close()
    save_json(imgdir / f"{s.name}-app.json", app)
    ref = load_json(ref_json)
    td = text_diff(ref["texts"], app["texts"], exc)
    approved_rects = approved_element_rects(app["texts"], td, exc)
    img = image_metrics(ref_png, a_png, exc, s, x_png, approved_rects)
    sd = style_diff(td["pairs"], exc)
    cell = img["grid_cell"]
    res.update(
        final_url=app.get("final_url"), approved=img["approved"],
        ssim=img["ssim"], diff_pct=img["diff_pct"], sizes=img["sizes"], bands=img["bands"], masked_pct=img["masked_pct"],
        regions_bad=sorted([g for g in img["regions"] if g["ssim"] < REGION_SSIM_MIN], key=lambda g: g["ssim"]),
        regions=img["regions"],
        missing=[{"text": t["t"], "where": [t["x"], t["y"]], "cell": where_cell(t, cell), "path": t["path"]} for t in td["missing"]],
        swapped=[{"expected": a["t"], "got": b["t"], "where_design": [a["x"], a["y"]], "where_app": [b["x"], b["y"]],
                  "cell": where_cell(a, cell)} for a, b in td["swapped"]],
        allowed_missing=[{"text": t["t"], "where": [t["x"], t["y"]]} for t in td["allowed_missing"]],
        regrouped=len(td["regrouped"]),
        extra=[{"text": t["t"], "where": [t["x"], t["y"]], "path": t["path"]} for t in td["extra"]],
        shifts=layout_shifts(td["pairs"]),
        style=sd, matched=len(td["pairs"]), ref_texts=len(ref["texts"]), app_texts=len(app["texts"]),
        console=[c for c in app.get("console", []) if c][:20],
    )
    for g in res["regions_bad"]:
        g["design_texts"] = [t["t"] for t in ref["texts"] if in_rect(t, (g["x"], g["y"], g["w"], g["h"]))][:6]
    reasons = []
    if img["ssim"] < SSIM_MIN:
        reasons.append(f"SSIM {img['ssim']:.4f} < {SSIM_MIN}")
    if res["missing"]:
        reasons.append(f"{len(res['missing'])} texto(s) do design faltando")
    if res["swapped"]:
        reasons.append(f"{len(res['swapped'])} texto(s) trocado(s)")
    unmasked_style = [d for d in res["style"] if not d.get("masked")]
    if FAIL_ON_STYLE and unmasked_style:
        reasons.append(f"{len(unmasked_style)} divergência(s) de estilo (modo estrito)")
    res["status"] = "REPROVADA" if reasons else "APROVADA"
    res["reasons"] = reasons
    return res


# ----------------------------------------------------------------- relatório
def _fmt_where(w):
    return f"({w[0]}, {w[1]})"


def divergences(r) -> list[str]:
    """Lista objetiva: o quê, onde, esperado × obtido."""
    out = []
    sz = r.get("sizes", {})
    if sz and sz.get("design") != sz.get("app"):
        out.append(f"Tamanho da página: esperado {sz['design'][0]}×{sz['design'][1]} × obtido {sz['app'][0]}×{sz['app'][1]}")
    ap = r.get("approved")
    if ap:
        out.append(f"Elemento(s) aprovado(s) como exceção no app em {ap['rects']} — comparado como “{ap['used']}” (SSIM por leitura: {ap['scores']})")
    for b in r.get("bands", []):
        out.append(f"Faixa de exceção y={b['band'][0]}–{b['band'][1]}: conteúdo abaixo deslocado {b['app_offset']:+d}px no app (realinhado)")
    for m in r.get("missing", [])[:MAX_LIST]:
        out.append(f"Texto faltando: “{m['text']}” — no design em {_fmt_where(m['where'])} [{m['cell']}]")
    for m in r.get("swapped", [])[:MAX_LIST]:
        out.append(f"Texto trocado em {_fmt_where(m['where_design'])} [{m['cell']}]: esperado “{m['expected']}” × obtido “{m['got']}” (app em {_fmt_where(m['where_app'])})")
    for g in r.get("regions_bad", [])[:MAX_LIST]:
        ctx = (" — contém: " + ", ".join(f"“{t[:40]}”" for t in g.get("design_texts", []))) if g.get("design_texts") else ""
        out.append(f"Região {g['cell']} (x {g['x']}–{g['x'] + g['w']}, y {g['y']}–{g['y'] + g['h']}): SSIM {g['ssim']:.3f}, {g['diff_pct']:.1f}% px diferentes{ctx}")
    for d in r.get("shifts", []):
        out.append(f"Posição de “{d['text'][:50]}”: design {_fmt_where(d['where_design'])} × app {_fmt_where(d['where_app'])} "
                   f"(Δx {d['dx']:+d}, Δy {d['dy']:+d}; muda {d['rel_dx']:+d}/{d['rel_dy']:+d} px em relação ao elemento acima)")
    for d in r.get("style", [])[:MAX_LIST]:
        m = " (área com exceção)" if d.get("masked") else ""
        out.append(f"Estilo de “{d['text'][:50]}” {_fmt_where(d['where_design'])}: {d['prop']} esperado {d['expected']} × obtido {d['got']}{m}")
    if len(r.get("style", [])) > MAX_LIST:
        out.append(f"… +{len(r['style']) - MAX_LIST} divergências de estilo (ver results.json)")
    for e in r.get("extra", [])[:MAX_LIST]:
        out.append(f"Texto extra no app (não está no design): “{e['text'][:80]}” em {_fmt_where(e['where'])}")
    for c in r.get("console", [])[:5]:
        out.append(f"Console do app: {c[:200]}")
    return out


def render_md(meta, results) -> str:
    L = ["# Relatório de fidelidade visual — Recuperafone", "",
         f"- Alvo: **{meta['target']}** ({meta['base_url']}){' · mutações: ' + meta['mutate'] if meta.get('mutate') else ''}",
         f"- Gerado em {meta['when']} ({meta['secs']} s)",
         f"- Critério: SSIM ≥ {SSIM_MIN} **e** nenhum texto do design faltando/trocado (exceções aprovadas do SPEC em `design-qa/exceptions.json`).",
         f"- Limiares: {', '.join(f'{k}={v}' for k, v in meta['thresholds'].items())}", "",
         "| Tela | Rota | Viewport/tema | Status | SSIM | px ≠ | Faltando | Trocados | Estilo | Extras |",
         "|---|---|---|---|---|---|---|---|---|---|"]
    for r in results:
        L.append(f"| [{r['name']}](#{r['name'].lower()}) | `{r['route']}` | {r['viewport']} {r['tema']} | **{r['status']}** | "
                 f"{r.get('ssim', 0):.4f} | {r.get('diff_pct', 0):.2f}% | {len(r.get('missing', []))} | {len(r.get('swapped', []))} | "
                 f"{len(r.get('style', []))} | {len(r.get('extra', []))} |")
    n_ok = sum(r["status"] == "APROVADA" for r in results)
    L += ["", f"**{n_ok}/{len(results)} telas aprovadas.**", ""]
    for r in results:
        L += [f"## {r['name']}", "",
              f"`{r['route']}` · {r['viewport']} · {r['tema']} · login={r['login'] or '—'} · status **{r['status']}**"
              + (f" — {'; '.join(r.get('reasons', []))}" if r.get("reasons") else ""), ""]
        if r.get("error"):
            L += [f"Erro: `{r['error']}`", ""]
            continue
        if r.get("exceptions", {}).get("note"):
            L += [f"Exceção aprovada: {r['exceptions']['note']}", ""]
        L += [f"SSIM {r['ssim']:.4f} · {r['diff_pct']:.2f}% px diferentes · textos casados {r['matched']}/{r['ref_texts']}"
              f" (+{r['regrouped']} reagrupados) · área mascarada {r['masked_pct']:.1f}%", "",
              "| design | app | diff |", "|---|---|---|",
              f"| ![](img/{r['name']}-design.png) | ![](img/{r['name']}-app.png) | ![](img/{r['name']}-diff.png) |", ""]
        dv = divergences(r)
        L += [f"- {x}" for x in dv] if dv else ["- Nenhuma divergência."]
        if r.get("allowed_missing"):
            L += ["", "Textos ausentes permitidos pela exceção: " + ", ".join(f"“{t['text'][:40]}”" for t in r["allowed_missing"])]
        L.append("")
    return "\n".join(L)


def render_html(meta, results) -> str:
    e = html.escape
    rows = []
    for r in results:
        cls = {"APROVADA": "ok", "REPROVADA": "bad"}.get(r["status"], "err")
        rows.append(f"<tr class='{cls}'><td><a href='#{e(r['name'])}'>{e(r['name'])}</a></td><td><code>{e(r['route'])}</code></td>"
                    f"<td>{e(r['viewport'])} {e(r['tema'])}</td><td class='st'>{e(r['status'])}</td>"
                    f"<td>{r.get('ssim', 0):.4f}</td><td>{r.get('diff_pct', 0):.2f}%</td><td>{len(r.get('missing', []))}</td>"
                    f"<td>{len(r.get('swapped', []))}</td><td>{len(r.get('style', []))}</td><td>{len(r.get('extra', []))}</td></tr>")
    cards = []
    for r in results:
        cls = {"APROVADA": "ok", "REPROVADA": "bad"}.get(r["status"], "err")
        head = (f"<h2 id='{e(r['name'])}'><span class='badge {cls}'>{e(r['status'])}</span> {e(r['name'])} "
                f"<small><code>{e(r['route'])}</code> · {e(r['viewport'])} · {e(r['tema'])} · login={e(str(r['login'] or '—'))}</small></h2>")
        if r.get("error"):
            cards.append(f"<section>{head}<p class='errtxt'>{e(r['error'])}</p><p>URL: <code>{e(r.get('url', ''))}</code></p></section>")
            continue
        reasons = f"<p class='reasons'>{e('; '.join(r['reasons']))}</p>" if r.get("reasons") else ""
        note = f"<p class='note'>Exceção aprovada: {e(r['exceptions']['note'])}</p>" if r.get("exceptions", {}).get("note") else ""
        metrics = (f"<p class='metrics'>SSIM <b>{r['ssim']:.4f}</b> (mín. {SSIM_MIN}) · <b>{r['diff_pct']:.2f}%</b> px diferentes (tol. {PIXEL_TOL}) · "
                   f"textos casados {r['matched']}/{r['ref_texts']} (+{r['regrouped']} reagrupados) · app tem {r['app_texts']} textos · "
                   f"área mascarada {r['masked_pct']:.1f}% · URL <code>{e(r['url'])}</code></p>")
        imgs = ("<div class='trio'>" + "".join(
            f"<figure><figcaption>{lab}</figcaption><a href='img/{e(r['name'])}-{k}.png' target='_blank'><img src='img/{e(r['name'])}-{k}.png'></a></figure>"
            for k, lab in (("design", "design"), ("app", "app"), ("diff", "diff (vermelho = diferença; amarelo = região SSIM baixo; azul = exceção)"))) + "</div>")
        dv = divergences(r)
        lst = "<ul class='div'>" + "".join(f"<li>{e(x)}</li>" for x in dv) + "</ul>" if dv else "<p class='okt'>Nenhuma divergência.</p>"
        allowed = ("<p class='note'>Textos ausentes permitidos pela exceção: " + e(", ".join(t["text"][:40] for t in r["allowed_missing"])) + "</p>") if r.get("allowed_missing") else ""
        cards.append(f"<section>{head}{reasons}{note}{metrics}{imgs}{lst}{allowed}</section>")
    n_ok = sum(r["status"] == "APROVADA" for r in results)
    th = " · ".join(f"{k}={v}" for k, v in meta["thresholds"].items())
    return f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Fidelidade visual — Recuperafone</title>
<style>
body{{font:14px/1.45 system-ui,sans-serif;margin:24px;background:#f4f5f4;color:#111}}
h1{{margin:0 0 4px}} h2{{font-size:18px;margin:0 0 6px}} h2 small{{font-weight:400;color:#555;font-size:12px}}
table{{border-collapse:collapse;background:#fff}} td,th{{padding:5px 9px;border-bottom:1px solid #ddd;text-align:left;white-space:nowrap}}
tr.ok .st{{color:#0a7a3e;font-weight:700}} tr.bad .st{{color:#b42318;font-weight:700}} tr.err .st{{color:#8a5300;font-weight:700}}
section{{background:#fff;border-radius:10px;padding:16px;margin:18px 0;box-shadow:0 1px 3px #0002}}
.badge{{font-size:12px;padding:2px 8px;border-radius:99px;color:#fff;vertical-align:middle}} .badge.ok{{background:#0a7a3e}} .badge.bad{{background:#b42318}} .badge.err{{background:#8a5300}}
.trio{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;align-items:start}} figure{{margin:0}} figcaption{{font-size:12px;color:#555;margin-bottom:4px}}
.trio img{{width:100%;border:1px solid #ccc;display:block}} .reasons{{color:#b42318;font-weight:600}} .note{{color:#1f5faf}} .metrics{{color:#333}}
ul.div li{{margin:2px 0}} .errtxt{{color:#8a5300;font-family:monospace}} .okt{{color:#0a7a3e}} code{{font-size:12px}}
</style></head><body>
<h1>Fidelidade visual — design × {e(meta['target'])}</h1>
<p>Alvo: <code>{e(str(meta['base_url']))}</code>{(' · mutações: <code>' + e(meta['mutate']) + '</code>') if meta.get('mutate') else ''} · {e(meta['when'])} · {meta['secs']} s</p>
<p>Critério por tela: SSIM ≥ {SSIM_MIN} e nenhum texto do design faltando/trocado (exceções aprovadas do SPEC em <code>design-qa/exceptions.json</code>). Limiares: {e(th)}</p>
<p><b>{n_ok}/{len(results)} telas aprovadas.</b></p>
<table><tr><th>Tela</th><th>Rota</th><th>Viewport/tema</th><th>Status</th><th>SSIM</th><th>px ≠</th><th>Faltando</th><th>Trocados</th><th>Estilo</th><th>Extras</th></tr>
{''.join(rows)}</table>
{''.join(cards)}
</body></html>"""


def main(argv=None):
    global SSIM_MIN, FAIL_ON_STYLE
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base-url", default=os.environ.get("BASE_URL", "http://localhost:8090"))
    ap.add_argument("--target", choices=["app", "design"], default="app",
                    help="app (padrão) ou design (autoteste: compara o design renderizado com as referências)")
    ap.add_argument("--mutate", help="JSON {arquivo.dc.html|'*': [[antigo, novo], ...]} aplicado ao design (só --target design)")
    ap.add_argument("--screens", help="telas separadas por vírgula (padrão: todas do SPEC)")
    ap.add_argument("--refs", default=str(REF_DIR))
    ap.add_argument("--out", default=str(REPORT_DIR))
    ap.add_argument("--ssim-min", type=float, help=f"sobrescreve SSIM_MIN ({SSIM_MIN})")
    ap.add_argument("--strict-style", action="store_true", help="divergências de estilo também reprovam a tela")
    ap.add_argument("--no-clean", dest="clean", action="store_false", help="não apaga o diretório de saída antes")
    args = ap.parse_args(argv)
    if args.ssim_min is not None:
        SSIM_MIN = args.ssim_min
    if args.strict_style:
        FAIL_ON_STYLE = True
    if args.mutate and args.target != "design":
        ap.error("--mutate só vale com --target design")
    return run(args)


if __name__ == "__main__":
    sys.exit(main())
