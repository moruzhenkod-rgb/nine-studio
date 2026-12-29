export const LANGS = ['ru', 'de', 'en'] as const;
export type Lang = (typeof LANGS)[number];
const ru = {
  page: 'ZITAT — чат по документам', demo: 'Демо-проект Nine Studio', lang: 'Язык', chat: 'Чат', docs: 'Документ', view: 'Что показать',
  title: 'Спросите документ', intro: 'Ответ будет цитатой из текста, а место в документе подсветится. Если ответа в документе нет, чат так и скажет.',
  try: 'Например', ask: ['Сколько у меня отпуска?', 'Кофе горчит, что делать?', 'Можно отменить бронь бесплатно?', 'Можно ли взять с собой собаку?'],
  field: 'Ваш вопрос', send: 'Спросить', thinking: 'Читаю документ…', first: 'Первый ответ занимает пару секунд: модель загружается.',
  maybe: 'Точного ответа не нашлось. Возможно, поможет это:', none: 'В документе нет ответа на этот вопрос.', noneAll: 'В этих документах нет ответа на этот вопрос.', open: 'Показать в документе', time: '{n} с',
  files: 'Документы', invented: 'Компания и документы вымышлены.', own: 'Свой документ', ownDrop: 'Уберите документ', ownText: 'PDF, TXT или MD, до 40 000 знаков. Файл остаётся у вас, на сервер уходит только текст. Он лежит в памяти и стирается через полчаса.',
  pick: 'Выбрать файл', paste: 'или вставьте текст', pasteTitle: 'Мой текст', add: 'Добавить', reading: 'Разбираю текст…', added: 'Готово. Теперь вопросы идут по документу «{t}».', back: 'Вопросы снова по трём документам.', remove: 'Удалить', close: 'Закрыть',
  err: { LIMIT: 'Слишком много вопросов подряд. Подождите минуту.', BUSY: 'Сейчас много вопросов. Попробуйте через несколько секунд.', LONG: 'Текст слишком длинный: не больше 40 000 знаков.', EMPTY: 'В файле не нашлось текста. Возможно, это скан.', GONE: 'Ваш документ уже стёрт. Добавьте его ещё раз.', FILE: 'Этот файл не получилось прочитать.', FAIL: 'Не получилось. Попробуйте ещё раз.' } as Record<string, string>,
  how: 'Как это работает', howText: 'Две открытые модели стоят на этом сервере. Первая находит разделы, близкие по смыслу, вторая решает, есть ли в них ответ. Текст ответа не сочиняется: это всегда строки из документа. Вопросы не сохраняются.',
};
const de: typeof ru = {
  page: 'ZITAT — Chat mit Dokumenten', demo: 'Demo-Projekt von Nine Studio', lang: 'Sprache', chat: 'Chat', docs: 'Dokument', view: 'Ansicht',
  title: 'Fragen Sie das Dokument', intro: 'Die Antwort ist ein Zitat aus dem Text, und die Stelle im Dokument wird markiert. Steht die Antwort nicht im Dokument, sagt der Chat das auch.',
  try: 'Zum Beispiel', ask: ['Wie viel Urlaub habe ich?', 'Mein Kaffee ist bitter, was tun?', 'Kann ich kostenlos stornieren?', 'Darf ich meinen Hund mitbringen?'],
  field: 'Ihre Frage', send: 'Fragen', thinking: 'Ich lese im Dokument…', first: 'Die erste Antwort dauert ein paar Sekunden, weil das Modell lädt.',
  maybe: 'Eine genaue Antwort fehlt. Vielleicht hilft das:', none: 'Das Dokument enthält keine Antwort auf diese Frage.', noneAll: 'Diese Dokumente enthalten keine Antwort auf diese Frage.', open: 'Im Dokument zeigen', time: '{n} s',
  files: 'Dokumente', invented: 'Firma und Dokumente sind erfunden.', own: 'Eigenes Dokument', ownDrop: 'Dokument entfernen', ownText: 'PDF, TXT oder MD, bis 40.000 Zeichen. Die Datei bleibt bei Ihnen, nur der Text geht an den Server. Er liegt im Arbeitsspeicher und wird nach einer halben Stunde gelöscht.',
  pick: 'Datei auswählen', paste: 'oder Text einfügen', pasteTitle: 'Mein Text', add: 'Hinzufügen', reading: 'Text wird gelesen…', added: 'Fertig. Ihre Fragen gehen jetzt an das Dokument „{t}“.', back: 'Ihre Fragen gehen wieder an die drei Dokumente.', remove: 'Löschen', close: 'Schließen',
  err: { LIMIT: 'Zu viele Fragen hintereinander. Bitte eine Minute warten.', BUSY: 'Gerade kommen viele Fragen. Bitte in ein paar Sekunden erneut versuchen.', LONG: 'Der Text ist zu lang: höchstens 40.000 Zeichen.', EMPTY: 'In der Datei wurde kein Text gefunden. Vielleicht ist es ein Scan.', GONE: 'Ihr Dokument wurde schon gelöscht. Bitte fügen Sie es erneut hinzu.', FILE: 'Diese Datei konnte nicht gelesen werden.', FAIL: 'Das hat nicht geklappt. Bitte erneut versuchen.' },
  how: 'So funktioniert es', howText: 'Zwei offene Modelle laufen auf diesem Server. Das erste findet inhaltlich passende Abschnitte, das zweite entscheidet, ob dort die Antwort steht. Die Antwort wird nicht erfunden: Es sind immer Zeilen aus dem Dokument. Fragen werden nicht gespeichert.',
};
const en: typeof ru = {
  page: 'ZITAT — chat with documents', demo: 'Demo project by Nine Studio', lang: 'Language', chat: 'Chat', docs: 'Document', view: 'View',
  title: 'Ask the document', intro: 'The answer is a quote from the text, and its place in the document is highlighted. If the document has no answer, the chat says so.',
  try: 'For example', ask: ['How much holiday do I get?', 'My coffee is bitter, what should I do?', 'Can I cancel my booking for free?', 'Can I bring my dog?'],
  field: 'Your question', send: 'Ask', thinking: 'Reading the document…', first: 'The first answer takes a few seconds because the model is loading.',
  maybe: 'There is no exact answer. This might help:', none: 'The document does not answer this question.', noneAll: 'These documents do not answer this question.', open: 'Show in document', time: '{n} s',
  files: 'Documents', invented: 'The company and the documents are invented.', own: 'Your own document', ownDrop: 'Remove document', ownText: 'PDF, TXT or MD, up to 40,000 characters. The file stays with you, only the text is sent to the server. It is kept in memory and deleted after half an hour.',
  pick: 'Choose a file', paste: 'or paste text', pasteTitle: 'My text', add: 'Add', reading: 'Reading the text…', added: 'Done. Your questions now go to the document “{t}”.', back: 'Your questions go to the three documents again.', remove: 'Delete', close: 'Close',
  err: { LIMIT: 'Too many questions in a row. Please wait a minute.', BUSY: 'There are many questions right now. Please try again in a few seconds.', LONG: 'The text is too long: 40,000 characters at most.', EMPTY: 'No text was found in the file. It may be a scan.', GONE: 'Your document has already been deleted. Please add it again.', FILE: 'This file could not be read.', FAIL: 'That did not work. Please try again.' },
  how: 'How it works', howText: 'Two open models run on this server. The first finds sections with a matching meaning, the second decides whether they contain the answer. Answers are never made up: they are always lines from the document. Questions are not stored.',
};
export const TEXT = { ru, de, en };
/** Выбранный раньше язык, потом первый подходящий язык браузера, иначе английский. Правило общее с сайтом (public/js/i18n.js) */
export function firstLang(saved: string | null): Lang {
  for (const name of [saved, ...(navigator.languages ?? [navigator.language])]) {
    const l = name?.slice(0, 2).toLowerCase() ?? '';
    const known = LANGS.find((x) => x === l);
    if (known) return known;
    if (['uk', 'be', 'kk'].includes(l)) return 'ru';
  }
  return 'en';
}
