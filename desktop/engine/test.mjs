// node desktop/engine/test.mjs — junta os testes do motor com as bibliotecas fixadas e roda. Não usa a internet.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { bundle } from './bundle.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const { outfile } = await bundle(join(here, 'tests/engine.test.mjs'), join(here, '../.cache/motor-testes/engine.test.mjs'));
process.exit(spawnSync(process.execPath, ['--no-warnings', '--test', outfile], { stdio: 'inherit' }).status ?? 1);
