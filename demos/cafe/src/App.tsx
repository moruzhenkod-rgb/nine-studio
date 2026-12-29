import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import * as M from '../shared/menu.ts';
import { Art } from './Art.tsx';
import { botName, useOrders } from './api.ts';
import { TEXT, firstLang, saveLang, type T } from './i18n.ts';
import { inTelegram, on, send, success, tap } from './tg.ts';

const CART = 'pauza.cart';
const CATS: M.Category[] = ['coffee', 'other', 'food'];
const loadCart = (): M.Line[] => { try { return M.cleanLines(JSON.parse(localStorage.getItem(CART) ?? 'null')) ?? []; } catch { return []; } };
const wideQuery = matchMedia('(min-width: 1000px)');

export default function App() {
  const [lang, setLang] = useState(firstLang);
  const [wide, setWide] = useState(wideQuery.matches && !inTelegram);
  const [bot, setBot] = useState<string | null>(null);
  const shop = useOrders();
  const t = TEXT[lang];
  useEffect(() => { document.documentElement.lang = lang; document.title = t.page; }, [lang, t]);
  useEffect(() => {
    const f = () => setWide(wideQuery.matches && !inTelegram);
    wideQuery.addEventListener('change', f);
    if (!inTelegram) void botName().then(setBot);
    return () => wideQuery.removeEventListener('change', f);
  }, []);
  const change = (l: M.Lang) => { setLang(l); saveLang(l); };
  const phone = <Phone lang={lang} t={t} setLang={change} shop={shop} manual={wide} bot={wide ? null : bot} />;
  if (!wide) return <div className="solo">{phone}</div>;
  return (
    <div className="desk">
      <div className="phone">{phone}</div>
      <Kitchen lang={lang} t={t} orders={shop.orders} advance={shop.advance} bot={bot} />
    </div>
  );
}

type Shop = ReturnType<typeof useOrders>;
type Screen = { name: 'menu' } | { name: 'cart' } | { name: 'order'; id: string };

