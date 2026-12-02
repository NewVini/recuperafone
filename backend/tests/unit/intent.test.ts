import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectIntent, mentionedModel } from '../../src/domain/intent';
import { nextOpening } from '../../src/domain/businessHours';

test('intenção de comprar celular, assistência e conversa comum', { timeout: 5000 }, () => {
  const buy = ['quero comprar um iphone 13', 'Quanto tá o iPhone 13 Pro Max 256gb?', 'vocês tem galaxy s23?', 'tem redmi note 13 pro? qual valor', 'quero comprar outro celular, o meu quebrou', 'iphone 12 preto?', 'preciso de um celular bom e barato', 'aceita pix? quero o moto g54', 'Quais modelo você tem?', 'quais aparelhos vocês têm?', 'Quais iPhones você tem ?', 'tem samsungs em estoque?'];
  for (const t of buy) assert.equal(detectIntent(t)?.intent, 'comprar_celular', t);
  for (const t of ['meu iphone quebrou a tela', 'o celular da minha mãe tá travando']) assert.equal(detectIntent(t)?.intent, 'assistencia', t);
  for (const t of ['oi', 'Oi, tudo bem?', 'bom dia', 'vou comprar uma moto e um carro', 'celular']) assert.equal(detectIntent(t), null, t);
});

test('modelo com grafia de vitrine', { timeout: 5000 }, () => {
  assert.equal(mentionedModel('quanto ta o iphone 13 pro max?'), 'iPhone 13 Pro Max');
  assert.equal(mentionedModel('tem galaxy s23 ultra'), 'Galaxy S23 Ultra');
  assert.equal(detectIntent('quero o moto g54')?.label, 'Moto G54');
});

test('follow-up só com a loja aberta (seg–sex 8–20h, sáb 9–14h, domingo fechado)', () => {
  const hours = { weekdays: '08:00 às 20:00', saturday: '09:00 às 14:00' };
  const at = (iso: string) => Date.parse(iso);
  // sexta 14:05 (aberta) → agora
  assert.equal(nextOpening(at('2026-11-20T14:05:00-03:00'), hours), at('2026-11-20T14:05:00-03:00'));
  // sexta 22:00 → sábado 09:00
  assert.equal(nextOpening(at('2026-11-20T22:00:00-03:00'), hours), at('2026-11-21T09:00:00-03:00'));
  // sábado 15:00 → segunda 08:00 (domingo fechado)
  assert.equal(nextOpening(at('2026-11-21T15:00:00-03:00'), hours), at('2026-11-23T08:00:00-03:00'));
  // segunda 06:30 → segunda 08:00
  assert.equal(nextOpening(at('2026-11-23T06:30:00-03:00'), hours), at('2026-11-23T08:00:00-03:00'));
  // sábado "Fechado" → segunda
  assert.equal(nextOpening(at('2026-11-21T10:00:00-03:00'), { weekdays: '08:00 às 20:00', saturday: 'Fechado' }), at('2026-11-23T08:00:00-03:00'));
  // horário ilegível: não segura a mensagem
  assert.equal(nextOpening(5, { weekdays: '', saturday: '' }), 5);
});
