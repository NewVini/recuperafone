// node pairfix.mjs <node_modules/baileys/lib> — conserto de pareamento para o Baileys 7.0.0-rc14 (mesmo motivo do
// infra/evolution/pairfix.mjs): o WhatsApp manda <notification type="companion_reg_refresh"> pedindo outro adv secret;
// sem trocá-lo e redesenhar o QR, o celular responde "não é possível conectar novos dispositivos". Sem efeito em
// sessão já pareada. Remover quando o Baileys fixado em package.json incluir o PR #2765.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const lib = process.argv[2];
const patch = (file, pairs) => {
  const p = join(lib, file);
  let s = readFileSync(p, 'utf8');
  for (const [from, to] of pairs) {
    if (s.split(from).length !== 2) throw new Error(`trecho não encontrado (ou repetido) em ${file}: ${from.slice(0, 80)}`);
    s = s.replace(from, () => to);
  }
  writeFileSync(p, s);
};

patch('Socket/socket.js', [
  [`    // QR gen\n    ws.on('CB:iq,type:set,pair-device', async (stanza) => {`,
    `    let refreshPairingQR;\n    // QR gen\n    ws.on('CB:iq,type:set,pair-device', async (stanza) => {`],
  [`        const advB64 = creds.advSecretKey;\n`,
    `        let currentRef;\n        const renderQR = (ref) => ev.emit('connection.update', { qr: buildPairingQRData(ref, noiseKeyB64, identityKeyB64, creds.advSecretKey, browser) });\n        refreshPairingQR = () => { if (currentRef !== undefined && ws.isOpen) renderQR(currentRef); };\n`],
  [`            const ref = refNode.content.toString('utf-8');\n            const qr = buildPairingQRData(ref, noiseKeyB64, identityKeyB64, advB64, browser);\n            ev.emit('connection.update', { qr });\n`,
    `            currentRef = refNode.content.toString('utf-8');\n            renderQR(currentRef);\n`],
  [`    // device paired for the first time\n`,
    `    ws.on('CB:notification,type:companion_reg_refresh', (node) => {
        if (!getBinaryNodeChild(node, 'companion_reg_refresh') && !getBinaryNodeChild(node, 'pair-device-rotate-qr')) return;
        if (creds.me) return;
        creds.advSecretKey = randomBytes(32).toString('base64');
        ev.emit('creds.update', { advSecretKey: creds.advSecretKey });
        logger.info('rotated adv secret on companion_reg_refresh; re-rendering the pairing QR');
        refreshPairingQR?.();
    });
    // device paired for the first time\n`],
]);
patch('Socket/messages-recv.js', [
  [`                const linkCodeCompanionReg = getBinaryNodeChild(node, 'link_code_companion_reg');\n`,
    `                const linkCodeCompanionReg = getBinaryNodeChild(node, 'link_code_companion_reg');\n                if (!getBinaryNodeChildBuffer(linkCodeCompanionReg, 'primary_identity_pub')) {\n                    break;\n                }\n`],
]);
console.log('baileys rc14: conserto de pareamento aplicado');
