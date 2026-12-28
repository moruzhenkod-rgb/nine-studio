// Счётчик посещений. Без cookie; IP-адрес не сохраняется: из него и браузера получается
// метка гостя на один день. Случайный ключ для меток каждый день новый, старый удаляется,
// поэтому узнать человека по метке или связать его визиты за разные дни нельзя.
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { EventEmitter } = require('events');

const HOUR = 3600e3;
const REPEAT_MS = 10_000; // обновление той же страницы сразу после открытия не считаем
const PER_HOUR = 120; // просмотров с одного адреса, чтобы счётчик нельзя было накрутить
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

function createVisits(file) {
  const sql = new DatabaseSync(file);
  sql.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY, at INTEGER, day TEXT, hour INTEGER, visitor TEXT, page TEXT, view INTEGER, source TEXT, phone INTEGER);
    CREATE INDEX IF NOT EXISTS visits_day ON visits (day, visitor);
    CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, value TEXT);`);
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
    }
    return row.value;
  }

  /** view: true — открыта страница, false — гость заглянул в проект на главной */
  function add({ ip, ua = '', page, view = true, from, ref, host }, now = Date.now()) {
    if (!ua || BOT.test(ua)) return false;
    const { day, hour } = local(now);
    const salt = saltFor(day);
    const mark = (text) => crypto.createHmac('sha256', salt).update(text).digest('hex').slice(0, 20);
    if (now - limitsAt > HOUR) { limits.clear(); limitsAt = now; }
    const who = mark(ip);
    limits.set(who, (limits.get(who) || 0) + 1);
    if (limits.get(who) > PER_HOUR) return false;

    const visitor = mark(`${ip}|${ua}`);
    const last = sql.prepare('SELECT max(at) AS at FROM visits WHERE day = ? AND visitor = ? AND page = ?').get(day, visitor, page);
    if (last.at && now - last.at < REPEAT_MS) return false;
    const seen = sql.prepare('SELECT 1 FROM visits WHERE day = ? AND visitor = ? LIMIT 1').get(day, visitor);
    // Источник пишем только у первого просмотра за день: один гость — один источник
    sql.prepare('INSERT INTO visits (at, day, hour, visitor, page, view, source, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(now, day, hour, visitor, page, view ? 1 : 0, seen ? null : sourceOf({ from, ref, ua, host }), /Mobi|Android|iPhone|iPad/.test(ua) ? 1 : 0);
    if (!timer) timer = setTimeout(() => { timer = null; events.emit('visit'); }, 1000);
    return true;
  }

  /** Гость считается раз в день: за неделю это сумма гостей по дням */
  function report(days, now = Date.now()) {
    const today = local(now).day;
    const first = addDays(today, 1 - days);
    const sum = (where, ...args) => ({ ...sql.prepare(`SELECT count(DISTINCT day || visitor) AS visitors, coalesce(sum(view), 0) AS views FROM visits WHERE ${where}`).get(...args) });
    const group = (key, where = '') => sql.prepare(`SELECT ${key} AS id, count(DISTINCT day || visitor) AS visitors FROM visits WHERE day >= ? ${where} GROUP BY 1 ORDER BY 2 DESC, 1`).all(first).map((r) => ({ ...r }));
    const found = new Map(sql.prepare(`SELECT ${days === 1 ? 'hour' : 'day'} AS id, count(DISTINCT visitor) AS visitors, sum(view) AS views FROM visits WHERE day >= ? GROUP BY 1`).all(first).map((r) => [r.id, r]));
    const ids = days === 1 ? Array.from({ length: 24 }, (_, i) => i) : Array.from({ length: days }, (_, i) => addDays(first, i));
    return {
      days, day: today, hour: local(now).hour,
      today: sum('day = ?', today),
      yesterday: sum('day = ?', addDays(today, -1)),
      yesterdayByNow: sum('day = ? AND at <= ?', addDays(today, -1), now - 24 * HOUR),
      week: sum('day >= ?', addDays(today, -6)),
      total: sum('1'),
      online: sql.prepare('SELECT count(DISTINCT visitor) AS n FROM visits WHERE at > ? AND day >= ?').get(now - 5 * 60_000, addDays(today, -1)).n,
      since: sql.prepare('SELECT min(day) AS d FROM visits').get().d,
      period: sum('day >= ?', first),
      series: ids.map((id) => ({ id, visitors: found.get(id)?.visitors || 0, views: found.get(id)?.views || 0 })),
      sources: group('source', 'AND source IS NOT NULL'),
      pages: group('page'),
      phones: sum('day >= ? AND phone = 1', first).visitors,
    };
  }
  return { add, report, events, close: () => { clearTimeout(timer); sql.close(); } };
}

module.exports = { createVisits, sourceOf };
