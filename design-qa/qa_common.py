"""Infra compartilhada do harness de fidelidade visual (design × app).

- SCREENS: a tabela "Mapa design → rota" do SPEC.md (seção 7), expandida tela a tela.
- DesignServer: servidor HTTP local que serve design/*.dc.html com /support.js -> dc-shim.js
  (opcionalmente aplicando mutações de texto, usado no autoteste do harness).
- Captura (screenshot + texto visível + estilos computados) idêntica para design e app.
"""
from __future__ import annotations

import json
import os
import threading
import time
from dataclasses import dataclass, field
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DESIGN_DIR = ROOT / "design"
SHIM = HERE / "dc-shim.js"
REF_DIR = HERE / "ref"
REPORT_DIR = HERE / "report"
CHROME = "/usr/bin/google-chrome"


@dataclass
class Screen:
    name: str            # nome do design (arquivo design/<name>.dc.html)
    route: str           # rota hash do app, ex. "/#/login"
    width: int
    height: int
    tema: str            # escuro | claro
    login: str | None    # owner | admin | None (telas públicas)

    @property
    def design_file(self) -> str:
        return f"{self.name}.dc.html"


def _s(name, route, vp, tema, login="owner"):
    w, h = vp
    if login == "owner" and route.startswith("/#/admin"):
        login = "admin"
    return Screen(name, route, w, h, tema, login)


M = (390, 844)
# Tabela do SPEC.md §7 "Mapa design → rota". Login/Cadastro são públicas (sem qa_login),
# senão o app redirecionaria o usuário logado para fora da tela.
SCREENS: list[Screen] = [
    _s("Login", "/#/login", M, "escuro", None),
    _s("Cadastro", "/#/cadastro", M, "escuro", None),
    _s("OnbPlano", "/#/onboarding/plano", M, "escuro", "onboarding"),
    _s("OnbChip", "/#/onboarding/chip", M, "escuro", "onboarding"),
    _s("OnbIA", "/#/onboarding/ia", M, "escuro", "onboarding"),
    _s("OnbEstoque", "/#/onboarding/estoque", M, "escuro", "onboarding"),
    _s("OnbPronto", "/#/onboarding/pronto", M, "escuro"),
    _s("Main", "/#/painel", M, "escuro"),
    _s("Conversas", "/#/conversas", M, "escuro"),
    _s("Chat", "/#/conversas/c_carla", M, "escuro"),
    _s("Cliente", "/#/clientes/cus_carla", M, "escuro"),
    _s("Clientes", "/#/clientes", M, "escuro"),
    _s("Filas", "/#/filas", M, "escuro"),
    _s("Config", "/#/config", (390, 1300), "claro"),
    _s("Estoque", "/#/estoque", M, "claro"),
    _s("Assinatura", "/#/assinatura", (390, 1100), "claro"),
    _s("Perfil", "/#/perfil", M, "claro"),
    _s("Web-Login", "/#/login", (1440, 900), "escuro", None),
    _s("Web-Cadastro", "/#/cadastro", (1440, 900), "claro", None),
    _s("Web-Onboarding", "/#/onboarding/plano", (1440, 900), "escuro", "onboarding"),
    _s("Web-Painel", "/#/painel", (1440, 1100), "escuro"),
    _s("Web-Conversas", "/#/conversas/c_carla", (1440, 900), "claro"),
    _s("Web-Clientes", "/#/clientes", (1440, 1000), "escuro"),
    _s("Web-Cliente", "/#/clientes/cus_carla", (1440, 1000), "escuro"),
    _s("Web-Estoque", "/#/estoque", (1440, 1000), "claro"),
    _s("Web-Filas", "/#/filas", (1440, 1000), "escuro"),
    _s("Web-Config", "/#/config", (1440, 1000), "claro"),
    _s("Web-Assinatura", "/#/assinatura", (1440, 1000), "escuro"),
    _s("Web-Perfil", "/#/perfil", (1440, 1000), "claro"),
    _s("Admin", "/#/admin", (1440, 1150), "escuro", "admin"),
    _s("Admin-Loja", "/#/admin/lojas/t_aurora", (1440, 1100), "escuro", "admin"),
    _s("Admin-Chips", "/#/admin/chips", (1440, 1000), "escuro", "admin"),
    _s("Admin-Faturas", "/#/admin/faturas", (1440, 1000), "escuro", "admin"),
]
SCREEN_BY_NAME = {s.name: s for s in SCREENS}
# Fluxo.dc.html é só referência (fluxograma), fora da comparação; mas o shim é testado nele.
ALL_DESIGN_FILES = sorted(p.name for p in DESIGN_DIR.glob("*.dc.html"))


def select_screens(names: str | None) -> list[Screen]:
    if not names:
        return list(SCREENS)
    wanted = [n.strip() for n in names.split(",") if n.strip()]
    unknown = [n for n in wanted if n not in SCREEN_BY_NAME]
    if unknown:
        raise SystemExit(f"telas desconhecidas: {unknown}. Válidas: {list(SCREEN_BY_NAME)}")
    return [SCREEN_BY_NAME[n] for n in wanted]


