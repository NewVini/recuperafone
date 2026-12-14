import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { busyFromIcs } from '../../src/infrastructure/calendar/ics';
import { HttpCalendarGateway } from '../../src/infrastructure/calendar/HttpCalendarGateway';
import { freeSlots, pickOffer, sanitizeAgenda, slotLabel, durationLabel } from '../../src/domain/agenda';
import { referenceBlocks, buildSystemPrompt } from '../../src/domain/promptBuilder';
import { defaultAIProfile } from '../../src/domain/aiProfile';

const at = (s: string) => Date.parse(`${s}:00-03:00`);
const TZ = -180;

test('iCal: repetição semanal com fuso, exceção, ocorrência movida, dia inteiro livre e cancelado', () => {
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'BEGIN:VEVENT', 'UID:semanal', 'DTSTART;TZID=America/Sao_Paulo:20261102T100000', 'DTEND;TZID=America/Sao_Paulo:20261102T110000',
    'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T235959Z', 'EXDATE;TZID=America/Sao_Paulo:20261123T100000',
    'BEGIN:VALARM', 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:semanal', 'RECURRENCE-ID;TZID=America/Sao_Paulo:20261125T100000', 'DTSTART;TZID=America/Sao_Paulo:20261125T150000', 'DTEND;TZID=America/Sao_Paulo:20261125T160000', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:feriado', 'DTSTART;VALUE=DATE:20261124', 'DTEND;VALUE=DATE:20261125', 'TRANSP:TRANSPARENT', 'SUMMARY:Aniversário', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:cancelado', 'DTSTART:20261124T130000Z', 'DTEND:20261124T140000Z', 'STATUS:CANCELLED', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:utc', 'DTSTART:20261124T170000Z', 'DURATION:PT1H30M', 'SUMMARY:Reunião com', ' texto dobrado', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:diainteiro', 'DTSTART;VALUE=DATE:20261126', 'DTEND;VALUE=DATE:20261127', 'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const busy = busyFromIcs(ics, at('2026-11-23T00:00'), at('2026-11-28T00:00'), TZ);
  const show = busy.map((b) => `${new Date(b.start - 3 * 3600_000).toISOString().slice(5, 16)}→${new Date(b.end - 3 * 3600_000).toISOString().slice(11, 16)}`);
  assert.deepEqual(show, [
    // segunda 23/11 10h saiu (EXDATE); terça 14h–15h30 (UTC 17h); quarta 25/11 foi movida para 15h; quinta 26/11 dia inteiro
    '11-24T14:00→15:30',
    '11-25T15:00→16:00',
    '11-26T00:00→00:00',
  ]);
});

test('regras: 1h30 cabe inteiro na janela, respeita folga, almoço e limite por dia', () => {
  const r = sanitizeAgenda({ enabled: true, durationMin: 90, bufferMin: 30, days: [1], start: '09:00', end: '13:00', lunch: { start: '12:00', end: '13:00' }, minNoticeMin: 0, horizonDays: 14, stepMin: 30, maxPerDay: 1 });
  const now = at('2026-11-20T14:05');
  const busy = [{ start: at('2026-11-23T10:00'), end: at('2026-11-23T10:30') }];
  // 09:00–10:30 encosta (folga 30); 10:30 em diante não cabe antes do almoço → nada na segunda 23/11; segunda 30/11 às 09:00
  const s = freeSlots(r, busy, now, TZ);
  assert.equal(slotLabel(s[0], now, TZ), 'segunda-feira (seg, 30/11) às 09:00');
  // reunião já marcada no dia conta no limite de 1 por dia
  const s2 = freeSlots(r, [{ start: at('2026-11-30T11:00'), end: at('2026-11-30T11:30'), meeting: true }], now, TZ);
  assert.ok(!s2.some((x) => x >= at('2026-11-30T00:00') && x < at('2026-12-01T00:00')));
  assert.equal(durationLabel(90), '1h30'); assert.equal(durationLabel(60), '1h'); assert.equal(durationLabel(45), '45 min');
  // sugestão: manhã e tarde (ou outro dia)
  const many = [at('2026-11-23T09:00'), at('2026-11-23T09:30'), at('2026-11-23T14:00'), at('2026-11-24T09:00')];
  assert.deepEqual(pickOffer(many, 2, TZ), [at('2026-11-23T09:00'), at('2026-11-23T14:00')]);
});

test('contexto: os arquivos de referência vão inteiros para a IA (até 60 mil caracteres no total)', () => {
  const md = '# Contexto completo da Frotak\n' + 'Linha de conteúdo do SDR. '.repeat(1450) + '\nFIM-DO-ARQUIVO';
  assert.ok(md.length > 37_000);
  const p = { ...defaultAIProfile('Frotak'), businessContext: 'C'.repeat(2896) + 'FIM-DO-CONTEXTO', references: [{ id: 'r1', name: 'contexto-sdr-frotak.md', kind: 'outro' as const, text: md }] };
  const sys = buildSystemPrompt({ storeName: 'Frotak', profile: p, products: [], customer: null, nowLabel: 'seg, 14/12/2026 15:27' });
  assert.ok(sys.includes('FIM-DO-ARQUIVO'), 'o arquivo .md vai até o fim');
  assert.ok(sys.includes('FIM-DO-CONTEXTO'), 'o contexto do negócio vai inteiro');
  const blocks = referenceBlocks([{ name: 'a', text: 'x'.repeat(50_000) }, { name: 'b', text: 'y'.repeat(20_000) }, { name: 'c', text: 'z' }]);
  assert.deepEqual(blocks.map((b) => [b.name, b.text.length, b.full]), [['a', 50_000, true], ['b', 10_000, false], ['c', 0, false]]);
});

