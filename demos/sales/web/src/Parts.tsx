import { useState } from 'react';
import type { Named, Pair, Product, Report } from './api.ts';
import { euro, fill, locale, num, percent } from './i18n.ts';
import type { Lang, T } from './i18n.ts';

type Base = { t: T; lang: Lang };

export function Delta({ now, prev, t, lang }: Pair & Base) {
  if (!prev) return <span className="delta">{now ? t.fresh : '—'}</span>;
  const d = now / prev - 1, flat = Math.abs(d) < .005;
  return <span className={`delta ${flat ? '' : d > 0 ? 'up' : 'down'}`}>{!flat && <Arrow down={d < 0} />}{percent(flat ? 0 : d, lang)}</span>;
}
export const Arrow = ({ down }: { down: boolean }) => <svg className="arrow" viewBox="0 0 10 10" aria-hidden="true"><path d={down ? 'M5 9 1 3h8z' : 'M5 1l4 6H1z'} /></svg>;

export function Bars({ title, rows, names, picked, onPick, t, lang }: Base & { title: string; rows: ({ id: string } & Pair)[]; names: Named[]; picked: string[]; onPick: (id: string) => void }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.now, r.prev]));
  return (
    <section className="card">
      <h2>{title}</h2>
      <ul className="bars">
        {[...rows].sort((a, b) => b.now - a.now).map((r) => <li key={r.id}>
          <button type="button" aria-pressed={picked.includes(r.id)} className={picked.length && !picked.includes(r.id) ? 'dim' : ''} onClick={() => onPick(r.id)}>
            <span className="name">{names.find((n) => n.id === r.id)?.[lang]}</span><b>{euro(r.now, lang)}</b><Delta {...r} t={t} lang={lang} />
            <span className="track" aria-hidden="true"><i style={{ width: `${r.now / max * 100}%` }} />{r.prev > 0 && <em style={{ left: `${r.prev / max * 100}%` }} />}</span>
          </button>
        </li>)}
      </ul>
      <p className="hint">{t.mark}</p>
    </section>
  );
}

export function Heat({ heat, t, lang }: Base & { heat: number[][] }) {
  const [tip, setTip] = useState<[number, number] | null>(null);
  const max = Math.max(.01, ...heat.flat());
  const used = heat[0]!.map((_, h) => h).filter((h) => heat.some((d) => d[h]! > 0));
  const hours = used.length ? Array.from({ length: used.at(-1)! - used[0]! + 1 }, (_, i) => used[0]! + i) : [4, 5, 6, 7, 8, 9];
  // 5 января 2026 года — понедельник
  const wd = (d: number, long = false) => new Intl.DateTimeFormat(locale(lang), { weekday: long ? 'long' : 'short', timeZone: 'UTC' }).format(Date.UTC(2026, 0, 5 + d));
  const slot = (h: number) => `${h * 2}:00–${h * 2 + 2}:00`;
  return (
    <section className="card">
      <h2>{t.heat}</h2><p className="sub">{t.heatSub}</p>
      <table className="heat" onPointerLeave={() => setTip(null)}>
        <thead><tr><td />{hours.map((h) => <th key={h} scope="col"><span aria-hidden="true">{h * 2}</span><span className="sr">{slot(h)}</span></th>)}</tr></thead>
        <tbody>{heat.map((row, d) => <tr key={d}><th scope="row">{wd(d)}</th>{hours.map((h) => { const k = row[h]! / max; return (
          <td key={h} className={tip?.[0] === d && tip[1] === h ? 'on' : ''} onPointerEnter={() => setTip([d, h])} onPointerDown={() => setTip([d, h])}><i className={row[h] ? '' : 'zero'} style={row[h] ? { opacity: .1 + .9 * k } : undefined} /><span className="sr">{num(row[h]!, lang, 1)}</span></td>); })}</tr>)}</tbody>
      </table>
      <p className="hint heat-foot">{tip ? <span><b>{fill(t.perSlot, { n: num(heat[tip[0]]![tip[1]]!, lang, 1) })}</b> {wd(tip[0], true)}, {slot(tip[1])}</span> : <span className="scale">{t.less1}<i /><i /><i /><i /><i />{t.more1}</span>}</p>
    </section>
  );
}

type Sort = 'revenue' | 'qty' | 'delta';
export function Products({ r, cats, t, lang }: Base & { r: Report; cats: Named[] }) {
  const [sort, setSort] = useState<Sort>('revenue');
  const [asc, setAsc] = useState(false);
  const [all, setAll] = useState(false);
  const val = (p: Product) => sort === 'delta' ? p.revenue - p.prev : p[sort];
  const rows = [...r.products].sort((a, b) => (val(b) - val(a)) * (asc ? -1 : 1));
  const head = (k: Sort, label: string) => <th scope="col" className={k} aria-sort={sort === k ? (asc ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => { if (sort === k) setAsc(!asc); else { setSort(k); setAsc(false); } }}>{label}<Arrow down={!(sort === k && asc)} /></button></th>;
  return (
    <section className="card">
      <h2>{t.products}</h2>
      <table className="goods">
        <thead><tr><th scope="col">{t.product}</th>{head('qty', t.qty)}{head('revenue', t.revenue)}{head('delta', t.delta)}</tr></thead>
        <tbody>{(all ? rows : rows.slice(0, 8)).map((p) => <tr key={p.sku}>
          <th scope="row">{p[lang]}<small>{cats.find((c) => c.id === p.cat)?.[lang]}</small></th>
          <td className="qty">{num(p.qty, lang)}</td><td>{euro(p.revenue, lang)}</td>
          <td><span className="abs">{euro(p.revenue - p.prev, lang, true)}</span> <Delta now={p.revenue} prev={p.prev} t={t} lang={lang} /></td></tr>)}</tbody>
      </table>
      {rows.length > 8 && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? t.few : fill(t.all, { n: rows.length })}</button>}
    </section>
  );
}
