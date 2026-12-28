import { onBeforeUnmount, ref, shallowRef } from 'vue';

export type State = 'up' | 'slow' | 'down' | 'unknown';
export type Range = 'hour' | 'day' | 'quarter';
export type Incident = { id: number; service: string; start: number; end: number | null; error: string };
export type Snapshot = { now: number; checked: number; every: number; cert: number | null; since: string | null; incidents: Incident[]; services: { id: string; state: State; ms: number | null }[] };
export type Bin = { total: number; fails: number; ms: number; level: 0 | 1 | 2 };
export type History = { range: Range; step: number; end: number; n: number; services: Record<string, { uptime: number | null; bins: (Bin | null)[] }> };
export type Mode = 'ok' | 'slow' | 'off';
export type Note = { at: number; type: 'start' | 'fail' | 'open' | 'answer' | 'close' | 'slow'; error?: string; ms?: number };
export type Lab = { room: string; mode: Mode; state: State; checks: { at: number; ms: number; error: string | null }[]; notes: Note[] };

export const loadHistory = async (r: Range): Promise<History> => { const x = await fetch(`/api/status/history?range=${r}`); if (!x.ok) throw new Error(String(x.status)); return x.json(); };
export const setMode = async (room: string, mode: Mode) => { const x = await fetch('/api/status/lab', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room, mode }) }); if (!x.ok) throw new Error(String(x.status)); };

/** Одно соединение на всю страницу: сервер сам присылает новости */
export function useLive() {
  const snap = shallowRef<Snapshot | null>(null), lab = shallowRef<Lab | null>(null), lost = ref(false), skew = ref(0);
  let es: EventSource, timer = 0, silence = 0;
  const retry = () => { lost.value = true; es.close(); clearTimeout(silence); clearTimeout(timer); timer = window.setTimeout(connect, 4000); };
  // Учебный сервис присылает новости каждые две секунды: тишина значит, что связь пропала
  const alive = () => { lost.value = false; clearTimeout(silence); silence = window.setTimeout(retry, 15_000); };
  function connect() {
    es = new EventSource('/api/status/live');
    es.addEventListener('state', (e) => { snap.value = JSON.parse(e.data); skew.value = snap.value!.now - Date.now(); alive(); });
    es.addEventListener('lab', (e) => { lab.value = JSON.parse(e.data); alive(); });
    es.onerror = retry;
  }
  connect();
  onBeforeUnmount(() => { es.close(); clearTimeout(timer); clearTimeout(silence); });
  return { snap, lab, lost, skew };
}
