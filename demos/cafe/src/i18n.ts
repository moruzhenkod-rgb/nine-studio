import { LANGS, type Category, type Lang, type Status } from '../shared/menu.ts';
import { tgUser } from './tg.ts';

export const TEXT = {
  ru: {
    page: 'PAUZA — кафе в Telegram', demo: 'Демо-проект Nine Studio', cats: { coffee: 'Кофе', other: 'Не кофе', food: 'К кофе' } as Record<Category, string>,
    from: 'от', add: 'Добавить', size: 'Объём', milk: 'Молоко', syrup: 'Сироп', shot: 'Ещё один эспрессо', warm: 'Подогреть', ml: 'мл',
    cow: 'Обычное', oat: 'Овсяное', coconut: 'Кокосовое', none: 'Без', vanilla: 'Ваниль', caramel: 'Карамель', hazelnut: 'Фундук',
    cart: 'Корзина', yourOrder: 'Ваш заказ', empty: 'Корзина пуста. Выберите что-нибудь из меню.', toMenu: 'К меню', here: 'В кафе', togo: 'С собой', total: 'Итого',
    order: 'Заказать', sending: 'Отправляем…', noPay: 'Это демо: платить не нужно, заказ никуда не уйдёт.', close: 'Закрыть', back: 'Назад', less: 'Меньше', more: 'Больше', lang: 'Язык',
    err: 'Не получилось отправить заказ. Проверьте интернет и попробуйте ещё раз.', errMany: 'Слишком много заказов подряд. Попробуйте позже.',
    st: { new: 'Заказ принят', making: 'Готовим', ready: 'Можно забирать', done: 'Приятной паузы' } as Record<Status, string>,
    stNote: { new: 'Бариста сейчас увидит его на экране.', making: 'Осталось совсем чуть-чуть.', ready: 'Назовите номер на стойке.', done: 'Заказ выдан.' } as Record<Status, string>,
    stNoteTg: 'Пришлём сообщение в чат, когда заказ будет готов.', number: 'Номер заказа', repeat: 'Повторить заказ', took: 'Я забрал заказ',
    kitchen: 'Экран бариста', kitchenNote: 'Соберите заказ на телефоне. Он появится здесь, а вы побудете бариста: меняйте статус и смотрите, что видит гость.',
    go: { new: 'Начать готовить', making: 'Готово', ready: 'Выдать' } as Record<string, string>, col: { new: 'Новые', making: 'Готовятся', ready: 'Готовы' } as Record<string, string>, nothing: 'Пусто',
    qr: 'Откройте в Telegram', qrNote: 'Наведите камеру телефона или нажмите на код.', openTg: 'Открыть в Telegram',
    layer: { espresso: 'эспрессо', milk: 'молоко', foam: 'пенка', mix: 'кофе с молоком', cream: 'сливки', syrup: 'сироп', ice: 'лёд', tonic: 'тоник', matcha: 'матча', cocoa: 'шоколад', berry: 'облепиха' },
  },
  de: {
    page: 'PAUZA — Café in Telegram', demo: 'Demo-Projekt von Nine Studio', cats: { coffee: 'Kaffee', other: 'Ohne Kaffee', food: 'Zum Kaffee' } as Record<Category, string>,
    from: 'ab', add: 'Hinzufügen', size: 'Größe', milk: 'Milch', syrup: 'Sirup', shot: 'Extra Espresso', warm: 'Aufwärmen', ml: 'ml',
    cow: 'Kuhmilch', oat: 'Hafer', coconut: 'Kokos', none: 'Ohne', vanilla: 'Vanille', caramel: 'Karamell', hazelnut: 'Haselnuss',
    cart: 'Warenkorb', yourOrder: 'Ihre Bestellung', empty: 'Der Warenkorb ist leer. Wählen Sie etwas aus der Karte.', toMenu: 'Zur Karte', here: 'Hier', togo: 'Zum Mitnehmen', total: 'Summe',
    order: 'Bestellen', sending: 'Wird gesendet…', noPay: 'Dies ist eine Demo: Sie bezahlen nichts, es wird nichts zubereitet.', close: 'Schließen', back: 'Zurück', less: 'Weniger', more: 'Mehr', lang: 'Sprache',
    err: 'Die Bestellung konnte nicht gesendet werden. Prüfen Sie die Verbindung und versuchen Sie es erneut.', errMany: 'Zu viele Bestellungen hintereinander. Bitte später erneut versuchen.',
    st: { new: 'Bestellung angenommen', making: 'In Zubereitung', ready: 'Abholbereit', done: 'Schöne Pause' } as Record<Status, string>,
    stNote: { new: 'Der Barista sieht sie gleich auf dem Bildschirm.', making: 'Es dauert nur noch einen Moment.', ready: 'Nennen Sie die Nummer an der Theke.', done: 'Bestellung ausgegeben.' } as Record<Status, string>,
    stNoteTg: 'Wir schreiben Ihnen im Chat, sobald alles fertig ist.', number: 'Bestellnummer', repeat: 'Noch einmal bestellen', took: 'Ich habe sie abgeholt',
    kitchen: 'Barista-Bildschirm', kitchenNote: 'Stellen Sie am Telefon eine Bestellung zusammen. Sie erscheint hier, und Sie sind der Barista: Ändern Sie den Status und sehen Sie, was der Gast sieht.',
    go: { new: 'Zubereiten', making: 'Fertig', ready: 'Ausgeben' } as Record<string, string>, col: { new: 'Neu', making: 'In Arbeit', ready: 'Fertig' } as Record<string, string>, nothing: 'Leer',
    qr: 'In Telegram öffnen', qrNote: 'Mit der Handykamera scannen oder auf den Code klicken.', openTg: 'In Telegram öffnen',
    layer: { espresso: 'Espresso', milk: 'Milch', foam: 'Schaum', mix: 'Milchkaffee', cream: 'Sahne', syrup: 'Sirup', ice: 'Eis', tonic: 'Tonic', matcha: 'Matcha', cocoa: 'Schokolade', berry: 'Sanddorn' },
  },
  en: {
    page: 'PAUZA — a café in Telegram', demo: 'Demo project by Nine Studio', cats: { coffee: 'Coffee', other: 'Not coffee', food: 'With coffee' } as Record<Category, string>,
    from: 'from', add: 'Add', size: 'Size', milk: 'Milk', syrup: 'Syrup', shot: 'Extra espresso shot', warm: 'Warm it up', ml: 'ml',
    cow: 'Dairy', oat: 'Oat', coconut: 'Coconut', none: 'None', vanilla: 'Vanilla', caramel: 'Caramel', hazelnut: 'Hazelnut',
    cart: 'Basket', yourOrder: 'Your order', empty: 'Your basket is empty. Choose something from the menu.', toMenu: 'To the menu', here: 'Eat in', togo: 'Takeaway', total: 'Total',
    order: 'Order', sending: 'Sending…', noPay: 'This is a demo: you pay nothing and nothing will be prepared.', close: 'Close', back: 'Back', less: 'Less', more: 'More', lang: 'Language',
    err: 'The order could not be sent. Check your connection and try again.', errMany: 'Too many orders in a row. Please try again later.',
    st: { new: 'Order received', making: 'Being prepared', ready: 'Ready to collect', done: 'Enjoy your break' } as Record<Status, string>,
    stNote: { new: 'The barista is about to see it on the screen.', making: 'Just a moment longer.', ready: 'Give your number at the counter.', done: 'Order handed over.' } as Record<Status, string>,
    stNoteTg: 'We will message you in the chat when your order is ready.', number: 'Order number', repeat: 'Order again', took: 'I have collected it',
    kitchen: 'Barista screen', kitchenNote: 'Put together an order on the phone. It appears here, and you get to be the barista: change the status and watch what the guest sees.',
    go: { new: 'Start preparing', making: 'Ready', ready: 'Hand over' } as Record<string, string>, col: { new: 'New', making: 'In progress', ready: 'Ready' } as Record<string, string>, nothing: 'Empty',
    qr: 'Open in Telegram', qrNote: 'Scan with your phone camera or click the code.', openTg: 'Open in Telegram',
    layer: { espresso: 'espresso', milk: 'milk', foam: 'foam', mix: 'milky coffee', cream: 'cream', syrup: 'syrup', ice: 'ice', tonic: 'tonic', matcha: 'matcha', cocoa: 'chocolate', berry: 'sea buckthorn' },
  },
};
export type T = typeof TEXT.ru;

const STORE = 'ninetasks.lang'; // общий ключ с сайтом Nine Studio
/** Язык, выбранный раньше; иначе первый подходящий язык браузера; иначе английский. Правило общее с сайтом (public/js/i18n.js) */
export function firstLang(): Lang {
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORE); } catch { /* приватный режим */ }
  for (const name of [saved, tgUser.language_code, ...(navigator.languages ?? [navigator.language])]) {
    const l = name?.slice(0, 2).toLowerCase() ?? '';
    const known = LANGS.find((x) => x === l);
    if (known) return known;
    if (['uk', 'be', 'kk'].includes(l)) return 'ru';
  }
  return 'en';
}
export function saveLang(l: Lang) { try { localStorage.setItem(STORE, l); } catch { /* приватный режим */ } }
