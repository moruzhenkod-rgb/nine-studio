import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Report } from './api.ts';
import { date, euro, locale, percent, shift } from './i18n.ts';
import type { Lang, T } from './i18n.ts';

const H = 320, TOP = 34, BOTTOM = 28, LEFT = 62, RIGHT = 10;

function ticks(max: number) {
  const raw = Math.max(max, 100) / 4, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export default function Line({ r, t, lang, onZoom }: { r: Report; t: T; lang: Lang; onZoom: (a: string, b: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [at, setAt] = useState<number | null>(null);
  const [from, setFrom] = useState<number | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.max(260, e!.contentRect.width)));
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => { setAt(null); setFrom(null); }, [r]);

  const n = r.series.length, ys = ticks(Math.max(...r.series.flatMap((p) => [p.now, p.prev])));
  const top = ys.at(-1) || 1;
  const x = (i: number) => LEFT + (n === 1 ? .5 : i / (n - 1)) * (w - LEFT - RIGHT);
  const y = (v: number) => TOP + (1 - v / top) * (H - TOP - BOTTOM);
  const path = (k: 'now' | 'prev') => r.series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join('');
  const near = (e: PointerEvent) => {
    const px = e.clientX - box.current!.getBoundingClientRect().left;
    return Math.min(n - 1, Math.max(0, Math.round((px - LEFT) / (w - LEFT - RIGHT) * (n - 1))));
  };
  // Подписи дат не чаще, чем помещаются
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((w - LEFT) / 76))));
  const p = at === null ? null : r.series[at];

  const up = (e: PointerEvent) => {
    const end = near(e);
    if (from !== null && Math.abs(end - from) >= 2) onZoom(r.series[Math.min(from, end)]!.day, r.series[Math.max(from, end)]!.day);
    setFrom(null);
  };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === 'Escape') { setAt(null); setFrom(null); }
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.min(n - 1, Math.max(0, to)));
  };
  return (
    <div className="plot" ref={box} role="group" tabIndex={0} aria-label={t.chartKeys} onKeyDown={key} onBlur={() => setAt(null)}
      onPointerDown={(e) => { if (e.pointerType === 'mouse' && e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); setFrom(near(e)); } setAt(near(e)); }}
      onPointerMove={(e) => setAt(near(e))} onPointerUp={up} onPointerCancel={() => { setFrom(null); setAt(null); }} onPointerLeave={() => { if (from === null) setAt(null); }}>
      <svg width={w} height={H} aria-hidden="true">
        {ys.map((v) => <g key={v}><line className={v ? 'grid' : 'base'} x1={LEFT} x2={w - RIGHT} y1={y(v)} y2={y(v)} /><text className="tick" x={LEFT - 10} y={y(v) + 4} textAnchor="end">{new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(v / 100)}</text></g>)}
        <text className="tick" x={LEFT - 10} y={14} textAnchor="end">€</text>
        {r.series.map((s, i) => i % every === 0 && x(i) < w - 30 && <text key={s.day} className="tick" x={x(i)} y={H - 6} textAnchor="middle">{date(s.day, lang)}</text>)}
        {from !== null && at !== null && <rect className="sel" x={Math.min(x(from), x(at))} width={Math.abs(x(at) - x(from))} y={TOP} height={H - TOP - BOTTOM} />}
        <path className="area" d={`${path('now')}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} />
        <path className="line prev" d={path('prev')} /><path className="line now" d={path('now')} />
        {r.events.map((ev) => { const i = r.series.findIndex((s) => s.day === ev.day), right = x(i) > w - 160; return <g key={ev.day}><line className="event" x1={x(i)} x2={x(i)} y1={TOP - 10} y2={y(0)} /><text className="note" x={x(i) + (right ? -6 : 6)} y={TOP - 14} textAnchor={right ? 'end' : 'start'}>{ev[lang]}</text></g>; })}
        {n === 1 && <circle className="dot now" cx={x(0)} cy={y(r.series[0]!.now)} r="5" />}
        {p && at !== null && <g><line className="cross" x1={x(at)} x2={x(at)} y1={TOP} y2={y(0)} /><circle className="dot prev" cx={x(at)} cy={y(p.prev)} r="5" /><circle className="dot now" cx={x(at)} cy={y(p.now)} r="5" /></g>}
      </svg>
      {p && at !== null && <div className={`tip ${x(at) > w / 2 ? 'left' : ''}`} style={{ left: x(at), top: TOP }} role="status">
        <p><i className="key now" /><b>{euro(p.now, lang)}</b> {date(p.day, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        <p><i className="key prev" /><b>{euro(p.prev, lang)}</b> {date(shift(r.prevFrom, at), lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
        {p.prev > 0 && <p className="diff">{percent(p.now / p.prev - 1, lang)}</p>}
      </div>}
    </div>
  );
}
