import tls from 'node:tls';
import type { Check } from './watch.ts';

export type Target = { url: string; body?: string; expect?: string };

/** Настоящий запрос, как от посетителя: адрес, сертификат, nginx, ответ целиком */
export async function probe(t: Target, timeout = 8000): Promise<Check> {
  const at = Date.now(), begin = performance.now();
  let error: string | null = null;
  try {
    const headers: Record<string, string> = { 'user-agent': 'PULS monitor' };
    if (t.body) { headers['content-type'] = 'application/json'; headers.origin = new URL(t.url).origin; }
    const r = await fetch(t.url, { method: t.body ? 'POST' : 'GET', body: t.body, headers, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    const text = await r.text();
    if (r.status !== 200) error = `HTTP ${r.status}`;
    else if (t.expect && !text.includes(t.expect)) error = 'CONTENT';
  } catch (e) {
    error = e instanceof Error && e.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK';
  }
  return { at, ms: Math.round(performance.now() - begin), error };
}

/** До какого числа действует сертификат сайта */
export function certificate(host: string): Promise<number | null> {
  return new Promise((done) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 8000 }, () => { const to = Date.parse(s.getPeerCertificate().valid_to); s.end(); done(Number.isNaN(to) ? null : to); });
    s.on('error', () => done(null));
    s.on('timeout', () => { s.destroy(); done(null); });
  });
}