test('conexões: Google (conta de serviço assinada), Calendly em blocos de 7 dias e iCal sem endereço interno', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const seen: string[] = [];
  const srv = createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const url = new URL(req.url!, 'http://x');
    seen.push(`${req.method} ${url.pathname}`);
    const json = (code: number, j: unknown) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (url.pathname === '/token') {
      const jwt = new URLSearchParams(body).get('assertion')!;
      const [h, c, sig] = jwt.split('.');
      const ok = createVerify('RSA-SHA256').update(`${h}.${c}`).verify(publicKey, Buffer.from(sig.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
      const claims = JSON.parse(Buffer.from(c, 'base64').toString());
      return ok && claims.scope === 'https://www.googleapis.com/auth/calendar' ? json(200, { access_token: 'tok', expires_in: 3600 }) : json(400, { error: 'invalid_grant' });
    }
    if (req.headers.authorization !== 'Bearer tok' && !String(req.headers.authorization).startsWith('Bearer cal_')) return json(401, {});
    if (url.pathname === '/calendar/v3/freeBusy') {
      const b = JSON.parse(body);
      if (b.items[0].id === 'naocompartilhada@x.com') return json(200, { calendars: { [b.items[0].id]: { errors: [{ domain: 'global', reason: 'notFound' }], busy: [] } } });
      return json(200, { calendars: { [b.items[0].id]: { busy: [{ start: '2026-11-23T12:00:00Z', end: '2026-11-23T13:00:00Z' }] } } });
    }
    if (url.pathname.endsWith('/events') && req.method === 'POST') { const b = JSON.parse(body); return json(200, { id: 'ev1', htmlLink: 'https://calendar.google.com/e/ev1', echo: b }); }
    if (url.pathname === '/users/me') return json(200, { resource: { uri: 'https://api.calendly.com/users/U1', name: 'Lucas', scheduling_url: 'https://calendly.com/lucas' } });
    if (url.pathname === '/event_type_available_times') {
      const a = Date.parse(url.searchParams.get('start_time')!); const b = Date.parse(url.searchParams.get('end_time')!);
      if (b - a > 7 * 86_400_000) return json(400, { message: 'range too long' });
      return json(200, { collection: [{ status: 'available', start_time: new Date(a + 86_400_000).toISOString(), scheduling_url: 'https://calendly.com/lucas/x' }] });
    }
    return json(404, {});
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
  const base = `http://127.0.0.1:${(srv.address() as any).port}`;
  try {
    const sa = JSON.stringify({ client_email: 'rf@proj.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
    const now = at('2026-11-20T14:05');
    const gw = new HttpCalendarGateway({ googleServiceAccount: Buffer.from(sa).toString('base64'), googleApiUrl: base, googleTokenUrl: `${base}/token`, calendlyApiUrl: base }, fetch, () => now);
    assert.equal(gw.googleServiceEmail(), 'rf@proj.iam.gserviceaccount.com');
    const busy = await gw.googleBusy('loja@gmail.com', now, now + 7 * 86_400_000);
    assert.deepEqual(busy, [{ start: at('2026-11-23T09:00'), end: at('2026-11-23T10:00') }]);
    await assert.rejects(gw.googleBusy('naocompartilhada@x.com', now, now + 86_400_000), /não está compartilhada com rf@proj/);
    assert.deepEqual(await gw.googleCreateEvent('loja@gmail.com', { summary: 'Reunião com Ana', description: '', start: now, end: now + 3600_000 }), { id: 'ev1', link: 'https://calendar.google.com/e/ev1' });
    // 14 dias = 2 consultas de até 7 dias
    const slots = await gw.calendlySlots('cal_x', 'https://api.calendly.com/event_types/E1', now, now + 14 * 86_400_000);
    assert.equal(slots.length, 2);
    assert.equal(seen.filter((x) => x === 'GET /event_type_available_times').length, 2);
    assert.equal((await gw.calendlyMe('cal_x')).name, 'Lucas');
    // endereço iCal colado pela loja não pode apontar para a rede interna
    const strict = new HttpCalendarGateway({}, fetch, () => now);
    await assert.rejects(strict.icsBusy('https://127.0.0.1/a.ics', now, now + 1, TZ), /Endereço da agenda inválido/);
    await assert.rejects(strict.icsBusy('http://calendar.google.com/a.ics', now, now + 1, TZ), /https/);
    assert.equal(new HttpCalendarGateway({}, fetch).googleServiceEmail(), null);
  } finally { srv.close(); }
});
