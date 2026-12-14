// Entrada do motor. Conversa com o programa (Recuperafone.exe) por linhas JSON na entrada e na saída padrão. Nada é
// escutado na rede: só conexões de saída para o WhatsApp.
import { createInterface } from 'node:readline';

// bibliotecas escrevem no console (uma delas mostra chaves de conversa): nada disso pode sair daqui
for (const k of ['log', 'info', 'warn', 'error', 'debug', 'trace', 'dir', 'table']) console[k] = () => {};

export async function start({ Vault, Engine, engineOptions = {}, input = process.stdin, output = process.stdout, exit = (c) => process.exit(c) }) {
  const write = (o) => { output.write(JSON.stringify(o) + '\n'); };
  const log = (m) => write({ t: 'log', json: String(m).slice(0, 300) });
  const emit = (t, v) => (t === 'log' ? log(v) : write({ t, json: JSON.stringify(v) }));
  let engine = null, vault = null, closing = false;
  const quit = async (code = 0) => { if (closing) return; closing = true; try { await engine?.disconnect(); } catch { /* saindo */ } vault?.close(); exit(code); };
  process.on('uncaughtException', (e) => { log('erro: ' + e?.name + ' ' + e?.code); void quit(1); });
  process.on('unhandledRejection', (e) => log('promessa: ' + String(e?.message ?? e).slice(0, 120)));

  const init = (m) => {
    const key = Buffer.from(String(m.key ?? ''), 'base64');
    try { vault = new Vault(m.file, key); } catch (e) { write({ t: 'fatal', json: e.code === 'VAULT_LOCKED' ? 'cofre' : 'dados' }); exit(3); return; }
    engine = new Engine({ vault, emit, ...engineOptions });
    // relógio: sinal de vida a cada 20 s; um salto grande quer dizer que o computador dormiu
    let last = Date.now();
    setInterval(() => { const now = Date.now(); const gap = now - last; last = now; if (gap > 60_000) void engine.resumed(); }, 5000).unref();
    setInterval(() => engine.report(), 20_000).unref();
    write({ t: 'ready', json: '' });
    engine.report();
  };
  const reply = async (t, fn) => { try { write({ t, json: JSON.stringify({ ok: true, data: (await fn()) ?? null }) }); } catch (e) { write({ t, json: JSON.stringify({ ok: false, error: String(e?.message ?? e).slice(0, 200) }) }); } };

  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (line) => {
    let m; try { m = JSON.parse(line); } catch { return; }
    if (!engine) { if (m.type === 'init') init(m); return; }
    switch (m.type) {
      case 'state?': engine.report(); break;
      case 'connect': engine.connect(); break;
      case 'disconnect': void engine.disconnect(); break;
      case 'again': void engine.again(); break;
      case 'command': void engine.command(m.cmd); break;
      case 'import': void reply('imported', () => engine.importSession(m.session)); break;
      case 'export': void reply('exported', () => engine.exportSession()); break;
      case 'forget': void reply('forgotten', () => engine.forget()); break;
      case 'logout': void reply('loggedout', () => engine.logout()); break;
      case 'quit': void quit(0); break;
    }
  });
  rl.on('close', () => void quit(0)); // o programa fechou
}
