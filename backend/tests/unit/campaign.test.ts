import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMessage, composeFor, messageProblems, isOptOut, sanitizePace, sanitizeAudience, windowGate, dayStart, nextGap, estimateDays, LIMITS, DEFAULT_PACE } from '../../src/domain/campaign';

const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]!; };
const TZ = -180;
/** horário de Brasília → epoch */
const br = (iso: string) => Date.parse(iso + '-03:00');

test('mensagem: primeiro nome, loja e trechos sorteados; sem nome a frase continua natural', () => {
  assert.equal(renderMessage('{Oi|Olá} {nome}, tudo bem? Aqui é da {loja}.', { name: 'marina souza', store: 'Aurora' }, seq(0)), 'Oi Marina, tudo bem? Aqui é da Aurora.');
  assert.equal(renderMessage('{Oi|Olá} {nome}, tudo bem?', { name: 'marina' }, seq(0.9)), 'Olá Marina, tudo bem?');
  assert.equal(renderMessage('Oi {nome}, tudo bem?', { name: null }), 'Oi, tudo bem?');
  // apelido com emoji ou número do WhatsApp não vira "nome"
  assert.equal(renderMessage('Oi {nome}!', { name: '🔥🔥' }), 'Oi!');
  assert.equal(renderMessage('{nome}, chegou novidade', { name: '5514999' }), 'Chegou novidade');
  // trechos aninhados
  assert.equal(renderMessage('{Oi|Olá {de novo|}}', {}, seq(0, 0.9)), 'Olá de novo', 'de dentro para fora');
});

test('versões: cada contato recebe uma das versões, com o aviso de como sair', () => {
  const r = composeFor(['Versão A', 'Versão B'], { name: 'Ana' }, true, seq(0.6, 0));
  assert.equal(r.variant, 1);
  assert.match(r.text, /^Versão B\n\n.*SAIR/);
  assert.equal(composeFor(['Só uma'], {}, false).text, 'Só uma');
});

test('mensagem com problema não dispara', () => {
  assert.match(messageProblems([])!, /Escreva/);
  assert.match(messageProblems(['ok', '  '])!, /vazia/);
  assert.match(messageProblems(['x'.repeat(LIMITS.maxMessageChars + 1)])!, /caracteres/);
  assert.match(messageProblems(['Oi {nome'])!, /chaves/);
  assert.equal(messageProblems(['Oi {nome}, {tudo bem|como vai}?']), null);
});

test('SAIR e parecidos: pedido de sair; frase comum não', () => {
  for (const t of ['SAIR', 'sair', 'Sair.', 'parar', 'Pare por favor', 'stop', 'não quero mais receber', 'Nao quero mais', 'me tira da lista', 'descadastrar']) assert.equal(isOptOut(t), true, t);
  for (const t of ['quero sair às 18h', 'vou parar aí na loja', 'tem o iPhone 13?', '', 'para quando chega o 15?']) assert.equal(isOptOut(t), false, t);
});

test('ritmo: nada passa dos limites seguros', () => {
  const p = sanitizePace({ dailyLimit: 5000, gapMinS: 1, gapMaxS: 0, windowStart: 20 * 60, windowEnd: 19 * 60, days: [9, -1] as number[] });
  assert.equal(p.dailyLimit, LIMITS.maxDaily);
  assert.equal(p.gapMinS, LIMITS.minGapS);
  assert.ok(p.gapMaxS >= p.gapMinS);
  assert.ok(p.windowEnd >= p.windowStart + 30);
  assert.deepEqual(p.days, DEFAULT_PACE.days, 'dias inválidos voltam ao padrão');
  assert.deepEqual(sanitizePace(undefined), DEFAULT_PACE);
  const a = sanitizeAudience({ segments: ['rec', 'hack'], lastContact: { kind: 'x' as any, days: -4 } });
  assert.deepEqual(a.segments, ['rec']);
  assert.deepEqual(a.lastContact, { kind: 'any', days: 1 });
});

test('janela: dentro manda agora; fora espera a próxima abertura (pula domingo)', () => {
  const pace = { ...DEFAULT_PACE, windowStart: 9 * 60, windowEnd: 18 * 60, days: [1, 2, 3, 4, 5, 6] };
  const fri14 = br('2026-11-20T14:05:00');
  assert.equal(windowGate(fri14, pace, TZ), fri14);
  // sexta 19h → sábado 9h (+ até 20 min de folga)
  const sat = windowGate(br('2026-11-20T19:00:00'), pace, TZ, seq(0));
  assert.equal(sat, br('2026-11-21T09:00:00'));
  // sábado 18h30 → segunda 9h (domingo fora)
  const mon = windowGate(br('2026-11-21T18:30:00'), pace, TZ, seq(1));
  assert.equal(mon, br('2026-11-23T09:00:00') + 20 * 60_000);
  // madrugada → mesmo dia, 9h
  assert.equal(windowGate(br('2026-11-24T03:00:00'), pace, TZ, seq(0)), br('2026-11-24T09:00:00'));
  assert.equal(dayStart(fri14, TZ), br('2026-11-20T00:00:00'));
});

test('intervalo sorteado entre o mínimo e o máximo, com pausa maior a cada lote', () => {
  const pace = { ...DEFAULT_PACE, gapMinS: 100, gapMaxS: 200 };
  assert.equal(nextGap(pace, 3, 10, seq(0)).ms, 100_000);
  assert.equal(nextGap(pace, 3, 10, seq(1)).ms, 200_000);
  const brk = nextGap(pace, 10, 10, seq(0));
  assert.equal(brk.ms, 100_000 + LIMITS.breakMinutes[0] * 60_000);
  assert.equal(brk.sentSinceBreak, 0);
  assert.ok(brk.breakEvery >= LIMITS.breakEvery[0] && brk.breakEvery <= LIMITS.breakEvery[1]);
});

test('estimativa: limite diário por chip e dias sem disparo', () => {
  const pace = { ...DEFAULT_PACE, dailyLimit: 40 };
  assert.equal(estimateDays(0, 1, pace), 0);
  assert.equal(estimateDays(40, 1, pace), 2, '1 dia de envio vira 2 no calendário com 6 dias por semana');
  assert.ok(estimateDays(400, 2, pace) < estimateDays(400, 1, pace), 'mais chips, menos dias');
});
