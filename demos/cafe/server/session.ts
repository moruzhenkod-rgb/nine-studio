// Кто заказывает. В Telegram личность подтверждает подпись самого Telegram,
// в обычном браузере посетитель получает случайный номер. Сервер ничего не хранит: всё в подписанном ключе.
import crypto from 'node:crypto';

export interface Session { id: string; tg?: number }
const hmac = (key: crypto.BinaryLike, data: string) => crypto.createHmac('sha256', key).update(data).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && crypto.timingSafeEqual(a, b);

/** Проверка initData по правилам Telegram: подпись ключом бота и не старше суток */
export function checkInitData(initData: string, botToken: string, now = Date.now()): { id: number; first_name?: string; language_code?: string } | null {
  if (!botToken || initData.length > 4096) return null;
  const q = new URLSearchParams(initData);
  const hash = q.get('hash') ?? '';
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  q.delete('hash');
  const text = [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  if (!same(hmac(hmac('WebAppData', botToken), text), Buffer.from(hash, 'hex'))) return null;
  const age = now / 1000 - Number(q.get('auth_date'));
  if (!(age > -300 && age < 86400)) return null;
  try {
    const user = JSON.parse(q.get('user') ?? '');
    return Number.isSafeInteger(user?.id) ? user : null;
  } catch { return null; }
}

export function sign(s: Session, secret: string): string {
  const body = Buffer.from(JSON.stringify(s)).toString('base64url');
  return `${body}.${hmac(`cafe:${secret}`, body).toString('base64url')}`;
}
export function verify(token: unknown, secret: string): Session | null {
  if (typeof token !== 'string' || token.length > 300) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac || !same(hmac(`cafe:${secret}`, body), Buffer.from(mac, 'base64url'))) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
}
export const guest = (): Session => ({ id: `g${crypto.randomBytes(12).toString('base64url')}` });
