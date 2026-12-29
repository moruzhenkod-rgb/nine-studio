// Меню и расчёт цены. Один и тот же файл использует и приложение, и сервер:
// цену на экране и цену заказа считает один код, а сервер не верит суммам из браузера.

export const LANGS = ['ru', 'de', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type Text = Record<Lang, string>;

export const SIZES = { s: { add: 0, ml: 250 }, m: { add: 60, ml: 350 }, l: { add: 110, ml: 450 } } as const;
export const MILKS = { cow: 0, oat: 50, coconut: 50 } as const;
export const SYRUPS = { none: 0, vanilla: 60, caramel: 60, hazelnut: 60 } as const;
export const SHOT = 80;
export const MAX_QTY = 10;
export const MAX_LINES = 20;

export type Size = keyof typeof SIZES;
export type Milk = keyof typeof MILKS;
export type Syrup = keyof typeof SYRUPS;
export type OptionKey = 'size' | 'milk' | 'syrup' | 'shot' | 'warm';
export interface Options { size?: Size; milk?: Milk; syrup?: Syrup; shot?: boolean; warm?: boolean }

export type Category = 'coffee' | 'other' | 'food';
export interface Item { id: string; cat: Category; name: Text; note: Text; price: number; options: OptionKey[] }

const milky: OptionKey[] = ['size', 'milk', 'syrup', 'shot'];

export const MENU: Item[] = [
  { id: 'cappuccino', cat: 'coffee', price: 360, options: milky, name: { ru: 'Капучино', de: 'Cappuccino', en: 'Cappuccino' }, note: { ru: 'Эспрессо, молоко и высокая плотная пенка', de: 'Espresso, Milch und viel dichter Schaum', en: 'Espresso, milk and thick, dense foam' } },
  { id: 'latte', cat: 'coffee', price: 390, options: milky, name: { ru: 'Латте', de: 'Latte', en: 'Latte' }, note: { ru: 'Много молока, мягкий вкус', de: 'Viel Milch, milder Geschmack', en: 'Lots of milk, mild taste' } },
  { id: 'flat', cat: 'coffee', price: 400, options: ['milk', 'syrup'], name: { ru: 'Флэт уайт', de: 'Flat White', en: 'Flat white' }, note: { ru: 'Двойной эспрессо и совсем немного пенки', de: 'Doppelter Espresso mit wenig Schaum', en: 'Double espresso with just a little foam' } },
  { id: 'raf', cat: 'coffee', price: 450, options: ['size', 'syrup', 'shot'], name: { ru: 'Раф', de: 'Raf-Kaffee', en: 'Raf coffee' }, note: { ru: 'Эспрессо, взбитый со сливками и ванильным сахаром', de: 'Espresso, mit Sahne und Vanillezucker aufgeschlagen', en: 'Espresso whipped with cream and vanilla sugar' } },
  { id: 'espresso', cat: 'coffee', price: 240, options: ['shot'], name: { ru: 'Эспрессо', de: 'Espresso', en: 'Espresso' }, note: { ru: 'Бразилия и Эфиопия, 30 мл', de: 'Brasilien und Äthiopien, 30 ml', en: 'Brazil and Ethiopia, 30 ml' } },
  { id: 'iced', cat: 'coffee', price: 430, options: milky, name: { ru: 'Айс-латте', de: 'Iced Latte', en: 'Iced latte' }, note: { ru: 'Лёд, холодное молоко, эспрессо сверху', de: 'Eis, kalte Milch, Espresso obenauf', en: 'Ice, cold milk, espresso on top' } },
  { id: 'tonic', cat: 'coffee', price: 460, options: ['size', 'shot'], name: { ru: 'Эспрессо-тоник', de: 'Espresso Tonic', en: 'Espresso tonic' }, note: { ru: 'Тоник, лёд и эспрессо, с горчинкой', de: 'Tonic, Eis und Espresso, leicht herb', en: 'Tonic, ice and espresso, slightly bitter' } },
  { id: 'matcha', cat: 'other', price: 460, options: ['size', 'milk', 'syrup'], name: { ru: 'Матча-латте', de: 'Matcha Latte', en: 'Matcha latte' }, note: { ru: 'Японский зелёный чай с молоком', de: 'Japanischer Grüntee mit Milch', en: 'Japanese green tea with milk' } },
  { id: 'cocoa', cat: 'other', price: 380, options: ['size', 'milk', 'syrup'], name: { ru: 'Какао', de: 'Kakao', en: 'Hot chocolate' }, note: { ru: 'Настоящий шоколад, не порошок', de: 'Aus echter Schokolade, nicht aus Pulver', en: 'Real chocolate, not powder' } },
  { id: 'lemonade', cat: 'other', price: 420, options: ['size'], name: { ru: 'Облепиховый лимонад', de: 'Sanddorn-Limonade', en: 'Sea buckthorn lemonade' }, note: { ru: 'Облепиха, лимон, мёд и лёд', de: 'Sanddorn, Zitrone, Honig und Eis', en: 'Sea buckthorn, lemon, honey and ice' } },
  { id: 'cheesecake', cat: 'food', price: 480, options: [], name: { ru: 'Чизкейк', de: 'Käsekuchen', en: 'Cheesecake' }, note: { ru: 'С вишнёвым слоем на песочной основе', de: 'Mit Kirschschicht auf Mürbeteig', en: 'With a cherry layer on a shortcrust base' } },
  { id: 'roll', cat: 'food', price: 360, options: ['warm'], name: { ru: 'Булочка с корицей', de: 'Zimtschnecke', en: 'Cinnamon roll' }, note: { ru: 'Печём утром, со сливочной глазурью', de: 'Morgens gebacken, mit Frischkäse-Glasur', en: 'Baked in the morning, with cream cheese icing' } },
  { id: 'brownie', cat: 'food', price: 340, options: ['warm'], name: { ru: 'Брауни', de: 'Brownie', en: 'Brownie' }, note: { ru: 'Влажный внутри, с грецким орехом', de: 'Innen saftig, mit Walnuss', en: 'Moist inside, with walnuts' } },
  { id: 'cookie', cat: 'food', price: 250, options: ['warm'], name: { ru: 'Печенье', de: 'Cookie', en: 'Cookie' }, note: { ru: 'С кусочками тёмного шоколада', de: 'Mit dunklen Schokostücken', en: 'With dark chocolate chunks' } },
  { id: 'sandwich', cat: 'food', price: 620, options: ['warm'], name: { ru: 'Сэндвич', de: 'Sandwich', en: 'Sandwich' }, note: { ru: 'Сыр, томаты, салат и песто', de: 'Käse, Tomaten, Salat und Pesto', en: 'Cheese, tomatoes, lettuce and pesto' } },
];

const byId = new Map(MENU.map((i) => [i.id, i]));
export const findItem = (id: string) => byId.get(id);

export function defaults(item: Item): Options {
  const o: Options = {};
  if (item.options.includes('size')) o.size = 'm';
  if (item.options.includes('milk')) o.milk = 'cow';
  if (item.options.includes('syrup')) o.syrup = 'none';
  if (item.options.includes('shot')) o.shot = false;
  if (item.options.includes('warm')) o.warm = false;
  return o;
}

export function unitPrice(item: Item, o: Options): number {
  return item.price
    + (o.size ? SIZES[o.size].add : 0)
    + (o.milk ? MILKS[o.milk] : 0)
    + (o.syrup ? SYRUPS[o.syrup] : 0)
    + (o.shot ? SHOT : 0);
}

export interface Line { item: string; options: Options; qty: number }
export const lineKey = (l: Pick<Line, 'item' | 'options'>) =>
  [l.item, l.options.size, l.options.milk, l.options.syrup, l.options.shot ? 1 : 0, l.options.warm ? 1 : 0].join('|');
export const total = (lines: Line[]) => lines.reduce((s, l) => s + unitPrice(findItem(l.item)!, l.options) * l.qty, 0);

/** Оставляет только то, что бывает в меню; иначе null */
export function cleanLines(raw: unknown): Line[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_LINES) return null;
  const out: Line[] = [];
  for (const r of raw) {
    const item = typeof r?.item === 'string' ? findItem(r.item) : undefined;
    if (!item || !Number.isInteger(r.qty) || r.qty < 1 || r.qty > MAX_QTY) return null;
    const src = (r.options ?? {}) as Record<string, unknown>;
    const o = defaults(item);
    const pick = <T extends object>(list: T, v: unknown): keyof T | null => (typeof v === 'string' && Object.hasOwn(list, v) ? (v as keyof T) : null);
    if (o.size) { const v = pick(SIZES, src.size); if (!v) return null; o.size = v; }
    if (o.milk) { const v = pick(MILKS, src.milk); if (!v) return null; o.milk = v; }
    if (o.syrup) { const v = pick(SYRUPS, src.syrup); if (!v) return null; o.syrup = v; }
    if (o.shot !== undefined) o.shot = src.shot === true;
    if (o.warm !== undefined) o.warm = src.warm === true;
    out.push({ item: item.id, options: o, qty: r.qty });
  }
  return out;
}

