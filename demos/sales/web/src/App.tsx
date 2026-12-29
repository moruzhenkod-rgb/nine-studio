import { useEffect, useState } from 'react';
import { fromUrl, loadMeta, loadReport, preset, query, Refused, toUrl } from './api.ts';
import type { Filter, Meta, Report } from './api.ts';
import { between, date, euro, fill, firstLang, LANGS, locale, num, percent, range, saveLang, TEXT } from './i18n.ts';
import type { Lang, T } from './i18n.ts';
import Line from './Line.tsx';
import { Arrow, Bars, Delta, Heat, Products } from './Parts.tsx';

const PRESETS = [[7, 'p7'], [30, 'p30'], [90, 'p90'], [365, 'p365']] as const;
const pause = (ms: number, s: AbortSignal) => new Promise<void>((ok, no) => { const id = setTimeout(ok, ms); s.addEventListener('abort', () => { clearTimeout(id); no(s.reason); }); });

/** Пока сервер наполняет базу, он отвечает 503: ждём и спрашиваем снова */
async function patient<R>(job: () => Promise<R>, s: AbortSignal, waiting: () => void): Promise<R> {
  for (;;) {
    try { return await job(); } catch (e) {
      if (!(e instanceof Refused) || e.status !== 503) throw e;
      waiting(); await pause(2500, s);
    }
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(firstLang);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [f, setF] = useState<Filter | null>(null);
  const [r, setR] = useState<Report | null>(null);
  const [state, setState] = useState<'load' | 'ok' | 'warming' | 'fail' | 'slow'>('load');
  const [again, setAgain] = useState(0);
  const [asTable, setAsTable] = useState(false);
  const t = TEXT[lang];

  useEffect(() => { document.documentElement.lang = lang; document.title = t.page; }, [lang, t]);
  const failed = (e: unknown, s: AbortSignal) => { if (!s.aborted) setState(e instanceof Refused && e.status === 429 ? 'slow' : 'fail'); };
  useEffect(() => {
    if (meta) return;
    const c = new AbortController();
    patient(() => loadMeta(c.signal), c.signal, () => setState('warming')).then((m) => { setMeta(m); setF(fromUrl(m)); }).catch((e) => failed(e, c.signal));
    return () => c.abort();
  }, [meta, again]);
  const q = f && query(f);
  useEffect(() => {
    if (!q || !f) return;
    toUrl(f);
    const c = new AbortController();
    setState('load');
    // Небольшая пауза, чтобы быстрые щелчки не превращались в лишние запросы
    pause(80, c.signal).then(() => patient(() => loadReport(q, c.signal), c.signal, () => setState('warming'))).then((x) => { setR(x); setState('ok'); }).catch((e) => failed(e, c.signal));
    return () => c.abort();
  }, [q, again]);

  const toggle = (k: 'stores' | 'cats', id: string) => f && setF({ ...f, [k]: f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id] });
  const custom = (from: string, to: string) => f && meta && from && to && from >= meta.first && to <= meta.last && setF({ ...f, preset: 0, from: from > to ? to : from, to: from > to ? from : to });
  const chips = f && meta ? [...f.stores.map((id) => ['stores', meta.stores.find((s) => s.id === id)!] as const), ...f.cats.map((id) => ['cats', meta.cats.find((s) => s.id === id)!] as const)] : [];

  return (
    <div className="page">
      <header>
        <a className="logo" href="/demos/sales/">BILANZ</a><a className="demo" href="/">{t.demo}</a>
        <div className="seg" role="group" aria-label={t.lang}>{LANGS.map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => { setLang(l); saveLang(l); }}>{l.toUpperCase()}</button>)}</div>
      </header>
      {f && meta && <div className="filters" role="group" aria-label={t.filters}>
        <div className="seg" role="group" aria-label={t.period}>{PRESETS.map(([n, k]) => <button key={n} type="button" aria-pressed={f.preset === n} onClick={() => setF({ ...f, ...preset(meta, n) })}>{t[k]}</button>)}</div>
        <div className="dates">
          <label>{t.from}<input type="date" value={f.from} min={meta.first} max={meta.last} onChange={(e) => custom(e.target.value, f.to)} /></label>
          <label>{t.to}<input type="date" value={f.to} min={meta.first} max={meta.last} onChange={(e) => custom(f.from, e.target.value)} /></label>
        </div>
        <label className="cmp">{t.compare}<select value={f.compare} onChange={(e) => setF({ ...f, compare: e.target.value as Filter['compare'] })}><option value="year">{t.year}</option><option value="prev">{t.prev}</option></select></label>
        <a className="csv" href={`/api/sales/export.csv?${q}&lang=${lang}`} download>{t.csv}</a>
        {chips.length > 0 && <div className="chips">
          {chips.map(([k, n]) => <button key={n.id} type="button" aria-label={fill(t.remove, { n: n[lang] })} onClick={() => toggle(k, n.id)}>{n[lang]}<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" /></svg></button>)}
          <button type="button" className="link" onClick={() => setF({ ...f, stores: [], cats: [] })}>{t.reset}</button>
        </div>}
      </div>}
      {state !== 'ok' && state !== 'load' && <p className="alert" role="alert">{t[state]}{state !== 'warming' && <button type="button" onClick={() => { setState('load'); setAgain(again + 1); }}>{t.retry}</button>}</p>}
      {!r && state === 'load' && <p className="wait" role="status">{t.loading}</p>}
      {r && meta && f && <main className={state === 'ok' ? '' : 'stale'} aria-busy={state === 'load'}>
        <Summary r={r} meta={meta} f={f} t={t} lang={lang} />
        <section className="card main">
          <div className="card-head"><h2>{t.days}</h2>
            <ul className="legend"><li><i className="key now" />{range(r.from, r.to, lang)}</li><li><i className="key prev" />{range(r.prevFrom, r.prevTo, lang)}</li></ul>
            <button type="button" className="link" onClick={() => setAsTable(!asTable)}>{asTable ? t.chart : t.table}</button></div>
          {asTable ? <div className="scroll" tabIndex={0} role="region" aria-label={t.days}><table className="goods"><thead><tr><th scope="col">{t.day}</th><th scope="col">{t.now}</th><th scope="col">{t.was}</th><th scope="col">{t.delta}</th></tr></thead>
            <tbody>{r.series.map((p) => <tr key={p.day}><th scope="row">{date(p.day, lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</th><td>{euro(p.now, lang)}</td><td>{euro(p.prev, lang)}</td><td><Delta {...p} t={t} lang={lang} /></td></tr>)}</tbody></table></div>
            : <Line r={r} t={t} lang={lang} onZoom={custom} />}
          <p className="hint">{r.smooth && <span>{t.smooth}</span>}{!asTable && between(r.from, r.to) > 3 && <span className="mouse">{t.drag}</span>}</p>
        </section>
        <Bars title={t.cats} rows={r.cats} names={meta.cats} picked={f.cats} onPick={(id) => toggle('cats', id)} t={t} lang={lang} />
        <Bars title={t.stores} rows={r.stores} names={meta.stores} picked={f.stores} onPick={(id) => toggle('stores', id)} t={t} lang={lang} />
        <Heat heat={r.heat} t={t} lang={lang} />
        {r.products.length ? <Products r={r} cats={meta.cats} t={t} lang={lang} /> : <section className="card"><p>{t.empty}</p></section>}
      </main>}
      <footer><span>{t.note}</span>{r && meta && <span>{fill(r.cached ? t.cached : t.calc, { ms: num(r.ms, lang, r.ms < 10 ? 1 : 0), n: num(meta.orders, lang) })}</span>}</footer>
    </div>
  );
}

function Summary({ r, meta, f, t, lang }: { r: Report; meta: Meta; f: Filter; t: T; lang: Lang }) {
  const { revenue, cost, orders } = r.kpi;
  const d = revenue.prev ? revenue.now / revenue.prev - 1 : null;
  const w = f.compare === 'year' ? t.wYear : t.wPrev;
  const words = d === null ? t.none : Math.abs(d) < .005 ? fill(t.same, { w }) : fill(d > 0 ? t.more : t.less, { p: percent(d, lang, false), w });
  // Причину ищем там, где есть что сравнивать: категории, затем магазины, затем товары
  const byCat = f.cats.length !== 1, byStore = !byCat && f.stores.length !== 1;
  const parts = (byCat ? r.cats.filter((c) => !f.cats.length || f.cats.includes(c.id)) : byStore ? r.stores.filter((s) => !f.stores.length || f.stores.includes(s.id)) : r.products.map((p) => ({ id: p.sku, now: p.revenue, prev: p.prev }))).map((p) => ({ id: p.id, diff: p.now - p.prev }));
  const best = parts.length > 1 && d !== null ? parts.sort((a, b) => (b.diff - a.diff) * (d >= 0 ? 1 : -1))[0] : undefined;
  const name = best && (byCat ? meta.cats : byStore ? meta.stores : r.products.map((p) => ({ id: p.sku, ru: p.ru, de: p.de, en: p.en }))).find((n) => n.id === best.id)?.[lang];
  const avg = (k: 'now' | 'prev') => orders[k] ? revenue[k] / orders[k] : 0, margin = (k: 'now' | 'prev') => revenue[k] ? 1 - cost[k] / revenue[k] : 0;
  const mp = (margin('now') - margin('prev')) * 100, flat = Math.abs(mp) < .05;
  return (
    <section className="summary">
      <div><h1><span>{t.revenue}</span>{euro(revenue.now, lang)}</h1>
        <p className="verdict"><b className={d === null || Math.abs(d) < .005 ? '' : d > 0 ? 'up' : 'down'}>{d !== null && Math.abs(d) >= .005 && <Arrow down={d < 0} />}{words[0]!.toUpperCase() + words.slice(1)}</b>{best && best.diff !== 0 && <> {fill(best.diff > 0 ? t.up : t.down, { n: name!, v: euro(best.diff, lang, true) })}</>}</p></div>
      <dl>
        <div><dt>{t.orders}</dt><dd>{num(orders.now, lang)}</dd><dd><Delta {...orders} t={t} lang={lang} /></dd></div>
        <div><dt>{t.avg}</dt><dd>{euro(avg('now'), lang)}</dd><dd><Delta now={avg('now')} prev={avg('prev')} t={t} lang={lang} /></dd></div>
        <div><dt>{t.margin}</dt><dd>{percent(margin('now'), lang, false)}</dd><dd><span className={`delta ${flat || !revenue.prev ? '' : mp > 0 ? 'up' : 'down'}`}>{revenue.prev ? <>{!flat && <Arrow down={mp < 0} />}{new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(mp)} {t.pp}</> : '—'}</span></dd></div>
      </dl>
    </section>
  );
}
