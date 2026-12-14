// Cofre: entrega a sessão de WhatsApp de UMA loja para o computador dela e recebe de volta. Roda ao lado da Evolution (mesma
// imagem, rede interna), com acesso ao Postgres e ao Redis dela; o app fala com ele por 127.0.0.1 com um token próprio.
//   POST /release {instance}           → { session: {creds, keys} | null }   (para a conexão, copia e apaga de lá)
//   POST /confirm {instance}           → { ok }        (o computador conectou: a cópia de segurança pode sair)
//   POST /restore {instance, session}  → { ok, open }  (a sessão volta para a Evolution, que reconecta)
//   POST /where   {instance}           → { here, open } (a sessão está na Evolution?)
// Uma sessão nunca fica ativa em dois lugares. Entre o release e o confirm existe uma cópia cifrada em disco: se a entrega
// falhar no meio, o próximo release devolve a mesma sessão. Nada de sessão vai para o log.
import { createServer } from 'node:http';
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const env = (k, d) => process.env[k] ?? d;
const TOKEN = env('COFRE_TOKEN', '');
if (TOKEN.length < 32) { console.error('COFRE_TOKEN ausente ou curto'); process.exit(1); }
const EVO = env('EVOLUTION_URL', 'http://evolution:8080'), EVO_KEY = env('EVOLUTION_API_KEY', '');
const DIR = env('COFRE_DIR', '/cofre'), REL = env('RF_RELEASE_DIR', '/evolution/instances/.recuperafone');
const MODULES = env('COFRE_MODULES', '/evolution/node_modules');
const lib = async (m) => { const x = await import(pathToFileURL(join(MODULES, m)).href); return x.default ?? x; };
const pg = await lib('pg/lib/index.js');
const redisLib = await lib('redis/dist/index.js');

const db = new pg.Pool({ connectionString: env('DATABASE_CONNECTION_URI', '').replace(/\?.*$/, ''), max: 3 });
db.on('error', () => {});
const redis = redisLib.createClient({ url: env('CACHE_REDIS_URI', 'redis://redis:6379/1') });
redis.on('error', () => {});
await redis.connect();
for (const d of [DIR, REL]) mkdirSync(d, { recursive: true, mode: 0o700 });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kCopy = Buffer.from(hkdfSync('sha256', TOKEN, 'recuperafone', 'cofre/copia', 32));
const hashKey = (id) => `evolution:instance:${id}`;
const copyFile = (id) => join(DIR, id + '.bin');
class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function saveCopy(id, session) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', kCopy, iv).setAAD(Buffer.from(id));
  const body = Buffer.concat([c.update(JSON.stringify(session)), c.final()]);
  const tmp = copyFile(id) + '.novo', fd = openSync(tmp, 'w', 0o600);
  try { writeSync(fd, Buffer.concat([iv, c.getAuthTag(), body])); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(tmp, copyFile(id));
}
function readCopy(id) {
  if (!existsSync(copyFile(id))) return null;
  const b = readFileSync(copyFile(id));
  const d = createDecipheriv('aes-256-gcm', kCopy, b.subarray(0, 12)).setAAD(Buffer.from(id)).setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
}
const dropCopy = (id) => rmSync(copyFile(id), { force: true });