function Phone({ lang, t, setLang, shop, manual, bot }: { lang: M.Lang; t: T; setLang: (l: M.Lang) => void; shop: Shop; manual: boolean; bot: string | null }) {
  const [cart, setCart] = useState(loadCart);
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [open, setOpen] = useState<M.Item | null>(null);
  const [place, setPlace] = useState<M.Place>('here');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { try { localStorage.setItem(CART, JSON.stringify(cart)); } catch { /* приватный режим */ } }, [cart]);

  const count = cart.reduce((s, l) => s + l.qty, 0);
  const sum = M.total(cart);
  const current = screen.name === 'order' ? shop.orders.find((o) => o.id === screen.id) : undefined;
  const active = shop.orders.find((o) => o.status !== 'done');

  const add = (line: M.Line) => {
    tap();
    setCart((c) => {
      const k = M.lineKey(line);
      const same = c.find((l) => M.lineKey(l) === k);
      if (same) return c.map((l) => (l === same ? { ...l, qty: Math.min(M.MAX_QTY, l.qty + line.qty) } : l));
      return c.length < M.MAX_LINES ? [...c, line] : c;
    });
  };
  const setQty = (k: string, qty: number) => { tap(); setCart((c) => (qty < 1 ? c.filter((l) => M.lineKey(l) !== k) : c.map((l) => (M.lineKey(l) === k ? { ...l, qty: Math.min(M.MAX_QTY, qty) } : l)))); };
  const submit = async () => {
    if (busy || !cart.length) return;
    setBusy(true);
    setError('');
    try {
      const o = await shop.place(cart, place, manual, lang);
      success();
      setCart([]);
      setScreen({ name: 'order', id: o.id });
    } catch (e) { setError((e as Error).message === 'many' ? t.errMany : t.err); }
    setBusy(false);
  };
  const back = () => { if (open) setOpen(null); else { setError(''); setScreen({ name: 'menu' }); } };
  const atHome = screen.name === 'menu' && !open;

  // Кнопка внизу: в Telegram — родная, в браузере — своя
  const main = open ? null
    : screen.name === 'menu' && count ? { text: `${t.cart} · ${count} · ${M.euro(sum, lang)}`, act: () => setScreen({ name: 'cart' }) }
      : screen.name === 'cart' ? (count ? { text: busy ? t.sending : `${t.order} · ${M.euro(sum, lang)}`, act: submit } : { text: t.toMenu, act: back })
        : screen.name === 'order' && current?.status === 'ready' && !manual ? { text: t.took, act: () => { void shop.advance(current.id); } }
          : screen.name === 'order' && current?.status === 'done' ? { text: t.repeat, act: () => { setCart(current.lines); setScreen({ name: 'cart' }); } }
            : null;
  const latest = useRef({ main, back });
  latest.current = { main, back };
  useEffect(() => {
    const a = on('main_button_pressed', () => latest.current.main?.act());
    const b = on('back_button_pressed', () => latest.current.back());
    return () => { a(); b(); };
  }, []);
  useEffect(() => {
    send('web_app_setup_main_button', main ? { is_visible: true, is_active: !busy, is_progress_visible: busy, text: main.text, color: '#1f3fd1', text_color: '#ffffff' } : { is_visible: false });
  }, [main?.text, busy, Boolean(main)]);
  useEffect(() => { send('web_app_setup_back_button', { is_visible: !atHome }); }, [atHome]);

  return (
    <div className="app" onKeyDown={(e) => { if (e.key === 'Escape' && open) setOpen(null); }}>
      <div className="page" inert={Boolean(open)}>
        <header className="top">
          {screen.name === 'menu'
            ? <div><h1>PAUZA</h1><a href="/#projects" target={inTelegram ? '_blank' : undefined} rel="noopener">{t.demo}</a></div>
            : <button type="button" className="back" onClick={back}><Icon d="M15 5l-7 7 7 7" />{t.toMenu}</button>}
          <div className="langs" role="group" aria-label={t.lang}>
            {M.LANGS.map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
          </div>
        </header>
        {screen.name === 'menu' && <Menu lang={lang} t={t} cart={cart} add={add} open={setOpen} bot={bot}
          banner={active && <button type="button" className="banner" onClick={() => setScreen({ name: 'order', id: active.id })}><b>{active.number}</b><span>{t.st[active.status]}</span><Icon d="M9 5l7 7-7 7" /></button>} />}
        {screen.name === 'cart' && <Cart {...{ lang, t, cart, setQty, place, setPlace, sum, error }} />}
        {screen.name === 'order' && current && <OrderView lang={lang} t={t} order={current} />}
        {!inTelegram && main && <div className="mainbar"><button type="button" className="primary" disabled={busy} onClick={main.act}>{main.text}</button></div>}
      </div>
      {open && <Sheet key={open.id} item={open} lang={lang} t={t} close={() => setOpen(null)} add={(l) => { add(l); setOpen(null); }} />}
    </div>
  );
}

