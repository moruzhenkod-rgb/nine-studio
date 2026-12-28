const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createVisits, sourceOf } = require('../lib/visits');

const PC = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Mobile Safari';
const NOW = Date.parse('2026-12-28T15:00:00Z'); // 16:00 в Берлине
const H = 3600e3;

test('источник', () => {
  const s = (o) => sourceOf({ ua: PC, host: 'ninestudio.atas-team.com', ...o });
  assert.equal(s({}), 'direct');
  assert.equal(s({ ref: 'https://ninestudio.atas-team.com/demos/sales/' }), 'direct');
  assert.equal(s({ ref: 'https://l.threads.com/?u=x' }), 'threads');
  assert.equal(s({ ref: 'https://www.threads.net/@a' }), 'threads');
  assert.equal(s({ ua: 'Mozilla/5.0 (iPhone) Barcelona 400.0' }), 'threads');
  assert.equal(s({ from: 'threads', ref: 'https://google.de/' }), 'threads');
  assert.equal(s({ from: '<script>', ref: 'https://www.google.de/' }), 'google');
  assert.equal(s({ ref: 'https://notthreads.com/' }), 'notthreads.com');
  assert.equal(s({ ref: 'javascript:alert(1)' }), 'direct');
});

test('гости, просмотры, дни, роботы и повторы', () => {
  const v = createVisits(':memory:');
  const add = (o, at = NOW) => v.add({ ip: '1.1.1.1', ua: PC, page: '/', ...o }, at);
  assert.equal(add({ from: 'threads' }, NOW - H), true);
  assert.equal(add({}, NOW - H + 5000), false, 'повтор');
  assert.equal(add({ page: '/demos/sales/' }, NOW - H + 6000), true);
  assert.equal(add({ page: 'p:1', view: false }, NOW - H + 7000), true);
  assert.equal(add({ ua: PHONE }, NOW - 1000), true);
  assert.equal(add({ ua: 'facebookexternalhit/1.1' }), false);
  assert.equal(add({ ua: 'Mozilla/5.0 HeadlessChrome' }), false);
  assert.equal(add({ ua: '' }), false);
  const r = v.report(7, NOW);
  assert.deepEqual(r.today, { visitors: 2, views: 3 });
  assert.deepEqual(r.sources, [{ id: 'direct', visitors: 1 }, { id: 'threads', visitors: 1 }]);
  assert.deepEqual(r.pages.map((p) => [p.id, p.visitors]), [['/', 2], ['/demos/sales/', 1], ['p:1', 1]]);
  assert.equal(r.online, 1); assert.equal(r.phones, 1); assert.equal(r.series.length, 7);
  assert.deepEqual(v.report(1, NOW).series[15], { id: 15, visitors: 2, views: 3 });
  v.close();
});

test('вчера к этому часу и граница суток по Берлину', () => {
  const v = createVisits(':memory:');
  v.add({ ip: '1', ua: PC, page: '/' }, NOW - 26 * H);
  v.add({ ip: '2', ua: PC, page: '/' }, NOW - 20 * H);
  v.add({ ip: '1', ua: PC, page: '/' }, Date.parse('2026-12-27T23:30:00Z')); // уже 28-е
  const r = v.report(30, NOW);
  assert.equal(r.yesterday.visitors, 2); assert.equal(r.yesterdayByNow.visitors, 1); assert.equal(r.today.visitors, 1);
  assert.equal(r.week.visitors, 3); assert.equal(r.total.visitors, 3); assert.equal(r.since, '2026-12-27');
  v.close();
});

test('накрутка ограничена, перезапуск не создаёт новых гостей, IP в файле нет', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visits-')), file = path.join(dir, 'v.db');
  let v = createVisits(file);
  v.add({ ip: '203.0.113.77', ua: PC, page: '/' }, NOW);
  v.close(); v = createVisits(file);
  v.add({ ip: '203.0.113.77', ua: PC, page: '/' }, NOW + 60_000);
  assert.deepEqual(v.report(1, NOW + 60_000).today, { visitors: 1, views: 2 });
  for (let i = 0; i < 300; i++) v.add({ ip: '9.9.9.9', ua: `${PC} ${i}`, page: '/' }, NOW + 61_000);
  assert.equal(v.report(1, NOW + 61_000).today.visitors, 121);
  v.close();
  assert.equal(fs.readdirSync(dir).some((f) => fs.readFileSync(path.join(dir, f)).includes('203.0.113.77')), false);
  fs.rmSync(dir, { recursive: true, force: true });
});