/* ---------- Заказ ---------- */
export const STATUSES = ['new', 'making', 'ready', 'done'] as const;
export type Status = (typeof STATUSES)[number];
export type Place = 'here' | 'togo';
export interface Order { id: string; number: string; lines: Line[]; total: number; place: Place; status: Status; createdAt: number; manual: boolean }

export const euro = (cents: number, lang: Lang) =>
  new Intl.NumberFormat({ ru: 'ru-RU', de: 'de-DE', en: 'en-GB' }[lang], { style: 'currency', currency: 'EUR' }).format(cents / 100);

export const OPTION_TEXT = {
  milk: { cow: { ru: 'обычное молоко', de: 'Kuhmilch', en: 'dairy milk' }, oat: { ru: 'овсяное молоко', de: 'Hafermilch', en: 'oat milk' }, coconut: { ru: 'кокосовое молоко', de: 'Kokosmilch', en: 'coconut milk' } },
  syrup: { none: { ru: 'без сиропа', de: 'ohne Sirup', en: 'no syrup' }, vanilla: { ru: 'ваниль', de: 'Vanille', en: 'vanilla' }, caramel: { ru: 'карамель', de: 'Karamell', en: 'caramel' }, hazelnut: { ru: 'фундук', de: 'Haselnuss', en: 'hazelnut' } },
  shot: { ru: 'двойной эспрессо', de: 'extra Espresso', en: 'extra espresso' },
  warm: { ru: 'подогреть', de: 'aufgewärmt', en: 'warmed up' },
} as const;

/** «350 мл, овсяное молоко, ваниль» — только то, что отличается от обычного */
export function describe(l: Pick<Line, 'options'>, lang: Lang): string {
  const o = l.options;
  return [
    o.size && `${SIZES[o.size].ml} ${lang === 'ru' ? 'мл' : 'ml'}`,
    o.milk && o.milk !== 'cow' && OPTION_TEXT.milk[o.milk][lang],
    o.syrup && o.syrup !== 'none' && OPTION_TEXT.syrup[o.syrup][lang],
    o.shot && OPTION_TEXT.shot[lang],
    o.warm && OPTION_TEXT.warm[lang],
  ].filter(Boolean).join(', ');
}
