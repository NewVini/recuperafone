// npm run e2e — build do front e testes Playwright (Chrome) contra o backend real com seed.
import { execSync, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
execSync('node frontend/build.mjs', { cwd: join(here, '..'), stdio: 'inherit' });
const files = readdirSync(here).filter((f) => f.endsWith('.e2e.mjs')).map((f) => join(here, f));
const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], { stdio: 'inherit', cwd: join(here, '..') });
process.exit(r.status ?? 1);
