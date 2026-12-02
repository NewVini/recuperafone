import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateOutput } from '../../src/domain/aiGuardrails';
import { defaultAIProfile } from '../../src/domain/aiProfile';
import { sizeLetter, mentionsSizeOf } from '../../src/domain/productSize';
import { typingMs, readPauseMs } from '../../src/domain/humanize';
import { AllowlistWhatsAppGateway } from '../../src/infrastructure/whatsapp/AllowlistWhatsAppGateway';
import { FakeWhatsAppGateway } from '../../src/infrastructure/whatsapp/FakeWhatsAppGateway';
import { parseEvolutionWebhook, parseEvolutionHistory, describeWaMessage } from '../../src/infrastructure/whatsapp/EvolutionApiGateway';

const profile = defaultAIProfile('Loja Aurora');
const jaquetas = [
  { name: 'Jaqueta Corta-Vento Aurora P', sku: 'JV-AUR-P', priceCents: 27990, stock: 19 },
  { name: 'Jaqueta Corta-Vento Aurora M', sku: 'JV-AUR-M', priceCents: 27990, stock: 38 },
  { name: 'Jaqueta Corta-Vento Aurora G', sku: 'JV-AUR-G', priceCents: 27990, stock: 0 },
];

test('tamanho de uma letra: P/M/G no fim do nome, citado como palavra solta', () => {
  assert.equal(sizeLetter('Legging Fitness Aurora G'), 'g');
  assert.equal(sizeLetter('Runner Pro preto 38'), null);
  assert.ok(mentionsSizeOf('tem no tamanho m?', 'Jaqueta Corta-Vento Aurora M'));
  assert.ok(!mentionsSizeOf('manda p/ mim', 'Jaqueta Corta-Vento Aurora P'));
  assert.ok(!mentionsSizeOf('tem a jaqueta?', 'Jaqueta Corta-Vento Aurora M'));
});

test('guardrail usa a variante do tamanho citado (não bloqueia estoque certo do M)', () => {
  assert.deepEqual(validateOutput('Temos a Jaqueta Corta-Vento Aurora no tamanho M, 38 unidades em estoque.', profile, jaquetas), []);
  const v = validateOutput('Temos a Jaqueta Corta-Vento Aurora no tamanho M, 90 unidades em estoque.', profile, jaquetas);
  assert.equal(v[0]?.kind, 'stock');
  // G esgotado: afirmar que tem é bloqueado
  assert.equal(validateOutput('Temos sim a Jaqueta Corta-Vento Aurora G disponível!', profile, jaquetas)[0]?.kind, 'stock');
});

test('ritmo humano: digitando proporcional ao texto, com teto, e pausa de leitura', () => {
  const half = () => 0.5;
  assert.equal(typingMs('ok', half), 2500);
  assert.ok(typingMs('x'.repeat(120), half) > 6000);
  assert.equal(typingMs('x'.repeat(2000), half), 14000);
  const r = readPauseMs(half);
  assert.ok(r >= 2500 && r <= 6000);
});

test('allowlist: só números de teste recebem resposta; os outros só são espelhados (com ou sem o 9º dígito)', async () => {
  const inner = new FakeWhatsAppGateway();
  const g = new AllowlistWhatsAppGateway(inner, ['+55 85 99999-0000']);
  assert.ok(g.isAllowed('5585999990000@s.whatsapp.net'));
  assert.ok(g.isAllowed('558599990000')); // sem o 9
  assert.ok(!g.isAllowed('5585988887777'));
  await g.sendText('rf-x', '+5585999990000', 'oi');
  await assert.rejects(g.sendText('rf-x', '+5585988887777', 'oi'), (e: any) => e.code === 'FORBIDDEN');
  assert.equal(inner.sent.length, 1);
  const msg = (jid: string) => ({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: jid, fromMe: false, id: 'ID' + jid.length }, message: { conversation: 'oi' }, messageTimestamp: 1 } });
  assert.equal((g.parseWebhook(msg('5585999990000@s.whatsapp.net'))[0] as any).mirrorOnly, undefined);
  assert.equal((g.parseWebhook(msg('5585988887777@s.whatsapp.net'))[0] as any).mirrorOnly, true);
  // lista "nenhum": ninguém recebe resposta
  const none = new AllowlistWhatsAppGateway(inner, AllowlistWhatsAppGateway.parse('nenhum'));
  assert.equal((none.parseWebhook(msg('5585999990000@s.whatsapp.net'))[0] as any).mirrorOnly, true);
});

