import { useEffect, useRef, useState } from 'react';
import * as api from './api.ts';
import { clock, fill, fmt, price, weekday } from './i18n.ts';
import { Face } from './Face.tsx';
import type { Common } from './App.tsx';

export function Guest({ t, lang, salon, date, setDate, version, last }: Common) {
  const [serviceId, setService] = useState(salon.services[0].id);
  const [masterId, setMaster] = useState<string | null>(null);
  const [slots, setSlots] = useState<api.Slot[] | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mine, setMine] = useState<(api.Appointment & { state?: 'MOVED' | 'CANCELLED' }) | null>(null);
  const request = useRef('');
  const nameBox = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const service = salon.services.find((s) => s.id === serviceId)!;

  useEffect(() => {
    let old = false;
    api.getSlots(date, serviceId, masterId).then((s) => {
      if (old) return;
      setSlots(s);
      setStart((v) => (v !== null && s.some((x) => x.start === v && x.free) ? v : null));
    }).catch((e) => { if (!old) setError(t.err[e.code] ?? t.errOther); });
    return () => { old = true; };
  }, [date, serviceId, masterId, version]);
  // Администратор перенёс или отменил запись — гость сразу видит это
  useEffect(() => {
    if (last && last.kind !== 'BOOKED') setMine((m) => (m && m.id === last.appointment.id && m.date === last.appointment.date ? { ...last.appointment, state: last.kind as 'MOVED' } : m));
  }, [last]);
  useEffect(() => {
    const b = strip.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (b && strip.current) strip.current.scrollTo({ left: b.offsetLeft - 70, behavior: 'smooth' });
  }, [date]);

  const choose = (id: string) => {
    setService(id);
    if (masterId && !salon.masters.find((m) => m.id === masterId)!.skills.includes(id)) setMaster(null);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || start === null) return;
    if (!name.trim()) { setError(t.nameErr); nameBox.current?.focus(); return; }
    setBusy(true);
    setError('');
    request.current ||= Math.random().toString(36).slice(2) + Date.now().toString(36);
    try {
      setMine(await api.book({ date, start, serviceId, masterId, guest: name, requestId: request.current }));
      request.current = '';
      setStart(null);
    } catch (x) {
      const code = (x as api.ApiError).code;
      if (code !== 'OFFLINE') request.current = '';
      setError(t.err[code] ?? t.errOther);
      api.getSlots(date, serviceId, masterId).then(setSlots).catch(() => {});
    }
    setBusy(false);
  };

  if (mine) {
    const s = salon.services.find((x) => x.id === mine.serviceId)!;
    const m = salon.masters.find((x) => x.id === mine.masterId)!;
    const gone = mine.state === 'CANCELLED';
    return (
      <section className={`card ticket ${mine.state ?? ''}`} role="status">
        <h2>{gone ? t.gone : mine.state === 'MOVED' ? t.moved : t.done}</h2>
        <div className="when" key={`${mine.start}${mine.masterId}`}><b>{clock(mine.start)}</b><span>{fmt(mine.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        <div className="who"><Face id={m.id} /><span><b>{s[lang]}</b>{fill(t.with, { m: m.name })}, {price(s.price, lang)}</span></div>
        <button type="button" className="solid" onClick={() => setMine(null)}>{t.again}</button>
        {!gone && <button type="button" className="plain" onClick={() => api.cancel(mine).catch((e) => setError(t.err[e.code] ?? t.errOther))}>{t.cancel}</button>}
        {error && <p className="error">{error}</p>}
      </section>
    );
  }

  const half = slots ? slots.length / 2 : 0;
  const tooth = (s: api.Slot) => (
    <button key={s.start} type="button" className="tooth" disabled={!s.free} aria-pressed={start === s.start} aria-label={`${clock(s.start)}${s.free ? '' : `, ${t.taken}`}`} onClick={() => { setStart(s.start); setError(''); }}><span>{clock(s.start)}</span></button>
  );
  return (
    <form className="card guest" onSubmit={submit} noValidate>
      <div className="flow">
        <h2>{t.title}</h2>
        <fieldset><legend>{t.service}</legend>
          <div className="services">{salon.services.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === serviceId} onClick={() => choose(s.id)}><b>{s[lang]}</b><span>{s.minutes} {t.min}</span><span className="cost">{price(s.price, lang)}</span></button>
          ))}</div>
        </fieldset>
        <fieldset><legend>{t.master}</legend>
          <div className="masters">
            <button type="button" aria-pressed={!masterId} onClick={() => setMaster(null)}><span className="face any" aria-hidden="true">?</span>{t.any}</button>
            {salon.masters.map((m) => <button key={m.id} type="button" disabled={!m.skills.includes(serviceId)} aria-pressed={m.id === masterId} onClick={() => setMaster(m.id)}><Face id={m.id} />{m.name}</button>)}
          </div>
        </fieldset>
        <fieldset><legend>{t.day}<em>{fmt(date, lang, { month: 'long' })}</em></legend>
          <div className="days" ref={strip}>{salon.dates.map((d) => (
            <button key={d} type="button" disabled={weekday(d) === 0} aria-pressed={d === date} aria-label={fmt(d, lang, { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => setDate(d)}><span>{fmt(d, lang, { weekday: 'short' }).replace('.', '')}</span><b>{fmt(d, lang, { day: 'numeric' }).replace('.', '')}</b></button>
          ))}</div>
        </fieldset>
        <fieldset className="time"><legend>{t.time}<em>{service.minutes} {t.min}</em></legend>
          {weekday(date) === 0 ? <p className="none">{t.closed}</p> : slots && !slots.some((s) => s.free) ? <p className="none">{t.noSlots}</p> : (
            <div className="comb">{slots && <><div className="teeth left">{slots.slice(0, half).map(tooth)}</div><div className="spine" aria-hidden="true" /><div className="teeth right">{slots.slice(half).map(tooth)}</div></>}</div>
          )}
        </fieldset>
        <p className="note">{t.note}</p>
      </div>
      <div className="finish">
        {error && <p className="error" role="alert">{error}</p>}
        <input ref={nameBox} value={name} maxLength={40} autoComplete="given-name" enterKeyHint="done" aria-label={t.name} placeholder={t.namePh} onChange={(e) => { setName(e.target.value); setError(''); }} />
        <button type="submit" className="solid" disabled={start === null || busy}>{busy ? t.booking : start === null ? t.pick : fill(t.book, { t: clock(start) })}</button>
      </div>
    </form>
  );
}
