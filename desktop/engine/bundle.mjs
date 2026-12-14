// Junta o motor e as bibliotecas num arquivo só (desktop/.cache/motor/motor.mjs). Usado por ../build.mjs e pelos testes.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
export const deps = join(here, '../.cache/engine');

/** Dependências nas versões exatas do package-lock.json, sem rodar scripts de instalação, com o conserto de pareamento. */
export function installDeps() {
  const stamp = createHash('sha256').update(readFileSync(join(here, 'package-lock.json'))).update(readFileSync(join(here, 'pairfix.mjs'))).digest('hex');
  const mark = join(deps, 'ok.txt');
  if (existsSync(mark) && readFileSync(mark, 'utf8') === stamp) return;
  rmSync(deps, { recursive: true, force: true });
  mkdirSync(deps, { recursive: true });
  for (const f of ['package.json', 'package-lock.json']) cpSync(join(here, f), join(deps, f));
  execSync('npm ci --ignore-scripts --omit=optional --omit=peer --no-audit --no-fund', { cwd: deps, stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync(process.execPath, [join(here, 'pairfix.mjs'), join(deps, 'node_modules/baileys/lib')], { stdio: 'inherit' });
  writeFileSync(mark, stamp);
}

export async function bundle(entry = join(here, 'src/motor.mjs'), outfile = join(here, '../.cache/motor/motor.mjs'), extra = {}) {
  installDeps();
  const globalRoot = execSync('npm root -g').toString().trim();
  const esbuild = await import(pathToFileURL(join(globalRoot, 'esbuild/lib/main.js')).href);
  const r = await esbuild.build({
    entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', target: 'node24', legalComments: 'none', charset: 'utf8', metafile: true, logLevel: 'error',
    nodePaths: [join(deps, 'node_modules')],
    alias: { pino: join(here, 'src/pino-stub.mjs') },
    external: ['jimp', 'sharp', 'audio-decode', 'link-preview-js'], // opcionais do Baileys: miniatura e prévia não são feitas aqui
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
    ...extra,
  });
  return { outfile, packages: [...new Set(Object.keys(r.metafile.inputs).map((f) => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f)?.[1]).filter(Boolean))].sort() };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await bundle());
