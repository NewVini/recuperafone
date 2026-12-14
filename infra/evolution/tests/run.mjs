// node infra/evolution/tests/run.mjs — monta a imagem e testa o cofre num ambiente isolado (Docker, sem internet, sem chip).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const certs = mkdtempSync(join(tmpdir(), 'rf-cofre-'));
const env = { ...process.env, CERTS: certs, MSYS_NO_PATHCONV: '1' };
const dc = (...a) => spawnSync('docker', ['compose', '-f', join(here, 'compose.yml'), ...a], { stdio: 'inherit', env, input: '' }).status;
let code = 1;
try {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=web.whatsapp.com', '-keyout', join(certs, 'k.pem'), '-out', join(certs, 'c.pem')], { stdio: 'ignore', env });
  execFileSync('docker', ['build', '-q', '-t', 'recuperafone/evolution-api:v2.3.8-rf2', join(here, '..')], { stdio: 'inherit' });
  dc('down', '-v', '--remove-orphans');
  if (dc('up', '-d') !== 0) throw new Error('não subiu');
  if (dc('run', '--rm', '-T', 'driver', 'preparar') !== 0) throw new Error('preparar');
  dc('restart', 'evolution');
  const health = await fetch('http://127.0.0.1:18082/health', { signal: AbortSignal.timeout(10000) }).then((r) => r.status, () => 0);
  if (health !== 200) throw new Error(`cofre: porta local ${health}`);
  console.log('ok  cofre sem privilégio e só leitura, atendendo por 127.0.0.1'); // a saída para a internet é conferida no Linux (infra/vps/04-cofre.sh)
  code = dc('run', '--rm', '-T', 'driver', 'testar');
  if (code) dc('logs', '--tail', '30', 'cofre');
} finally { dc('down', '-v', '--remove-orphans'); rmSync(certs, { recursive: true, force: true }); }
process.exit(code);
