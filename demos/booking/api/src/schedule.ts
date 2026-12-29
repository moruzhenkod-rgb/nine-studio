// Правила расписания без сети и фреймворка: кто работает, какое время свободно, можно ли записать.
// Время — минуты от полуночи, даты — «ГГГГ-ММ-ДД», всё по часам салона (Берлин).

export const OPEN = 10 * 60;
export const CLOSE = 20 * 60;
export const STEP = 30;
export const DAYS_AHEAD = 14;
const LEAD = 20; // записаться можно не позже чем за 20 минут
const MAX_OWN = 40;

export interface Service { id: string; ru: string; de: string; en: string; minutes: number; price: number }
export interface Master { id: string; name: string; skills: string[]; dayOff: number; lunch: number }
export interface Appointment { id: string; date: string; start: number; minutes: number; serviceId: string; masterId: string; guest: string; own: boolean }

export const SERVICES: Service[] = [
  { id: 'cut', ru: 'Стрижка', de: 'Haarschnitt', en: 'Haircut', minutes: 60, price: 38 },
  { id: 'machine', ru: 'Стрижка машинкой', de: 'Maschinenschnitt', en: 'Clipper cut', minutes: 30, price: 24 },
  { id: 'beard', ru: 'Борода', de: 'Bart', en: 'Beard', minutes: 30, price: 22 },
  { id: 'both', ru: 'Стрижка и борода', de: 'Haarschnitt und Bart', en: 'Haircut and beard', minutes: 90, price: 55 },
  { id: 'kids', ru: 'Детская стрижка', de: 'Kinderhaarschnitt', en: 'Kids’ haircut', minutes: 30, price: 26 },
];
export const MASTERS: Master[] = [
  { id: 'lev', name: 'Lev', skills: ['cut', 'machine', 'beard', 'both'], dayOff: 1, lunch: 13 * 60 },
  { id: 'dana', name: 'Dana', skills: ['cut', 'machine', 'kids'], dayOff: 3, lunch: 13 * 60 + 30 },
  { id: 'timo', name: 'Timo', skills: ['cut', 'machine', 'beard', 'both', 'kids'], dayOff: 2, lunch: 14 * 60 },
];
const GUESTS = ['Max', 'Jonas', 'Elias', 'Paul', 'Emil', 'Anton', 'Oskar', 'Felix', 'Karl', 'Leon', 'Mila', 'Ida', 'Noah', 'Artur', 'Mark', 'Theo', 'Hugo', 'Erik'];

export class Refusal extends Error {
  code: 'TAKEN' | 'CLOSED' | 'SKILL' | 'PAST' | 'LIMIT' | 'BAD' | 'GONE';
  constructor(code: Refusal['code']) { super(code); this.code = code; }
}

const service = (id: string) => SERVICES.find((s) => s.id === id);
const master = (id: string) => MASTERS.find((m) => m.id === id);
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
export const works = (m: Master, date: string) => weekday(date) !== 0 && weekday(date) !== m.dayOff;