# ----------------------------------------------------------------- servidor do design
class _Handler(SimpleHTTPRequestHandler):
    mutations: dict = {}

    def log_message(self, *a):  # silencioso
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        name = path.lstrip("/")
        if name == "support.js":
            return self._send(SHIM.read_bytes(), "application/javascript")
        if name.endswith(".dc.html") and (DESIGN_DIR / name).is_file():
            text = (DESIGN_DIR / name).read_text(encoding="utf-8")
            for old, new in self.mutations.get(name, []) + self.mutations.get("*", []):
                text = text.replace(old, new)
            return self._send(text.encode("utf-8"), "text/html; charset=utf-8")
        return super().do_GET()

    def _send(self, body: bytes, ctype: str):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class DesignServer:
    """Serve design/ em 127.0.0.1:<porta livre>. mutations: {arquivo|'*': [(old,new),...]}"""

    def __init__(self, mutations: dict | None = None):
        handler = type("H", (_Handler,), {"mutations": mutations or {}})
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), partial(handler, directory=str(DESIGN_DIR)))
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *a):
        self.httpd.shutdown()
        self.httpd.server_close()

    def url(self, screen_file: str, tema: str | None = None) -> str:
        q = f"?tema={tema}" if tema else ""
        return f"http://127.0.0.1:{self.port}/{screen_file}{q}"


# ----------------------------------------------------------------- captura
# Mesma neutralização dos dois lados: sem animações/transições, sem cursor piscando.
STABILIZE_CSS = """*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
html{scroll-behavior:auto!important}"""

BLOCK_HOSTS = ("fonts.googleapis.com", "fonts.gstatic.com")

EXTRACT_JS = (HERE / "extract.js").read_text(encoding="utf-8")


def launch(pw):
    return pw.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--font-render-hinting=none", "--disable-lcd-text", "--force-color-profile=srgb",
                                    "--hide-scrollbars"])


def new_context(browser, screen: Screen):
    ctx = browser.new_context(viewport={"width": screen.width, "height": screen.height},
                              device_scale_factor=1, locale="pt-BR", timezone_id="America/Fortaleza",
                              color_scheme="dark" if screen.tema == "escuro" else "light",
                              reduced_motion="reduce")

    def _route(route):
        url = route.request.url
        if any(h in url for h in BLOCK_HOSTS):
            return route.abort()
        return route.continue_()

    ctx.route("**/*", _route)
    return ctx


def wait_network_idle(page, idle_ms=500, timeout_ms=20000, ignore=("/events", "text/event-stream")):
    """networkidle que ignora conexões longas (SSE /events, EventSource, websockets)."""
    inflight: set = set()

    def ignored(req):
        if req.resource_type in ("eventsource", "websocket"):
            return True
        return any(s in req.url for s in ignore if s.startswith("/"))

    def on_req(req):
        if not ignored(req):
            inflight.add(req)

    def on_done(req):
        inflight.discard(req)

    page.on("request", on_req)
    page.on("requestfinished", on_done)
    page.on("requestfailed", on_done)
    return inflight, idle_ms, timeout_ms, (on_req, on_done)


def settle(page, tracker, extra_wait_ms=250):
    inflight, idle_ms, timeout_ms, (on_req, on_done) = tracker
    t0 = time.time()
    quiet_since = None
    while (time.time() - t0) * 1000 < timeout_ms:
        if not inflight:
            quiet_since = quiet_since or time.time()
            if (time.time() - quiet_since) * 1000 >= idle_ms:
                break
        else:
            quiet_since = None
        page.wait_for_timeout(50)
    page.remove_listener("request", on_req)
    page.remove_listener("requestfinished", on_done)
    page.remove_listener("requestfailed", on_done)
    try:
        page.evaluate("() => document.fonts && document.fonts.ready.then(() => true)")
    except Exception:
        pass
    page.wait_for_timeout(extra_wait_ms)


def capture(page, url: str, png_path: Path, *, design: bool) -> dict:
    """Abre url, espera estabilizar, salva PNG (full page) e retorna {texts, styles, size, errors}."""
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" and "fonts.g" not in m.text and "ERR_FAILED" not in m.text else None)
    tracker = wait_network_idle(page)
    page.goto(url, wait_until="load", timeout=30000)
    # CSSOM construído em vez de <style>: não é bloqueado pela CSP do app (style-src 'self') e não
    # exige desligar a CSP (bypass_csp mascararia bugs reais de CSP do app).
    page.evaluate("""(css) => { const s = new CSSStyleSheet(); s.replaceSync(css);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; }""", STABILIZE_CSS)
    if design:
        page.wait_for_function("() => window.__dcReady === true", timeout=15000)
    settle(page, tracker)
    page.evaluate("() => { const a = document.activeElement; if (a && a.blur) a.blur(); window.scrollTo(0, 0); }")
    page.mouse.move(0, 0)
    png_path.parent.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(png_path), full_page=True, animations="disabled", caret="hide")
    data = page.evaluate(EXTRACT_JS)
    if design:
        # o navegador parseia o template cru antes do shim substituí-lo: ignora erros de atributo com {{hole}}
        errors[:] = [e for e in errors if "{{" not in e]
        data["shim"] = page.evaluate("() => ({errors: window.__dcErrors || [], warnings: window.__dcWarnings || []})")
    data["console"] = errors
    data["url"] = url
    return data


def save_json(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))
