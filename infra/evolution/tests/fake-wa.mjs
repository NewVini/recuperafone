// "WhatsApp" falso: aceita a conexão e não responde nada. Conta quantas estão abertas.
import { createServer } from 'node:https';
import { createServer as http } from 'node:http';
import { readFileSync } from 'node:fs';
const { WebSocketServer } = await import('/evolution/node_modules/ws/wrapper.mjs');
let open = 0, total = 0;
const s = createServer({ key: readFileSync('/certs/k.pem'), cert: readFileSync('/certs/c.pem') }, (q, r) => r.end('"client_revision":1023000000'));
new WebSocketServer({ server: s }).on('connection', (w) => { open++; total++; w.on('close', () => open--); w.on('error', () => {}); });
s.listen(443);
http((q, r) => r.end(JSON.stringify({ open, total }))).listen(8090);
