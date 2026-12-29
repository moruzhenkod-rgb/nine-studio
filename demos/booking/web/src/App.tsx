import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from './api.ts';
import { LANGS, TEXT, clock, fill, firstLang, saveLang, type Lang } from './i18n.ts';
import { Guest } from './Guest.tsx';
import { Board } from './Board.tsx';

const wideQuery = matchMedia('(min-width: 1080px)');

export default function App() {
  const [lang, setLang] = useState(firstLang);
  const [wide, setWide] = useState(wideQuery.matches);
  const [tab, setTab] = useState<'guest' | 'admin'>('guest');
  const [salon, setSalon] = useState<api.Salon | null>(null);
  const [failed, setFailed] = useState(false);
  const [date, setDate] = useState('');
  const [online, setOnline] = useState(true);
  const [version, setVersion] = useState(0); // растёт при каждом изменении — экраны перечитывают день
  const [last, setLast] = useState<api.Change | null>(null);
  const [toast, setToast] = useState('');
  const t = TEXT[lang];
  const text = useRef(t);
  text.current = t;

  const load = useCallback(() => {
    setFailed(false);
    api.getSalon().then((s) => { setSalon(s); setDate((d) => (s.dates.includes(d) ? d : s.now > 18 * 60 ? s.dates[1] : s.dates[0])); }).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  useEffect(() => { document.documentElement.lang = lang; document.title = t.page; }, [lang, t]);
  useEffect(() => { const f = () => setWide(wideQuery.matches); wideQuery.addEventListener('change', f); return () => wideQuery.removeEventListener('change', f); }, []);
  useEffect(() => api.live((c) => {
    setLast(c);
    setVersion((v) => v + 1);
    setDate(c.appointment.date); // экран администратора переходит к дню, где что-то изменилось
    const words = { n: c.appointment.guest, t: clock(c.appointment.start) };
    setToast(fill({ BOOKED: text.current.newOne, MOVED: text.current.movedOne, CANCELLED: text.current.cancelledOne }[c.kind], words));
  }, (ok, again) => { setOnline(ok); if (again) { setVersion((v) => v + 1); load(); } }), [load]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 3500); return () => clearTimeout(id); }, [toast]);

  if (!salon) return <div className="wait">{failed && <><p>{t.load}</p><button type="button" className="solid" onClick={load}>{t.retry}</button></>}</div>;
  const common = { t, lang, salon, date, setDate, version, last };
  const fail = (e: unknown) => setToast(t.err[(e as api.ApiError).code] ?? t.errOther);
  return (
    <div className={wide ? 'two' : 'one'}>
      <header className="top">
        <div><h1>KANTE</h1><a href="/#projects">{t.demo}</a></div>
        {!wide && !api.linked && <div className="switch" role="group">{(['guest', 'admin'] as const).map((k) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{t[k]}</button>)}</div>}
        <div className="langs" role="group" aria-label={t.lang}>{LANGS.map((l) => <button key={l} type="button" aria-pressed={l === lang} onClick={() => { setLang(l); saveLang(l); }}>{l.toUpperCase()}</button>)}</div>
      </header>
      {/* Обе половины остаются собранными, чтобы при переключении ничего не терялось */}
      <div className="guest-side" hidden={!wide && tab !== 'guest'}><Guest {...common} /></div>
      {(wide || !api.linked) && <div className="admin-side" hidden={!wide && tab !== 'admin'}><Board {...common} online={online} wide={wide} fail={fail} /></div>}
      <div className="toast" role="status">{toast && (wide || tab === 'admin') && <span>{toast}</span>}</div>
    </div>
  );
}
export interface Common { t: typeof TEXT.ru; lang: Lang; salon: api.Salon; date: string; setDate: (d: string) => void; version: number; last: api.Change | null }
