// Модель корпуса: из настроек получаем детали, вес, цену и ссылку. Все размеры — в сантиметрах.

export const FINISHES = ['oak', 'walnut', 'white', 'graphite', 'sage', 'clay'] as const;
export type Finish = (typeof FINISHES)[number];
export const CELL_KINDS = ['open', 'door', 'glass', 'drawer'] as const;
export type CellKind = (typeof CELL_KINDS)[number];
export const BASES = ['plinth', 'legs', 'wall'] as const;
export type Base = (typeof BASES)[number];
export const HANDLES = ['bar', 'knob', 'push'] as const;
export type Handle = (typeof HANDLES)[number];

export interface Config {
  width: number;
  height: number; // полная высота вместе с основанием
  depth: number;
  cols: number;
  rows: number;
  body: Finish;
  front: Finish;
  base: Base;
  handle: Handle;
  led: boolean;
  assembly: boolean;
  cells: CellKind[]; // ряд за рядом, сверху вниз
}

export const LIMITS = {
  width: { min: 60, max: 300, step: 5 },
  height: { min: 40, max: 240, step: 5 },
  depth: { min: 30, max: 60, step: 5 },
} as const;

export const BOARD = 1.9;
export const BASE_HEIGHT: Record<Base, number> = { plinth: 6, legs: 14, wall: 0 };
/** Шире этого полка из плиты 19 мм заметно прогибается под книгами */
export const MAX_SPAN = 80;
/** Шире этого дверь делится на две створки */
export const DOUBLE_DOOR = 60;

const MIN_CELL_W = 25;
const MAX_CELL_W = 120;
const MIN_CELL_H = 18;
const MAX_CELL_H = 80;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const snap = (v: number, l: { min: number; max: number; step: number }) =>
  clamp(Math.round(v / l.step) * l.step, l.min, l.max);

export const carcassHeight = (c: Config) => c.height - BASE_HEIGHT[c.base];
export const cellWidth = (c: Config) => (c.width - (c.cols + 1) * BOARD) / c.cols;
export const cellHeight = (c: Config) => (carcassHeight(c) - (c.rows + 1) * BOARD) / c.rows;

function range(size: number, minCell: number, maxCell: number) {
  const count = (cell: number) => (size - BOARD) / (cell + BOARD);
  const max = Math.max(1, Math.floor(count(minCell) + 1e-9));
  return { min: Math.min(max, Math.max(1, Math.ceil(count(maxCell) - 1e-9))), max };
}
export const colRange = (c: Config) => range(c.width, MIN_CELL_W, MAX_CELL_W);
export const rowRange = (c: Config) => range(carcassHeight(c), MIN_CELL_H, MAX_CELL_H);

/** Применяет изменения, держит всё в допустимых пределах и сохраняет выбранные секции на своих местах */
export function update(prev: Config, patch: Partial<Config>): Config {
  const next: Config = { ...prev, ...patch };
  next.width = snap(next.width, LIMITS.width);
  next.height = snap(next.height, LIMITS.height);
  next.depth = snap(next.depth, LIMITS.depth);
  const cr = colRange(next);
  const rr = rowRange(next);
  next.cols = clamp(Math.round(next.cols), cr.min, cr.max);
  next.rows = clamp(Math.round(next.rows), rr.min, rr.max);

  if (!patch.cells && (next.cols !== prev.cols || next.rows !== prev.rows)) {
    // Ряды держатся за низ: ящики внизу остаются внизу, когда стеллаж растёт
    const shift = next.rows - prev.rows;
    next.cells = Array.from({ length: next.cols * next.rows }, (_, i) => {
      const row = Math.floor(i / next.cols) - shift;
      const col = i % next.cols;
      if (row < 0) return 'open';
      return prev.cells[row * prev.cols + Math.min(col, prev.cols - 1)] ?? 'open';
    });
  } else {
    next.cells = Array.from({ length: next.cols * next.rows }, (_, i) => next.cells[i] ?? 'open');
  }
  return next;
}

/* ---------- Детали ---------- */

export type PartId =
  | 'side' | 'horizontal' | 'divider' | 'shelf' | 'back' | 'door' | 'glassDoor'
  | 'drawerFront' | 'drawerBox' | 'plinth';
