// Мост к Telegram. Официальный скрипт грузится с telegram.org, а политика сайта разрешает
// только свои скрипты, поэтому здесь — небольшая часть того же протокола событий.
type Handler = (data: any) => void;
const params = new URLSearchParams(location.hash.slice(1));
const KEY = 'pauza.tg';
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const launch: { data: string; theme: Record<string, string> } | null = params.has('tgWebAppVersion')
  ? { data: params.get('tgWebAppData') ?? '', theme: safe(params.get('tgWebAppThemeParams')) }
  : read();
function safe(s: string | null) { try { return JSON.parse(s ?? '{}') ?? {}; } catch { return {}; } }
if (launch && params.has('tgWebAppVersion')) { try { sessionStorage.setItem(KEY, JSON.stringify(launch)); } catch { /* приватный режим */ } }

const w = window as any;
const framed = window.parent !== window;
const handlers = new Map<string, Set<Handler>>();
const receive = (type: string, data: unknown) => handlers.get(type)?.forEach((h) => h(data ?? {}));

export const inTelegram = Boolean(launch && (w.TelegramWebviewProxy || framed || w.external?.notify));
export const initData = inTelegram ? launch!.data : '';
export const tgUser = safe(new URLSearchParams(initData).get('user')) as { language_code?: string };

export function send(type: string, data: object = {}) {
  if (!inTelegram) return;
  if (w.TelegramWebviewProxy) w.TelegramWebviewProxy.postEvent(type, JSON.stringify(data));
  else if (framed) window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), 'https://web.telegram.org');
  else w.external.notify(JSON.stringify({ eventType: type, eventData: data }));
}
export function on(type: string, h: Handler) {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type)!.add(h);
  return () => { handlers.get(type)!.delete(h); };
}

function paint(theme: Record<string, string>) {
  const bg = theme.bg_color;
  if (!/^#[0-9a-f]{6}$/i.test(bg ?? '')) return;
  const n = parseInt(bg.slice(1), 16);
  const light = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
  document.documentElement.dataset.theme = light < 128 ? 'dark' : 'light';
}

if (inTelegram) {
  w.Telegram = { ...w.Telegram, WebView: { receiveEvent: receive } };
  w.TelegramGameProxy = { receiveEvent: receive };
  w.TelegramGameProxy_receiveEvent = receive;
  addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== 'https://web.telegram.org') return;
    const m = safe(typeof e.data === 'string' ? e.data : null);
    if (m.eventType) receive(m.eventType, m.eventData);
  });
  paint(launch!.theme);
  on('theme_changed', (d) => paint(d.theme_params ?? {}));
  send('iframe_ready');
  send('web_app_ready');
  send('web_app_expand');
  send('web_app_setup_swipe_behavior', { allow_vertical_swipe: false });
}

export const tap = () => send('web_app_trigger_haptic_feedback', { type: 'impact', impact_style: 'light' });
export const success = () => send('web_app_trigger_haptic_feedback', { type: 'notification', notification_type: 'success' });