async function instanceOf(name) {
  if (!/^[\w.-]{1,100}$/.test(String(name))) throw new Fail(400, 'instância inválida');
  const r = await db.query('SELECT id, name FROM "Instance" WHERE name = $1', [name]);
  return r.rows[0] ?? null;
}
/** A Evolution grava o JSON das credenciais dentro de outro JSON. */
function parseCreds(raw) {
  if (!raw) return null;
  try { let c = JSON.parse(raw); if (typeof c === 'string') c = JSON.parse(c); return c?.me?.id ? c : null; } catch { return null; }
}
async function read(id) {
  const raw = (await db.query('SELECT creds FROM "Session" WHERE "sessionId" = $1', [id])).rows[0]?.creds ?? null;
  const creds = parseCreds(raw);
  if (!creds) return null;
  return { me: creds.me.id, session: { creds: JSON.stringify(creds), keys: await redis.hGetAll(hashKey(id)) } };
}
async function erase(id) {
  await db.query('DELETE FROM "Session" WHERE "sessionId" = $1', [id]);
  await redis.del(hashKey(id));
}
async function evo(method, path) {
  const r = await fetch(EVO + path, { method, headers: { apikey: EVO_KEY }, signal: AbortSignal.timeout(20_000) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function stateOf(name) { const r = await evo('GET', `/instance/connectionState/${encodeURIComponent(name)}`); return r.body?.instance?.state ?? (r.status === 404 ? 'close' : null); }

async function release(name) {
  const inst = await instanceOf(name);
  if (!inst) return { session: null };
  const { id } = inst;
  const live = await read(id);
  if (!live) return { session: readCopy(id) }; // já saiu daqui e ainda não foi confirmada, ou nunca houve
  const state = await stateOf(inst.name);
  if (!state) throw new Fail(502, 'a Evolution não respondeu');
  const base = join(REL, createHash('sha256').update(live.me).digest('hex').slice(0, 32));
  const has = (x) => existsSync(base + x);
  const clean = () => { for (const x of ['.pedido', '.parado', '.fim', '.solto']) rmSync(base + x, { force: true }); };
  clean();
  let out;
  if (state === 'close') out = live.session; // nada conectado: é só levar
  else {
    writeFileSync(base + '.pedido', '1');
    const end = Date.now() + 25_000;
    while (!has('.parado')) { if (Date.now() > end) { clean(); throw new Fail(504, 'a conexão não parou a tempo; nada foi mudado'); } await sleep(150); }
    const now = await read(id); // lida de novo: agora ninguém mais escreve
    if (!now || now.me !== live.me) { clean(); throw new Fail(409, 'a sessão mudou no meio; nada foi mudado'); }
    out = now.session;
    saveCopy(id, out);
    if (!has('.parado')) { dropCopy(id); clean(); throw new Fail(504, 'a conexão voltou antes da cópia; nada foi mudado'); }
    writeFileSync(base + '.fim', '1');
    const ack = Date.now() + 10_000;
    while (!has('.solto')) { if (Date.now() > ack) { dropCopy(id); clean(); throw new Fail(504, 'a conexão não confirmou a saída; nada foi mudado'); } await sleep(100); }
    clean();
    for (let i = 0; i < 20 && (await stateOf(inst.name)) !== 'close'; i++) await sleep(250);
  }
  saveCopy(id, out);
  // a Evolution apaga o registro ao fechar; espera a limpeza dela e garante que nada ficou
  await sleep(500);
  await erase(id);
  console.log('release', inst.name, Object.keys(out.keys).length, 'chaves');
  return { session: out };
}
async function confirm(name) {
  const inst = await instanceOf(name);
  if (inst) dropCopy(inst.id);
  return { ok: true };
}

const KEY = /^(pre-key|session|sender-key|sender-key-memory|app-state-sync-key|app-state-sync-version|lid-mapping|device-list|tctoken)-.{1,200}$/;
async function restore(name, s) {
  const inst = await instanceOf(name);
  if (!inst) throw new Fail(404, 'instância não existe na Evolution');
  if (typeof s?.creds !== 'string' || !s.keys || typeof s.keys !== 'object') throw new Fail(400, 'sessão em formato inesperado');
  const creds = parseCreds(s.creds);
  if (!creds) throw new Fail(400, 'sessão incompleta');
  const keys = Object.entries(s.keys).filter(([k, v]) => KEY.test(k) && typeof v === 'string'); // o que o motor usa a mais (identity-key) não existe aqui
  const state = await stateOf(inst.name);
  if (state !== 'close') throw new Fail(409, 'a Evolution está conectando esta loja; tente de novo em alguns minutos');
  saveCopy(inst.id, { creds: s.creds, keys: s.keys });
  await erase(inst.id);
  if (keys.length) await redis.hSet(hashKey(inst.id), Object.fromEntries(keys));
  await db.query('INSERT INTO "Session" (id, "sessionId", creds) VALUES ($1, $2, $3)', ['rf' + randomBytes(12).toString('hex'), inst.id, JSON.stringify(JSON.stringify(creds))]);
  try { await evo('GET', `/instance/connect/${encodeURIComponent(inst.name)}`); }
  catch { // não respondeu: só vale como devolvida se a Evolution de fato começou a conectar
    if ((await stateOf(inst.name).catch(() => 'close')) === 'close') { await erase(inst.id); dropCopy(inst.id); throw new Fail(502, 'a Evolution não respondeu; nada foi mudado'); }
  }
  let open = false;
  for (let i = 0; i < 60 && !open; i++) { open = (await stateOf(inst.name)) === 'open'; if (!open) await sleep(500); }
  if (open) dropCopy(inst.id);
  console.log('restore', inst.name, keys.length, 'chaves', open ? 'conectada' : 'ainda conectando');
  return { ok: true, open };
}

async function where(name) {
  const inst = await instanceOf(name);
  const here = !!inst && !!(await read(inst.id));
  return { here, open: here && (await stateOf(inst.name)) === 'open' };
}

// uma operação por vez em cada loja
const busy = new Set();
async function only(name, fn) {
  if (busy.has(name)) throw new Fail(409, 'já existe uma mudança em andamento nesta loja');
  busy.add(name);
  try { return await fn(); } finally { busy.delete(name); }
}
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
createServer(async (q, r) => {
  const send = (code, o) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
  try {
    if (q.url === '/health') { await db.query('SELECT 1'); await redis.ping(); return send(200, { ok: true }); }
    if (!same(String(q.headers.authorization ?? ''), `Bearer ${TOKEN}`)) return send(401, { error: 'não autorizado' });
    if (q.method !== 'POST') return send(405, { error: 'método' });
    const parts = []; let size = 0;
    for await (const c of q) { size += c.length; if (size > 24 * 1024 * 1024) return send(413, { error: 'grande demais' }); parts.push(c); }
    const b = JSON.parse(Buffer.concat(parts).toString() || '{}');
    const name = String(b.instance ?? '');
    const fn = { '/release': () => release(name), '/confirm': () => confirm(name), '/restore': () => restore(name, b.session), '/where': () => where(name) }[q.url];
    if (!fn) return send(404, { error: 'não existe' });
    send(200, await only(name, fn));
  } catch (e) {
    console.error(q.url, e instanceof Fail ? e.message : e?.name + ' ' + (e?.code ?? ''));
    send(e.status ?? 500, { error: e instanceof Fail ? e.message : 'falha interna do cofre' });
  }
}).listen(Number(env('PORT', '8082')), '0.0.0.0', () => console.log('cofre pronto'));
