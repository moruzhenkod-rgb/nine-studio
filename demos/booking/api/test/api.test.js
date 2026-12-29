import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createClient } from 'graphql-ws';
import { CLOSE, MASTERS, OPEN, Refusal, Room, Rooms, SERVICES, salonNow, works } from '../dist/schedule.js';
import { PATH, createApp } from '../dist/app.js';

const at = (iso) => () => Date.parse(iso);
const code = (c) => (e) => e instanceof Refusal && e.code === c;
const firstFree = (room, s = 'machine', m = null) => {
  for (const date of room.dates()) { const x = room.slots(date, s, m).find((y) => y.free); if (x) return { date, start: x.start }; }
};
const book = (room, over = {}) => room.book({ serviceId: 'machine', guest: 'Test', requestId: Math.random().toString(), ...firstFree(room, over.serviceId, over.masterId), ...over });

describe('расписание', () => {
  it('часы салона — берлинские, летом и зимой', () => {
    assert.deepEqual(salonNow(Date.parse('2027-01-10T23:30:00Z')), { date: '2027-01-11', minute: 30 });
    assert.deepEqual(salonNow(Date.parse('2027-07-10T10:00:00Z')), { date: '2027-07-10', minute: 720 });
  });
  it('готовые записи не пересекаются, не попадают на обед и выходной', () => {
    const room = new Room(at('2027-03-26T06:00:00Z')); // внутри двух недель есть переход на летнее время
    assert.equal(new Set(room.dates()).size, 14);
    for (const date of room.dates()) for (const m of MASTERS) {
      const list = room.day(date).filter((a) => a.masterId === m.id).sort((a, b) => a.start - b.start);
      if (!works(m, date)) assert.equal(list.length, 0);
      list.forEach((a, i) => {
        assert.ok(a.start >= OPEN && a.start + a.minutes <= CLOSE && m.skills.includes(a.serviceId));
        assert.ok(a.start >= m.lunch + 30 || a.start + a.minutes <= m.lunch);
        if (i) assert.ok(a.start >= list[i - 1].start + list[i - 1].minutes);
      });
    }
  });
  it('каждое время, показанное свободным, можно занять, а занятое — нельзя', () => {
    const clock = at('2027-03-23T10:00:00Z');
    for (const s of SERVICES) for (const date of new Room(clock).dates().slice(0, 7)) for (const slot of new Room(clock).slots(date, s.id, null)) {
      const go = () => new Room(clock).book({ date, start: slot.start, serviceId: s.id, guest: 'A', requestId: 'r' });
      if (slot.free) assert.equal(go().appointment.start, slot.start); else assert.throws(go, Refusal);
    }
  });
  it('на одно место двоих не записать, прошедшее время закрыто', () => {
    const room = new Room(at('2027-03-23T10:00:00Z'));
    const spot = firstFree(room, 'cut', 'lev');
    book(room, { serviceId: 'cut', masterId: 'lev', ...spot });
    assert.throws(() => book(room, { serviceId: 'cut', masterId: 'lev', ...spot }), code('TAKEN'));
    assert.throws(() => book(room, { date: '2027-03-23', start: 600 }), code('PAST'));
    assert.throws(() => room.day('2030-01-01'), code('BAD'));
    assert.throws(() => book(room, { guest: ' \n ' }), code('BAD'));
  });
  it('повтор не создаёт вторую запись, лимит работает', () => {
    const room = new Room();
    const spot = firstFree(room);
    const a = book(room, { ...spot, requestId: 'same' });
    const b = book(room, { ...spot, requestId: 'same' });
    assert.equal(a.appointment, b.appointment);
    assert.equal(b.fresh, false);
    for (let i = 0; i < 39; i++) book(room);
    assert.throws(() => book(room), code('LIMIT'));
  });
  it('перенос проверяет умения, занятость и выходной; отмена освобождает время', () => {
    const room = new Room(at('2027-03-22T05:00:00Z'));
    const date = '2027-03-25';
    const spot = room.slots(date, 'beard', 'lev').find((x) => x.free);
    const { appointment: a } = book(room, { serviceId: 'beard', masterId: 'lev', date, start: spot.start });
    assert.throws(() => room.move(date, a.id, 'dana', a.start), code('SKILL'));
    assert.throws(() => room.move(date, a.id, 'lev', 13 * 60), code('TAKEN'));
    assert.throws(() => room.move(date, a.id, 'lev', CLOSE), code('TAKEN'));
    assert.throws(() => room.move(date, a.id, 'lev', a.start + 7), code('TAKEN'));
    assert.equal(room.move(date, a.id, 'lev', a.start).start, a.start);
    room.cancel(date, a.id);
    assert.ok(room.slots(date, 'beard', 'lev').find((x) => x.start === spot.start).free);
    assert.throws(() => room.cancel(date, a.id), code('GONE'));
  });
  it('комнаты разделены, лишние вытесняются', () => {
    const rooms = new Rooms(2);
    const k = (c) => c.repeat(22);
    const a = rooms.get(k('a'));
    assert.equal(rooms.get(k('a')), a);
    rooms.get(k('b')); rooms.get(k('c'));
    assert.notEqual(rooms.get(k('a')), a);
    assert.throws(() => rooms.get('short'), code('BAD'));
  });
});