test('webhook Evolution: contato @lid usa o telefone alternativo; canais e listas são ignorados', () => {
  const ev = parseEvolutionWebhook({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: '123456789@lid', remoteJidAlt: '5585999990000@s.whatsapp.net', fromMe: false, id: 'A1' }, message: { conversation: 'oi' } } });
  assert.equal(ev.length, 1);
  assert.equal((ev[0] as any).from, '5585999990000@s.whatsapp.net');
  assert.equal((ev[0] as any).remoteJid, '123456789@lid');
  assert.equal(parseEvolutionWebhook({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: '123456789@lid', fromMe: false, id: 'A2' }, message: { conversation: 'oi' } } }).length, 0);
  assert.equal(parseEvolutionWebhook({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: '1203630@newsletter', fromMe: false, id: 'A3' }, message: { conversation: 'oi' } } }).length, 0);
});

test('tipos de mensagem do WhatsApp viram texto legível; reação/apagar não viram mensagem', () => {
  assert.deepEqual(describeWaMessage({ audioMessage: {} }), { text: '[Áudio]', kind: 'text' });
  assert.deepEqual(describeWaMessage({ imageMessage: { caption: 'essa aqui' } }), { text: '[Imagem] essa aqui', kind: 'image' });
  assert.deepEqual(describeWaMessage({ documentMessage: { fileName: 'pedido.pdf' } }), { text: '[Documento] pedido.pdf', kind: 'text' });
  assert.equal(describeWaMessage({ reactionMessage: { text: '👍' } }), null);
  assert.equal(describeWaMessage({ protocolMessage: { type: 0 } }), null);
  // reação ao vivo não dispara resposta da IA
  assert.equal(parseEvolutionWebhook({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: '5585999990000@s.whatsapp.net', fromMe: false, id: 'R1' }, message: { reactionMessage: { text: '👍' } } } }).length, 0);
  const audio = parseEvolutionWebhook({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: '5585999990000@s.whatsapp.net', fromMe: false, id: 'A9' }, message: { audioMessage: {} } } });
  assert.equal((audio[0] as any).text, '[Áudio]');
});

test('histórico da Evolution: @lid usa o telefone de outra mensagem da conversa; sem telefone fica null', () => {
  const h = parseEvolutionHistory([
    { key: { remoteJid: '777@lid', fromMe: false, id: 'A' }, pushName: '777', message: { conversation: 'oi' }, messageTimestamp: 100 },
    { key: { remoteJid: '777@lid', remoteJidAlt: '5585999990000@s.whatsapp.net', fromMe: true, id: 'B' }, message: { conversation: 'olá' }, messageTimestamp: 101 },
    { key: { remoteJid: '888@lid', fromMe: false, id: 'C' }, message: { conversation: 'oculto' }, messageTimestamp: 102 },
    { key: { remoteJid: '1203@g.us', fromMe: false, id: 'D' }, message: { conversation: 'grupo' }, messageTimestamp: 103 },
    { key: { remoteJid: '0@s.whatsapp.net', fromMe: false, id: 'E' }, message: { conversation: 'aviso do WhatsApp' }, messageTimestamp: 104 },
  ], [{ remoteJid: '777@lid', unreadCount: 3 }, { remoteJid: '1203@g.us', unreadCount: 9 }]);
  assert.deepEqual(h.messages.map((m) => [m.externalId, m.from, m.pushName ?? null]), [['A', '5585999990000@s.whatsapp.net', null], ['B', '5585999990000@s.whatsapp.net', null], ['C', null, null]]);
  assert.deepEqual(h.unread, [{ chat: '777@lid', from: '5585999990000@s.whatsapp.net', count: 3 }]);
  assert.equal(h.messages[0].at, 100_000);
});
