// Заказы живут в памяти: это демонстрация, хранить их незачем. Через два часа они исчезают.
import crypto from 'node:crypto';
import { STATUSES, cleanLines, total, type Order, type Place, type Status } from '../shared/menu.ts';

const TTL = 2 * 3600e3;
const MAX_ALL = 3000;
const MAX_OWN = 15;
/** Без бариста заказ «готовится» сам: через сколько мс наступает каждый статус */
export const AUTO = { making: 8e3, ready: 30e3 };

interface Stored extends Order { owner: string; key: string }

export class Orders {
  private list = new Map<string, Stored>();
  private counter = crypto.randomInt(100);
  private now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }

  private sweep() {
    for (const [id, o] of this.list) {
      if (this.now() - o.createdAt > TTL || this.list.size > MAX_ALL) this.list.delete(id); else break;
    }
  }
  private view(o: Stored): Order {
    let status: Status = o.status;
    if (!o.manual && status !== 'done') {
      const age = this.now() - o.createdAt;
      status = age >= AUTO.ready ? 'ready' : age >= AUTO.making ? 'making' : 'new';
    }
    const { owner: _o, key: _k, ...rest } = o;
    return { ...rest, status };
  }

  create(owner: string, body: { lines?: unknown; place?: unknown; manual?: unknown; key?: unknown }): { order: Order; fresh: boolean } | { error: string } {
    this.sweep();
    const lines = cleanLines(body?.lines);
    if (!lines) return { error: 'bad_lines' };
    const key = typeof body.key === 'string' ? body.key.slice(0, 60) : '';
    const own = [...this.list.values()].filter((o) => o.owner === owner);
    // Повтор из-за плохой связи не создаёт второй заказ
    const twin = key && own.find((o) => o.key === key);
    if (twin) return { order: this.view(twin), fresh: false };
    if (own.length >= MAX_OWN) return { error: 'too_many' };
    this.counter = (this.counter + 1) % 100;
    const place: Place = body.place === 'togo' ? 'togo' : 'here';
    const o: Stored = {
      id: crypto.randomUUID(), number: `${place === 'togo' ? 'T' : 'A'}${String(this.counter).padStart(2, '0')}`,
      lines, total: total(lines), place, status: 'new', createdAt: this.now(), manual: body.manual === true, owner, key,
    };
    this.list.set(o.id, o);
    return { order: this.view(o), fresh: true };
  }
  own(owner: string): Order[] {
    this.sweep();
    return [...this.list.values()].filter((o) => o.owner === owner).map((o) => this.view(o)).reverse();
  }
  /** Следующий статус. Менять можно только свой заказ */
  advance(owner: string, id: string): Order | null {
    const o = this.list.get(id);
    if (!o || o.owner !== owner) return null;
    const next = STATUSES[STATUSES.indexOf(this.view(o).status) + 1];
    if (next && (o.manual || next === 'done')) o.status = next;
    return this.view(o);
  }
}
