import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang, Line, Order, Place } from '../shared/menu.ts';
import { inTelegram, initData } from './tg.ts';

const KEY = 'pauza.session';
let token = '';
if (!inTelegram) { try { token = localStorage.getItem(KEY) ?? ''; } catch { /* приватный режим */ } }
let starting: Promise<void> | null = null;

const raw = (path: string, body?: object) => fetch(`/api/cafe${path}`, {
  method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-cafe-session': token },
  body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000),
});
function start() {
  starting ??= raw('/session', { initData }).then(async (r) => {
    if (!r.ok) throw new Error('session');
    token = (await r.json()).token;
    if (!inTelegram) { try { localStorage.setItem(KEY, token); } catch { /* приватный режим */ } }
  }).finally(() => { starting = null; });
  return starting;
}
async function call(path: string, body?: object) {
  if (!token) await start();
  let r = await raw(path, body);
  if (r.status === 401) { token = ''; await start(); r = await raw(path, body); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 429 ? 'many' : 'failed');
  return j;
}
export const botName = () => raw('/info').then((r) => r.json()).then((j) => (typeof j.bot === 'string' ? j.bot : null)).catch(() => null) as Promise<string | null>;

export function useOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const key = useRef('');
  const put = (o: Order) => setOrders((l) => (l.some((x) => x.id === o.id) ? l.map((x) => (x.id === o.id ? o : x)) : [o, ...l]));
  const load = useCallback(() => call('/orders').then((j) => setOrders(j.orders)).catch(() => {}), []);
  useEffect(() => { if (token || inTelegram) void load(); }, [load]);

  // Опрашиваем сервер, только пока заказ готовится и страница на экране
  const waiting = orders.some((o) => !o.manual && (o.status === 'new' || o.status === 'making'));
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => { if (!document.hidden) void load(); }, 2500);
    const back = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', back); };
  }, [waiting, load]);

  const place = async (lines: Line[], where: Place, manual: boolean, lang: Lang) => {
    key.current ||= Math.random().toString(36).slice(2) + Date.now().toString(36); // один и тот же при повторе
    const { order } = await call('/orders', { lines, place: where, manual, lang, key: key.current });
    key.current = '';
    put(order);
    return order as Order;
  };
  const advance = (id: string) => call(`/orders/${id}/advance`, {}).then((j) => put(j.order)).catch(() => load());
  return { orders, place, advance };
}
