import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { parseEvolutionWebhook, vcardPhones } from '../../src/infrastructure/whatsapp/EvolutionApiGateway';

const INST = 'rf-t_aurora';
const PASS = 'Recupera@2026';
const voice = (fala: string) => Buffer.from(`OggS\u0000fake-opus\nFALA: ${fala}\n`).toString('base64');
const now = () => Math.floor(Date.now() / 1000);

test('áudio sem o arquivo no webhook: baixa pelo chip, transcreve e toca no painel; áudio do celular e áudio antigo também', async () => {
  const t = await startTestApp({ seed: true });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', PASS);
    // 1) cliente manda voz e o webhook vem sem base64: o servidor busca o arquivo na Evolution
    t.fake.media.set('AUD1', { base64: voice('Tem capinha do iPhone 13?'), mimetype: 'audio/ogg; codecs=opus' });
    const r = await t.fake.raw(INST, 'messages.upsert', { key: { remoteJid: '5585977771111@s.whatsapp.net', fromMe: false, id: 'AUD1' }, pushName: 'Lia', message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', seconds: 7, ptt: true } }, messageTimestamp: now() });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const convId = r.body.results[0].conversationId;
    let c = await o.get(`/api/v1/conversations/${convId}`);
    const m = c.body.messages.find((x: any) => x.direction === 'in');
    assert.equal(m.kind, 'audio');
    assert.equal(m.text, 'Tem capinha do iPhone 13?', 'transcrito depois de baixar');
    assert.equal(m.meta.audio.seconds, 7, 'duração para o player');
    assert.ok(m.audioUrl, 'player no painel');
    assert.ok(t.fake.requests.some((q) => q.path.startsWith('/chat/getBase64FromMediaMessage/')));

    // 2) a loja grava um áudio pelo celular: aparece como áudio (com player), não como "[Áudio]"
    t.fake.media.set('AUDPHONE', { base64: voice('pode passar aqui'), mimetype: 'audio/ogg; codecs=opus' });
    await t.fake.raw(INST, 'messages.upsert', { key: { remoteJid: '5585977771111@s.whatsapp.net', fromMe: true, id: 'AUDPHONE' }, message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', seconds: 3, ptt: true } }, messageTimestamp: now() });
    c = await o.get(`/api/v1/conversations/${convId}`);
    const phone = c.body.messages.find((x: any) => x.direction === 'out_agent' && x.kind === 'audio');
    assert.ok(phone, 'áudio do celular espelhado como áudio');
    assert.equal(phone.meta.audio.seconds, 3);
    assert.ok(phone.audioUrl);
    const f = await fetch(t.base + phone.audioUrl);
    assert.equal(f.status, 200);

    // 3) mensagem antiga gravada só como "[Áudio]": o painel oferece carregar e vira áudio de verdade
    const conv = t.app.deps.repos.conversations.get('t_aurora', convId)!;
    t.app.deps.repos.conversations.addMessage({ id: 'm_old_audio', tenantId: 't_aurora', conversationId: convId, direction: 'in', kind: 'text', text: '[Áudio]', meta: {}, createdAt: conv.createdAt - 1000, externalId: 'OLDAUD', authorId: null });
    c = await o.get(`/api/v1/conversations/${convId}`);
    const old = c.body.messages.find((x: any) => x.id === 'm_old_audio');
    assert.equal(old.mediaMissing, 'audio', 'botão para buscar o áudio');
    assert.equal((await o.post(`/api/v1/conversations/${convId}/messages/m_old_audio/media`)).status, 409, 'sem o arquivo na Evolution: avisa');
    t.fake.media.set('OLDAUD', { base64: voice('áudio antigo'), mimetype: 'audio/ogg' });
    const l = await o.post(`/api/v1/conversations/${convId}/messages/m_old_audio/media`);
    assert.equal(l.status, 200, JSON.stringify(l.body));
    assert.equal(l.body.kind, 'audio');
    const after = (await o.get(`/api/v1/conversations/${convId}`)).body.messages.find((x: any) => x.id === 'm_old_audio');
    assert.equal(after.kind, 'audio'); assert.ok(after.audioUrl); assert.equal(after.mediaMissing, undefined);

    // figurinha: reconhecida e mostrada como imagem (com o arquivo no webhook ou baixada depois)
    const webp = Buffer.from('RIFF\u0000\u0000\u0000\u0000WEBPVP8 figurinha').toString('base64');
    await t.fake.raw(INST, 'messages.upsert', { key: { remoteJid: '5585977771111@s.whatsapp.net', fromMe: false, id: 'STK1' }, pushName: 'Lia', message: { stickerMessage: { mimetype: 'image/webp', isAnimated: false }, base64: webp }, messageTimestamp: now() });
    t.fake.media.set('STK2', { base64: webp, mimetype: 'image/webp' });
    await t.fake.raw(INST, 'messages.upsert', { key: { remoteJid: '5585977771111@s.whatsapp.net', fromMe: true, id: 'STK2' }, message: { stickerMessage: { mimetype: 'image/webp' } }, messageTimestamp: now() });
    c = await o.get(`/api/v1/conversations/${convId}`);
    const stickers = c.body.messages.filter((x: any) => x.kind === 'sticker');
    assert.equal(stickers.length, 2, 'figurinha do cliente e do celular da loja');
    for (const st of stickers) { assert.equal(st.text, '[Figurinha]'); assert.ok(st.imageUrl, 'imagem da figurinha'); }
    const fs = await fetch(t.base + stickers[0].imageUrl);
    assert.equal(fs.headers.get('content-type'), 'image/webp');
  } finally { await t.stop(); }
});

test('contato compartilhado: aparece como cartão, vira cliente e abre a conversa com um clique', async () => {
  assert.deepEqual(vcardPhones('BEGIN:VCARD\nVERSION:3.0\nFN:Marcos Lima\nitem1.TEL;waid=5585988887777:+55 85 98888-7777\nEND:VCARD'), ['5585988887777']);
  const t = await startTestApp({ seed: true });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', PASS);
    const vcard = 'BEGIN:VCARD\nVERSION:3.0\nFN:Marcos Lima\nTEL;type=CELL;waid=5585988887777:+55 85 98888-7777\nEND:VCARD';
    const r = await t.fake.raw(INST, 'messages.upsert', { key: { remoteJid: '5585977772222@s.whatsapp.net', fromMe: false, id: 'CONT1' }, pushName: 'Bruno', message: { contactMessage: { displayName: 'Marcos Lima', vcard } }, messageTimestamp: now() });
    const convId = r.body.results[0].conversationId;
    const c = await o.get(`/api/v1/conversations/${convId}`);
    const m = c.body.messages.find((x: any) => x.direction === 'in');
    assert.equal(m.kind, 'contact');
    assert.match(m.text, /^\[Contato\] Marcos Lima · \+55 85 98888-7777/, 'a IA lê o nome e o número');
    assert.equal(m.contacts.length, 1);
    assert.equal(m.contacts[0].name, 'Marcos Lima'); assert.equal(m.contacts[0].phone, '+55 85 98888-7777');
    // já salvo no sistema
    const saved = t.app.deps.repos.customers.getByPhone('t_aurora', '+5585988887777');
    assert.ok(saved, 'contato salvo como cliente');
    assert.equal(saved!.source, 'Contato enviado por Bruno');
    assert.equal(m.contacts[0].customerId, saved!.id);
    // "Conversar": abre conversa nova com quem clicou
    const open = await o.post(`/api/v1/conversations/${convId}/messages/${m.id}/contacts/0/open`);
    assert.equal(open.status, 200, JSON.stringify(open.body));
    assert.equal(open.body.created, true);
    const nc = await o.get(`/api/v1/conversations/${open.body.conversationId}`);
    assert.equal(nc.body.customer.name, 'Marcos Lima');
    assert.equal(nc.body.mine, true, 'fica com quem clicou');
    assert.ok(nc.body.messages.some((x: any) => /a partir do contato enviado por Bruno/.test(x.text)));
    const again = await o.post(`/api/v1/conversations/${convId}/messages/${m.id}/contacts/0/open`);
    assert.equal(again.body.conversationId, open.body.conversationId, 'segundo clique abre a mesma conversa');
    // dá para mandar mensagem para o contato
    assert.equal((await o.post(`/api/v1/conversations/${open.body.conversationId}/messages`, { text: 'Oi Marcos! O Bruno indicou a gente.' })).status, 200);
    assert.ok(t.fake.sent.some((s) => s.number === '5585988887777'));
    // vários contatos num cartão só
    const ev = parseEvolutionWebhook({ event: 'messages.upsert', instance: INST, data: { key: { remoteJid: '5585977772222@s.whatsapp.net', fromMe: false, id: 'CONT2' }, message: { contactsArrayMessage: { displayName: '2 contatos', contacts: [{ displayName: 'A', vcard: 'TEL;waid=5585911112222:+55' }, { displayName: 'B', vcard: 'TEL:+55 85 93333-4444' }] } }, messageTimestamp: now() } });
    assert.deepEqual((ev[0] as any).contacts, [{ name: 'A', phones: ['5585911112222'] }, { name: 'B', phones: ['5585933334444'] }]);
  } finally { await t.stop(); }
});

test('apagar para todos: a loja apaga o que enviou (até 2 dias) e o que o cliente apaga some do painel', async () => {
  const t = await startTestApp({ seed: true });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', PASS);
    await o.post('/api/v1/conversations/c_rafael/assume');
    const sent = await o.post('/api/v1/conversations/c_rafael/messages', { text: 'Mandei o preço errado' });
    assert.equal(sent.status, 200);
    let c = await o.get('/api/v1/conversations/c_rafael');
    let m = c.body.messages.find((x: any) => x.id === sent.body.id);
    assert.equal(m.canDelete, true);
    const del = await o.req('DELETE', `/api/v1/conversations/c_rafael/messages/${sent.body.id}`);
    assert.equal(del.status, 200, JSON.stringify(del.body));
    const ext = t.app.deps.repos.conversations.getMessage('t_aurora', sent.body.id)!.externalId;
    assert.deepEqual(t.fake.deleted.at(-1), { instance: INST, id: ext, remoteJid: '5585997335120@s.whatsapp.net', fromMe: true });
    c = await o.get('/api/v1/conversations/c_rafael');
    m = c.body.messages.find((x: any) => x.id === sent.body.id);
    assert.equal(m.deleted, true);
    assert.match(m.text, /^Mensagem apagada por Larissa/);
    assert.doesNotMatch(JSON.stringify(m), /preço errado/, 'o conteúdo some do painel');
    // mensagem do cliente não se apaga daqui
    const inbound = c.body.messages.find((x: any) => x.direction === 'in');
    assert.equal(inbound.canDelete, undefined);
    assert.equal((await o.req('DELETE', `/api/v1/conversations/c_rafael/messages/${inbound.id}`)).status, 400);
    // mais de 2 dias: o WhatsApp não deixa
    const late = await o.post('/api/v1/conversations/c_rafael/messages', { text: 'outra' });
    t.clock.advance(49 * 3_600_000);
    assert.equal((await o.req('DELETE', `/api/v1/conversations/c_rafael/messages/${late.body.id}`)).status, 409);

    // o cliente apaga uma mensagem no WhatsApp (protocolMessage REVOKE): o painel mostra que foi apagada
    const r = await t.fake.receive(INST, '5585997335120', 'mensagem que vou apagar', 'Rafael Souza');
    const extIn = r.id;
    await t.fake.raw(INST, 'messages.upsert', { key: { remoteJid: '5585997335120@s.whatsapp.net', fromMe: false, id: 'REV1' }, message: { protocolMessage: { type: 0, key: { remoteJid: '5585997335120@s.whatsapp.net', fromMe: false, id: extIn } } }, messageTimestamp: now() });
    c = await o.get('/api/v1/conversations/c_rafael');
    const gone = c.body.messages.find((x: any) => x.direction === 'in' && x.deleted);
    assert.ok(gone, 'mensagem do cliente marcada como apagada');
    assert.equal(gone.text, 'O cliente apagou esta mensagem');
    // e pelo evento MESSAGES_DELETE da Evolution
    const r2 = await t.fake.receive(INST, '5585997335120', 'outra que vou apagar', 'Rafael Souza');
    await t.fake.raw(INST, 'messages.delete', { remoteJid: '5585997335120@s.whatsapp.net', fromMe: false, id: r2.id });
    c = await o.get('/api/v1/conversations/c_rafael');
    assert.equal(c.body.messages.filter((x: any) => x.deleted).length, 3);
  } finally { await t.stop(); }
});

test('áudio gravado pelo atendente no painel: vai para o WhatsApp como voz e fica com o player na conversa', async () => {
  const t = await startTestApp({ seed: true });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', PASS);
    const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(4000, 3)]).toString('base64');
    assert.equal((await o.post('/api/v1/conversations/c_rafael/audio', { mime: 'video/mp4', dataBase64: webm })).status, 400, 'só áudio');
    assert.equal((await o.post('/api/v1/conversations/c_rafael/audio', { mime: 'audio/webm', dataBase64: 'AAAA' })).status, 400, 'vazio não vai');
    const before = t.fake.sent.length;
    const r = await o.post('/api/v1/conversations/c_rafael/audio', { mime: 'audio/webm;codecs=opus', dataBase64: webm, durationMs: 4200 });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const sent = t.fake.sent.slice(before).find((s) => s.audio);
    assert.ok(sent, 'saiu como áudio de voz');
    assert.equal(sent!.audio, webm);
    const c = await o.get('/api/v1/conversations/c_rafael');
    const m = c.body.messages.find((x: any) => x.id === r.body.id);
    assert.equal(m.kind, 'audio'); assert.equal(m.direction, 'out_agent'); assert.equal(m.meta.audio.seconds, 4);
    assert.ok(m.audioUrl, 'player com o arquivo gravado');
    assert.equal((await fetch(t.base + m.audioUrl)).headers.get('content-type'), 'audio/webm');
    // a atendente que grava numa conversa da IA passa a ser dona dela (como ao escrever)
    const bia = t.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
    const own = t.app.deps.repos.conversations.allOpen('t_aurora').find((x) => x.assignedTo === 'ai' && x.queueKey === 'novos');
    if (own) {
      assert.equal((await bia.post(`/api/v1/conversations/${own.id}/audio`, { mime: 'audio/ogg', dataBase64: webm })).status, 200);
      assert.equal(t.app.deps.repos.conversations.get('t_aurora', own.id)!.assignedTo, 'u_bia');
    }
  } finally { await t.stop(); }
});

