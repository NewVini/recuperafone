// Porta para o Baileys 7.0.0-rc.9 (Evolution v2.3.8) o conserto de pareamento do Baileys PR #2765 / Evolution PR #2727:
// o WhatsApp manda <notification type="companion_reg_refresh"> pedindo um novo adv secret; sem trocá-lo e redesenhar o
// QR, o celular lê um QR com segredo aposentado e responde "não é possível conectar novos dispositivos".
// Inclui também a proteção do PR #2602 (link_code_companion_reg sem primary_identity_pub derrubava a conexão).
// Também grava o telefone real das conversas "@lid" do histórico (ver Utils/history.js abaixo).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const lib = process.argv[2];
const patch = (file, pairs) => {
  const p = join(lib, file);
  let s = readFileSync(p, 'utf8');
  for (const [from, to] of pairs) {
    if (!s.includes(from)) throw new Error(`trecho não encontrado em ${file}: ${from.slice(0, 80)}`);
    s = s.replace(from, to);
  }
  writeFileSync(p, s);
  console.log('patched', file);
};

patch('Socket/socket.js', [
  [
    `    // QR gen\n    ws.on('CB:iq,type:set,pair-device', async (stanza) => {`,
    `    // QR atual na tela; redesenhado quando o servidor troca o adv secret (companion_reg_refresh)\n    let refreshPairingQR;\n    // QR gen\n    ws.on('CB:iq,type:set,pair-device', async (stanza) => {`,
  ],
  [
    `        const advB64 = creds.advSecretKey;\n`,
    `        let currentRef;\n        const renderQR = (ref) => ev.emit('connection.update', { qr: [ref, noiseKeyB64, identityKeyB64, creds.advSecretKey].join(',') });\n        refreshPairingQR = () => { if (currentRef !== undefined && ws.isOpen) renderQR(currentRef); };\n`,
  ],
  [
    `            const ref = refNode.content.toString('utf-8');\n            const qr = [ref, noiseKeyB64, identityKeyB64, advB64].join(',');\n            ev.emit('connection.update', { qr });\n`,
    `            currentRef = refNode.content.toString('utf-8');\n            renderQR(currentRef);\n`,
  ],
  [
    `    // device paired for the first time\n`,
    `    ws.on('CB:notification,type:companion_reg_refresh', (node) => {\n        if (!getBinaryNodeChild(node, 'companion_reg_refresh') && !getBinaryNodeChild(node, 'pair-device-rotate-qr')) {\n            logger.warn({ node }, 'companion_reg_refresh without expected child; ignoring');\n            return;\n        }\n        if (creds.me) {\n            logger.debug('companion_reg_refresh on a registered session; keeping the adv secret');\n            return;\n        }\n        creds.advSecretKey = randomBytes(32).toString('base64');\n        ev.emit('creds.update', { advSecretKey: creds.advSecretKey });\n        logger.info('rotated adv secret on companion_reg_refresh; re-rendering the pairing QR');\n        refreshPairingQR?.();\n    });\n    // device paired for the first time\n`,
  ],
]);

// Histórico: conversas "@lid" (número oculto). O WhatsApp manda os pares telefone↔lid num lote à parte
// (NON_BLOCKING_DATA, campo phoneNumberToLidMappings) que o rc.9 descarta, e às vezes em chat.pnJid. Guarda os pares
// (num mapa do processo, compartilhado com a agenda de contatos) e copia o telefone para key.remoteJidAlt das
// mensagens, como o Baileys já faz ao vivo, para a Evolution gravar e o sistema identificar o cliente.
// A chave vira objeto simples para o campo extra ser gravado. O log mostra só contagens (sem números).
patch('Utils/history.js', [
  [
    `export const processHistoryMessage = (item) => {\n`,
    `const lidToPn = (globalThis.__rfLidToPn ??= new Map());\nconst rememberLidPn = (lid, pn) => {\n    if (typeof lid === 'string' && lid.endsWith('@lid') && typeof pn === 'string' && pn.endsWith('@s.whatsapp.net'))\n        lidToPn.set(lid, pn);\n};\nexport const processHistoryMessage = (item) => {\n    let rfAlt = 0;\n    for (const m of item.phoneNumberToLidMappings || [])\n        rememberLidPn(m.lidJid, m.pnJid);\n    for (const c of item.conversations || []) {\n        rememberLidPn(c.id, c.pnJid);\n        rememberLidPn(c.lidJid, c.id);\n    }\n`,
  ],
  [
    `                    const message = item.message;\n                    messages.push(message);\n`,
    `                    const message = item.message;\n                    const rfPn = message?.key?.remoteJid?.endsWith('@lid') ? lidToPn.get(message.key.remoteJid) : undefined;\n                    if (rfPn) {\n                        const k = message.key;\n                        message.key = { remoteJid: k.remoteJid, fromMe: k.fromMe, id: k.id, participant: k.participant || undefined, remoteJidAlt: rfPn };\n                        rfAlt++;\n                    }\n                    messages.push(message);\n`,
  ],
  [
    `    return {\n        chats,\n        contacts,\n        messages,\n        syncType: item.syncType,\n`,
    `    console.log(\`[pairfix] history type=\${item.syncType} mappings=\${(item.phoneNumberToLidMappings || []).length} known=\${lidToPn.size} msgs=\${messages.length} withPhone=\${rfAlt}\`);\n    return {\n        chats,\n        contacts,\n        messages,\n        syncType: item.syncType,\n`,
  ],
]);

// Agenda de contatos (app state): também traz o par telefone↔lid de quem está salvo no celular.
patch('Utils/chat-utils.js', [
  [
    `                lid: action.contactAction.lidJid || undefined,\n                phoneNumber: action.contactAction.pnJid || undefined\n`,
    `                lid: (((globalThis.__rfLidToPn ??= new Map()), action.contactAction.lidJid?.endsWith('@lid') && id?.endsWith('@s.whatsapp.net') && globalThis.__rfLidToPn.set(action.contactAction.lidJid, id)), action.contactAction.lidJid || undefined),\n                phoneNumber: action.contactAction.pnJid || undefined\n`,
  ],
]);

patch('Socket/messages-recv.js', [
  [
    `                const linkCodeCompanionReg = getBinaryNodeChild(node, 'link_code_companion_reg');\n`,
    `                const linkCodeCompanionReg = getBinaryNodeChild(node, 'link_code_companion_reg');\n                if (!getBinaryNodeChildBuffer(linkCodeCompanionReg, 'primary_identity_pub')) {\n                    break;\n                }\n`,
  ],
]);