describe('GraphQL и WebSocket', () => {
  let app; let url;
  const A = 'A'.repeat(22);
  const B = 'B'.repeat(22);
  const gql = async (query, variables = {}, room = A) => (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-room': room }, body: JSON.stringify({ query, variables }) })).json();
  before(async () => { app = await createApp(); await app.listen(0, '127.0.0.1'); url = `http://127.0.0.1:${app.getHttpServer().address().port}${PATH}`; });
  after(() => app.close());

  it('запись сразу приходит по подписке, но только в свою комнату', async () => {
    const got = { [A]: [], [B]: [] };
    const clients = [A, B].map((room) => {
      const c = createClient({ url: url.replace('http', 'ws'), webSocketImpl: WebSocket, connectionParams: { room }, retryAttempts: 0 });
      c.subscribe({ query: 'subscription { changed { kind appointment { id guest start } } }' }, { next: (m) => got[room].push(m.data.changed), error: (e) => got[room].push(e), complete() {} });
      return c;
    });
    await new Promise((r) => setTimeout(r, 400));
    const { data } = await gql('{ salon { dates services { id } masters { id } } }');
    let spot;
    for (const date of data.salon.dates) { const s = await gql('query($d:String!){ slots(date:$d, serviceId:"cut") { start free } }', { d: date }); const x = s.data.slots.find((y) => y.free); if (x) { spot = { date, start: x.start }; break; } }
    const input = { ...spot, serviceId: 'cut', guest: 'Anna', requestId: 'r1' };
    const r = await gql('mutation($i:BookInput!){ book(input:$i){ id guest own } }', { i: input });
    assert.equal(r.data.book.guest, 'Anna');
    await new Promise((x) => setTimeout(x, 300));
    assert.deepEqual(got[A].map((m) => [m.kind, m.appointment.guest]), [['BOOKED', 'Anna']]);
    assert.deepEqual(got[B], []);
    const other = await gql('query($d:String!){ day(date:$d){ own } }', { d: spot.date }, B);
    assert.ok(other.data.day.every((a) => !a.own));
    clients.forEach((c) => c.dispose());
  });
  it('ошибки понятны и не раскрывают внутренностей', async () => {
    const r = await gql('{ day(date:"2001-01-01"){ id } }');
    assert.deepEqual(r.errors, [{ message: 'BAD', extensions: { code: 'BAD' } }]);
    assert.equal((await gql('{ salon { now } }', {}, 'x')).errors[0].extensions.code, 'BAD');
  });
  it('пачка операций в одном запросе отклоняется', async () => {
    const many = Array.from({ length: 9 }, (_, i) => `a${i}: salon { now }`).join(' ');
    assert.match((await gql(`{ ${many} }`)).errors[0].message, /Too many/);
    assert.ok((await gql('{ salon { services { id ru de en minutes price } masters { id name skills dayOff lunch } dates now } }')).data);
  });
});
