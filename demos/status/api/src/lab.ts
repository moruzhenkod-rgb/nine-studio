// Учебный сервис: у каждого посетителя свой, его можно «сломать» и посмотреть, как это заметит монитор
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { ServerResponse } from 'node:http';
import { probe } from './probe.ts';
import { Watch } from './watch.ts';

export const MODES = ['ok', 'slow', 'off'] as const;
export type Mode = (typeof MODES)[number];
export type Note = { at: number; type: 'start' | 'fail' | 'open' | 'answer' | 'close' | 'slow'; error?: string; ms?: number };

export class Lab {
  readonly id: string = randomUUID();
  mode: Mode = 'ok';
  watch = new Watch();
  notes: Note[] = [{ at: Date.now(), type: 'start' }];
  begun = 0;
  private busy = false;

  /** Так отвечает сам учебный сервис */
  async serve(res: ServerResponse) {
    if (this.mode === 'slow') await sleep(1300);
    res.writeHead(this.mode === 'off' ? 503 : 200).end('ok');
  }
  async tick(base: string) {
    if (this.busy) return;
    this.busy = true;
    try {
      const before = this.watch.state, c = await probe({ url: `${base}/target/${this.id}` }, 4000);
      const was = this.watch.last.at(-1), change = this.watch.add(c);
      const say = (n: Note) => { this.notes = [...this.notes, n].slice(-12); };
      if (c.error && !this.watch.down && !was?.error) say({ at: c.at, type: 'fail', error: c.error });
      if (!c.error && this.watch.down) say({ at: c.at, type: 'answer' });
      if (change?.type === 'open') { this.begun = change.at; say({ at: Date.now(), type: 'open' }); }
      if (change?.type === 'close') say({ at: Date.now(), type: 'close', ms: change.at - this.begun });
      if (this.watch.state === 'slow' && before !== 'slow') say({ at: c.at, type: 'slow', ms: c.ms });
    } finally { this.busy = false; }
  }
  view() { return { room: this.id, mode: this.mode, state: this.watch.state, checks: this.watch.last, notes: this.notes }; }
}