function Menu({ lang, t, cart, add, open, banner, bot }: { lang: M.Lang; t: T; cart: M.Line[]; add: (l: M.Line) => void; open: (i: M.Item) => void; banner: ReactNode; bot: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [cat, setCat] = useState<M.Category>('coffee');
  const jump = (c: M.Category) => {
    const s = box.current!.querySelector<HTMLElement>(`[data-cat=${c}]`)!;
    box.current!.scrollTo({ top: s.offsetTop - 56, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const watch = () => {
    const b = box.current!;
    const all = [...b.querySelectorAll<HTMLElement>('[data-cat]')];
    const end = b.scrollTop + b.clientHeight >= b.scrollHeight - 4;
    setCat((end ? all.at(-1)! : all.filter((s) => s.offsetTop - 90 <= b.scrollTop).at(-1) ?? all[0]).dataset.cat as M.Category);
  };
  return (
    <div className="scroll" ref={box} onScroll={watch}>
      {banner}
      <nav className="tabs">{CATS.map((c) => <button key={c} type="button" aria-current={cat === c} onClick={() => jump(c)}>{t.cats[c]}</button>)}</nav>
      {CATS.map((c) => (
        <section key={c} data-cat={c} className={`cat ${c}`}>
          <h2>{t.cats[c]}</h2>
          <ul>
            {M.MENU.filter((i) => i.cat === c).map((i) => {
              const n = cart.filter((l) => l.item === i.id).reduce((s, l) => s + l.qty, 0);
              return (
                <li key={i.id} className="tile">
                  <button type="button" className="tile-open" onClick={() => open(i)}>
                    <span className="pic"><Art id={i.id} options={M.defaults(i)} />{n > 0 && <b className="badge">{n}</b>}</span>
                    <span className="name">{i.name[lang]}</span>
                    <span className="price">{i.options.includes('size') && `${t.from} `}{M.euro(i.price, lang)}</span>
                  </button>
                  <button type="button" className="plus" aria-label={`${t.add}: ${i.name[lang]}`} onClick={() => (i.options.length > 1 ? open(i) : add({ item: i.id, options: M.defaults(i), qty: 1 }))}><Icon d="M12 5v14M5 12h14" /></button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {bot && <a className="tglink" href={`https://t.me/${bot}?start=site`} target="_blank" rel="noopener">{t.openTg}</a>}
    </div>
  );
}

function Seg<K extends string>({ label, value, list, set }: { label: string; value: K; list: { id: K; name: string; add?: string }[]; set: (k: K) => void }) {
  return (
    <fieldset className="seg"><legend>{label}</legend>
      <div>{list.map((x) => <button key={x.id} type="button" aria-pressed={value === x.id} onClick={() => { tap(); set(x.id); }}>{x.name}{x.add && <small>{x.add}</small>}</button>)}</div>
    </fieldset>
  );
}
function Stepper({ t, qty, set, min = 1 }: { t: T; qty: number; set: (n: number) => void; min?: number }) {
  return (
    <div className="stepper">
      <button type="button" aria-label={t.less} disabled={qty <= min} onClick={() => set(qty - 1)}><Icon d="M5 12h14" /></button>
      <output>{qty}</output>
      <button type="button" aria-label={t.more} disabled={qty >= M.MAX_QTY} onClick={() => set(qty + 1)}><Icon d="M12 5v14M5 12h14" /></button>
    </div>
  );
}

function Sheet({ item, lang, t, close, add }: { item: M.Item; lang: M.Lang; t: T; close: () => void; add: (l: M.Line) => void }) {
  const [o, setO] = useState(() => M.defaults(item));
  const [qty, setQty] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { // фокус внутрь окна, а после закрытия — обратно на кнопку
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => { requestAnimationFrame(() => before?.focus?.({ preventScroll: true })); };
  }, []);
  const plus = (n: number) => (n ? `+${M.euro(n, lang)}` : undefined);
  return (
    <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="item" tabIndex={-1} ref={box}>
        <div className="sheet-body">
          <div className={`hero ${item.cat}`}><Art id={item.id} options={o} scale={1.62} labels={t} />
            <button type="button" className="x" aria-label={t.close} onClick={close}><Icon d="M6 6l12 12M18 6L6 18" /></button></div>
          <h2 id="item">{item.name[lang]}</h2>
          <p>{item.note[lang]}</p>
          {o.size && <Seg label={t.size} value={o.size} set={(size) => setO({ ...o, size })} list={(Object.keys(M.SIZES) as M.Size[]).map((id) => ({ id, name: `${M.SIZES[id].ml} ${t.ml}`, add: plus(M.SIZES[id].add) }))} />}
          {o.milk && <Seg label={t.milk} value={o.milk} set={(milk) => setO({ ...o, milk })} list={(Object.keys(M.MILKS) as M.Milk[]).map((id) => ({ id, name: t[id], add: plus(M.MILKS[id]) }))} />}
          {o.syrup && <Seg label={t.syrup} value={o.syrup} set={(syrup) => setO({ ...o, syrup })} list={(Object.keys(M.SYRUPS) as M.Syrup[]).map((id) => ({ id, name: t[id], add: plus(M.SYRUPS[id]) }))} />}
          {o.shot !== undefined && <Check label={t.shot} add={plus(M.SHOT)} on={o.shot} set={(shot) => setO({ ...o, shot })} />}
          {o.warm !== undefined && <Check label={t.warm} on={o.warm} set={(warm) => setO({ ...o, warm })} />}
        </div>
        <div className="sheet-foot">
          <Stepper t={t} qty={qty} set={setQty} />
          <button type="button" className="primary" onClick={() => add({ item: item.id, options: o, qty })}>{t.add} · {M.euro(M.unitPrice(item, o) * qty, lang)}</button>
        </div>
      </div>
    </div>
  );
}
function Check({ label, add, on: checked, set }: { label: string; add?: string; on: boolean; set: (v: boolean) => void }) {
  return <label className="check"><span>{label}{add && <small>{add}</small>}</span><input type="checkbox" role="switch" checked={checked} onChange={(e) => { tap(); set(e.target.checked); }} /></label>;
}

function Cart({ lang, t, cart, setQty, place, setPlace, sum, error }: { lang: M.Lang; t: T; cart: M.Line[]; setQty: (k: string, n: number) => void; place: M.Place; setPlace: (p: M.Place) => void; sum: number; error: string }) {
  return (
    <div className="scroll pad">
      <h2 className="title">{t.yourOrder}</h2>
      {!cart.length ? <p className="muted">{t.empty}</p> : <>
        <ul className="lines">
          {cart.map((l) => {
            const i = M.findItem(l.item)!;
            const k = M.lineKey(l);
            return (
              <li key={k}>
                <span className={`mini ${i.cat}`}><Art id={i.id} options={l.options} scale={0.5} /></span>
                <div><b>{i.name[lang]}</b><small>{M.describe(l, lang)}</small><span className="lineprice">{M.euro(M.unitPrice(i, l.options) * l.qty, lang)}</span></div>
                <Stepper t={t} qty={l.qty} min={0} set={(n) => setQty(k, n)} />
              </li>
            );
          })}
        </ul>
        <div className="seg place" role="group"><div>{(['here', 'togo'] as const).map((p) => <button key={p} type="button" aria-pressed={place === p} onClick={() => { tap(); setPlace(p); }}>{t[p]}</button>)}</div></div>
        <div className="sum"><span>{t.total}</span><b>{M.euro(sum, lang)}</b></div>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="muted small">{t.noPay}</p>
      </>}
    </div>
  );
}

function OrderView({ lang, t, order }: { lang: M.Lang; t: T; order: M.Order }) {
  const step = M.STATUSES.indexOf(order.status);
  const hero = order.lines.find((l) => M.findItem(l.item)!.cat !== 'food') ?? order.lines[0];
  return (
    <div className="scroll pad">
      <div className={`status s-${order.status}`}>
        <div className="status-pic"><Art id={hero.item} options={hero.options} scale={1.35} fill={[0.12, 0.58, 1, 0][step]} /></div>
        <div className="num" aria-label={`${t.number} ${order.number}`}>{order.number}</div>
        <div role="status"><h2>{t.st[order.status]}</h2><p>{inTelegram && step < 2 ? t.stNoteTg : t.stNote[order.status]}</p></div>
        <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>
      <ul className="bill">{order.lines.map((l) => <li key={M.lineKey(l)}><span>{l.qty} × {M.findItem(l.item)!.name[lang]}<small>{M.describe(l, lang)}</small></span><b>{M.euro(M.unitPrice(M.findItem(l.item)!, l.options) * l.qty, lang)}</b></li>)}</ul>
      <div className="sum"><span>{t.total}, {t[order.place].toLowerCase()}</span><b>{M.euro(order.total, lang)}</b></div>
    </div>
  );
}

function Kitchen({ lang, t, orders, advance, bot }: { lang: M.Lang; t: T; orders: M.Order[]; advance: (id: string) => void; bot: string | null }) {
  const time = useMemo(() => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { hour: '2-digit', minute: '2-digit' }), [lang]);
  return (
    <main className="kitchen">
      <div className="kitchen-head"><div><h2>{t.kitchen}</h2><p>{t.kitchenNote}</p></div>{bot && <Qr url={`https://t.me/${bot}?start=site`} t={t} />}</div>
      <div className="cols">
        {(['new', 'making', 'ready'] as const).map((s) => {
          const list = orders.filter((o) => o.status === s).reverse();
          return (
            <section key={s}><h3>{t.col[s]}{list.length > 0 && <b>{list.length}</b>}</h3>
              {!list.length && <p className="nothing">{t.nothing}</p>}
              {list.map((o) => (
                <article key={o.id} className="ticket">
                  <header><b>{o.number}</b><span>{t[o.place]}<br />{time.format(o.createdAt)}</span></header>
                  <ul>{o.lines.map((l) => <li key={M.lineKey(l)}><b>{l.qty}</b><span>{M.findItem(l.item)!.name[lang]}<small>{M.describe(l, lang)}</small></span></li>)}</ul>
                  {(o.manual || s === 'ready') && <button type="button" onClick={() => advance(o.id)}>{t.go[s]}</button>}
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </main>
  );
}
function Qr({ url, t }: { url: string; t: T }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    let path = '';
    for (let y = 0; y < q.getModuleCount(); y++) for (let x = 0; x < q.getModuleCount(); x++) if (q.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { d: path, n: q.getModuleCount() };
  }, [url]);
  return <a className="qr" href={url} target="_blank" rel="noopener"><svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} aria-hidden="true"><path d={d} /></svg><span><b>{t.qr}</b>{t.qrNote}</span></a>;
}
const Icon = ({ d }: { d: string }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
