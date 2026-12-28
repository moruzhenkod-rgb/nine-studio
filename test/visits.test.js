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

test('действия на главной: блоки, нажатия, путь, чужое не пишется', () => {
  const v = createVisits(':memory:');
  const known = (kind, what) => ({ block: ['top', 'projects', 'reviews'], project: ['7'], click: ['shots:7', 'nav:projects'] })[kind]?.includes(what);
  const steps = (list, ip = '1', at = NOW) => v.addSteps({ ip, ua: PC, steps: list, known }, at);
  assert.equal(steps([{ kind: 'click', what: 'shots:7' }]), false, 'страницу не открывали');
  v.add({ ip: '1', ua: PC, page: '/', from: 'threads' }, NOW);
  v.add({ ip: '2', ua: PHONE, page: '/' }, NOW);
  assert.equal(steps([{ kind: 'block', what: 'top', ms: 4000 }]), true);
  steps([{ kind: 'block', what: 'top', ms: 2000 }, { kind: 'project', what: '7', ms: 1500 }, { kind: 'click', what: 'nav:projects' }], '1', NOW + 1000);
  steps([{ kind: 'block', what: 'projects', ms: 9e9 }, { kind: 'project', what: '7', ms: 500 }, { kind: 'click', what: 'shots:7' }, { kind: 'click', what: 'shots:7' }], '1', NOW + 2000);
  assert.equal(steps([{ kind: 'click', what: '<b>' }, { kind: 'x', what: 'top' }, null, { kind: 'block', what: 'top', ms: 'NaN' }, { kind: 'block', what: 'top', ms: -5 }]), false);
  assert.equal(steps(Array(61).fill({ kind: 'click', what: 'shots:7' })), false);
  v.addSteps({ ip: '2', ua: PHONE, steps: [{ kind: 'block', what: 'top', ms: 1000 }], known }, NOW + 3000);
  const d = v.report(7, NOW + 4000).details;
  const block = (id) => d.blocks.find((b) => b.id === id);
  assert.equal(d.guests, 2);
  assert.deepEqual(block('top'), { id: 'top', visitors: 2, ms: 1000, left: 1 });
  assert.deepEqual(block('projects'), { id: 'projects', visitors: 1, ms: 60000, left: 1 });
  assert.deepEqual(d.projects, [{ id: '7', visitors: 1, ms: 2000, shots: 1, opened: 0 }]);
  assert.deepEqual(d.clicks, [{ id: 'shots:7', visitors: 1, times: 2 }, { id: 'nav:projects', visitors: 1, times: 1 }]);
  assert.deepEqual(d.paths.map((p) => [p.source, p.phone, p.ms]), [['direct', true, 1000], ['threads', false, 66000]]);
  assert.deepEqual(d.paths[1].steps.map((s) => [s.what, s.ms]), [['top', 6000], ['nav:projects', 0], ['projects', 60000], ['shots:7', 0], ['shots:7', 0]]);
  // Через 90 дней подробностей нет, посещения остаются
  v.add({ ip: '3', ua: PC, page: '/' }, NOW + 90 * 24 * H);
  assert.equal(v.report(90, NOW + 90 * 24 * H).details.since, null);
  assert.equal(v.report(90, NOW + 90 * 24 * H).total.visitors, 3);
  v.close();
});

test('накрутка действий ограничена', () => {
  const v = createVisits(':memory:');
  v.add({ ip: '1', ua: PC, page: '/' }, NOW);
  let ok = 0;
  for (let i = 0; i < 100; i++) ok += v.addSteps({ ip: '1', ua: PC, steps: Array(50).fill({ kind: 'click', what: 'logo' }), known: () => true }, NOW);
  assert.equal(ok, 30);
  assert.equal(v.add({ ip: '1', ua: PC, page: '/releases/' }, NOW), true, 'посещения считаются отдельно');
  v.close();
});
