// Бот кафе: открывает приложение и сообщает о заказе. Без ключа CAFE_BOT_TOKEN просто не запускается.
import { describe, euro, findItem, type Lang, type Order } from '../shared/menu.ts';

const T = {
  ru: {
    hello: '☕ Привет! Это PAUZA, демо-кафе из портфолио Nine Studio.\n\nСоберите заказ в приложении, а я напишу, когда он будет «готов». Всё понарошку: платить не нужно.',
    open: 'Открыть меню', menu: 'Меню', taken: 'Заказ {n} принят', ready: '🔔 Заказ {n} готов! Приятной паузы.\n\n(Это демо, кофе нальёте сами 🙂)', sum: 'Итого', status: 'Посмотреть заказ',
  },
  de: {
    hello: '☕ Hallo! Das ist PAUZA, ein Demo-Café aus dem Portfolio von Nine Studio.\n\nStellen Sie in der App eine Bestellung zusammen, ich melde mich, sobald sie „fertig“ ist. Alles nur zum Ausprobieren: Sie bezahlen nichts.',
    open: 'Karte öffnen', menu: 'Karte', taken: 'Bestellung {n} angenommen', ready: '🔔 Bestellung {n} ist fertig! Schöne Pause.\n\n(Nur eine Demo, den Kaffee gibt es leider nicht 🙂)', sum: 'Summe', status: 'Bestellung ansehen',
  },
  en: {
    hello: '☕ Hi! This is PAUZA, a demo café from the Nine Studio portfolio.\n\nPut together an order in the app and I will message you when it is “ready”. It is all pretend: you pay nothing.',
    open: 'Open the menu', menu: 'Menu', taken: 'Order {n} received', ready: '🔔 Order {n} is ready! Enjoy your break.\n\n(It is only a demo, so you will have to make the coffee yourself 🙂)', sum: 'Total', status: 'View order',
  },
};
/** Язык Telegram: русский для русского и соседних языков, немецкий, остальным английский */
export const botLang = (code = ''): Lang => (code.startsWith('de') ? 'de' : /^(ru|uk|be|kk)/.test(code) ? 'ru' : 'en');
const pause = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms).unref(); });

export class Bot {
  username = '';
  private token: string;
  private url: string;
  private base: string;
  constructor(token: string, url: string, base = 'https://api.telegram.org') {
    this.token = token;
    this.url = url;
    this.base = base.replace(/\/$/, '');
  }

  private async call(method: string, body: object, timeout = 15e3): Promise<any> {
    const r = await fetch(`${this.base}/bot${this.token}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
    });
    const j: any = await r.json();
    if (!j.ok) throw Object.assign(new Error(j.description), { code: j.error_code });
    return j.result;
  }
  private button(text: string) { return { inline_keyboard: [[{ text, web_app: { url: this.url } }]] }; }

  async start() {
    while (!this.username) {
      try {
        this.username = (await this.call('getMe', {})).username;
        await this.call('setChatMenuButton', { menu_button: { type: 'web_app', text: T.ru.menu, web_app: { url: this.url } } });
        console.log(`Кафе: бот @${this.username} подключён`);
      } catch (e: any) {
        // В тексте ошибки сети может оказаться адрес с ключом — печатаем только код
        console.warn('Кафе: бот не отвечает,', e.code ?? e.name);
        if (e.code === 401 || e.code === 404) return; // ключ неверный — повторять бессмысленно
        await pause(30e3);
      }
    }
    let offset = 0;
    for (;;) {
      try {
        const updates = await this.call('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] }, 40e3);
        for (const u of updates) {
          offset = u.update_id + 1;
          if (u.message?.chat?.type !== 'private') continue;
          const t = T[botLang(u.message.from?.language_code)];
          await this.call('sendMessage', { chat_id: u.message.chat.id, text: t.hello, reply_markup: this.button(t.open) }).catch(() => {});
        }
      } catch (e: any) {
        if (e.code === 401) return;
        await pause(5e3);
      }
    }
  }

  /** Чек сразу и «готово» позже. Если человек не писал боту, Telegram откажет — это не ошибка */
  async notify(chat: number, order: Order, lang: Lang, readyIn: number) {
    const t = T[lang];
    const rows = order.lines.map((l) => {
      const more = describe(l, lang);
      return `${l.qty} × ${findItem(l.item)!.name[lang]}${more ? ` (${more})` : ''}`;
    });
    await this.call('sendMessage', { chat_id: chat, text: `${t.taken.replace('{n}', order.number)}\n\n${rows.join('\n')}\n\n${t.sum}: ${euro(order.total, lang)}` }).catch(() => {});
    setTimeout(() => {
      this.call('sendMessage', { chat_id: chat, text: t.ready.replace('{n}', order.number), reply_markup: this.button(t.status) }).catch(() => {});
    }, readyIn).unref();
  }
}
