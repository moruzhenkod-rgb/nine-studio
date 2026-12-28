export type Lang = 'ru' | 'de';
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
export const TEXT = { ru, de };