export interface Part { id: PartId; qty: number; a: number; b: number; t: number; material: Finish | 'hdf' | 'glass' | 'birch' }

const mm = (cm: number) => Math.round(cm * 10);
export const GAP = 0.3; // зазор вокруг фасада

export function parts(c: Config): Part[] {
  const H = carcassHeight(c);
  const cw = cellWidth(c);
  const ch = cellHeight(c);
  const n = (k: CellKind) => c.cells.filter((x) => x === k).length;
  const leaves = cw > DOUBLE_DOOR ? 2 : 1;
  const leafW = (cw - GAP * (leaves + 1)) / leaves;
  const frontH = ch - GAP * 2;
  const list: Part[] = [
    { id: 'side', qty: 2, a: mm(H), b: mm(c.depth), t: 19, material: c.body },
    { id: 'horizontal', qty: 2, a: mm(c.width - 2 * BOARD), b: mm(c.depth), t: 19, material: c.body },
    { id: 'divider', qty: c.cols - 1, a: mm(H - 2 * BOARD), b: mm(c.depth), t: 19, material: c.body },
    { id: 'shelf', qty: c.cols * (c.rows - 1), a: mm(cw), b: mm(c.depth - 2), t: 19, material: c.body },
    { id: 'back', qty: 1, a: mm(c.width - 1), b: mm(H - 1), t: 8, material: 'hdf' },
    { id: 'door', qty: n('door') * leaves, a: mm(frontH), b: mm(leafW), t: 19, material: c.front },
    { id: 'glassDoor', qty: n('glass') * leaves, a: mm(frontH), b: mm(leafW), t: 6, material: 'glass' },
    { id: 'drawerFront', qty: n('drawer'), a: mm(cw - GAP * 2), b: mm(frontH), t: 19, material: c.front },
    { id: 'drawerBox', qty: n('drawer'), a: mm(cw - 4), b: mm(c.depth - 6), t: 12, material: 'birch' },
    { id: 'plinth', qty: c.base === 'plinth' ? 2 : 0, a: mm(c.width - 4), b: 60, t: 19, material: c.body },
  ];
  return list.filter((p) => p.qty > 0);
}

const area = (p: Part) => (p.qty * p.a * p.b) / 1e6; // м²

export function weight(c: Config): number {
  const density = { hdf: 850, glass: 2500, birch: 680 } as const;
  const kg = parts(c).reduce((sum, p) => {
    const d = p.material in density ? density[p.material as keyof typeof density] : 700;
    const boxSides = p.id === 'drawerBox' ? 1.9 : 1; // у ящика есть ещё стенки
    return sum + area(p) * (p.t / 1000) * d * boxSides;
  }, 0);
  return Math.round(kg);
}

/* ---------- Цена (в евро, с НДС) ---------- */

const BOARD_PRICE: Record<Finish, number> = { white: 54, graphite: 58, sage: 64, clay: 64, oak: 104, walnut: 138 };
export type PriceId = 'body' | 'fronts' | 'hardware' | 'base' | 'led' | 'work' | 'assembly';
export interface PriceLine { id: PriceId; amount: number }

export function price(c: Config): { lines: PriceLine[]; total: number } {
  const all = parts(c);
  const sum = (ids: PartId[], perM2: (p: Part) => number) =>
    all.filter((p) => ids.includes(p.id)).reduce((s, p) => s + area(p) * perM2(p), 0);
  const count = (ids: PartId[]) => all.filter((p) => ids.includes(p.id)).reduce((s, p) => s + p.qty, 0);

  const leaves = count(['door', 'glassDoor']);
  const drawers = count(['drawerFront']);
  const handlePrice = { bar: 9, knob: 6, push: 7 }[c.handle];
  const m = c.width / 100;
  const net: Record<Exclude<PriceId, 'assembly'>, number> = {
    body: sum(['side', 'horizontal', 'divider', 'shelf'], () => BOARD_PRICE[c.body]) + sum(['back'], () => 16),
    fronts: sum(['door', 'drawerFront'], () => BOARD_PRICE[c.front] * 1.15) + sum(['glassDoor'], () => 165),
    hardware: leaves * (8 + handlePrice) + drawers * (34 + handlePrice) + sum(['drawerBox'], () => 60),
    base: c.base === 'plinth' ? 12 + m * 14 : c.base === 'legs' ? (c.width > 150 ? 6 : 4) * 13 : 18 + m * 16,
    led: c.led ? 32 + c.cols * m * 9 : 0,
    work: 85 + all.reduce((s, p) => s + p.qty, 0) * 3.6,
  };
  const gross = 1.3 * 1.19; // наценка и НДС
  const lines: PriceLine[] = (Object.keys(net) as (keyof typeof net)[])
    .map((id) => ({ id: id as PriceId, amount: Math.round(net[id] * gross) }))
    .filter((l) => l.amount > 0);
  if (c.assembly) {
    const goods = lines.reduce((s, l) => s + l.amount, 0);
    lines.push({ id: 'assembly', amount: Math.round(Math.max(79, goods * 0.12)) });
  }
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
}

