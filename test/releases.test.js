const test = require('node:test');
const assert = require('node:assert/strict');
const { merge, createReleases } = require('../lib/releases');

const run = (sha, min, o = {}) => ({ id: sha, head_sha: sha, status: 'completed', conclusion: 'success', head_commit: { message: `${sha}\n\nподпись` }, created_at: `2026-12-28T10:0${min}:00Z`, updated_at: `2026-12-28T10:0${min}:50Z`, ...o });

test('итоги выпусков', () => {
  const log = [{ sha: 'c', status: 'rolled_back', seconds: 90, at: '2026-12-28T10:05:00Z' }, { sha: 'b', status: 'ok', seconds: 40, at: '2026-12-28T10:04:00Z' }, { sha: 'old', title: 'старый', status: 'ok', seconds: 30, at: '2026-12-28T09:00:00Z' }];
  const r = merge([run('e', 6), run('d', 5, { conclusion: 'failure' }), run('c', 3), run('b', 2), run('a', 1)], log, [{ name: 'KANTE', status: 'completed', conclusion: 'success', started_at: '2026-12-28T10:06:01Z', completed_at: '2026-12-28T10:06:14Z' }]);
  assert.deepEqual(r.rows.map((x) => [x.sha, x.status]), [['e', 'waiting'], ['d', 'tests_failed'], ['c', 'rolled_back'], ['b', 'ok'], ['a', 'replaced'], ['old', 'ok']]);
  assert.equal(r.live, 'b');
  assert.deepEqual([r.rows[3].tests, r.rows[3].total, r.rows[3].title], [50, 120, 'b']);
  assert.equal(r.jobs[0].seconds, 13);
});

test('GitHub недоступен: страница живёт, запрос один на всех', async () => {
  let n = 0;
  const report = createReleases('нет-файла', async () => { n += 1; throw new Error('нет сети'); });
  const [a] = await Promise.all([report(), report(), report()]);
  assert.equal(n, 1); assert.equal(a.github, false); assert.deepEqual(a.rows, []);
});
