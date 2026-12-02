#!/usr/bin/env python3
"""Compara design (render local) × app (rota real) em Chrome headless e gera diffs.
Uso: python3 design-qa/local_compare.py [base_url] [filtro]"""
import sys, os, json, asyncio
import numpy as np
from PIL import Image, ImageChops
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8090'
FILT = sys.argv[2] if len(sys.argv) > 2 else ''
MAP = [
 ('Login','/#/login',390,844,'escuro',None),('Cadastro','/#/cadastro',390,844,'escuro',None),
 ('OnbPlano','/#/onboarding/plano',390,844,'escuro','owner'),('OnbChip','/#/onboarding/chip',390,844,'escuro','owner'),('OnbIA','/#/onboarding/ia',390,844,'escuro','owner'),('OnbEstoque','/#/onboarding/estoque',390,844,'escuro','owner'),('OnbPronto','/#/onboarding/pronto',390,844,'escuro','owner'),
 ('Main','/#/painel',390,844,'escuro','owner'),('Conversas','/#/conversas',390,844,'escuro','owner'),('Chat','/#/conversas/c_carla',390,844,'escuro','owner'),
 ('Cliente','/#/clientes/cus_carla',390,844,'escuro','owner'),('Clientes','/#/clientes',390,844,'escuro','owner'),('Filas','/#/filas',390,844,'escuro','owner'),
 ('Config','/#/config',390,1300,'claro','owner'),('Estoque','/#/estoque',390,844,'claro','owner'),('Assinatura','/#/assinatura',390,1100,'claro','owner'),('Perfil','/#/perfil',390,844,'claro','owner'),
 ('Web-Login','/#/login',1440,900,'escuro',None),('Web-Cadastro','/#/cadastro',1440,900,'claro',None),('Web-Onboarding','/#/onboarding/plano',1440,900,'escuro','owner'),
 ('Web-Painel','/#/painel',1440,1100,'escuro','owner'),('Web-Conversas','/#/conversas/c_carla',1440,900,'claro','owner'),
 ('Web-Clientes','/#/clientes',1440,1000,'escuro','owner'),('Web-Cliente','/#/clientes/cus_carla',1440,1000,'escuro','owner'),
 ('Web-Estoque','/#/estoque',1440,1000,'claro','owner'),('Web-Filas','/#/filas',1440,1000,'escuro','owner'),('Web-Config','/#/config',1440,1000,'claro','owner'),
 ('Web-Assinatura','/#/assinatura',1440,1000,'escuro','owner'),('Web-Perfil','/#/perfil',1440,1000,'claro','owner'),
 ('Admin','/#/admin',1440,1150,'escuro','admin'),('Admin-Loja','/#/admin/lojas/t_aurora',1440,1100,'escuro','admin'),('Admin-Chips','/#/admin/chips',1440,1000,'escuro','admin'),('Admin-Faturas','/#/admin/faturas',1440,1000,'escuro','admin'),
]
async def main():
    out = os.path.join(HERE, 'out', 'shots'); os.makedirs(out, exist_ok=True)
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-gpu','--font-render-hinting=none'])
        for name, route, w, h, tema, login in MAP:
            if FILT and FILT not in name: continue
            for kind in ('design', 'app'):
                ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, bypass_csp=True)
                pg = await ctx.new_page()
                if kind == 'design':
                    await pg.goto(f"file://{HERE}/out/design.html?screen={name}&tema={tema}")
                else:
                    path, frag = route.split('#', 1)
                    q = f"?tema={tema}" + (f"&qa_login={login}" if login else '')
                    await pg.goto(f"{BASE}/{q}#{frag}")
                    await pg.wait_for_load_state('networkidle')
                await pg.wait_for_timeout(700)
                await pg.add_style_tag(content='*{animation:none!important;transition:none!important;caret-color:transparent!important}')
                await pg.screenshot(path=f"{out}/{name}.{kind}.png", full_page=True)
                await ctx.close()
            a = Image.open(f"{out}/{name}.design.png").convert('RGB'); c = Image.open(f"{out}/{name}.app.png").convert('RGB')
            W, H = max(a.width, c.width), max(a.height, c.height)
            A = Image.new('RGB', (W, H)); A.paste(a); C = Image.new('RGB', (W, H)); C.paste(c)
            d = np.abs(np.asarray(A, dtype=np.int16) - np.asarray(C, dtype=np.int16)).sum(axis=2)
            pct = float((d > 40).mean() * 100)
            res[name] = {'diff_pct': round(pct, 2), 'design': [a.width, a.height], 'app': [c.width, c.height]}
            side = Image.new('RGB', (W * 3, H)); side.paste(A, (0, 0)); side.paste(C, (W, 0))
            mask = Image.fromarray(((d > 40) * 255).astype('uint8')).convert('RGB'); side.paste(mask, (W * 2, 0))
            side.save(f"{out}/{name}.side.png")
            print(f"{name:16s} diff={pct:6.2f}%  design={a.size} app={c.size}", flush=True)
        await b.close()
    json.dump(res, open(os.path.join(HERE, 'out', 'report.json'), 'w'), indent=1)
asyncio.run(main())
