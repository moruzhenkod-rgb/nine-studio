import { computed, ref, watchEffect } from 'vue';

const ru = {
  title: 'KORPUS — конфигуратор мебели', demo: 'Демо-проект', home: 'Nine Studio',
  presets: 'Начать с готового', living: 'Гостиная', media: 'Под ТВ', library: 'Библиотека', hall: 'Прихожая',
  size: 'Размер', width: 'Ширина', height: 'Высота', depth: 'Глубина', cm: 'см',
  cells: 'Секции', cols: 'Колонки', rows: 'Ряды', less: 'Меньше', more: 'Больше',
  cellsHint: 'Нажмите на секцию на схеме или прямо на мебели.',
  cell: 'Ряд {r}, секция {c}', open: 'Открытая', door: 'Дверь', glass: 'Стекло', drawer: 'Ящик',
  rowFill: 'Весь ряд так же', close: 'Закрыть',
  finish: 'Отделка', body: 'Корпус', front: 'Фасады',
  oak: 'Дуб', walnut: 'Орех', white: 'Белый', graphite: 'Графит', sage: 'Шалфей', clay: 'Терракота',
  details: 'Детали', base: 'Основание', plinth: 'Цоколь', legs: 'Ножки', wall: 'На стену',
  handle: 'Ручки', bar: 'Скоба', knob: 'Кнопка', push: 'Без ручек',
  led: 'Подсветка', ledNote: 'В комнате станет вечер', assembly: 'Доставка и сборка', assemblyNote: '12 % от цены, не меньше 79 €',
  sag: 'Полка {w} см прогнётся под книгами. Лучше не шире 80 см.', sagFix: 'Добавить стойку',
  total: 'Цена с НДС', weight: 'Вес', kg: 'кг', spec: 'Детали и цена', share: 'Ссылка', shared: 'Ссылка скопирована', shareFail: 'Скопируйте адрес из строки браузера',
  viewOpen: 'Открыть дверцы', viewClose: 'Закрыть дверцы', viewDims: 'Размеры', viewDecor: 'Книги и вазы', photo: 'Сохранить фото', undo: 'Отменить', wallColor: 'Цвет стены',
  specTitle: 'Список деталей', part: 'Деталь', qty: 'Шт.', dims: 'Размер, мм', material: 'Материал', csv: 'Скачать таблицу', priceTitle: 'Из чего складывается цена',
  side: 'Боковина', horizontal: 'Верх и низ', divider: 'Стойка', shelf: 'Полка', back: 'Задняя стенка', p_door: 'Дверь', glassDoor: 'Стеклянная дверь', drawerFront: 'Фасад ящика', drawerBox: 'Короб ящика (дно)', p_plinth: 'Цоколь',
  hdf: 'ХДФ', m_glass: 'Стекло', birch: 'Берёза',
  l_body: 'Корпус', l_fronts: 'Фасады', l_hardware: 'Фурнитура', l_base: 'Основание', l_led: 'Подсветка', l_work: 'Раскрой и работа', l_assembly: 'Доставка и сборка',
  demoNote: 'Это демонстрация: заказ оформить нельзя, цены примерные.',
  no3d: 'Браузер не смог показать 3D. Настройки, цена и список деталей работают.',
};
type Key = keyof typeof ru;
const de: Record<Key, string> = {
  title: 'KORPUS — Möbelkonfigurator', demo: 'Demo-Projekt', home: 'Nine Studio',
  presets: 'Mit Vorlage starten', living: 'Wohnzimmer', media: 'TV-Möbel', library: 'Bibliothek', hall: 'Flur',
  size: 'Maße', width: 'Breite', height: 'Höhe', depth: 'Tiefe', cm: 'cm',
  cells: 'Fächer', cols: 'Spalten', rows: 'Reihen', less: 'Weniger', more: 'Mehr',
  cellsHint: 'Tippen Sie auf ein Fach im Plan oder direkt am Möbel.',
  cell: 'Reihe {r}, Fach {c}', open: 'Offen', door: 'Tür', glass: 'Glas', drawer: 'Schublade',
  rowFill: 'Ganze Reihe so', close: 'Schließen',
  finish: 'Oberfläche', body: 'Korpus', front: 'Fronten',
  oak: 'Eiche', walnut: 'Nussbaum', white: 'Weiß', graphite: 'Graphit', sage: 'Salbei', clay: 'Terrakotta',
  details: 'Details', base: 'Unterbau', plinth: 'Sockel', legs: 'Füße', wall: 'Wandmontage',
  handle: 'Griffe', bar: 'Bügel', knob: 'Knopf', push: 'Grifflos',
  led: 'Beleuchtung', ledNote: 'Im Raum wird es Abend', assembly: 'Lieferung und Montage', assemblyNote: '12 % vom Preis, mindestens 79 €',
  sag: 'Ein {w} cm breiter Boden biegt sich unter Büchern. Besser höchstens 80 cm.', sagFix: 'Seite ergänzen',
  total: 'Preis inkl. MwSt.', weight: 'Gewicht', kg: 'kg', spec: 'Teile und Preis', share: 'Link', shared: 'Link kopiert', shareFail: 'Bitte die Adresse aus der Adresszeile kopieren',
  viewOpen: 'Türen öffnen', viewClose: 'Türen schließen', viewDims: 'Maße', viewDecor: 'Bücher und Vasen', photo: 'Foto speichern', undo: 'Rückgängig', wallColor: 'Wandfarbe',
  specTitle: 'Stückliste', part: 'Teil', qty: 'Stk.', dims: 'Maß, mm', material: 'Material', csv: 'Tabelle herunterladen', priceTitle: 'So setzt sich der Preis zusammen',
  side: 'Außenseite', horizontal: 'Ober- und Unterboden', divider: 'Mittelseite', shelf: 'Fachboden', back: 'Rückwand', p_door: 'Tür', glassDoor: 'Glastür', drawerFront: 'Schubladenfront', drawerBox: 'Schubkasten (Boden)', p_plinth: 'Sockel',
  hdf: 'HDF', m_glass: 'Glas', birch: 'Birke',
  l_body: 'Korpus', l_fronts: 'Fronten', l_hardware: 'Beschläge', l_base: 'Unterbau', l_led: 'Beleuchtung', l_work: 'Zuschnitt und Arbeit', l_assembly: 'Lieferung und Montage',
  demoNote: 'Dies ist eine Demo: Bestellen ist nicht möglich, die Preise sind Richtwerte.',
  no3d: 'Der Browser konnte 3D nicht anzeigen. Einstellungen, Preis und Stückliste funktionieren.',
};
const en: Record<Key, string> = {
  title: 'KORPUS — furniture configurator', demo: 'Demo project', home: 'Nine Studio',
  presets: 'Start from a preset', living: 'Living room', media: 'TV unit', library: 'Library', hall: 'Hallway',
  size: 'Size', width: 'Width', height: 'Height', depth: 'Depth', cm: 'cm',
  cells: 'Sections', cols: 'Columns', rows: 'Rows', less: 'Less', more: 'More',
  cellsHint: 'Tap a section in the plan or directly on the furniture.',
  cell: 'Row {r}, section {c}', open: 'Open', door: 'Door', glass: 'Glass', drawer: 'Drawer',
  rowFill: 'Same for whole row', close: 'Close',
  finish: 'Finish', body: 'Body', front: 'Fronts',
  oak: 'Oak', walnut: 'Walnut', white: 'White', graphite: 'Graphite', sage: 'Sage', clay: 'Terracotta',
  details: 'Details', base: 'Base', plinth: 'Plinth', legs: 'Legs', wall: 'Wall-mounted',
  handle: 'Handles', bar: 'Bar', knob: 'Knob', push: 'No handles',
  led: 'Lighting', ledNote: 'The room turns to evening', assembly: 'Delivery and assembly', assemblyNote: '12% of the price, at least €79',
  sag: 'A {w} cm shelf will sag under books. Better no wider than 80 cm.', sagFix: 'Add a divider',
  total: 'Price incl. VAT', weight: 'Weight', kg: 'kg', spec: 'Parts and price', share: 'Link', shared: 'Link copied', shareFail: 'Copy the address from the address bar',
  viewOpen: 'Open doors', viewClose: 'Close doors', viewDims: 'Dimensions', viewDecor: 'Books and vases', photo: 'Save photo', undo: 'Undo', wallColor: 'Wall colour',
  specTitle: 'Parts list', part: 'Part', qty: 'Qty', dims: 'Size, mm', material: 'Material', csv: 'Download table', priceTitle: 'How the price is made up',
  side: 'Side panel', horizontal: 'Top and bottom', divider: 'Divider', shelf: 'Shelf', back: 'Back panel', p_door: 'Door', glassDoor: 'Glass door', drawerFront: 'Drawer front', drawerBox: 'Drawer box (base)', p_plinth: 'Plinth',
  hdf: 'HDF', m_glass: 'Glass', birch: 'Birch',
  l_body: 'Body', l_fronts: 'Fronts', l_hardware: 'Hardware', l_base: 'Base', l_led: 'Lighting', l_work: 'Cutting and labour', l_assembly: 'Delivery and assembly',
  demoNote: 'This is a demo: you cannot place an order and the prices are approximate.',
  no3d: 'Your browser could not show 3D. Settings, price and parts list still work.',
};

const STORE = 'ninetasks.lang'; // тот же ключ, что на сайте Nine Studio: язык переходит вместе с гостем
export type Lang = 'ru' | 'de' | 'en';
export const LANGS = ['ru', 'de', 'en'] as const;
/** Язык, выбранный раньше; иначе первый подходящий язык браузера; иначе английский. Правило общее с сайтом (public/js/i18n.js) */
function firstLang(): Lang {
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
export const lang = ref<Lang>(firstLang());
export function setLang(l: Lang) {
  lang.value = l;
  try { localStorage.setItem(STORE, l); } catch { /* приватный режим */ }
}
export const t = (k: Key, vars: Record<string, string | number> = {}) =>
  ({ ru, de, en })[lang.value][k].replace(/\{(\w+)\}/g, (_, v: string) => String(vars[v] ?? ''));
export const euro = computed(() => new Intl.NumberFormat({ ru: 'ru-RU', de: 'de-DE', en: 'en-GB' }[lang.value], { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }));
watchEffect(() => { document.documentElement.lang = lang.value; document.title = t('title'); });
