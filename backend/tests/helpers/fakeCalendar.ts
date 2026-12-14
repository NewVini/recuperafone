import type { CalendarGateway, BusyInterval } from '../../src/ports';
import { DomainError } from '../../src/domain/errors';

/** Agendas externas de mentira (Google Agenda, iCal, Calendly) para os testes. */
export class FakeCalendar implements CalendarGateway {
  serviceEmail: string | null = 'recuperafone@projeto.iam.gserviceaccount.com';
  googleBusyList: BusyInterval[] = [];
  icsBusyList: BusyInterval[] = [];
  created: { calendarId: string; summary: string; description: string; start: number; end: number; id: string }[] = [];
  deleted: string[] = [];
  fail: { google?: string; ics?: string; calendly?: string } = {};
  calls = { googleBusy: 0, ics: 0, calendlySlots: 0 };
  calendly = {
    token: 'cal_pat_' + 'x'.repeat(40),
    me: { uri: 'https://api.calendly.com/users/U1', name: 'Lucas Frotak', schedulingUrl: 'https://calendly.com/lucas' },
    types: [
      { uri: 'https://api.calendly.com/event_types/E15', name: 'Demonstração 15 min', durationMin: 15, schedulingUrl: 'https://calendly.com/lucas/demo' },
      { uri: 'https://api.calendly.com/event_types/E60', name: 'Reunião 1h', durationMin: 60, schedulingUrl: 'https://calendly.com/lucas/1h' },
    ],
    slots: [] as { start: number; url: string | null }[],
  };

  googleServiceEmail() { return this.serviceEmail; }
  async googleBusy(calendarId: string, from: number, to: number) {
    this.calls.googleBusy++;
    if (this.fail.google) throw new DomainError('CONFLICT', this.fail.google);
    if (!calendarId.includes('@')) throw new DomainError('CONFLICT', 'não compartilhada');
    return this.googleBusyList.filter((b) => b.end > from && b.start < to);
  }
  async googleCreateEvent(calendarId: string, ev: { summary: string; description: string; start: number; end: number }) {
    const id = `gev${this.created.length + 1}`;
    this.created.push({ calendarId, ...ev, id });
    return { id, link: `https://calendar.google.com/event?eid=${id}` };
  }
  async googleDeleteEvent(_calendarId: string, eventId: string) { this.deleted.push(eventId); }
  async icsBusy(url: string, from: number, to: number) {
    this.calls.ics++;
    if (this.fail.ics) throw new DomainError('CONFLICT', this.fail.ics);
    if (!/^https:\/\//.test(url)) throw new DomainError('VALIDATION', 'Use o endereço que começa com https://');
    return this.icsBusyList.filter((b) => b.end > from && b.start < to);
  }
  private auth(token: string) { if (this.fail.calendly) throw new DomainError('CONFLICT', this.fail.calendly); if (token !== this.calendly.token) throw new DomainError('CONFLICT', 'O Calendly recusou o token'); }
  async calendlyMe(token: string) { this.auth(token); return this.calendly.me; }
  async calendlyEventTypes(token: string) { this.auth(token); return this.calendly.types; }
  async calendlySlots(token: string, _et: string, from: number, to: number) { this.auth(token); this.calls.calendlySlots++; return this.calendly.slots.filter((s) => s.start >= from && s.start < to); }
  async calendlyBusy(token: string) { this.auth(token); return []; }
}
