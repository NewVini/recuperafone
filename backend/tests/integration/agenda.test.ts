import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { FakeCalendar } from '../helpers/fakeCalendar';

// relógio dos testes: sexta, 20/11/2026 14:05 (Brasília)
const T = 't_aurora';
const INST = 'rf-t_aurora';
const at = (s: string) => Date.parse(`${s}:00-03:00`);
const RULES = { enabled: true, durationMin: 90, bufferMin: 15, days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00', lunch: { start: '12:00', end: '13:00' }, minNoticeMin: 120, horizonDays: 14, stepMin: 30, offer: 2 };

async function setup() {
  const ctx = await startTestApp({ seed: true });
  const cal = new FakeCalendar();
  ctx.app.deps.calendar = cal;
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
  const say = async (from: string, text: string) => {
    const before = ctx.fake.sent.length;
    const r = await ctx.fake.receive(INST, from, text, 'Cliente Teste');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return { conv: r.body.results[0].conversationId as string, reply: ctx.fake.sent.slice(before).map((m: any) => m.text ?? '').join('\n') };
  };
  return { ctx, cal, owner, say, d: ctx.app.deps };
}

test('agenda: regras da loja (1h30, dias, almoço, antecedência) viram os horários livres que a IA oferece', async () => {
  const { ctx, owner } = await setup();
  try {
    const off = await owner.get('/api/v1/agenda');
    assert.equal(off.status, 200);
    assert.equal(off.body.rules.enabled, false);
    const r = await owner.put('/api/v1/agenda', { rules: RULES });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.rules.durationMin, 90);
    const p = r.body.preview;
    assert.equal(p.duration, '1h30');
    // hoje 14:05 + 2h de antecedência: o primeiro horário que cabe inteiro até 18:00 é 16:30
    assert.equal(p.next[0].start, '2026-11-20T16:30');
    // fim de semana fica de fora; segunda começa às 09:00; nada encosta no almoço (12–13h)
    const mon = p.next.filter((x: any) => x.start.startsWith('2026-11-23')).map((x: any) => x.start.slice(11));
    assert.deepEqual(mon.slice(0, 4), ['09:00', '09:30', '10:00', '10:30']);
    assert.ok(!mon.includes('11:00') && !mon.includes('12:00') && mon.includes('13:00') && mon.at(-1) === '16:30');
    assert.ok(!p.next.some((x: any) => /2026-11-2[12]/.test(x.start)), 'sábado e domingo sem reunião');
    // a sugestão: duas opções em períodos diferentes, com dia e data
    assert.deepEqual(p.offer, ['hoje (sex, 20/11) às 16:30', 'segunda-feira (seg, 23/11) às 09:00']);
    // regras inválidas são corrigidas, não quebram
    const bad = await owner.put('/api/v1/agenda', { rules: { start: '18:00', end: '09:00', days: [9] } });
    assert.equal(bad.status, 400, 'dia fora de 0..6 é recusado na entrada');
    // atendente não muda a agenda
    const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
    assert.equal((await bia.put('/api/v1/agenda', { rules: { enabled: false } })).status, 403);
  } finally { await ctx.stop(); }
});

