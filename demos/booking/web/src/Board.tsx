import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import * as api from './api.ts';
import { clock, fmt, price, weekday } from './i18n.ts';
import { Face } from './Face.tsx';
import type { Common } from './App.tsx';

const OPEN = 600;
const CLOSE = 1200;
const STEP = 30;
const ROWS = (CLOSE - OPEN) / STEP;
const pos = (start: number, minutes: number) => ({ top: `${((start - OPEN) / (CLOSE - OPEN)) * 100}%`, height: `${(minutes / (CLOSE - OPEN)) * 100}%` });
interface Drag { a: api.Appointment; masterId: string; start: number; grab: number; x: number; y: number; on: boolean; armed: boolean }

export function Board({ t, lang, salon, date, setDate, version, online, wide, fail }: Common & { online: boolean; wide: boolean; fail: (e: unknown) => void }) {
  const [list, setList] = useState<api.Appointment[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [now, setNow] = useState(salon.now);
  const grid = useRef<HTMLDivElement>(null);
  const hold = useRef(0);
  const armed = useRef(false);
  // Пальцем запись переносится после удержания, иначе её сдвигала бы обычная прокрутка
  useEffect(() => {
    const el = grid.current!;
    const stop = (e: TouchEvent) => { if (armed.current) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => { el.removeEventListener('touchmove', stop); clearTimeout(hold.current); };
  }, []);
  const drop = () => { clearTimeout(hold.current); armed.current = false; setDrag(null); };

  useEffect(() => {
    let old = false;
    api.getDay(date).then((d) => { if (!old) setList(d); }).catch(() => {});
    return () => { old = true; };
  }, [date, version]);
  useEffect(() => setOpen(null), [date]);
  useEffect(() => { // линия «сейчас» идёт от времени салона, а не от часов гостя
    const from = performance.now();
    setNow(salon.now);
    const id = setInterval(() => setNow(salon.now + Math.floor((performance.now() - from) / 60000)), 20000);
    return () => clearInterval(id);
  }, [salon.now]);

  const i = salon.dates.indexOf(date);
  const works = (m: api.Master) => weekday(date) !== 0 && weekday(date) !== m.dayOff;
  const can = (a: api.Appointment, masterId: string, start: number) => {
    const m = salon.masters.find((x) => x.id === masterId)!;
    const end = start + a.minutes;
    return works(m) && m.skills.includes(a.serviceId) && start >= OPEN && end <= CLOSE && !(start < m.lunch + STEP && end > m.lunch)
      && !list.some((b) => b.id !== a.id && b.masterId === masterId && start < b.start + b.minutes && end > b.start);
  };
  const go = async (a: api.Appointment, masterId: string, start: number) => {
    if (a.masterId === masterId && a.start === start) return;
    const before = list;
    if (can(a, masterId, start)) setList(list.map((b) => (b.id === a.id ? { ...b, masterId, start } : b))); // сразу на экране, сервер подтвердит
    try { await api.move(a, masterId, start); } catch (e) { setList(before); fail(e); }
  };
  const remove = async (a: api.Appointment) => { setOpen(null); try { await api.cancel(a); } catch (e) { fail(e); } };

  const place = (e: React.PointerEvent, d: Drag): Drag => {
    const r = grid.current!.getBoundingClientRect();
    const col = Math.min(salon.masters.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * salon.masters.length)));
    const row = Math.round(((e.clientY - d.grab - r.top) / r.height) * ROWS);
    const max = ROWS - d.a.minutes / STEP;
    return { ...d, masterId: salon.masters[col].id, start: OPEN + Math.min(max, Math.max(0, row)) * STEP, on: d.on || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 };
  };
  const keys = (e: React.KeyboardEvent, a: api.Appointment) => {
    const col = salon.masters.findIndex((m) => m.id === a.masterId);
    const step = { ArrowUp: [0, -STEP], ArrowDown: [0, STEP], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!step) return;
    e.preventDefault();
    // К ближайшему месту в эту сторону, куда запись помещается
    for (let c = col + step[0], at = a.start + step[1]; salon.masters[c] && at >= OPEN && at < CLOSE; c += step[0], at += step[1]) {
      if (can(a, salon.masters[c].id, at)) { void go(a, salon.masters[c].id, at); return; }
    }
  };
  const block = (a: api.Appointment) => {
    const s = salon.services.find((x) => x.id === a.serviceId)!;
    const lifted = drag?.on && drag.a.id === a.id;
    return (
      <div key={a.id} className={`appt ${a.own ? 'own' : ''} ${lifted ? 'lifted' : ''} ${a.minutes <= 30 ? 'short' : ''}`} style={pos(a.start, a.minutes)}>
        <button type="button" aria-expanded={open === a.id} aria-label={`${clock(a.start)}, ${a.guest}, ${s[lang]}`}
          onKeyDown={(e) => keys(e, a)}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const mouse = e.pointerType !== 'touch';
            armed.current = mouse;
            setDrag({ a, masterId: a.masterId, start: a.start, grab: e.clientY - e.currentTarget.getBoundingClientRect().top, x: e.clientX, y: e.clientY, on: false, armed: mouse });
            clearTimeout(hold.current);
            if (!mouse) hold.current = window.setTimeout(() => { armed.current = true; if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(20); setDrag((d) => d && { ...d, armed: true, on: true }); }, 280);
          }}
          onPointerMove={(e) => { if (drag?.armed) setDrag(place(e, drag)); }}
          onPointerUp={(e) => { if (!drag) return; const d = drag.armed ? place(e, drag) : drag; drop(); if (d.on) { setOpen(null); void go(a, d.masterId, d.start); } }}
          onPointerCancel={drop} onContextMenu={(e) => { if (armed.current) e.preventDefault(); }}
          onClick={() => { if (!drag?.on) setOpen(open === a.id ? null : a.id); }}>
          <b>{a.guest}</b><span>{clock(a.start)} {s[lang]}</span>
        </button>
      </div>
    );
  };
  const shown = list.find((a) => a.id === open);
  return (
    <main className="card board">
      <div className="board-head">
        <div><h2>{t.board}</h2><p>{wide ? t.hint : t.hintMobile}</p></div>
        {wide && <Qr url={`${location.origin}/demos/booking/#r=${api.room}`} title={t.phone} note={t.phoneNote} />}
      </div>
      <div className="bar">
        <div className="nav">
          <button type="button" aria-label={t.prev} disabled={i <= 0} onClick={() => setDate(salon.dates[i - 1])}><Icon d="M15 5l-7 7 7 7" /></button>
          <b>{fmt(date, lang, { weekday: wide ? 'long' : 'short', day: 'numeric', month: 'long' })}</b>
          <button type="button" aria-label={t.next} disabled={i >= salon.dates.length - 1} onClick={() => setDate(salon.dates[i + 1])}><Icon d="M9 5l7 7-7 7" /></button>
        </div>
        <span className={`live ${online ? '' : 'off'}`} role="status">{online ? t.online : t.offline}</span>
      </div>
      <div className="heads"><span />{salon.masters.map((m) => <div key={m.id}><Face id={m.id} /><b>{m.name}</b></div>)}</div>
      <div className="sheet">
        <div className="hours" aria-hidden="true">{Array.from({ length: ROWS / 2 }, (_, h) => <span key={h}>{clock(OPEN + h * 60)}</span>)}</div>
        <div className="grid" ref={grid}>
          {salon.masters.map((m) => (
            <div key={m.id} className={`col ${works(m) ? '' : 'free'}`}>
              {works(m) ? <><div className="lunch" style={pos(m.lunch, STEP)}>{t.lunch}</div>
                {drag?.on && drag.masterId === m.id && <div className={`ghost ${can(drag.a, m.id, drag.start) ? '' : 'bad'}`} style={pos(drag.start, drag.a.minutes)}>{clock(drag.start)}</div>}
                {list.filter((a) => a.masterId === m.id).map(block)}</> : <span className="off">{t.dayOff}</span>}
            </div>
          ))}
          {i === 0 && now >= OPEN && now <= CLOSE && <div className="now" style={{ top: pos(now, 0).top }}><span>{clock(now)}</span></div>}
        </div>
      </div>
      {shown && (() => {
        const s = salon.services.find((x) => x.id === shown.serviceId)!;
        return (
          <div className="detail" role="group" aria-label={shown.guest}>
            <Face id={shown.masterId} />
            <div><b>{shown.guest}</b><span>{clock(shown.start)}–{clock(shown.start + shown.minutes)}, {s[lang]}, {price(s.price, lang)}</span>{wide && <small>{t.keys}</small>}</div>
            <button type="button" className="plain" onClick={() => remove(shown)}>{t.cancel}</button>
            <button type="button" className="x" aria-label={t.close} onClick={() => setOpen(null)}><Icon d="M6 6l12 12M18 6L6 18" /></button>
          </div>
        );
      })()}
    </main>
  );
}
function Qr({ url, title, note }: { url: string; title: string; note: string }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'L');
    q.addData(url);
    q.make();
    let path = '';
    for (let y = 0; y < q.getModuleCount(); y++) for (let x = 0; x < q.getModuleCount(); x++) if (q.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { d: path, n: q.getModuleCount() };
  }, [url]);
  return <a className="qr" href={url} target="_blank" rel="noopener"><span><b>{title}</b><small>{note}</small></span><svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} aria-hidden="true"><path d={d} /></svg></a>;
}
const Icon = ({ d }: { d: string }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
