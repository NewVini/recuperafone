import { spawn, spawnSync, execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const globalRoot = execSync('npm root -g').toString().trim();
export const { chromium } = await import(pathToFileURL(join(globalRoot, 'playwright/index.mjs')).href);
let nextPort = 8300 + Math.floor(Math.random() * 500);

/** Sobe o app real (NODE_ENV=test, FIXED_NOW, seed em memória, FakeEvolutionApiServer embutido). */
export async function startServer(extraEnv = {}) {
  const port = nextPort++;
  // no Windows o tsx é um .cmd: precisa de shell (e o encerramento derruba a árvore de processos)
  const win = process.platform === 'win32';
  const proc = spawn('tsx', ['backend/src/main.ts'], { shell: win, cwd: root, env: { ...process.env, NODE_ENV: 'test', FIXED_NOW: '2026-11-20T14:05:00-03:00', PORT: String(port), DB_PATH: ':memory:', SEED: '1', LOG_SILENT: '1', PUBLIC_URL: `http://127.0.0.1:${port}`, ...extraEnv }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; proc.stderr.on('data', (d) => (err += d));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) { try { const r = await fetch(base + '/'); if (r.ok) break; } catch { /* ainda subindo */ } await new Promise((r) => setTimeout(r, 200)); if (i === 99) throw new Error('servidor não subiu: ' + err); }
  return { base, stop: () => new Promise((r) => { proc.once('exit', r); if (win) spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F']); else proc.kill('SIGTERM'); }) };
}
const CHROME = process.env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
export async function browser() { return chromium.launch({ executablePath: CHROME, args: ['--disable-gpu'] }); }
export const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true };
export const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
export async function login(page, base, email, password) {
  await page.goto(`${base}/#/login`);
  await page.getByLabel('E-mail').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