test('agenda: a IA oferece o horário livre de verdade, marca o escolhido (Google Agenda) e não marca duas vezes', async () => {
  const { ctx, cal, owner, say, d } = await setup();
  try {
    const tag = (await owner.post('/api/v1/tags', { name: 'reuniao' })).body.id;
    await owner.put('/api/v1/agenda', { rules: { ...RULES, tagOnBook: tag } });
    // Google Agenda pela conta de serviço: segunda das 09:00 às 11:00 está ocupada lá
    cal.googleBusyList = [{ start: at('2026-11-23T09:00'), end: at('2026-11-23T11:00') }, { start: at('2026-11-20T16:00'), end: at('2026-11-20T17:00') }];
    const g = await owner.put('/api/v1/agenda/google', { mode: 'service', calendarId: 'Lucas@Frotak.com' });
    assert.equal(g.status, 200, JSON.stringify(g.body));
    assert.equal(g.body.google.calendarId, 'lucas@frotak.com');
    assert.equal(g.body.google.serviceEmail, cal.serviceEmail);
    // a sugestão já desconta o que está ocupado no Google (e a folga de 15 min)
    assert.equal(g.body.preview.next[0].start, '2026-11-23T13:00');

    // cliente pede reunião: a IA oferece os horários livres (não "amanhã às 8 ou às 15")
    const a = await say('5585911110001', 'Quero marcar uma reunião de demonstração');
    assert.match(a.reply, /segunda-feira \(seg, 23\/11\) às 13:00/);
    assert.doesNotMatch(a.reply, /23\/11\) às (09|10):|16:30/, 'nada do que está ocupado no Google');
    // o prompt leva a duração e a lista de livres
    const llm: any = (d.llm as any).forTenant(T);
    const sys = llm.calls?.at(-1)?.system ?? '';
    if (sys) { assert.match(sys, /Cada reunião dura 1h30/); assert.match(sys, /seg, 23\/11: 13:00, 13:30/); }

    // escolhe um horário: marca no Google, avisa na conversa e põe a etiqueta
    const b = await say('5585911110001', 'Pode ser 23/11 às 14:00');
    assert.match(b.reply, /Fechado! Sua reunião ficou para segunda-feira \(seg, 23\/11\) às 14:00 \(1h30\)/);
    assert.equal(cal.created.length, 1);
    assert.equal(cal.created[0].calendarId, 'lucas@frotak.com');
    assert.equal(cal.created[0].start, at('2026-11-23T14:00'));
    assert.equal(cal.created[0].end, at('2026-11-23T15:30'));
    const det = (await owner.get(`/api/v1/conversations/${a.conv}`)).body;
    assert.equal(det.appointments.length, 1);
    assert.equal(det.appointments[0].provider, 'google');
    assert.equal(det.appointments[0].time, '14:00–15:30');
    assert.ok(det.messages.some((m: any) => /Reunião marcada pela IA: segunda-feira \(seg, 23\/11\) às 14:00 \(1h30\) · no Google Agenda/.test(m.text)));
    assert.ok(det.tags.some((t: any) => t.name === 'reuniao'), 'etiqueta posta ao marcar');

    // outro cliente tenta o mesmo horário: não marca duas vezes e recebe outras opções
    const c = await say('5585911110002', 'Quero uma reunião, pode ser 23/11 às 14:00?');
    assert.match(c.reply, /acabou de ser preenchido|Tenho/);
    assert.equal(cal.created.length, 1);
    assert.equal(d.repos.agenda.booked(T, 0, Infinity).length, 1);
    // e o horário marcado (com a folga) some da lista
    const slots = (await owner.get('/api/v1/agenda/slots')).body.next.map((x: any) => x.start);
    assert.ok(!slots.includes('2026-11-23T14:00') && !slots.includes('2026-11-23T13:00') && !slots.includes('2026-11-23T15:30'));

    // cancelar pela ficha: sai do Google e libera o horário
    const x = await owner.req('DELETE', `/api/v1/appointments/${det.appointments[0].id}`);
    assert.equal(x.status, 200, JSON.stringify(x.body));
    assert.deepEqual(cal.deleted, ['gev1']);
    assert.ok((await owner.get('/api/v1/agenda/slots')).body.next.some((x: any) => x.start === '2026-11-23T14:00'));
    // a equipe também marca pela ficha (só horário livre)
    assert.equal((await owner.post(`/api/v1/conversations/${a.conv}/appointments`, { start: '2026-11-23T09:00' })).status, 409);
    const mk = await owner.post(`/api/v1/conversations/${a.conv}/appointments`, { start: '2026-11-24T10:00' });
    assert.equal(mk.status, 200, JSON.stringify(mk.body));
    assert.equal(mk.body.source, 'team');
  } finally { await ctx.stop(); }
});

