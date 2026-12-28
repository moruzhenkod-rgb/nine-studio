export type Lang = 'ru' | 'de';
const ru = {
  demo: 'Демо-проект Nine Studio', guest: 'Гость', admin: 'Администратор', lang: 'Язык',
  title: 'Запись на стрижку', service: 'Услуга', master: 'Мастер', any: 'Любой', day: 'День', time: 'Время', min: 'мин', dayOff: 'выходной',
  taken: 'занято', noSlots: 'В этот день свободного времени нет. Выберите другой день или мастера.', closed: 'По воскресеньям мы закрыты.',
  name: 'Ваше имя', namePh: 'Как к вам обращаться', nameErr: 'Напишите имя, чтобы мастер знал, кого ждать.', pick: 'Выберите время', book: 'Записаться на {t}', booking: 'Записываем…',
  done: 'Вы записаны', moved: 'Администратор перенёс вашу запись', gone: 'Запись отменена', again: 'Записаться ещё раз', cancel: 'Отменить запись', change: 'Время изменилось',
  board: 'Календарь администратора', hint: 'Запишитесь слева, и запись сразу появится здесь. Перетащите её на другое время, и гость увидит перенос.',
  hintMobile: 'Задержите палец на записи и перетащите её на другое время.', online: 'На связи', offline: 'Восстанавливаем связь…', prev: 'Предыдущий день', next: 'Следующий день', lunch: 'обед',
  phone: 'Запишитесь с телефона', phoneNote: 'Наведите камеру: запись появится на этом экране.', close: 'Закрыть', keys: 'Стрелки на клавиатуре тоже переносят запись.',
  newOne: 'Новая запись: {n}, {t}', movedOne: '{n} теперь в {t}', cancelledOne: '{n}: запись отменена', note: 'Это демо: салона не существует, записи видите только вы.', with: 'мастер {m}', yours: 'запись гостя демо',
  err: { TAKEN: 'Это время уже занято.', CLOSED: 'У мастера выходной.', SKILL: 'Этот мастер не делает такую услугу.', PAST: 'Это время уже прошло.', LIMIT: 'Слишком много записей для демо. Обновите страницу завтра.', OFFLINE: 'Нет связи с сервером. Попробуйте ещё раз.', SLOW: 'Слишком быстро. Подождите минуту.', GONE: 'Эта запись уже отменена.' } as Record<string, string>, errOther: 'Не получилось. Попробуйте ещё раз.',
  load: 'Не удалось загрузить расписание.', retry: 'Повторить',
};
const de: typeof ru = {
  demo: 'Demo-Projekt von Nine Studio', guest: 'Gast', admin: 'Verwaltung', lang: 'Sprache',
  title: 'Termin buchen', service: 'Leistung', master: 'Barber', any: 'Egal', day: 'Tag', time: 'Uhrzeit', min: 'Min.', dayOff: 'frei',
  taken: 'belegt', noSlots: 'An diesem Tag ist nichts mehr frei. Wählen Sie einen anderen Tag oder Barber.', closed: 'Sonntags haben wir geschlossen.',
  name: 'Ihr Name', namePh: 'Wie dürfen wir Sie nennen?', nameErr: 'Bitte geben Sie Ihren Namen an, damit der Barber weiß, wer kommt.', pick: 'Uhrzeit wählen', book: 'Termin um {t} buchen', booking: 'Wird gebucht…',
  done: 'Ihr Termin steht', moved: 'Ihr Termin wurde verschoben', gone: 'Termin abgesagt', again: 'Neuen Termin buchen', cancel: 'Termin absagen', change: 'Neue Uhrzeit',
  board: 'Kalender der Verwaltung', hint: 'Buchen Sie links einen Termin, er erscheint sofort hier. Ziehen Sie ihn auf eine andere Zeit, und der Gast sieht die Änderung.',
  hintMobile: 'Termin gedrückt halten und auf eine andere Zeit ziehen.', online: 'Verbunden', offline: 'Verbindung wird wiederhergestellt…', prev: 'Vorheriger Tag', next: 'Nächster Tag', lunch: 'Pause',
  phone: 'Mit dem Handy buchen', phoneNote: 'Kamera auf den Code richten: Der Termin erscheint auf diesem Bildschirm.', close: 'Schließen', keys: 'Mit den Pfeiltasten lässt sich der Termin auch verschieben.',
  newOne: 'Neuer Termin: {n}, {t}', movedOne: '{n} jetzt um {t}', cancelledOne: '{n}: Termin abgesagt', note: 'Dies ist eine Demo: Den Salon gibt es nicht, Ihre Termine sehen nur Sie.', with: 'bei {m}', yours: 'Termin des Demo-Gasts',
  err: { TAKEN: 'Diese Zeit ist schon belegt.', CLOSED: 'Dieser Barber hat frei.', SKILL: 'Dieser Barber bietet die Leistung nicht an.', PAST: 'Diese Zeit ist schon vorbei.', LIMIT: 'Zu viele Termine für die Demo. Bitte morgen neu laden.', OFFLINE: 'Keine Verbindung zum Server. Bitte erneut versuchen.', SLOW: 'Zu schnell. Bitte eine Minute warten.', GONE: 'Dieser Termin wurde bereits abgesagt.' }, errOther: 'Das hat nicht geklappt. Bitte erneut versuchen.',
  load: 'Der Kalender konnte nicht geladen werden.', retry: 'Erneut versuchen',
};
export const TEXT = { ru, de };
export type T = typeof ru;
export const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w)\}/g, (_, k: string) => v[k] ?? '');
export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const noon = (d: string) => new Date(`${d}T12:00:00Z`);
export const fmt = (d: string, l: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(l, { ...o, timeZone: 'UTC' }).format(noon(d));
export const weekday = (d: string) => noon(d).getUTCDay();

const STORE = 'ninetasks.lang';
export function firstLang(): Lang { let s = null; try { s = localStorage.getItem(STORE); } catch { /* приватный режим */ } return (s ?? navigator.language.slice(0, 2)) === 'de' ? 'de' : 'ru'; }
export function saveLang(l: Lang) { try { localStorage.setItem(STORE, l); } catch { /* приватный режим */ } }
