// node desktop/build.mjs — monta o Recuperafone para Windows (só no Windows; usa o compilador C# que já vem nele).
// Saída: desktop/dist/Recuperafone-Instalador.exe + versao.json (e cópia em frontend/dist/downloads, servida no site).
// O SDK do WebView2 (Microsoft, nuget.org) e o Node.js (nodejs.org) têm versão e SHA-256 fixados e ficam em desktop/.cache.
// O motor do WhatsApp (desktop/engine, GPL-3.0) vai junto com o código-fonte dele.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { bundle, deps } from './engine/bundle.mjs';

export const VERSION = '2.2.0';
const NODE = { version: '24.19.0', sha256: '3602f2bb1a10f2cbab4c36886218a33c1ab3db87290e73b033c46c77147d0237' };
const WV2 = { version: '1.0.3240.44', sha256: '8a8841b6d78c40010d7340287fd55e1355c717568aca7abcc3a14a86280babf7' };

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cache = join(here, '.cache');
const dist = join(here, 'dist');
const obj = join(here, '.cache', 'obj');
const app = join(obj, 'app');
const WIN = process.env.WINDIR ?? 'C:\\Windows';
const CSC = join(WIN, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
if (process.platform !== 'win32' || !existsSync(CSC)) throw new Error('o programa do Windows só compila no Windows (csc.exe do .NET Framework 4)');
const sha = (b) => createHash('sha256').update(b).digest('hex');

// ---------- SDK do WebView2 ----------
const sdk = join(cache, `webview2-${WV2.version}`);
if (!existsSync(join(sdk, 'lib/net462/Microsoft.Web.WebView2.Core.dll'))) {
  const r = await fetch(`https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${WV2.version}/microsoft.web.webview2.${WV2.version}.nupkg`);
  if (!r.ok) throw new Error(`nuget.org respondeu ${r.status}`);
  const pkg = Buffer.from(await r.arrayBuffer());
  if (sha(pkg) !== WV2.sha256) throw new Error('SDK do WebView2 com SHA-256 inesperado');
  mkdirSync(sdk, { recursive: true });
  const zip = join(sdk, 'pkg.zip');
  writeFileSync(zip, pkg);
  execFileSync(join(WIN, 'System32/tar.exe'), ['-xf', 'pkg.zip'], { cwd: sdk });
  rmSync(zip);
}

// ---------- Node.js oficial (o executável já vem assinado pela OpenJS Foundation) ----------
const nodeExe = join(cache, `node-${NODE.version}.exe`);
if (!existsSync(nodeExe) || sha(readFileSync(nodeExe)) !== NODE.sha256) {
  const r = await fetch(`https://nodejs.org/dist/v${NODE.version}/win-x64/node.exe`);
  if (!r.ok) throw new Error(`nodejs.org respondeu ${r.status}`);
  const exe = Buffer.from(await r.arrayBuffer());
  if (sha(exe) !== NODE.sha256) throw new Error('Node.js com SHA-256 inesperado');
  mkdirSync(cache, { recursive: true });
  writeFileSync(nodeExe, exe);
}
const motor = await bundle();

// ---------- pacote do programa ----------
rmSync(obj, { recursive: true, force: true });
mkdirSync(app, { recursive: true });
mkdirSync(dist, { recursive: true });
const put = (from, to) => { const t = join(app, to); mkdirSync(dirname(t), { recursive: true }); copyFileSync(from, t); };
for (const f of ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll']) put(join(sdk, 'lib/net462', f), f);
for (const a of ['win-x64', 'win-arm64']) put(join(sdk, 'runtimes', a, 'native/WebView2Loader.dll'), `runtimes/${a}/native/WebView2Loader.dll`);
for (const f of ['inicio.html', 'inicio.css', 'inicio.js', 'panel-shim.js']) put(join(here, 'web', f), `web/${f}`);
put(join(root, 'frontend/src/fonts/manrope-latin.woff2'), 'web/manrope-latin.woff2');
put(nodeExe, 'motor/recuperafone-motor.exe');
put(motor.outfile, 'motor/motor.mjs');
for (const f of readdirSync(join(here, 'engine/src'))) put(join(here, 'engine/src', f), `motor/fonte/src/${f}`);
for (const f of ['package.json', 'package-lock.json', 'bundle.mjs', 'pairfix.mjs', 'LICENSE', 'LEIA-ME.txt']) put(join(here, 'engine', f), `motor/fonte/${f}`);
writeFileSync(join(app, 'licencas-motor.tmp'), licenses(motor.packages));
put(join(app, 'licencas-motor.tmp'), 'licencas/motor.txt'); rmSync(join(app, 'licencas-motor.tmp'));
put(join(sdk, 'LICENSE.txt'), 'licencas/webview2.txt');
put(join(here, 'src/app.config'), 'Recuperafone.exe.config');

// ---------- compilação ----------
writeFileSync(join(obj, 'BuildInfo.cs'), `namespace Recuperafone { internal static class BuildInfo { public const string Version = "${VERSION}"; } }\n`);
const cs = (dir) => readdirSync(join(here, 'src', dir)).filter((f) => f.endsWith('.cs')).map((f) => join(here, 'src', dir, f));
function csc(out, sources, refs, resources) {
  const args = ['/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/warn:4', '/codepage:65001', '/utf8output', `/out:${out}`,
    `/win32icon:${join(here, 'assets/recuperafone.ico')}`, `/win32manifest:${join(here, 'src/app.manifest')}`,
    ...['System.dll', 'System.Core.dll', 'System.Drawing.dll', 'System.Windows.Forms.dll', ...refs].map((r) => `/r:${r}`),
    ...resources.map(([f, n]) => `/resource:${f},${n}`), join(obj, 'BuildInfo.cs'), ...sources];
  const o = execFileSync(CSC, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (o.trim()) console.log(o.trim());
}
const logo = join(here, 'assets/logo.png');
try {
  csc(join(app, 'Recuperafone.exe'), [...cs('shared'), ...cs('app')], ['System.Net.Http.dll', 'System.Security.dll', 'System.Web.Extensions.dll', join(app, 'Microsoft.Web.WebView2.Core.dll'), join(app, 'Microsoft.Web.WebView2.WinForms.dll')], [[logo, 'logo.png']]);
  writeFileSync(join(obj, 'programa.zip'), zipDir(app));
  csc(join(dist, 'Recuperafone-Instalador.exe'), [...cs('shared'), ...cs('setup')], ['System.IO.Compression.dll'], [[logo, 'logo.png'], [join(obj, 'programa.zip'), 'programa.zip']]);
} catch (e) { console.error(e.stdout || e.message); process.exit(1); }

// ---------- saída ----------
const exe = readFileSync(join(dist, 'Recuperafone-Instalador.exe'));
const info = { versao: VERSION, arquivo: '/downloads/Recuperafone-Instalador.exe', bytes: exe.length, sha256: sha(exe) };
writeFileSync(join(dist, 'versao.json'), JSON.stringify(info, null, 2) + '\n');
const pub = join(root, 'frontend/dist/downloads');
mkdirSync(pub, { recursive: true });
for (const f of ['Recuperafone-Instalador.exe', 'versao.json']) copyFileSync(join(dist, f), join(pub, f));
console.log(`programa ${VERSION}: ${(exe.length / 1048576).toFixed(2)} MB  sha256 ${info.sha256}`);

/** Licenças das bibliotecas que vão dentro do motor (o texto de cada pacote; sem texto, o que o package.json declara). */
function licenses(packages) {
  const out = [];
  for (const p of packages) {
    const dir = join(deps, 'node_modules', p);
    const j = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
    out.push(`==== ${p} ${j.version} (${j.license ?? 'ver texto'})

${file ? readFileSync(join(dir, file), 'utf8').trim() : (j.homepage ?? '')}
`);
  }
  return out.join('\n');
}

// ---------- .zip (deflate) sem dependências ----------
function zipDir(dir) {
  const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const files = []; const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(p); } };
  walk(dir);
  const parts = [], central = []; let offset = 0;
  for (const p of files.sort()) {
    const name = Buffer.from(relative(dir, p).replace(/\\/g, '/')), data = readFileSync(p), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt16LE(8, 8); l.writeUInt16LE(0x21, 12);
    l.writeUInt32LE(crc, 14); l.writeUInt32LE(comp.length, 18); l.writeUInt32LE(data.length, 22); l.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10); c.writeUInt16LE(0x21, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    parts.push(l, name, comp); central.push(c, name); offset += 30 + name.length + comp.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
}
