import { DatabaseSync } from 'node:sqlite';
import { addDays, dayOf, SLOW } from './watch.ts';
import type { Bin, Check } from './watch.ts';

export type Incident = { id: number; service: string; start: number; end: number | null; error: string };
export type Range = 'hour' | 'day' | 'quarter';
const MIN = 60_000;
export const RANGES = { hour: { n: 60, step: MIN }, day: { n: 96, step: 15 * MIN }, quarter: { n: 90, step: 864e5 } } as const;

export class Store {
  db: DatabaseSync;
  constructor(file: string) {
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS checks (service TEXT, at INTEGER, ms INTEGER, error TEXT, PRIMARY KEY (service, at)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS days (service TEXT, day TEXT, total INTEGER, fails INTEGER, slow INTEGER, ms INTEGER, PRIMARY KEY (service, day)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS incidents (id INTEGER PRIMARY KEY, service TEXT, start INTEGER, end INTEGER, error TEXT);`);
  }
  add(service: string, c: Check) {
    const bad = c.error ? 1 : 0, slow = !bad && c.ms > SLOW ? 1 : 0;
    this.db.prepare('INSERT OR IGNORE INTO checks VALUES (?, ?, ?, ?)').run(service, c.at, c.ms, c.error);
    this.db.prepare(`INSERT INTO days VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT DO UPDATE SET total = total + 1, fails = fails + excluded.fails, slow = slow + excluded.slow, ms = ms + excluded.ms`)
      .run(service, dayOf(c.at), bad, slow, bad ? 0 : c.ms);
  }
  /** Подробные проверки храним два дня, итоги по дням — 90 */
  clean(now: number) {
    this.db.prepare('DELETE FROM checks WHERE at < ?').run(now - 2 * 864e5);
    this.db.prepare('DELETE FROM days WHERE day < ?').run(addDays(dayOf(now), -90));
    this.db.prepare('DELETE FROM incidents WHERE end < ?').run(now - 90 * 864e5);
  }
  open(service: string, at: number, error: string) { this.db.prepare('INSERT INTO incidents (service, start, error) VALUES (?, ?, ?)').run(service, at, error); }
  close(service: string, at: number) { this.db.prepare('UPDATE incidents SET end = ? WHERE service = ? AND end IS NULL').run(at, service); }
  isDown(service: string) { return this.db.prepare('SELECT 1 FROM incidents WHERE service = ? AND end IS NULL').get(service) !== undefined; }
  incidents(): Incident[] { return this.db.prepare('SELECT * FROM incidents ORDER BY start DESC LIMIT 20').all().map((r) => ({ ...r })) as Incident[]; }
  recent(service: string, n: number): Check[] { return (this.db.prepare('SELECT at, ms, error FROM checks WHERE service = ? ORDER BY at DESC LIMIT ?').all(service, n) as Check[]).map((r) => ({ ...r })).reverse(); }
  since(): string | null { return (this.db.prepare('SELECT min(day) AS d FROM days').get() as { d: string | null }).d; }

  history(service: string, range: Range, now: number): (Bin | null)[] {
    const { n, step } = RANGES[range];
    const out: (Bin | null)[] = Array(n).fill(null);
    if (range === 'quarter') {
      const first = addDays(dayOf(now), 1 - n);
      for (const r of this.db.prepare('SELECT * FROM days WHERE service = ? AND day >= ?').all(service, first) as (Bin & { day: string })[]) {
        out[Math.round((Date.parse(r.day) - Date.parse(first)) / 864e5)] = bin(r);
      }
      return out;
    }
    // Полоска заканчивается текущим отрезком
    const start = (Math.floor(now / step) - n + 1) * step;
    const rows = this.db.prepare(`SELECT CAST((at - ?) / ? AS INTEGER) AS i, count(*) AS total, sum(error IS NOT NULL) AS fails, sum(error IS NULL AND ms > ?) AS slow, sum(iif(error IS NULL, ms, 0)) AS ms
      FROM checks WHERE service = ? AND at >= ? AND at <= ? GROUP BY 1`).all(start, step, SLOW, service, start, now) as (Bin & { i: number })[];
    for (const r of rows) out[r.i] = bin(r);
    return out;
  }
}
const bin = (r: Bin): Bin => ({ total: r.total, fails: r.fails, slow: r.slow, ms: r.total > r.fails ? Math.round(r.ms / (r.total - r.fails)) : 0 });
