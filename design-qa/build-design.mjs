// Monta uma página que renderiza as telas do design a partir dos esqueletos gerados (tools/dc2tsx.py)
// executando a classe DCLogic original de cada arquivo .dc.html (estado padrão). Serve de referência local.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const globalRoot = execSync('npm root -g').toString().trim();
const esbuild = await import(pathToFileURL('/opt/npm-tools/node_modules/esbuild/lib/main.js').href);
const gen = join(root, 'frontend/src/screens/_gen');
const names = readdirSync(join(root, 'design')).filter((f) => f.endsWith('.dc.html') && f !== 'Fluxo.dc.html').map((f) => f.slice(0, -8));
let entry = `import React from 'react';\nimport { createRoot } from 'react-dom/client';\n`;
const logic = {};
for (const n of names) {
  const comp = n.replace(/[^A-Za-z0-9]/g, '');
  entry += `import { ${comp}View } from ${JSON.stringify(join(gen, comp + '.tsx'))};\n`;
  const html = readFileSync(join(root, 'design', n + '.dc.html'), 'utf8');
  const m = html.match(/<script type="text\/x-dc"[^>]*data-props='([^']*)'>([\s\S]*?)<\/script>/);
  logic[n] = { code: m[2], props: JSON.parse(m[1]) };
}
entry += `const VIEWS = {${names.map((n) => `${JSON.stringify(n)}: ${n.replace(/[^A-Za-z0-9]/g, '')}View`).join(',')}};
const LOGIC = ${JSON.stringify(logic)};
class DCLogic { constructor(props) { this.props = props; this.state = {}; } setState(p) { Object.assign(this.state, p); window.__rerender && window.__rerender(); } }
const q = new URLSearchParams(location.search);
const name = q.get('screen'); const tema = q.get('tema') || LOGIC[name].props.tema.default;
const Component = new Function('DCLogic', LOGIC[name].code + '\\nreturn Component;')(DCLogic);
const inst = new Component({ tema });
const el = document.getElementById('root');
const root = createRoot(el);
const render = () => root.render(React.createElement(() => VIEWS[name](inst.renderVals())));
window.__rerender = render; render();
document.body.style.background = tema === 'claro' ? '#DCE0DE' : '#070908';
`;
mkdirSync(join(here, 'out'), { recursive: true });
writeFileSync(join(here, 'out/entry.jsx'), entry);
await esbuild.build({ entryPoints: [join(here, 'out/entry.jsx')], bundle: true, outfile: join(here, 'out/design.js'), format: 'iife', jsx: 'automatic', nodePaths: [globalRoot], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning', minify: true });
const css = readFileSync(join(root, 'frontend/src/styles/base.css'), 'utf8') + readFileSync(join(root, 'frontend/src/styles/screens.css'), 'utf8');
writeFileSync(join(here, 'out/design.css'), css);
writeFileSync(join(here, 'out/design.html'), `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><link rel="stylesheet" href="design.css"></head><body><div id="root"></div><script src="design.js"></script></body></html>`);
console.log('design-qa/out/design.html pronto');
