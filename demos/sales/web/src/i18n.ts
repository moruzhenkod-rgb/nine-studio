export type Lang = 'ru' | 'de' | 'en';
const ru = {
  demo: 'Демо-проект Nine Studio', lang: 'Язык', page: 'BILANZ — аналитика продаж', filters: 'Фильтры',
  period: 'Период', p7: '7 дней', p30: '30 дней', p90: '90 дней', p365: 'Год', from: 'С', to: 'По',
  compare: 'Сравнить', year: 'с прошлым годом', prev: 'с прошлым периодом', reset: 'Сбросить', remove: 'Убрать фильтр: {n}', csv: 'Скачать таблицу',
  revenue: 'Выручка', more: 'на {p} больше, чем {w}', less: 'на {p} меньше, чем {w}', same: 'почти как {w}', none: 'сравнить не с чем', wYear: 'год назад', wPrev: 'за прошлый период',
  up: 'Больше всего прибавили: {n}, {v}.', down: 'Больше всего потеряли: {n}, {v}.',
  orders: 'Заказы', avg: 'Средний чек', margin: 'Маржа', pp: 'п. п.', fresh: 'не было',
  days: 'Выручка по дням', smooth: 'Среднее за 7 дней', drag: 'Выделите участок мышью, чтобы приблизить', chartKeys: 'График выручки. Стрелки влево и вправо переключают дни.', table: 'Показать таблицей', chart: 'Показать графиком', day: 'День', now: 'Сейчас', was: 'Сравнение',
  cats: 'Категории', stores: 'Магазины', pick: 'Нажмите на строку, чтобы отфильтровать отчёт', mark: 'Серая черта: период сравнения',
  heat: 'Когда покупают', heatSub: 'Заказов в среднем за два часа', less1: 'меньше', more1: 'больше', perSlot: '{n} заказа в среднем',
  products: 'Товары', product: 'Товар', qty: 'Продано', delta: 'Изменение', all: 'Показать все {n}', few: 'Свернуть', empty: 'За этот период продаж нет. Выберите другие дни или уберите фильтры.',
  calc: 'Посчитано за {ms} мс, в базе {n} заказов', cached: 'Взято из кэша за {ms} мс, в базе {n} заказов', note: 'Это демо: сеть магазинов и все продажи придуманы.',
  warming: 'Готовим данные, это займёт меньше минуты…', fail: 'Не удалось загрузить отчёт.', slow: 'Слишком много запросов. Подождите минуту.', retry: 'Повторить', loading: 'Загружаем отчёт…',
};
const de: typeof ru = {
  demo: 'Demo-Projekt von Nine Studio', lang: 'Sprache', page: 'BILANZ — Verkaufsanalyse', filters: 'Filter',
  period: 'Zeitraum', p7: '7 Tage', p30: '30 Tage', p90: '90 Tage', p365: 'Jahr', from: 'Von', to: 'Bis',
  compare: 'Vergleich', year: 'mit dem Vorjahr', prev: 'mit dem Vorzeitraum', reset: 'Zurücksetzen', remove: 'Filter entfernen: {n}', csv: 'Tabelle laden',
  revenue: 'Umsatz', more: '{p} mehr als {w}', less: '{p} weniger als {w}', same: 'fast wie {w}', none: 'kein Vergleich möglich', wYear: 'vor einem Jahr', wPrev: 'im Vorzeitraum',
  up: 'Größter Zuwachs: {n}, {v}.', down: 'Größter Rückgang: {n}, {v}.',
  orders: 'Bestellungen', avg: 'Durchschnittsbon', margin: 'Marge', pp: 'Pp.', fresh: 'neu',
  days: 'Umsatz pro Tag', smooth: '7-Tage-Durchschnitt', drag: 'Bereich mit der Maus markieren, um ihn zu vergrößern', chartKeys: 'Umsatzdiagramm. Pfeiltasten links und rechts wechseln den Tag.', table: 'Als Tabelle', chart: 'Als Diagramm', day: 'Tag', now: 'Aktuell', was: 'Vergleich',
  cats: 'Kategorien', stores: 'Filialen', pick: 'Zeile anklicken, um den Bericht zu filtern', mark: 'Grauer Strich: Vergleichszeitraum',
  heat: 'Wann gekauft wird', heatSub: 'Bestellungen im Schnitt je zwei Stunden', less1: 'weniger', more1: 'mehr', perSlot: '{n} Bestellungen im Schnitt',
  products: 'Produkte', product: 'Produkt', qty: 'Verkauft', delta: 'Veränderung', all: 'Alle {n} zeigen', few: 'Weniger zeigen', empty: 'In diesem Zeitraum gibt es keine Verkäufe. Wählen Sie andere Tage oder entfernen Sie Filter.',
  calc: 'Berechnet in {ms} ms, {n} Bestellungen in der Datenbank', cached: 'Aus dem Cache in {ms} ms, {n} Bestellungen in der Datenbank', note: 'Dies ist eine Demo: Die Filialen und alle Verkäufe sind erfunden.',
  warming: 'Daten werden vorbereitet, das dauert weniger als eine Minute…', fail: 'Der Bericht konnte nicht geladen werden.', slow: 'Zu viele Anfragen. Bitte eine Minute warten.', retry: 'Erneut versuchen', loading: 'Bericht wird geladen…',
};
const en: typeof ru = {
  demo: 'Demo project by Nine Studio', lang: 'Language', page: 'BILANZ — sales analytics', filters: 'Filters',
  period: 'Period', p7: '7 days', p30: '30 days', p90: '90 days', p365: 'Year', from: 'From', to: 'To',
  compare: 'Compare', year: 'with last year', prev: 'with previous period', reset: 'Reset', remove: 'Remove filter: {n}', csv: 'Download table',
  revenue: 'Revenue', more: '{p} more than {w}', less: '{p} less than {w}', same: 'almost the same as {w}', none: 'nothing to compare with', wYear: 'a year ago', wPrev: 'in the previous period',
  up: 'Biggest gain: {n}, {v}.', down: 'Biggest drop: {n}, {v}.',
  orders: 'Orders', avg: 'Average order', margin: 'Margin', pp: 'pp', fresh: 'new',
  days: 'Revenue by day', smooth: '7-day average', drag: 'Select an area with the mouse to zoom in', chartKeys: 'Revenue chart. Left and right arrows switch between days.', table: 'Show as table', chart: 'Show as chart', day: 'Day', now: 'Now', was: 'Comparison',
  cats: 'Categories', stores: 'Stores', pick: 'Click a row to filter the report', mark: 'Grey line: comparison period',
  heat: 'When people buy', heatSub: 'Average orders per two hours', less1: 'less', more1: 'more', perSlot: '{n} orders on average',
  products: 'Products', product: 'Product', qty: 'Sold', delta: 'Change', all: 'Show all {n}', few: 'Show less', empty: 'There are no sales in this period. Choose other days or remove filters.',
  calc: 'Calculated in {ms} ms, {n} orders in the database', cached: 'From cache in {ms} ms, {n} orders in the database', note: 'This is a demo: the stores and all sales are invented.',
  warming: 'Preparing the data, this takes less than a minute…', fail: 'The report could not be loaded.', slow: 'Too many requests. Please wait a minute.', retry: 'Try again', loading: 'Loading report…',
};
export const TEXT = { ru, de, en };
export type T = typeof ru;
/** Для дат и чисел: по-английски, но в европейском виде (28 Dec, 24 часа) */
export const locale = (l: Lang) => (l === 'en' ? 'en-GB' : l);
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

const noon = (d: string) => new Date(`${d}T12:00:00Z`);
export const shift = (d: string, n: number) => new Date(noon(d).getTime() + n * 864e5).toISOString().slice(0, 10);
export const between = (a: string, b: string) => Math.round((noon(b).getTime() - noon(a).getTime()) / 864e5) + 1;
export const date = (d: string, l: Lang, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(locale(l), { ...o, timeZone: 'UTC' }).format(noon(d));
export const range = (a: string, b: string, l: Lang) => new Intl.DateTimeFormat(locale(l), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).formatRange(noon(a), noon(b));
export const num = (n: number, l: Lang, digits = 0) => new Intl.NumberFormat(locale(l), { maximumFractionDigits: digits }).format(n);
/** Суммы приходят в центах */
export const euro = (c: number, l: Lang, sign = false) => new Intl.NumberFormat(locale(l), { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, signDisplay: sign ? 'exceptZero' : 'auto' }).format(c / 100);
export const percent = (x: number, l: Lang, sign = true) => new Intl.NumberFormat(locale(l), { style: 'percent', maximumFractionDigits: 0, signDisplay: sign ? 'exceptZero' : 'never' }).format(x);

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