/* ---------- Подсказка мастера ---------- */

export const sags = (c: Config) => cellWidth(c) > MAX_SPAN;
export function fixSag(c: Config): Config {
  let next = c;
  while (sags(next) && next.cols < colRange(next).max) next = update(next, { cols: next.cols + 1 });
  return next;
}

/* ---------- Ссылка ---------- */

const CODE: Record<CellKind, string> = { open: 'o', door: 'd', glass: 'g', drawer: 'w' };
const KIND = Object.fromEntries(Object.entries(CODE).map(([k, v]) => [v, k])) as Record<string, CellKind>;

export function encode(c: Config): string {
  return new URLSearchParams({
    s: [c.width, c.height, c.depth, c.cols, c.rows].join('x'),
    m: `${c.body}.${c.front}`,
    b: `${c.base}.${c.handle}`,
    o: `${c.led ? 1 : 0}${c.assembly ? 1 : 0}`,
    c: c.cells.map((k) => CODE[k]).join(''),
  }).toString();
}

/** Ссылку мог изменить кто угодно: неизвестные значения заменяем, числа ограничиваем */
export function decode(text: string): Config | null {
  const q = new URLSearchParams(text.replace(/^#/, ''));
  const size = (q.get('s') ?? '').split('x').map(Number);
  if (size.length !== 5 || size.some((n) => !Number.isFinite(n))) return null;
  const pick = <T extends string>(list: readonly T[], v: string | undefined): T =>
    list.includes(v as T) ? (v as T) : list[0];
  const [body, front] = (q.get('m') ?? '').split('.');
  const [base, handle] = (q.get('b') ?? '').split('.');
  const o = q.get('o') ?? '';
  const [width, height, depth, cols, rows] = size;
  const raw: Config = {
    width, height, depth, cols, rows,
    body: pick(FINISHES, body), front: pick(FINISHES, front), base: pick(BASES, base), handle: pick(HANDLES, handle),
    led: o[0] === '1', assembly: o[1] === '1',
    cells: [...(q.get('c') ?? '').slice(0, 200)].map((x) => KIND[x] ?? 'open'),
  };
  return update(raw, { cells: raw.cells });
}

/* ---------- Готовые варианты ---------- */

const cells = (s: string) => [...s.replace(/\s/g, '')].map((x) => KIND[x]);
const common = { handle: 'bar', led: false, assembly: false } as const;
export const PRESETS = {
  living: { ...common, width: 200, height: 160, depth: 40, cols: 4, rows: 4, body: 'oak', front: 'sage', base: 'legs', cells: cells('oood dooo ogoo wwdd') },
  media: { ...common, width: 240, height: 55, depth: 45, cols: 4, rows: 1, body: 'walnut', front: 'walnut', base: 'legs', handle: 'push', cells: cells('dood') },
  library: { ...common, width: 270, height: 240, depth: 35, cols: 5, rows: 6, body: 'graphite', front: 'graphite', base: 'plinth', led: true, cells: cells('ooooo ooooo ogogo ooooo ooooo ddddd') },
  hall: { ...common, width: 120, height: 110, depth: 35, cols: 2, rows: 3, body: 'white', front: 'clay', base: 'wall', handle: 'knob', cells: cells('oo ww dd') },
} satisfies Record<string, Config>;
export type PresetId = keyof typeof PRESETS;