test('agenda: endereço secreto (iCal), Calendly com link do horário e agenda fora do ar', async () => {
  const { ctx, cal, owner, say } = await setup();
  try {
    await owner.put('/api/v1/agenda', { rules: RULES });
    // iCal: só lê o ocupado
    cal.icsBusyList = [{ start: at('2026-11-20T15:00'), end: at('2026-11-20T18:00') }];
    assert.equal((await owner.put('/api/v1/agenda/google', { mode: 'ics', icsUrl: 'http://inseguro/agenda.ics' })).status, 400);
    const g = await owner.put('/api/v1/agenda/google', { mode: 'ics', icsUrl: 'https://calendar.google.com/calendar/ical/x%40gmail.com/private-abc/basic.ics' });
    assert.equal(g.status, 200, JSON.stringify(g.body));
    assert.match(g.body.google.ics, /^calendar\.google\.com · …/);
    assert.ok(!JSON.stringify(g.body).includes('private-abc'), 'o endereço secreto não volta para a tela');
    assert.equal(g.body.preview.next[0].start, '2026-11-23T09:00');

    // Calendly: token pessoal → tipos de evento → escolhe um; os horários vêm do Calendly (com o link de cada um)
    assert.equal((await owner.put('/api/v1/agenda/calendly', { token: 'cal_pat_errado_' + 'y'.repeat(30) })).status, 409);
    const k = await owner.put('/api/v1/agenda/calendly', { token: cal.calendly.token });
    assert.equal(k.status, 200, JSON.stringify(k.body));
    assert.equal(k.body.calendly.user, 'Lucas Frotak');
    assert.equal(k.body.calendly.eventTypes.length, 2);
    assert.equal(k.body.calendly.eventType, null, 'com mais de um tipo, a loja escolhe');
    assert.ok(!JSON.stringify(k.body).includes(cal.calendly.token));
    cal.calendly.slots = [
      { start: at('2026-11-23T10:00'), url: 'https://calendly.com/lucas/demo/2026-11-23T10:00:00-03:00' },
      { start: at('2026-11-23T15:00'), url: 'https://calendly.com/lucas/demo/2026-11-23T15:00:00-03:00' },
    ];
    const e = await owner.put('/api/v1/agenda/calendly', { eventType: cal.calendly.types[0].uri });
    assert.equal(e.body.calendly.eventType.duration, '15 min');
    assert.equal(e.body.preview.duration, '15 min');
    assert.deepEqual(e.body.preview.next.map((x: any) => x.start), ['2026-11-23T10:00', '2026-11-23T15:00']);
    const a = await say('5585911110003', 'Queria agendar uma demonstração');
    assert.match(a.reply, /seg, 23\/11\) às 10:00/);
    const b = await say('5585911110003', 'pode ser 23/11 às 15:00');
    assert.match(b.reply, /Confirme por aqui: https:\/\/calendly\.com\/lucas\/demo\/2026-11-23T15:00/);
    const det = (await owner.get(`/api/v1/conversations/${a.conv}`)).body;
    assert.equal(det.appointments[0].provider, 'calendly');

    // agenda fora do ar: a IA não inventa horário, chama a equipe
    cal.fail.calendly = 'O Calendly respondeu 503';
    const c = await say('5585911110004', 'Quero marcar uma reunião');
    assert.doesNotMatch(c.reply, /\d{2}:\d{2}/);
    const p = (await owner.get('/api/v1/agenda/slots')).body;
    assert.equal(p.ok, false); assert.match(p.error, /Calendly: O Calendly respondeu 503/);
    // desligar o Calendly volta para as regras da loja
    cal.fail = {};
    const off = await owner.put('/api/v1/agenda/calendly', { token: null });
    assert.equal(off.body.calendly.connected, false);
    assert.equal(off.body.preview.duration, '1h30');
  } finally { await ctx.stop(); }
});

test('agenda conectada com "A IA marca reuniões" desligada (caso FrotaK): conectar liga a IA, que oferece o horário livre de verdade; sem agenda, não inventa horário', async () => {
  const { ctx, cal, owner, say } = await setup();
  try {
    // sem agenda ligada: a IA não recebe horários e o prompt proíbe inventar ("amanhã às 10h ou 15h")
    await owner.put('/api/v1/agenda', { rules: { ...RULES, enabled: false } });
    const before = await say('5579981600001', 'em quais horarios da agenda esta livre para uma reuniao?');
    assert.doesNotMatch(before.reply, /\d{1,2}(h|:\d{2})/, 'sem agenda, nenhum horário oferecido');
    // conecta o Google Agenda pelo endereço secreto com a chave desligada: a IA passa a usar a agenda
    cal.icsBusyList = [{ start: at('2026-11-20T15:00'), end: at('2026-11-20T18:00') }, { start: at('2026-11-23T09:00'), end: at('2026-11-23T12:00') }];
    const g = await owner.put('/api/v1/agenda/google', { mode: 'ics', icsUrl: 'https://calendar.google.com/calendar/ical/x%40gmail.com/private-abc/basic.ics' });
    assert.equal(g.status, 200, JSON.stringify(g.body));
    assert.equal(g.body.autoEnabled, true);
    assert.equal(g.body.rules.enabled, true);
    // a IA oferece o que está livre na agenda (sexta está ocupada; segunda só depois do almoço), com a duração da loja
    const r = await say('5579981600002', 'em quais horarios da agenda esta livre para uma reuniao?');
    assert.match(r.reply, /segunda-feira \(seg, 23\/11\) às 13:00/);
    assert.doesNotMatch(r.reply, /\b(10h|15h)\b/);
    // a chave não volta a desligar sozinha ao reconectar, e desligar pela tela continua valendo
    assert.equal((await owner.put('/api/v1/agenda', { rules: { enabled: false } })).body.rules.enabled, false);
  } finally { await ctx.stop(); }
});
