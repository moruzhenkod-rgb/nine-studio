// Счётчик посещений. Без cookie; IP-адрес не сохраняется: из него и браузера получается
// метка гостя на один день. Случайный ключ для меток каждый день новый, старый удаляется,
// поэтому узнать человека по метке или связать его визиты за разные дни нельзя.
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { EventEmitter } = require('events');

const HOUR = 3600e3;
const REPEAT_MS = 10_000; // обновление той же страницы сразу после открытия не считаем
const PER_HOUR = 120; // просмотров с одного адреса, чтобы счётчик нельзя было накрутить
const STEPS_PER_HOUR = 1500; // то же для действий на главной
const STEPS_DAYS = 90; // подробности о действиях старше этого срока удаляются
/** Блоки главной по порядку (data-track в index.html), последние два — открытые окна */
const BLOCKS = ['top', 'about', 'stack', 'projects', 'services', 'process', 'reviews', 'gallery', 'form'];
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|meta-external|whatsapp|telegrambot|headless|lighthouse|monitor|curl|wget|python|node|axios|go-http|java\/|electron|claude/i;

const berlin = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
function local(at) {
  const p = Object.fromEntries(berlin.formatToParts(at).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const KNOWN = [
  ['threads', /(^|\.)threads\.(net|com)$/], ['instagram', /(^|\.)instagram\.com$/], ['facebook', /(^|\.)(facebook\.com|fb\.me)$/],
  ['telegram', /(^|\.)(t\.me|telegram\.(org|me))$/], ['google', /(^|\.)google\.[a-z.]+$/], ['bing', /(^|\.)bing\.com$/], ['duckduckgo', /(^|\.)duckduckgo\.com$/],
  ['linkedin', /(^|\.)(linkedin\.com|lnkd\.in)$/], ['x', /(^|\.)(x\.com|twitter\.com|t\.co)$/], ['github', /(^|\.)github\.com$/], ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/],
];
/** Откуда пришёл гость: метка в ссылке важнее всего, затем приложение, затем адрес прошлой страницы */
function sourceOf({ from, ref, ua, host }) {
  const tag = String(from || '').toLowerCase();
  if (/^[a-z0-9_-]{1,24}$/.test(tag)) return tag;
  if (/Barcelona/.test(ua)) return 'threads'; // так называет себя приложение Threads
  if (/Instagram/.test(ua)) return 'instagram';
  let name = '';
  try { name = new URL(ref).hostname.toLowerCase(); } catch { /* адреса нет */ }
  if (!name || name === host) return 'direct';
  return (KNOWN.find(([, re]) => re.test(name)) || [name.replace(/^www\./, '').slice(0, 60)])[0];
}

/** Система и браузер одним словом, без версий и моделей */
const SYSTEMS = [['iOS', /iPhone|iPad|iPod/], ['Android', /Android/], ['Windows', /Windows/], ['macOS', /Macintosh|Mac OS/], ['Linux', /Linux|X11/]];
const BROWSERS = [['Threads', /Barcelona/], ['Instagram', /Instagram/], ['Facebook', /FBAN|FBAV/], ['Opera', /OPR\/|OPT\/|OPiOS/], ['Edge', /Edg/], ['Samsung Internet', /SamsungBrowser/], ['Firefox', /Firefox|FxiOS/], ['Yandex', /YaBrowser/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]];
const nameOf = (list, ua) => (list.find(([, re]) => re.test(ua)) || ['other'])[0];

function createVisits(file) {
  const sql = new DatabaseSync(file);
  sql.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY, at INTEGER, day TEXT, hour INTEGER, visitor TEXT, page TEXT, view INTEGER, source TEXT, phone INTEGER);
    CREATE INDEX IF NOT EXISTS visits_day ON visits (day, visitor);
    CREATE TABLE IF NOT EXISTS steps (id INTEGER PRIMARY KEY, at INTEGER, day TEXT, visitor TEXT, kind TEXT, what TEXT, ms INTEGER);
    CREATE INDEX IF NOT EXISTS steps_day ON steps (day, visitor);
    CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, value TEXT);`);
  // Колонки, которых не было в первых версиях
  for (const [table, column] of [['visits', 'system TEXT'], ['visits', 'browser TEXT'], ['visits', 'lang TEXT'], ['steps', 'seen INTEGER']]) {
    const names = sql.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!names.includes(column.split(' ')[0])) sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column}`);
  }
  const events = new EventEmitter();
  events.setMaxListeners(100);
  const limits = new Map();
  let limitsAt = 0;
  let timer = null;

  function saltFor(day) {
    let row = sql.prepare('SELECT value FROM salt WHERE day = ?').get(day);
    if (!row) {
      row = { value: crypto.randomBytes(32).toString('hex') };
      sql.exec('DELETE FROM salt');
      sql.prepare('INSERT INTO salt VALUES (?, ?)').run(day, row.value);
      sql.prepare('DELETE FROM steps WHERE day <= ?').run(addDays(day, -STEPS_DAYS));
    }
    return row.value;
  }

  const changed = () => { if (!timer) timer = setTimeout(() => { timer = null; events.emit('visit'); }, 1000); };
  const markWith = (salt) => (text) => crypto.createHmac('sha256', salt).update(text).digest('hex').slice(0, 20);
  /** Сколько раз этот адрес обращался за час, вместе с этими n */
  function used(who, n, now) {
    if (now - limitsAt > HOUR) { limits.clear(); limitsAt = now; }
    limits.set(who, (limits.get(who) || 0) + n);
    return limits.get(who);
  }

  /** view: true — открыта страница, false — гость заглянул в проект на главной */
  function add({ ip, ua = '', page, view = true, from, ref, host, lang }, now = Date.now()) {
    if (!ua || BOT.test(ua)) return false;
    const { day, hour } = local(now);
    const mark = markWith(saltFor(day));
    if (used(mark(ip), 1, now) > PER_HOUR) return false;

    const visitor = mark(`${ip}|${ua}`);
    const last = sql.prepare('SELECT max(at) AS at FROM visits WHERE day = ? AND visitor = ? AND page = ?').get(day, visitor, page);
    if (last.at && now - last.at < REPEAT_MS) return false;
    const seen = sql.prepare('SELECT 1 FROM visits WHERE day = ? AND visitor = ? LIMIT 1').get(day, visitor);
    // Источник пишем только у первого просмотра за день: один гость — один источник
    sql.prepare('INSERT INTO visits (at, day, hour, visitor, page, view, source, phone, system, browser, lang) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(now, day, hour, visitor, page, view ? 1 : 0, seen ? null : sourceOf({ from, ref, ua, host }), /Mobi|Android|iPhone|iPad/.test(ua) ? 1 : 0,
        ...(seen ? [null, null, null] : [nameOf(SYSTEMS, ua), nameOf(BROWSERS, ua), (/^[a-z]{2}(?![a-z])/i.exec(lang || '') || ['other'])[0].toLowerCase()]));
    changed();
    return true;
  }

  /**
   * Действия на главной, по порядку: block — был в блоке ms, project — карточка была перед глазами ms,
   * demo — был в демо проекта ms, click — нажал.
   * known(kind, what) решает, что записывать: чужой текст в базу не попадает.
   */
  function addSteps({ ip, ua = '', steps, known }, now = Date.now()) {
    if (!ua || BOT.test(ua) || !Array.isArray(steps) || !steps.length || steps.length > 60) return false;
    const { day } = local(now);
    const mark = markWith(saltFor(day));
    if (used(`s${mark(ip)}`, steps.length, now) > STEPS_PER_HOUR) return false;
    const visitor = mark(`${ip}|${ua}`);
    // Действия без открытой страницы не бывают
    if (!sql.prepare('SELECT 1 FROM visits WHERE day = ? AND visitor = ? LIMIT 1').get(day, visitor)) return false;
    let written = false;
    for (const step of steps) {
      const { kind, what } = step || {};
      if (typeof what !== 'string' || !known(kind, what)) continue;
      const ms = kind === 'click' ? 0 : Math.round(Math.min(60_000, Math.max(0, Number(step.ms) || 0)));
      if (kind !== 'click' && !ms) continue;
      // Время в том же блоке приходит частями и складывается. Карточка проекта — одна строка на гостя
      const same = kind === 'project' ? sql.prepare("SELECT id, what FROM steps WHERE day = ? AND visitor = ? AND kind = 'project' AND what = ?").get(day, visitor, what)
        : kind !== 'click' ? sql.prepare("SELECT id, what, kind FROM steps WHERE day = ? AND visitor = ? AND kind <> 'project' ORDER BY id DESC LIMIT 1").get(day, visitor) : null;
      if (same && same.what === what && (kind === 'project' || same.kind === kind)) sql.prepare('UPDATE steps SET ms = ms + ?, seen = ? WHERE id = ?').run(ms, now, same.id);
      else sql.prepare('INSERT INTO steps (at, day, visitor, kind, what, ms, seen) VALUES (?, ?, ?, ?, ?, ?, ?)').run(now, day, visitor, kind, what, ms, now);
      written = true;
    }
    if (written) changed();
    return written;
  }

  /** Подробности о главной: блоки, проекты, нажатия и путь последних гостей */
  function details(first, now) {
    const guests = new Map();
    for (const s of sql.prepare('SELECT * FROM steps WHERE day >= ? ORDER BY id').all(first)) {
      const key = s.day + s.visitor;
      if (!guests.has(key)) guests.set(key, { day: s.day, visitor: s.visitor, blocks: new Map(), projects: new Map(), demos: new Map(), clicks: new Map(), last: null, seen: 0, steps: [] });
      const g = guests.get(key);
      const into = { block: g.blocks, project: g.projects, demo: g.demos, click: g.clicks }[s.kind];
      into.set(s.what, (into.get(s.what) || 0) + (s.kind === 'click' ? 1 : s.ms));
      if (s.kind === 'block') g.last = s.what;
      g.seen = Math.max(g.seen, s.seen || s.at);
      if (s.kind !== 'project') g.steps.push({ at: s.at, kind: s.kind, what: s.what, ms: s.ms });
    }
    const start = sql.prepare('SELECT * FROM visits WHERE day = ? AND visitor = ? ORDER BY id LIMIT 1');
    const pages = sql.prepare("SELECT at, page AS what FROM visits WHERE day = ? AND visitor = ? AND view = 1 AND page <> '/'");
    const total = (map) => [...map.values()].reduce((a, b) => a + b, 0);
    const all = [...guests.values()];
    for (const g of all) {
      const v = start.get(g.day, g.visitor);
      Object.assign(g, { at: v?.at || g.steps[0]?.at || g.seen, source: v?.source || 'direct', phone: Boolean(v?.phone), system: v?.system || null, browser: v?.browser || null, lang: v?.lang || null, ms: total(g.blocks) + total(g.demos) });
      const did = (re) => [...g.clicks.keys()].some((k) => re.test(k));
      g.opened = did(/^open:/) || g.demos.size > 0;
      g.shots = did(/^(shots|slide):/);
      g.quick = g.ms < 10_000 && !g.clicks.size; // ушёл почти сразу
    }
    const middle = (list) => (list.length ? list.sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)] : 0);
    const times = (field, what) => all.filter((g) => g[field].has(what)).map((g) => g[field].get(what));
    const keys = (field) => [...new Set(all.flatMap((g) => [...g[field].keys()]))];
    const clicked = (what) => all.filter((g) => g.clicks.has(what)).length;
    const projects = new Set([...keys('projects'), ...keys('demos'), ...keys('clicks').filter((k) => /^(shots|open):/.test(k)).map((k) => k.slice(k.indexOf(':') + 1))]);
    const many = (test) => all.filter(test).length;
    return {
      guests: all.length,
      ms: middle(all.map((g) => g.ms)),
      quick: many((g) => g.quick),
      projectsSeen: many((g) => g.blocks.has('projects')),
      looked: many((g) => g.opened || g.shots),
      formOpened: many((g) => g.blocks.has('form') || g.clicks.has('hero:review') || g.clicks.has('reviews:review')),
      formSent: clicked('form:send'),
      cardMiss: many((g) => [...g.clicks.keys()].some((k) => k.startsWith('card:'))),
      sources: [...new Set(all.map((g) => g.source))].map((id) => {
        const from = all.filter((g) => g.source === id);
        return { id, visitors: from.length, ms: middle(from.map((g) => g.ms)), projects: from.filter((g) => g.blocks.has('projects')).length, looked: from.filter((g) => g.opened || g.shots).length };
      }).sort((a, b) => b.visitors - a.visitors),
      since: sql.prepare('SELECT min(day) AS d FROM steps').get().d,
      blocks: BLOCKS.map((id) => { const t = times('blocks', id); return { id, visitors: t.length, ms: middle(t), left: all.filter((g) => g.last === id).length }; }),
      projects: [...projects].map((id) => { const t = times('projects', id); const inside = times('demos', id); return { id, visitors: t.length, ms: middle(t), demo: middle(inside), shots: clicked(`shots:${id}`), opened: many((g) => g.clicks.has(`open:${id}`) || g.demos.has(id)) }; })
        .sort((a, b) => b.opened + b.shots - a.opened - a.shots || b.visitors - a.visitors || b.ms - a.ms),
      clicks: keys('clicks').map((id) => ({ id, visitors: clicked(id), times: times('clicks', id).reduce((a, b) => a + b, 0) })).sort((a, b) => b.visitors - a.visitors || b.times - a.times),
      paths: all.sort((a, b) => b.seen - a.seen).slice(0, 30).map((g) => ({
        at: g.at, source: g.source, phone: g.phone, system: g.system, browser: g.browser, lang: g.lang, ms: g.ms,
        quick: g.quick, opened: g.opened, shots: g.shots, online: now - g.seen < 45_000,
        steps: [...g.steps, ...pages.all(g.day, g.visitor).filter((x) => !g.demos.has(x.what.slice(2))).map((x) => ({ ...x, kind: 'page', ms: 0 }))].sort((a, b) => a.at - b.at).slice(0, 200),
      })),
    };
  }

  /** Гость считается раз в день: за неделю это сумма гостей по дням */
  function report(days, now = Date.now()) {
    const today = local(now).day;
    const first = addDays(today, 1 - days);
    const sum = (where, ...args) => ({ ...sql.prepare(`SELECT count(DISTINCT day || visitor) AS visitors, coalesce(sum(view), 0) AS views FROM visits WHERE ${where}`).get(...args) });
    const group = (key, where = '') => sql.prepare(`SELECT ${key} AS id, count(DISTINCT day || visitor) AS visitors FROM visits WHERE day >= ? ${where} GROUP BY 1 ORDER BY 2 DESC, 1`).all(first).map((r) => ({ ...r }));
    const found = new Map(sql.prepare(`SELECT ${days === 1 ? 'hour' : 'day'} AS id, count(DISTINCT visitor) AS visitors, sum(view) AS views FROM visits WHERE day >= ? GROUP BY 1`).all(first).map((r) => [r.id, r]));
    // Час, когда гость пришёл: первый просмотр за день (у него записан источник)
    const byHour = new Map(sql.prepare('SELECT hour, count(*) AS n FROM visits WHERE day >= ? AND source IS NOT NULL GROUP BY 1').all(first).map((r) => [r.hour, r.n]));
    const ids = days === 1 ? Array.from({ length: 24 }, (_, i) => i) : Array.from({ length: days }, (_, i) => addDays(first, i));
    return {
      days, day: today, hour: local(now).hour,
      today: sum('day = ?', today),
      yesterday: sum('day = ?', addDays(today, -1)),
      yesterdayByNow: sum('day = ? AND at <= ?', addDays(today, -1), now - 24 * HOUR),
      week: sum('day >= ?', addDays(today, -6)),
      total: sum('1'),
      online: sql.prepare('SELECT count(DISTINCT visitor) AS n FROM (SELECT visitor FROM visits WHERE at > ?1 AND day >= ?2 UNION ALL SELECT visitor FROM steps WHERE seen > ?1 AND day >= ?2)').get(now - 5 * 60_000, addDays(today, -1)).n,
      since: sql.prepare('SELECT min(day) AS d FROM visits').get().d,
      period: sum('day >= ?', first),
      series: ids.map((id) => ({ id, visitors: found.get(id)?.visitors || 0, views: found.get(id)?.views || 0 })),
      sources: group('source', 'AND source IS NOT NULL'),
      pages: group('page'),
      phones: sum('day >= ? AND phone = 1', first).visitors,
      hours: Array.from({ length: 24 }, (_, id) => ({ id, visitors: byHour.get(id) || 0 })),
      systems: group('system', 'AND system IS NOT NULL'),
      browsers: group('browser', 'AND browser IS NOT NULL'),
      langs: group('lang', 'AND lang IS NOT NULL'),
      details: details(first, now),
    };
  }
  return { add, addSteps, report, events, close: () => { clearTimeout(timer); sql.close(); } };
}

module.exports = { createVisits, sourceOf, BLOCKS };
