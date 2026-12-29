export type Lang = 'ru' | 'de' | 'en';
const ru = {
  page: 'PULS — статус сервисов', demo: 'Демо-проект Nine Studio', lang: 'Язык',
  allUp: 'Всё работает', allDown: 'Сервисы недоступны', isDown: 'Не работает: {n}', isSlow: 'Отвечает медленно: {n}', wait: 'Идёт первая проверка', lost: 'Нет связи с монитором', lostNote: 'Переподключаемся. Данные ниже могли устареть.',
  checked: 'Проверено {a} назад, следующая проверка через {b}', soon: 'Проверяем прямо сейчас', cert: 'Сертификат сайта действует ещё {n}', since: 'Наблюдаем с {d}',
  services: 'Сервисы', range: 'Период', hour: 'Час', day: 'Сутки', quarter: '90 дней', uptime: 'успешных проверок', noData: 'нет данных',
  what: { site: ['Сайт Nine Studio', 'Главная страница'], korpus: ['KORPUS', 'Страница конфигуратора мебели'], pauza: ['PAUZA', 'Сервер кафе'], kante: ['KANTE', 'Сервер записи, GraphQL'], bilanz: ['BILANZ', 'Сервер отчётов и база MongoDB'] } as Record<string, [string, string]>,
  st: { up: 'Работает', slow: 'Медленно', down: 'Сбой', unknown: 'Проверяем' }, now: 'сейчас', ago: { hour: 'час назад', day: 'сутки назад', quarter: '90 дней назад' }, legend: 'Высота полоски: время ответа', ms: 'мс',
  bin: '{t}: {ms}, проверок {n}', binFail: '{t}: ошибок {f} из {n}', binNone: '{t}: проверок не было',
  lab: 'Устройте сбой', labText: 'Это учебный сервис, он только ваш. Выключите его и посмотрите, как монитор заметит сбой. Проверка идёт каждые две секунды.', mode: 'Что сделать с сервисом', modes: { ok: 'Пусть работает', slow: 'Замедлить', off: 'Выключить' }, labStrip: 'Проверки учебного сервиса',
  note: { start: 'Начали следить за сервисом', fail: 'Первая ошибка: {e}. Ждём ещё одну проверку', open: 'Вторая ошибка подряд. Сбой подтверждён', answer: 'Сервис ответил. Ждём ещё одну проверку', close: 'Сервис восстановлен. Сбой длился {s}', slow: 'Ответы дольше секунды: {ms}' },
  history: 'История сбоев', none: 'С начала наблюдений сбоев не было.', going: 'продолжается', lasted: 'длился {s}', err: { TIMEOUT: 'не ответил за 8 секунд', NETWORK: 'не удалось подключиться', CONTENT: 'ответил не тем, что ожидалось' } as Record<string, string>, http: 'ответил ошибкой {n}',
  how: 'Как это устроено', howText: ['Каждые 30 секунд монитор открывает сервисы по их обычным адресам, как посетитель.', 'Одна ошибка ещё не сбой: её подтверждает вторая подряд. Так случайная заминка не поднимает тревогу.', 'Монитор стоит на том же сервере, что и сайт. Если сервер выключится целиком, в истории будет пробел.'],
  error: 'Не получилось. Попробуйте ещё раз.',
};
const de: typeof ru = {
  page: 'PULS — Status der Dienste', demo: 'Demo-Projekt von Nine Studio', lang: 'Sprache',
  allUp: 'Alles läuft', allDown: 'Dienste nicht erreichbar', isDown: 'Ausfall: {n}', isSlow: 'Antwortet langsam: {n}', wait: 'Erste Prüfung läuft', lost: 'Keine Verbindung zum Monitor', lostNote: 'Wir verbinden neu. Die Daten unten können veraltet sein.',
  checked: 'Geprüft vor {a}, nächste Prüfung in {b}', soon: 'Wird gerade geprüft', cert: 'Zertifikat der Website gilt noch {n}', since: 'Beobachtet seit {d}',
  services: 'Dienste', range: 'Zeitraum', hour: 'Stunde', day: 'Tag', quarter: '90 Tage', uptime: 'erfolgreiche Prüfungen', noData: 'keine Daten',
  what: { site: ['Website Nine Studio', 'Startseite'], korpus: ['KORPUS', 'Seite des Möbelkonfigurators'], pauza: ['PAUZA', 'Server des Cafés'], kante: ['KANTE', 'Server für Termine, GraphQL'], bilanz: ['BILANZ', 'Berichtsserver und MongoDB-Datenbank'] },
  st: { up: 'Läuft', slow: 'Langsam', down: 'Ausfall', unknown: 'Wird geprüft' }, now: 'jetzt', ago: { hour: 'vor einer Stunde', day: 'vor einem Tag', quarter: 'vor 90 Tagen' }, legend: 'Höhe der Balken: Antwortzeit', ms: 'ms',
  bin: '{t}: {ms}, Prüfungen: {n}', binFail: '{t}: {f} von {n} fehlgeschlagen', binNone: '{t}: keine Prüfungen',
  lab: 'Lösen Sie einen Ausfall aus', labText: 'Dieser Übungsdienst gehört nur Ihnen. Schalten Sie ihn aus und sehen Sie zu, wie der Monitor den Ausfall erkennt. Geprüft wird alle zwei Sekunden.', mode: 'Was soll mit dem Dienst passieren', modes: { ok: 'Laufen lassen', slow: 'Bremsen', off: 'Ausschalten' }, labStrip: 'Prüfungen des Übungsdienstes',
  note: { start: 'Beobachtung gestartet', fail: 'Erster Fehler: {e}. Eine weitere Prüfung folgt', open: 'Zweiter Fehler in Folge. Ausfall bestätigt', answer: 'Der Dienst antwortet. Eine weitere Prüfung folgt', close: 'Dienst wiederhergestellt. Ausfall dauerte {s}', slow: 'Antworten dauern über eine Sekunde: {ms}' },
  history: 'Bisherige Ausfälle', none: 'Seit Beginn der Beobachtung gab es keine Ausfälle.', going: 'dauert an', lasted: 'dauerte {s}', err: { TIMEOUT: 'keine Antwort in 8 Sekunden', NETWORK: 'keine Verbindung möglich', CONTENT: 'unerwartete Antwort' }, http: 'antwortete mit Fehler {n}',
  how: 'So funktioniert es', howText: ['Alle 30 Sekunden ruft der Monitor die Dienste über ihre normalen Adressen auf, wie ein Besucher.', 'Ein einzelner Fehler ist noch kein Ausfall: Erst der zweite in Folge bestätigt ihn. So löst ein kurzer Aussetzer keinen Alarm aus.', 'Der Monitor läuft auf demselben Server wie die Website. Fällt der ganze Server aus, bleibt im Verlauf eine Lücke.'],
  error: 'Das hat nicht geklappt. Bitte erneut versuchen.',
};
const en: typeof ru = {
  page: 'PULS — service status', demo: 'Demo project by Nine Studio', lang: 'Language',
  allUp: 'Everything is working', allDown: 'Services unavailable', isDown: 'Not working: {n}', isSlow: 'Responding slowly: {n}', wait: 'First check in progress', lost: 'No connection to the monitor', lostNote: 'Reconnecting. The data below may be out of date.',
  checked: 'Checked {a} ago, next check in {b}', soon: 'Checking right now', cert: 'The website certificate is valid for another {n}', since: 'Monitoring since {d}',
  services: 'Services', range: 'Period', hour: 'Hour', day: 'Day', quarter: '90 days', uptime: 'successful checks', noData: 'no data',
  what: { site: ['Nine Studio website', 'Home page'], korpus: ['KORPUS', 'Furniture configurator page'], pauza: ['PAUZA', 'Café server'], kante: ['KANTE', 'Booking server, GraphQL'], bilanz: ['BILANZ', 'Report server and MongoDB database'] },
  st: { up: 'Working', slow: 'Slow', down: 'Down', unknown: 'Checking' }, now: 'now', ago: { hour: 'an hour ago', day: 'a day ago', quarter: '90 days ago' }, legend: 'Bar height: response time', ms: 'ms',
  bin: '{t}: {ms}, checks: {n}', binFail: '{t}: {f} of {n} failed', binNone: '{t}: no checks',
  lab: 'Cause an outage', labText: 'This practice service is yours alone. Switch it off and watch the monitor notice the outage. It is checked every two seconds.', mode: 'What to do with the service', modes: { ok: 'Keep it running', slow: 'Slow it down', off: 'Switch it off' }, labStrip: 'Checks of the practice service',
  note: { start: 'Started monitoring the service', fail: 'First error: {e}. Waiting for one more check', open: 'Second error in a row. Outage confirmed', answer: 'The service responded. Waiting for one more check', close: 'Service restored. The outage lasted {s}', slow: 'Responses take over a second: {ms}' },
  history: 'Outage history', none: 'There have been no outages since monitoring began.', going: 'ongoing', lasted: 'lasted {s}', err: { TIMEOUT: 'did not respond within 8 seconds', NETWORK: 'could not connect', CONTENT: 'gave an unexpected response' }, http: 'responded with error {n}',
  how: 'How it works', howText: ['Every 30 seconds the monitor opens the services at their normal addresses, just like a visitor.', 'One error is not yet an outage: a second one in a row has to confirm it. That way a brief hiccup does not raise the alarm.', 'The monitor runs on the same server as the website. If the whole server goes down, there will be a gap in the history.'],
  error: 'That did not work. Please try again.',
};
export const TEXT = { ru, de, en };
export type T = typeof ru;
/** Для дат и чисел: по-английски, но в европейском виде (28 Dec, 24 часа) */
export const locale = (l: Lang) => (l === 'en' ? 'en-GB' : l);
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
const unit = (n: number, u: 'second' | 'minute' | 'hour' | 'day', l: Lang, unitDisplay: 'short' | 'long' = 'short') => new Intl.NumberFormat(locale(l), { style: 'unit', unit: u, unitDisplay }).format(n);
export const span = (ms: number, l: Lang) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return unit(s, 'second', l);
  if (s < 3600) return unit(Math.floor(s / 60), 'minute', l) + (s % 60 ? ` ${unit(s % 60, 'second', l)}` : '');
  return unit(Math.floor(s / 3600), 'hour', l) + (s % 3600 >= 60 ? ` ${unit(Math.floor(s % 3600 / 60), 'minute', l)}` : '');
};
export const days = (n: number, l: Lang) => unit(n, 'day', l, 'long');
export const when = (at: number, l: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale(l), o).format(at);

const STORE = 'ninetasks.lang';
export const LANGS = ['ru', 'de', 'en'] as const;
/** Язык, выбранный раньше; иначе первый подходящий язык браузера; иначе английский. Правило общее с сайтом (public/js/i18n.js) */
export function firstLang(): Lang {
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORE); } catch { /* приватный режим */ }
  for (const name of [saved, ...(navigator.languages ?? [navigator.language])]) {
    const l = name?.slice(0, 2).toLowerCase() ?? '';
    const known = LANGS.find((x) => x === l);
    if (known) return known;
    if (['uk', 'be', 'kk'].includes(l)) return 'ru';
  }
  return 'en';
}
export function saveLang(l: Lang) { try { localStorage.setItem(STORE, l); } catch { /* приватный режим */ } }
