// node soltar.mjs <node_modules/baileys/lib> — ensina o Baileys da Evolution a soltar UMA conexão sem deslogar o aparelho,
// para a sessão da loja poder ir para o computador dela (programa do Windows). A Evolution só sabe reiniciar (reconecta) ou
// deslogar (perde a sessão), e reiniciar o contêiner derrubaria todas as lojas.
// Como: o cofre (cofre.mjs) cria <id>.pedido em /evolution/instances/.recuperafone; a conexão dona desse id fecha o
// websocket em silêncio, espera as gravações em andamento e cria <id>.parado; o cofre copia a sessão e cria <id>.fim; só
// então a Evolution fica sabendo, com um código (406) que ela não reconecta, e <id>.solto confirma. Sem o .fim em 30 s,
// nada mudou: a conexão volta sozinha com a mesma sessão.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const p = join(process.argv[2], 'Socket/socket.js');
let s = readFileSync(p, 'utf8');
const patch = (from, to) => {
  if (s.split(from).length !== 2) throw new Error(`trecho não encontrado (ou repetido): ${from.slice(0, 80)}`);
  s = s.replace(from, () => to);
};
patch(`import { Boom } from '@hapi/boom';\n`, `import { Boom } from '@hapi/boom';
import { createHash as __rfHash } from 'crypto';
import { existsSync as __rfExists, writeFileSync as __rfWrite, rmSync as __rfRm } from 'fs';
import { join as __rfJoin } from 'path';
`);
patch(`    const end = (error) => {
        if (closed) {
            logger.trace({ trace: error?.stack }, 'connection already closed');
            return;
        }
        closed = true;
`, `    // Recuperafone: soltar esta conexão sem deslogar o aparelho (infra/evolution/soltar.mjs)
    let rfHold;
    const rfDir = process.env.RF_RELEASE_DIR || '/evolution/instances/.recuperafone';
    const rfStep = async () => {
        const me = creds.me?.id;
        if (rfHold || closed || !me) return;
        const base = __rfJoin(rfDir, __rfHash('sha256').update(me).digest('hex').slice(0, 32));
        if (!__rfExists(base + '.pedido')) return;
        rfHold = new Boom('released', { statusCode: 406 });
        __rfRm(base + '.pedido', { force: true });
        clearInterval(keepAliveReq);
        ws.removeAllListeners('message');
        try { await ws.close(); } catch { }
        await new Promise((r) => setTimeout(r, 2500)); // gravações em andamento
        __rfWrite(base + '.parado', '1');
        for (let i = 0; i < 150; i++) {
            await new Promise((r) => setTimeout(r, 200));
            if (!__rfExists(base + '.fim')) continue;
            for (const x of ['.parado', '.fim']) __rfRm(base + x, { force: true });
            end(rfHold);
            __rfWrite(base + '.solto', '1');
            return;
        }
        for (const x of ['.parado', '.fim']) __rfRm(base + x, { force: true });
        rfHold = undefined;
        end(new Boom('release timed out', { statusCode: DisconnectReason.connectionClosed }));
    };
    const rfTimer = setInterval(() => { if (closed) clearInterval(rfTimer); else rfStep().catch(() => { rfHold = undefined; end(new Boom('release failed', { statusCode: DisconnectReason.connectionClosed })); }); }, 500);
    rfTimer.unref?.();
    const end = (error) => {
        if (closed) {
            logger.trace({ trace: error?.stack }, 'connection already closed');
            return;
        }
        if (rfHold && error !== rfHold) return;
        closed = true;
`);
writeFileSync(p, s);
console.log('patched Socket/socket.js (soltar)');
