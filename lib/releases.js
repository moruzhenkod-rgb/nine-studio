// История выпусков для открытой страницы /releases/.
// Тесты и время — из GitHub Actions, итог установки — из журнала сервера (deploy/autodeploy.sh).
const fs = require('fs');

const REPO = 'moruzhenkod-rgb/nine-studio';
const API = `https://api.github.com/repos/${REPO}/actions`;
const FRESH = 150_000; // без ключа GitHub разрешает 60 запросов в час

const seconds = (from, to) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));
const firstLine = (s) => String(s || '').split('\n')[0].slice(0, 140);

/** Соединяет запуски тестов с журналом сервера */
function merge(runs, log, jobs) {
  const seen = new Set();
  const rows = runs.map((run) => {
    seen.add(run.head_sha);
    const put = log.find((r) => r.sha === run.head_sha);
    const tested = run.status === 'completed';
    let status = 'testing';
    if (put) status = put.status;
    else if (tested) status = run.conclusion === 'success' ? 'waiting' : 'tests_failed';
    return {
      sha: run.head_sha, title: firstLine(run.head_commit?.message || run.display_title), at: run.created_at, status,
      tests: tested ? seconds(run.run_started_at || run.created_at, run.updated_at) : null,
      deploy: put?.seconds ?? null,
      total: put?.status === 'ok' && !(run.run_attempt > 1) ? seconds(run.created_at, put.at) : null,
    };
  });
  for (const r of log) {
    if (!seen.has(r.sha)) rows.push({ sha: r.sha, title: firstLine(r.title), at: r.at, status: r.status, tests: null, deploy: r.seconds, total: null });
  }
  rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // Ждать выпуска может только самая новая версия: остальные уже заменены следующей
  rows.forEach((r, i) => { if (i > 0 && r.status === 'waiting') r.status = 'replaced'; });
  return {
    repo: `https://github.com/${REPO}`,
    live: log.find((r) => r.status === 'ok')?.sha || null,
    jobs: jobs.map((j) => ({ name: j.name, status: j.status === 'completed' ? j.conclusion : j.status, seconds: j.started_at && j.completed_at && j.conclusion !== 'skipped' ? seconds(j.started_at, j.completed_at) : null })),
    rows: rows.slice(0, 20),
  };
}

function createReleases(file, get = async (url) => {
  const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'node' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}) {
  let runs = [];
  let jobs = [];
  let jobsFor = '';
  let at = 0;
  let busy = null;
  let ok = true;

  async function refresh() {
    try {
      const next = (await get(`${API}/runs?branch=main&event=push&per_page=20`)).workflow_runs;
      const key = next[0] ? `${next[0].id}:${next[0].updated_at}` : '';
      if (key !== jobsFor && next[0]) jobs = (await get(`${API}/runs/${next[0].id}/jobs?per_page=30`)).jobs;
      runs = next;
      jobsFor = key;
      ok = true;
    } catch (e) {
      ok = false;
      console.warn('История выпусков:', e.message);
    }
    at = Date.now();
  }

  return async function report() {
    let log = [];
    try { log = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* выпусков ещё не было */ }
    // Сервер уже поставил версию, а итог её тестов ещё не прочитан: спрашиваем GitHub раньше срока
    const behind = log[0] && !runs.some((r) => r.head_sha === log[0].sha && r.status === 'completed');
    if (Date.now() - at > (behind && ok ? FRESH / 5 : FRESH)) {
      busy ||= refresh().finally(() => { busy = null; });
      await busy;
    }
    return { ...merge(runs, log, jobs), github: ok };
  };
}

module.exports = { createReleases, merge };
