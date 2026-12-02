// node extension/build.mjs — monta a extensão "Recuperafone Conector" em extension/dist (para "Carregar sem compactação")
// e o .zip em frontend/dist/recuperafone-conector.zip (baixado pelo painel).
// Endereços do painel que a extensão conhece: RF_APP_ORIGINS="https://app.recuperafone.com.br,http://localhost:*" (padrão: localhost).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const root = join(here, '..');
const VERSION = '1.0.0';
const origins = (process.env.RF_APP_ORIGINS ?? 'http://localhost:*,http://127.0.0.1:*').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean).map((o) => `${o}/*`);

const manifest = {
  manifest_version: 3,
  name: 'Recuperafone Conector',
  version: VERSION,
  description: 'Conecta o WhatsApp Web da loja ao Recuperafone: a IA atende pelo seu navegador, com a internet da sua loja.',
  minimum_chrome_version: '111',
  permissions: ['storage', 'tabs'],
  host_permissions: ['https://web.whatsapp.com/*', 'https://*.whatsapp.net/*', ...origins],
  background: { service_worker: 'background.js' },
  content_scripts: [
    { matches: ['https://web.whatsapp.com/*'], js: ['vendor/wppconnect-wa.js', 'wa-page.js'], world: 'MAIN', run_at: 'document_idle' },
    { matches: ['https://web.whatsapp.com/*'], js: ['wa-content.js'], run_at: 'document_idle' },
    { matches: origins, js: ['app-content.js'], run_at: 'document_idle' },
  ],
  action: { default_popup: 'popup.html', default_title: 'Recuperafone Conector', default_icon: { 16: 'icons/icon16.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' } },
  icons: { 16: 'icons/icon16.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' },
};

mkdirSync(join(out, 'vendor'), { recursive: true });
mkdirSync(join(out, 'icons'), { recursive: true });
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
for (const f of ['background.js', 'wa-content.js', 'wa-page.js', 'app-content.js', 'popup.html', 'popup.css', 'popup.js']) copyFileSync(join(here, f), join(out, f));
for (const f of ['wppconnect-wa.js', 'LICENSE-wa-js']) copyFileSync(join(here, 'vendor', f), join(out, 'vendor', f));
// ícone: o da marca (o Chrome redimensiona)
const icon = [join(root, 'frontend/src/favicon.png'), join(here, 'icons/icon.png')].find((p) => existsSync(p));
if (!icon) throw new Error('ícone não encontrado (frontend/src/favicon.png)');
for (const s of [16, 48, 128]) copyFileSync(icon, join(out, 'icons', `icon${s}.png`));

// ---------- .zip (deflate) sem dependências ----------
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const files = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(p); } };
walk(out);
const parts = []; const central = []; let offset = 0;
for (const p of files.sort()) {
  const name = Buffer.from(relative(out, p).replace(/\\/g, '/'));
  const data = readFileSync(p); const comp = deflateRawSync(data, { level: 9 }); const crc = crc32(data);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
  parts.push(local, name, comp);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
  cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(offset, 42);
  central.push(cen, name);
  offset += 30 + name.length + comp.length;
}
const cdSize = central.reduce((a, b) => a + b.length, 0);
const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(offset, 16);
mkdirSync(join(root, 'frontend/dist'), { recursive: true });
const zipPath = join(root, 'frontend/dist/recuperafone-conector.zip');
writeFileSync(zipPath, Buffer.concat([...parts, ...central, end]));
console.log(`extensão ${VERSION} pronta: extension/dist e frontend/dist/recuperafone-conector.zip (${files.length} arquivos; painel: ${origins.join(', ')})`);