/** Сегодняшняя дата и минуты по часам салона */
export function salonNow(ms: number): { date: string; minute: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Повторяемая случайность: один и тот же день у всех заполнен одинаково */
function random(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Своё расписание у каждого посетителя: чужих записей и имён он не видит */
export class Room {
  private days = new Map<string, Appointment[]>();
  private requests = new Map<string, Appointment>();
  private counter = 0;
  private clock: () => number;
  constructor(clock: () => number = Date.now) { this.clock = clock; }

  dates(): string[] {
    const { date } = salonNow(this.clock());
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(date, i));
  }
  day(date: string): Appointment[] {
    if (!this.dates().includes(date)) throw new Refusal('BAD');
    let list = this.days.get(date);
    if (!list) this.days.set(date, list = this.seed(date));
    return list;
  }
  private seed(date: string): Appointment[] {
    const out: Appointment[] = [];
    for (const m of MASTERS) {
      if (!works(m, date)) continue;
      const r = random(`${date}/${m.id}`);
      const busy = 0.3 + r() * 0.35;
      for (let t = OPEN; t < CLOSE;) {
        const s = service(m.skills[Math.floor(r() * m.skills.length)])!;
        if (r() < busy && this.fits(out, m, t, s.minutes)) {
          out.push({ id: `s${date}-${m.id}-${t}`, date, start: t, minutes: s.minutes, serviceId: s.id, masterId: m.id, guest: GUESTS[Math.floor(r() * GUESTS.length)], own: false });
          t += s.minutes;
        } else t += STEP;
      }
    }
    return out;
  }
  private fits(list: Appointment[], m: Master, start: number, minutes: number, except?: string): boolean {
    const end = start + minutes;
    if (start < OPEN || end > CLOSE || start % STEP) return false;
    if (start < m.lunch + STEP && end > m.lunch) return false;
    return !list.some((a) => a.masterId === m.id && a.id !== except && start < a.start + a.minutes && end > a.start);
  }
  private past(date: string, start: number) {
    const now = salonNow(this.clock());
    return date < now.date || (date === now.date && start < now.minute + LEAD);
  }
  private free(date: string, s: Service, masterId: string | null, start: number): Master[] {
    if (this.past(date, start)) return [];
    const list = this.day(date);
    return MASTERS.filter((m) => (!masterId || m.id === masterId) && m.skills.includes(s.id) && works(m, date) && this.fits(list, m, start, s.minutes));
  }

  slots(date: string, serviceId: string, masterId: string | null) {
    const s = service(serviceId);
    if (!s) throw new Refusal('BAD');
    this.day(date);
    return Array.from({ length: (CLOSE - OPEN) / STEP }, (_, i) => OPEN + i * STEP)
      .map((start) => ({ start, free: this.free(date, s, masterId, start).length > 0 }));
  }

  book(input: { date: string; start: number; serviceId: string; masterId?: string | null; guest: string; requestId: string }): { appointment: Appointment; fresh: boolean } {
    const again = this.requests.get(input.requestId);
    if (again) return { appointment: again, fresh: false }; // повтор из-за плохой связи
    const s = service(input.serviceId);
    const guest = input.guest.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40);
    if (!s || !guest || !input.requestId || input.requestId.length > 60 || (input.masterId && !master(input.masterId))) throw new Refusal('BAD');
    if (this.requests.size >= MAX_OWN) throw new Refusal('LIMIT');
    const list = this.day(input.date);
    if (this.past(input.date, input.start)) throw new Refusal('PAST');
    // «Любой мастер» — тот, у кого в этот день меньше работы
    const load = (m: Master) => list.filter((a) => a.masterId === m.id).reduce((n, a) => n + a.minutes, 0);
    const m = this.free(input.date, s, input.masterId || null, input.start).sort((a, b) => load(a) - load(b))[0];
    if (!m) throw new Refusal('TAKEN');
    const appointment: Appointment = { id: `b${++this.counter}`, date: input.date, start: input.start, minutes: s.minutes, serviceId: s.id, masterId: m.id, guest, own: true };
    list.push(appointment);
    this.requests.set(input.requestId, appointment);
    return { appointment, fresh: true };
  }
  private find(date: string, id: string) {
    const a = this.day(date).find((x) => x.id === id);
    if (!a) throw new Refusal('GONE');
    return a;
  }
  move(date: string, id: string, masterId: string, start: number): Appointment {
    const a = this.find(date, id);
    const m = master(masterId);
    if (!m) throw new Refusal('BAD');
    if (!m.skills.includes(a.serviceId)) throw new Refusal('SKILL');
    if (!works(m, date)) throw new Refusal('CLOSED');
    if (!this.fits(this.day(date), m, start, a.minutes, id)) throw new Refusal('TAKEN');
    a.masterId = masterId;
    a.start = start;
    return a;
  }
  cancel(date: string, id: string): Appointment {
    const a = this.find(date, id);
    this.days.set(date, this.day(date).filter((x) => x !== a));
    return a;
  }
}

/** Комнаты посетителей: живут в памяти, лишние вытесняются */
export class Rooms {
  private map = new Map<string, Room>();
  private limit: number;
  constructor(limit = 400) { this.limit = limit; }
  get(key: unknown): Room {
    if (typeof key !== 'string' || !/^[\w-]{20,40}$/.test(key)) throw new Refusal('BAD');
    const room = this.map.get(key) ?? new Room();
    this.map.delete(key); // недавно использованные — в конец
    this.map.set(key, room);
    if (this.map.size > this.limit) this.map.delete(this.map.keys().next().value!);
    return room;
  }
}
