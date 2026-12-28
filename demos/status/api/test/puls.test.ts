import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { create } from '../src/server.ts';
import { Store } from '../src/store.ts';
import { dayOf, level, Watch } from '../src/watch.ts';

const ok = (at: number, ms = 50) => ({ at, ms, error: null });
const bad = (at: number) => ({ at, ms: 5, error: 'HTTP 503' });

test('одна ошибка не сбой, две подряд — сбой с начала первой', () => {
  const w = new Watch();
  assert.equal(w.state, 'unknown');
  assert.deepEqual([w.add(ok(1)), w.add(bad(2)), w.add(ok(3)), w.add(bad(4))], [null, null, null, null]);
  assert.equal(w.state, 'up');
  assert.deepEqual(w.add(bad(5)), { type: 'open', at: 4, error: 'HTTP 503' });
  assert.equal(w.add(bad(6)), null);
  assert.equal(w.add(ok(7)), null);
  assert.equal(w.state, 'down');
  assert.deepEqual(w.add(ok(8)), { type: 'close', at: 7 });
  w.add(ok(9, 1500)); assert.equal(w.state, 'up');
  w.add(ok(10, 1500)); assert.equal(w.state, 'slow');
});

test('уровень отрезка', () => {
  assert.equal(level({ total: 2, fails: 0, slow: 0, ms: 1 }), 0);
  assert.equal(level({ total: 2880, fails: 1, slow: 0, ms: 1 }), 1);
  assert.equal(level({ total: 2, fails: 1, slow: 0, ms: 1 }), 2);
  assert.equal(level({ total: 3, fails: 0, slow: 2, ms: 1 }), 1);
});

test('история: отрезки, пропуски и дни по Берлину', () => {
  const s = new Store(':memory:'), now = Date.parse('2026-07-01T22:30:10Z'); // в Берлине уже 2 июля
  assert.equal(dayOf(now), '2026-07-02');
  s.add('a', ok(now - 1000, 100)); s.add('a', ok(now - 2000, 300)); s.add('a', bad(now - 5 * 60_000)); s.add('a', ok(now - 3 * 3600_000));
  const h = s.history('a', 'hour', now);
  assert.equal(h.length, 60);
  assert.deepEqual(h[59], { total: 2, fails: 0, slow: 0, ms: 200 });
  assert.deepEqual(h[54], { total: 1, fails: 1, slow: 0, ms: 0 });
  assert.equal(h.filter(Boolean).length, 2);
  const q = s.history('a', 'quarter', now);
  assert.equal(q[89]!.total, 3); assert.equal(q[88]!.total, 1); assert.equal(q[87], null);
  s.clean(now + 3 * 864e5);
  assert.equal(s.recent('a', 9).length, 0); assert.equal(s.history('a', 'quarter', now)[89]!.total, 3);
});

test('настоящий сервер падает и поднимается, сбой переживает перезапуск монитора', async (t) => {
  let code = 200;
  const target = http.createServer((_, res) => { res.writeHead(code).end('привет'); });
  await new Promise<void>((r) => { target.listen(0, '127.0.0.1', r); });
  t.after(() => { target.close(); target.closeAllConnections(); });
  const url = `http://127.0.0.1:${(target.address() as AddressInfo).port}/`;
  const { mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), path = await import('node:path');
  const dir = mkdtempSync(path.join(tmpdir(), 'puls-')); t.after(() => { rmSync(dir, { recursive: true, force: true }); });
  const make = () => create({ file: path.join(dir, 'a.db'), site: 'http://x', every: 1e6, targets: { one: { url, expect: 'привет' }, two: { url, expect: 'пока' } } });
  let app = make();
  await app.checkAll(); await sleep(3); await app.checkAll();
  assert.deepEqual(app.store.incidents().map((i) => [i.service, i.error, i.end]), [['two', 'CONTENT', null]]);
  code = 500; await sleep(3); await app.checkAll(); await sleep(3); await app.checkAll();
  assert.equal(app.store.isDown('one'), true);
  app.store.db.close(); app = make();
  code = 200; await sleep(3); await app.checkAll(); await sleep(3); await app.checkAll();
  assert.equal(app.store.isDown('one'), false); assert.equal(app.store.isDown('two'), true);
  app.store.db.close();
});

test('поток, учебный сбой и защита', async (t) => {
  const app = create({ file: ':memory:', site: 'http://127.0.0.1:9', every: 1e6, labEvery: 40, targets: {} });
  const base = `http://127.0.0.1:${await app.start(0, '127.0.0.1')}/api/status/`;
  t.after(() => app.stop());
  type View = { room: string; state: string; notes: { type: string }[] };
  const listen = async () => {
    const r = await fetch(`${base}live`), reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    const until = async (good: (v: View) => boolean) => {
      for (;;) {
        for (const m of text.matchAll(/event: lab\ndata: (.*)\n\n/g)) { const v = JSON.parse(m[1]!) as View; if (good(v)) return v; }
        const { value, done } = await reader.read(); if (done) throw new Error('поток закрыт'); text += value;
      }
    };
    return { until };
  };
  const post = (body: unknown) => fetch(`${base}lab`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.status);
  const a = await listen(), b = await listen();
  const { room } = await a.until((v) => v.state === 'up'), other = await b.until(() => true);
  assert.notEqual(room, other.room);
  assert.equal(await post({ room, mode: 'off' }), 200);
  await a.until((v) => v.state === 'down');
  assert.equal(await post({ room, mode: 'ok' }), 200);
  const end = await a.until((v) => v.notes.some((n) => n.type === 'close'));
  assert.deepEqual(end.notes.map((n) => n.type), ['start', 'fail', 'open', 'answer', 'close']);
  assert.equal((await b.until(() => true)).state === 'down', false);
  assert.equal(await post({ room, mode: 'rm' }), 400);
  assert.equal(await post({ room: 'x', mode: 'ok' }), 404);
  assert.equal((await fetch(`${base}history?range=constructor`)).status, 400);
  assert.equal((await fetch(`${base}history?range=hour`)).status, 200);
  const more = await Promise.all(Array.from({ length: 6 }, () => fetch(`${base}live`)));
  assert.equal(more.filter((r) => r.status === 429).length, 2);
});
