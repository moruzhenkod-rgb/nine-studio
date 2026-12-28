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

const STORE = 'ninetasks.lang'; // тот же ключ, что на сайте Nine Studio: язык переходит вместе с гостем
const read = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
export type Lang = 'ru' | 'de';
const first = read() ?? navigator.language.slice(0, 2);
export const lang = ref<Lang>(first === 'de' ? 'de' : 'ru');
export function setLang(l: Lang) {
  lang.value = l;
  try { localStorage.setItem(STORE, l); } catch { /* приватный режим */ }
}
export const t = (k: Key, vars: Record<string, string | number> = {}) =>
  (lang.value === 'de' ? de : ru)[k].replace(/\{(\w+)\}/g, (_, v: string) => String(vars[v] ?? ''));
export const euro = computed(() => new Intl.NumberFormat(lang.value === 'de' ? 'de-DE' : 'ru-RU', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }));
watchEffect(() => { document.documentElement.lang = lang.value; document.title = t('title'); });
