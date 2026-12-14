// node segfix.mjs <node_modules/baileys/lib> — CVE-2026-48063 (GHSA-qvv5-jq5g-4cgg), crítica: no Baileys 7.0.0-rc.9 da
// Evolution, qualquer contato pode forjar mensagens, histórico e chaves que só o próprio celular da loja deveria mandar.
// A mesma correção do 7.0.0-rc12: esses quatro tipos só valem vindos do próprio número. Sai quando a Evolution atualizar.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const p = join(process.argv[2], 'Utils/process-message.js');
const s = readFileSync(p, 'utf8');
const from = `    if (protocolMsg) {
        switch (protocolMsg.type) {
`;
if (s.includes('SELF_ONLY_TYPES')) { console.log('segfix: esta versão já traz a correção'); process.exit(0); }
if (s.split(from).length !== 2) throw new Error('segfix: trecho não encontrado (ou repetido)');
writeFileSync(p, s.replace(from, () => `    if (protocolMsg) {
        const T = proto.Message.ProtocolMessage.Type;
        const SELF_ONLY_TYPES = new Set([T.HISTORY_SYNC_NOTIFICATION, T.APP_STATE_SYNC_KEY_SHARE, T.LID_MIGRATION_MAPPING_SYNC, T.PEER_DATA_OPERATION_REQUEST_RESPONSE_MESSAGE]);
        if (SELF_ONLY_TYPES.has(protocolMsg.type) && !message.key.fromMe) {
            logger?.warn({ msgId: message.key.id, type: protocolMsg.type }, 'dropping spoofed self-only protocolMessage from non-self origin');
            return;
        }
        switch (protocolMsg.type) {
`));
console.log('segfix: aplicado');
