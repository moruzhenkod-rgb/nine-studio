import { describe, expect, it } from 'vitest';
import * as M from './model';

const base = M.PRESETS.living as M.Config;

describe('размеры', () => {
  it('готовые варианты уже допустимы и не меняются', () => {
    for (const p of Object.values(M.PRESETS) as M.Config[]) {
      expect(M.update(p, {})).toEqual(p);
      expect(p.cells).toHaveLength(p.cols * p.rows);
      expect(p.cells.every(Boolean)).toBe(true);
    }
  });
  it('при любых размерах секции остаются разумными', () => {
    for (const b of M.BASES) for (let w = 60; w <= 300; w += 5) for (let h = 40; h <= 240; h += 5) for (const n of [1, 99]) {
      const c = M.update(base, { width: w, height: h, cols: n, rows: n, base: b });
      expect(M.cellWidth(c)).toBeGreaterThanOrEqual(24.9);
      expect(M.cellHeight(c)).toBeGreaterThanOrEqual(17.9);
      expect(M.cellWidth(c)).toBeLessThanOrEqual(120.1);
      expect(M.cellHeight(c)).toBeLessThanOrEqual(80.1);
      expect(c.cells).toHaveLength(c.cols * c.rows);
    }
  });
  it('ящики внизу остаются внизу, когда добавляется ряд', () => {
    const c = M.update(base, { height: 200, rows: 5 });
    expect(c.cells.slice(-4)).toEqual(base.cells.slice(-4));
    expect(c.cells.slice(0, 4)).toEqual(['open', 'open', 'open', 'open']);
  });
});

describe('детали', () => {
  it('ширина секций и плит складывается в ширину корпуса', () => {
    expect(M.cellWidth(base) * base.cols + M.BOARD * (base.cols + 1)).toBeCloseTo(base.width);
    expect(M.cellHeight(base) * base.rows + M.BOARD * (base.rows + 1) + 14).toBeCloseTo(base.height);
  });
  it('у широкой секции две створки', () => {
    const c = M.update(base, { width: 150, cols: 2, rows: 1, height: 60, cells: ['door', 'open'] });
    expect(M.parts(c).find((p) => p.id === 'door')?.qty).toBe(2);
  });
});

describe('цена', () => {
  it('итог равен сумме строк', () => {
    for (const p of Object.values(M.PRESETS) as M.Config[]) {
      const r = M.price({ ...p, assembly: true });
      expect(r.total).toBe(r.lines.reduce((s, l) => s + l.amount, 0));
      expect(r.total).toBeGreaterThan(200);
    }
  });
  it('орех дороже белого, фасады и подсветка добавляют цену', () => {
    const t = (patch: Partial<M.Config>) => M.price(M.update(base, patch)).total;
    expect(t({ body: 'walnut' })).toBeGreaterThan(t({ body: 'white' }));
    expect(t({ led: true })).toBeGreaterThan(t({ led: false }));
    expect(t({ cells: base.cells.map(() => 'drawer') })).toBeGreaterThan(t({ cells: base.cells.map(() => 'open') }));
  });
});

describe('подсказка и ссылка', () => {
  it('находит слишком длинную полку и исправляет', () => {
    const c = M.update(base, { width: 240, cols: 2 });
    expect(M.sags(c)).toBe(true);
    expect(M.sags(M.fixSag(c))).toBe(false);
  });
  it('настройки переживают ссылку', () => {
    for (const p of Object.values(M.PRESETS) as M.Config[]) expect(M.decode('#' + M.encode(p))).toEqual(p);
  });
  it('испорченная ссылка не ломает страницу', () => {
    expect(M.decode('')).toBeNull();
    expect(M.decode('#s=1x2')).toBeNull();
    expect(M.decode('#s=NaNx1x1x1x1')).toBeNull();
    const c = M.decode('#s=99999x-5x1e9x500x500&m=gold.__proto__&b=x&c=zzz')!;
    expect(c.width).toBe(300);
    expect(c.height).toBe(40);
    expect(c.body).toBe('oak');
    expect(c.cells).toHaveLength(c.cols * c.rows);
  });
});
