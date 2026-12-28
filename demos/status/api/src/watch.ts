// Правила: когда считать сервис упавшим и как сжимать историю. Без сети и базы.
export type Check = { at: number; ms: number; error: string | null };
export type State = 'up' | 'slow' | 'down' | 'unknown';
export type Change = { type: 'open'; at: number; error: string } | { type: 'close'; at: number } | null;

export const SLOW = 1000;   // дольше — «медленно»
export const CONFIRM = 2;   // столько одинаковых ответов подряд нужно, чтобы поверить
export const KEEP = 60;

export class Watch {
  last: Check[] = [];
  down = false;
  constructor(down = false) { this.down = down; }

  /** Одна ошибка ещё не сбой: ждём подтверждения. Началом считается первая ошибка, концом — первый успешный ответ. */
  add(c: Check): Change {
    this.last = [...this.last, c].slice(-KEEP);
    const tail = this.last.slice(-CONFIRM);
    if (tail.length < CONFIRM) return null;
    if (!this.down && tail.every((x) => x.error)) { this.down = true; return { type: 'open', at: tail[0]!.at, error: tail[0]!.error! }; }
    if (this.down && tail.every((x) => !x.error)) { this.down = false; return { type: 'close', at: tail[0]!.at }; }
    return null;
  }
  get state(): State {
    if (this.down) return 'down';
    if (!this.last.length) return 'unknown';
    const good = this.last.filter((x) => !x.error).slice(-CONFIRM);
    return good.length === CONFIRM && good.every((x) => x.ms > SLOW) ? 'slow' : 'up';
  }
}

export type Bin = { total: number; fails: number; slow: number; ms: number };
/** 0 — хорошо, 1 — были ошибки или медленно, 2 — сбой */
export const level = (b: Bin): 0 | 1 | 2 => b.fails / b.total >= .01 ? 2 : b.fails || b.slow * 2 > b.total ? 1 : 0;

const berlin = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' });
export const dayOf = (at: number) => berlin.format(at);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
