// Bundle do SPA com esbuild (sem dependências instaladas: React vem do diretório global do npm).
import { execSync } from 'node:child_process';
import { mkdirSync, copyFileSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const globalRoot = execSync('npm root -g').toString().trim();
const esbuildPath = existsSync('/opt/npm-tools/node_modules/esbuild') ? '/opt/npm-tools/node_modules/esbuild/lib/main.js' : join(globalRoot, 'esbuild/lib/main.js');
const esbuild = await import(pathToFileURL(esbuildPath).href);
const out = join(here, 'dist');
mkdirSync(out, { recursive: true });
const watch = process.argv.includes('--watch');
/** APP_VERSION de backend/src/domain/release.ts — a única fonte da versão. */
function versaoDoApp() {
  const src = readFileSync(join(here, '../backend/src/domain/release.ts'), 'utf8');
  const m = /export const APP_VERSION = '([^']+)'/.exec(src);
  if (!m) throw new Error('não achei APP_VERSION em backend/src/domain/release.ts');
  return m[1];
}
const opts = {
  entryPoints: [join(here, 'src/main.tsx')],
  bundle: true, outfile: join(out, 'app.js'), format: 'esm', target: ['chrome110', 'safari16', 'firefox115'],
  jsx: 'automatic', minify: !watch, sourcemap: watch ? 'inline' : false, nodePaths: [globalRoot, '/opt/npm-tools/node_modules'],
  // a versão entra no bundle: o painel compara com a que a API responde e se recarrega se ficou velho
  define: { 'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production'), __RF_BUILD__: JSON.stringify(versaoDoApp()) }, logLevel: 'info',
  loader: { '.css': 'css' },
};
// CSS: base + tokens do design system + layout das telas, num arquivo estático (CSP sem 'unsafe-inline')
// A ordem importa: tokens.css define a paleta uma vez; o resto só consome.
const css = [readFileSync(join(here, 'src/styles/fonts.css'), 'utf8'), readFileSync(join(here, 'src/styles/base.css'), 'utf8'), readFileSync(join(here, 'src/styles/tokens.css'), 'utf8'), readFileSync(join(here, 'src/styles/screens.css'), 'utf8'), readFileSync(join(here, 'src/styles/app.css'), 'utf8'), readFileSync(join(here, 'src/styles/ui.css'), 'utf8'), readFileSync(join(here, 'src/styles/components.css'), 'utf8'), readFileSync(join(here, 'src/styles/fields.css'), 'utf8')].join('\n');
writeFileSync(join(out, 'app.css'), css);
// o painel (SPA) é servido em /app; a raiz (/) é a página de vendas
copyFileSync(join(here, 'src/index.html'), join(out, 'app.html'));
// página de vendas: HTML + CSS/JS próprios (sem React), imagens e a fonte
const copyDir = (from, to) => { if (!existsSync(from)) return; mkdirSync(to, { recursive: true }); for (const f of readdirSync(from)) copyFileSync(join(from, f), join(to, f)); };
copyDir(join(here, 'src/fonts'), join(out, 'fonts'));
copyDir(join(here, 'landing/img'), join(out, 'img'));
// instalador do Windows (gerado por node desktop/build.mjs), baixado na página de vendas em /downloads
copyDir(join(here, '../desktop/dist'), join(out, 'downloads'));
writeFileSync(join(out, 'landing.css'), readFileSync(join(here, 'src/styles/fonts.css'), 'utf8') + '\n' + readFileSync(join(here, 'src/styles/tokens.css'), 'utf8') + '\n' + readFileSync(join(here, 'landing/landing.css'), 'utf8'));
copyFileSync(join(here, 'landing/landing.js'), join(out, 'landing.js'));
copyFileSync(join(here, 'landing/index.html'), join(out, 'index.html'));
// marca: favicon e logos (fundo transparente; originais em design/marca/)
for (const f of ['favicon.png', 'favicon-32.png', 'apple-touch-icon.png', 'logo-light.png', 'logo-dark.png']) copyFileSync(join(here, 'src', f), join(out, f));
if (watch) { const ctx = await esbuild.context(opts); await ctx.watch(); }
else {
  await esbuild.build(opts);
  // versão no link dos arquivos: o index.html não fica em cache, então cada build novo chega na hora (sem JS velho)
  const { createHash } = await import('node:crypto');
  const v = (f) => createHash('sha256').update(readFileSync(join(out, f))).digest('hex').slice(0, 10);
  const html = readFileSync(join(out, 'app.html'), 'utf8').replace('/app.js"', `/app.js?v=${v('app.js')}"`).replace('/app.css"', `/app.css?v=${v('app.css')}"`);
  writeFileSync(join(out, 'app.html'), html);
  const lp = readFileSync(join(out, 'index.html'), 'utf8').replace('/landing.js"', `/landing.js?v=${v('landing.js')}"`).replace('/landing.css"', `/landing.css?v=${v('landing.css')}"`);
  writeFileSync(join(out, 'index.html'), lp);
  console.log('frontend/dist pronto');
  // extensão do WhatsApp no navegador (baixada pelo painel em /recuperafone-conector.zip)
  const ext = join(here, '..', 'extension', 'build.mjs');
  if (existsSync(ext)) await import(pathToFileURL(ext).href);
}
