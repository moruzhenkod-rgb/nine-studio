import { createClient } from 'graphql-ws';

export interface Service { id: string; ru: string; de: string; en: string; minutes: number; price: number }
export interface Master { id: string; name: string; skills: string[]; dayOff: number; lunch: number }
export interface Salon { services: Service[]; masters: Master[]; dates: string[]; now: number }
export interface Slot { start: number; free: boolean }
export interface Appointment { id: string; date: string; start: number; minutes: number; serviceId: string; masterId: string; guest: string; own: boolean }
export interface Change { kind: 'BOOKED' | 'MOVED' | 'CANCELLED'; appointment: Appointment }

const KEY = 'kante.room';
const fromLink = new URLSearchParams(location.hash.slice(1)).get('r');
const valid = (s: string | null): s is string => /^[\w-]{20,40}$/.test(s ?? '');
/** Открыто по коду с экрана администратора: сразу показываем запись гостя */
export const linked = valid(fromLink);
export const room = (() => {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* приватный режим */ }
  const key = linked ? fromLink! : valid(saved) ? saved : btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll('+', '-').replaceAll('/', '_');
  if (!linked) { try { localStorage.setItem(KEY, key); } catch { /* приватный режим */ } }
  return key;
})();

export class ApiError extends Error { code: string; constructor(code: string) { super(code); this.code = code; } }
async function gql<T>(query: string, variables: object = {}): Promise<T> {
  let body: any;
  try {
    const r = await fetch('/api/booking', { method: 'POST', headers: { 'content-type': 'application/json', 'x-room': room }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(12000) });
    body = await r.json();
  } catch { throw new ApiError('OFFLINE'); }
  if (body.errors?.length) throw new ApiError(body.errors[0].extensions?.code ?? 'ERROR');
  if (!body.data) throw new ApiError('OFFLINE');
  return body.data;
}
const A = 'id date start minutes serviceId masterId guest own';
export const getSalon = () => gql<{ salon: Salon }>('{ salon { services { id ru de en minutes price } masters { id name skills dayOff lunch } dates now } }').then((d) => d.salon);
export const getSlots = (date: string, serviceId: string, masterId: string | null) => gql<{ slots: Slot[] }>('query($date:String!,$serviceId:ID!,$masterId:ID){ slots(date:$date,serviceId:$serviceId,masterId:$masterId){ start free } }', { date, serviceId, masterId }).then((d) => d.slots);
export const getDay = (date: string) => gql<{ day: Appointment[] }>(`query($date:String!){ day(date:$date){ ${A} } }`, { date }).then((d) => d.day);
export const book = (input: object) => gql<{ book: Appointment }>(`mutation($input:BookInput!){ book(input:$input){ ${A} } }`, { input }).then((d) => d.book);
export const move = (a: Appointment, masterId: string, start: number) => gql(`mutation($date:String!,$id:ID!,$masterId:ID!,$start:Int!){ move(date:$date,id:$id,masterId:$masterId,start:$start){ id } }`, { date: a.date, id: a.id, masterId, start });
export const cancel = (a: Appointment) => gql('mutation($date:String!,$id:ID!){ cancel(date:$date,id:$id){ id } }', { date: a.date, id: a.id });

export function live(onChange: (c: Change) => void, onState: (online: boolean, again: boolean) => void) {
  let times = 0;
  const client = createClient({
    url: `${location.origin.replace(/^http/, 'ws')}/api/booking`, connectionParams: { room },
    lazy: false, keepAlive: 20000, retryAttempts: Infinity, shouldRetry: () => true,
    retryWait: (n) => new Promise((r) => setTimeout(r, Math.min(15000, 800 * 2 ** n))),
    on: { connected: () => onState(true, times++ > 0), closed: () => onState(false, false) },
  });
  const stop = client.subscribe<{ changed: Change }>({ query: `subscription { changed { kind appointment { ${A} } } }` }, { next: (m) => m.data && onChange(m.data.changed), error: () => onState(false, false), complete() {} });
  return () => { stop(); void client.dispose(); };
}
