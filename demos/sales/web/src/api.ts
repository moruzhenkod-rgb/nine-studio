import { between, shift } from './i18n.ts';

export type Named = { id: string; ru: string; de: string; en: string };
export type Meta = { first: string; last: string; stores: Named[]; cats: Named[]; orders: number };
export type Pair = { now: number; prev: number };
export type Point = { day: string } & Pair;
export type Product = { sku: string; cat: string; ru: string; de: string; en: string; qty: number; revenue: number; prev: number };
export type Report = {
  from: string; to: string; prevFrom: string; prevTo: string; smooth: boolean; ms: number; cached: boolean;
  kpi: { revenue: Pair; cost: Pair; orders: Pair }; series: Point[]; cats: ({ id: string } & Pair)[]; stores: ({ id: string } & Pair)[];
  products: Product[]; heat: number[][]; events: { day: string; ru: string; de: string; en: string }[];
};
export type Filter = { preset: number; from: string; to: string; compare: 'year' | 'prev'; stores: string[]; cats: string[] };

export class Refused extends Error { constructor(readonly status: number) { super(String(status)); } }
async function get<R>(path: string, signal?: AbortSignal): Promise<R> {
  const r = await fetch(`/api/sales/${path}`, { signal });
  if (!r.ok) throw new Refused(r.status);
  return r.json() as Promise<R>;
}
export const loadMeta = (signal?: AbortSignal) => get<Meta>('meta', signal);
export const query = (f: Filter) => new URLSearchParams({ first: f.from, last: f.to, compare: f.compare, stores: f.stores.join(','), cats: f.cats.join(',') }).toString();
export const loadReport = (q: string, signal: AbortSignal) => get<Report>(`report?${q}`, signal);

export const preset = (m: Meta, n: number) => ({ preset: n, from: shift(m.last, 1 - n), to: m.last });

/** Фильтры живут в адресе страницы: ссылкой можно поделиться */
export function fromUrl(m: Meta): Filter {
  const u = new URLSearchParams(location.search);
  const list = (k: string, known: Named[]) => (u.get(k) ?? '').split(',').filter((x) => known.some((n) => n.id === x));
  const rest = { compare: u.get('compare') === 'prev' ? 'prev' as const : 'year' as const, stores: list('stores', m.stores), cats: list('cats', m.cats) };
  const [a, b] = [u.get('from') ?? '', u.get('to') ?? ''];
  const ok = [a, b].every((d) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && d >= m.first && d <= m.last) && a <= b && between(a, b) <= 366;
  if (ok) return { ...rest, preset: 0, from: a, to: b };
  const days = Number(u.get('days'));
  return { ...rest, ...preset(m, [7, 30, 90, 365].includes(days) ? days : 90) };
}
export function toUrl(f: Filter) {
  const u = new URLSearchParams();
  if (f.preset) u.set('days', String(f.preset)); else { u.set('from', f.from); u.set('to', f.to); }
  if (f.compare !== 'year') u.set('compare', f.compare);
  if (f.stores.length) u.set('stores', f.stores.join(','));
  if (f.cats.length) u.set('cats', f.cats.join(','));
  history.replaceState(null, '', `?${u}`);
}
