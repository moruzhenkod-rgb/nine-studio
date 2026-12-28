// Impressum и Datenschutz. Данные владельца вводятся в админке и лежат в db.json, не в коде.
// Пока они не заполнены, страниц нет. Немецкий текст главный, русский — перевод.
// Меняется то, что сайт хранит, — меняется и текст здесь.
const UPDATED = { de: 'Dezember 2026', ru: 'декабрь 2026' };
const LIMITS = { name: 120, street: 120, city: 120, country: 60, email: 120, phone: 40, vat: 20 };
const REQUIRED = ['name', 'street', 'city', 'country', 'email'];

/** Данные из формы. Все поля пустые — null (страницы снимаются), ошибка — { error: поле } */
function clean(body) {
  const owner = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = typeof body?.[key] === 'string' ? body[key].trim().replace(/\s+/g, ' ') : '';
    if (value.length > max) return { error: key };
    owner[key] = value;
  }
  if (Object.entries(owner).every(([k, v]) => !v || k === 'country')) return { owner: null };
  for (const key of REQUIRED) if (owner[key].length < 2) return { error: key };
  if (!/\d/.test(owner.street)) return { error: 'street' };
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(owner.email)) return { error: 'email' };
  if (owner.phone && !/^\+?[\d\s()/-]{6,}$/.test(owner.phone)) return { error: 'phone' };
  if (owner.vat && !/^[A-Z]{2}[A-Z0-9 ]{6,}$/i.test(owner.vat)) return { error: 'vat' };
  return { owner };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const h = (text) => `<h2>${text}</h2>`;
const p = (...text) => text.map((x) => `<p>${x}</p>`).join('');
const list = (...items) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const address = (o) => `<address>${[o.name, o.street, o.city, o.country].map(esc).join('<br>')}</address>`;
const contact = (o, phone) => `<p>E-Mail: <a href="mailto:${esc(o.email)}">${esc(o.email)}</a>${o.phone ? `<br>${phone}: <a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>` : ''}</p>`;

const imprint = {
  de: (o) => `<h1>Impressum</h1>${p('Angaben gemäß § 5 DDG')}${address(o)}${h('Kontakt')}${contact(o, 'Telefon')}
    ${o.vat ? h('Umsatzsteuer-Identifikationsnummer') + p(esc(o.vat)) : ''}
    ${h('Demo-Projekte')}${p('Die als Demo-Projekt gekennzeichneten Anwendungen zeigen meine Arbeit. Firmen, Preise und Daten darin sind erfunden, Bestellungen und Buchungen haben keine Wirkung. Die Seite GLEIS zeigt echte Daten dieser Website.')}`,
  ru: (o) => `<h1>Impressum</h1>${p('Сведения о владельце сайта по § 5 DDG (закон Германии)')}${address(o)}${h('Контакты')}${contact(o, 'Телефон')}
    ${o.vat ? h('Номер плательщика НДС (USt-IdNr.)') + p(esc(o.vat)) : ''}
    ${h('Демо-проекты')}${p('Приложения с пометкой «Демо-проект» показывают мою работу. Компании, цены и данные в них вымышлены, заказы и записи ни к чему не обязывают. На странице GLEIS данные настоящие, об этом сайте.')}`,
};

const privacy = {
  de: (o) => `<h1>Datenschutz</h1>
    ${p('Kurz gesagt: keine Werbung, keine Tracking-Cookies, keine eingebundenen Dienste Dritter. Schriften, Bilder und Programme kommen von meinem eigenen Server.')}
    ${h('Verantwortlich')}${address(o)}${contact(o, 'Telefon')}
    ${h('Server und Protokolle')}
    ${p('Die Website läuft auf einem Server von IONOS SE, Elgendorfer Str. 57, 56410 Montabaur. Beim Aufruf überträgt Ihr Browser Ihre IP-Adresse, ohne sie kann keine Seite ausgeliefert werden. Die Verbindung ist verschlüsselt.',
      'Im Zugriffsprotokoll des Servers stehen IP-Adresse, Zeitpunkt, aufgerufene Adresse, Antwort des Servers, zuvor besuchte Seite und Browser. Bei Störungen kommt eine Fehlermeldung mit IP-Adresse hinzu. Damit finde ich Fehler und Angriffe. Eine feste Löschfrist gibt es derzeit nicht.',
      'Damit niemand den Server überlastet, zählt er Anfragen je IP-Adresse. Diese Zähler liegen nur im Arbeitsspeicher und werden laufend verworfen.',
      'Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist ein sicherer und stabiler Betrieb.')}
    ${h('Besuchszählung')}
    ${p('Ich zähle Besuche selbst, ohne Cookies und ohne fremde Dienste. Aus IP-Adresse und Browserkennung entsteht mit einem zufälligen Schlüssel eine Tageskennung. Der Schlüssel wird gelöscht, sobald an einem neuen Tag der erste Besuch gezählt wird. Danach lässt sich die Kennung keiner Person mehr zuordnen, und Besuche an verschiedenen Tagen lassen sich nicht verbinden.',
      'Gespeichert werden Zeitpunkt, Tageskennung, Seite, Herkunft (zum Beispiel „Threads“), ob es ein Smartphone war, Betriebssystem (zum Beispiel „iOS“), Name des Browsers und seine Sprache. IP-Adresse, Gerätemodell und vollständige Browserkennung stehen nicht in dieser Zählung. Die Zählung bleibt als Statistik erhalten.',
      'Auf der Startseite speichere ich zur selben Tageskennung außerdem, welche Bereiche und Projekte wie lange zu sehen waren, welche Tasten und Links angeklickt wurden und wann. Bei den Demo-Projekten auf dieser Website speichere ich nur, wie lange sie geöffnet waren. Eingegebene Texte und Mausbewegungen werden nicht aufgezeichnet. Diese Angaben werden nach 90 Tagen gelöscht, sobald an einem neuen Tag der erste Besuch gezählt wird.',
      'Wenn Sie das nicht möchten, schalten Sie im Browser „Do Not Track“ oder „Global Privacy Control“ ein. Dann wird nur der Besuch gezählt.',
      'Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist zu wissen, welche Projekte gefragt sind und wo die Startseite unverständlich ist.')}
    ${h('Bewertungen')}
    ${p('Wenn Sie eine Bewertung schreiben, speichere ich Name, Sterne, Text und Zeitpunkt. Sie können auch einen Spitznamen nehmen. Nach meiner Prüfung sind Name, Sterne, Text und Datum für alle sichtbar.',
      'Ihr Name liegt 30 Tage in einem Cookie (<code>nt_guest</code>), damit Sie ihn nicht erneut eingeben müssen.',
      'Neue Bewertungen erhalte ich als Nachricht in Telegram. Dabei gehen Name, Sterne und Text an Telegram. Telegram verarbeitet Daten auch außerhalb der EU, dort gilt möglicherweise kein gleichwertiger Datenschutz.',
      'Rechtsgrundlage ist Ihre Einwilligung durch das Absenden (Art. 6 Abs. 1 lit. a und Art. 49 Abs. 1 lit. a DSGVO). Sie können sie jederzeit widerrufen: Eine E-Mail genügt, dann lösche ich die Bewertung auf der Website und in den Sicherungskopien. Was bis dahin geschah, bleibt rechtmäßig.')}
    ${h('Telegram-Bot')}
    ${p('Der Bot dieser Website ist nur für mich gedacht. Wer ihm trotzdem schreibt, wird mit Telegram-Nummer, Name, Benutzername und Zeitpunkt gespeichert, damit ich fremde Zugriffe erkenne (Art. 6 Abs. 1 lit. f DSGVO). Auf Anfrage lösche ich den Eintrag.')}
    ${h('Anmeldung zur Verwaltung')}
    ${p('Den Verwaltungsbereich nutze nur ich. Anmeldeversuche speichere ich mit IP-Adresse, Browser, eingegebenem Benutzernamen und Zeitpunkt, um Angriffe zu erkennen (Art. 6 Abs. 1 lit. f DSGVO). Es bleiben höchstens die letzten 200 Einträge. Über Anmeldeversuche kann mich der Bot in Telegram benachrichtigen.')}
    ${h('Demo-Projekte')}
    ${list('<b>ZITAT:</b> Ihre Fragen und eigenen Dokumente verarbeitet mein Server. Dokumente liegen nur im Arbeitsspeicher und verschwinden spätestens 30 Minuten nach der letzten Frage. An KI-Anbieter geht nichts.',
      '<b>PAUZA und KANTE:</b> Bestellungen und Buchungen gehören zu einer zufälligen Nummer und liegen nur im Arbeitsspeicher.',
      '<b>Alle anderen:</b> Sie arbeiten mit erfundenen Daten oder rechnen direkt in Ihrem Browser.')}
    ${p('Bitte geben Sie in den Demos keine vertraulichen Daten ein. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Mein berechtigtes Interesse ist, meine Arbeit zum Ausprobieren zu zeigen.')}
    ${h('Speicher in Ihrem Browser')}
    ${p('Die Website merkt sich dort nur, was für die gewünschte Funktion nötig ist: die gewählte Sprache, den Warenkorb und die zufällige Nummer der Demos und das Cookie für Bewertungen. Dafür ist nach § 25 Abs. 2 Nr. 2 TDDDG keine Einwilligung nötig. Sie können alles in den Einstellungen Ihres Browsers löschen.')}
    ${h('Links')}
    ${p('Links führen auch zu anderen Websites, zum Beispiel GitHub oder Telegram. Daten gehen erst dorthin, wenn Sie den Link öffnen.')}
    ${h('Ihre Rechte')}
    ${p('Sie können Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit verlangen (Art. 15 bis 18 und 20 DSGVO).',
      '<strong>Sie können der Verarbeitung aus berechtigtem Interesse jederzeit widersprechen, aus Gründen, die sich aus Ihrer besonderen Situation ergeben (Art. 21 DSGVO).</strong>',
      'Eine E-Mail an mich genügt. Sie können sich außerdem bei einer Datenschutzbehörde beschweren, zum Beispiel an Ihrem Wohnort (Art. 77 DSGVO).',
      'Sie müssen keine Daten angeben. Ohne Namen und Text ist nur keine Bewertung möglich. Automatisierte Entscheidungen über Personen gibt es hier nicht.')}
    <p class="legal__date">Stand: ${UPDATED.de}</p>`,
  ru: (o) => `<h1>Защита данных</h1>
    ${p('Коротко: здесь нет рекламы, cookie для слежки и встроенных чужих сервисов. Шрифты, картинки и программы загружаются с моего сервера.', 'Это перевод. Главной считается немецкая версия.')}
    ${h('Кто отвечает за данные')}${address(o)}${contact(o, 'Телефон')}
    ${h('Сервер и журналы')}
    ${p('Сайт работает на сервере IONOS SE, Elgendorfer Str. 57, 56410 Montabaur. При открытии страницы браузер передаёт ваш IP-адрес, без него страницу не отправить. Соединение зашифровано.',
      'В журнал сервера попадают IP-адрес, время, открытый адрес, ответ сервера, предыдущая страница и браузер. При сбоях добавляется сообщение об ошибке с IP-адресом. Так я нахожу ошибки и атаки. Точного срока удаления сейчас нет.',
      'Чтобы никто не перегрузил сервер, он считает запросы с каждого IP-адреса. Эти счётчики есть только в оперативной памяти и постоянно сбрасываются.',
      'Правовое основание: ст. 6 п. 1 (f) GDPR. Мой законный интерес: безопасная и стабильная работа сайта.')}
    ${h('Подсчёт посещений')}
    ${p('Посещения я считаю сам, без cookie и чужих сервисов. Из IP-адреса и данных браузера с помощью случайного ключа получается метка на один день. Ключ удаляется, когда в новый день засчитан первый визит. После этого по метке нельзя узнать человека или связать его визиты за разные дни.',
      'Сохраняются время, метка, страница, источник (например, Threads), был ли это телефон, система (например, iOS), название браузера и его язык. IP-адреса, модели устройства и полных данных браузера в этом счёте нет. Счёт остаётся как статистика.',
      'На главной странице с той же меткой сохраняется ещё, какие блоки и проекты и как долго были на экране, какие кнопки и ссылки нажимали и когда. У демо-проектов на этом сайте сохраняется только, сколько они были открыты. Введённый текст и движения мыши не записываются. Эти сведения удаляются через 90 дней, когда в новый день засчитан первый визит.',
      'Если вы этого не хотите, включите в браузере «Do Not Track» или «Global Privacy Control». Тогда считается только само посещение.',
      'Правовое основание: ст. 6 п. 1 (f) GDPR. Мой законный интерес: знать, какие проекты интересны и что на главной непонятно.')}
    ${h('Отзывы')}
    ${p('Если вы пишете отзыв, я сохраняю имя, оценку, текст и время. Можно указать псевдоним. После моей проверки имя, оценку, текст и дату видят все.',
      'Имя хранится 30 дней в cookie (<code>nt_guest</code>), чтобы не вводить его снова.',
      'О новом отзыве мне приходит сообщение в Telegram. При этом имя, оценка и текст передаются Telegram. Он обрабатывает данные и за пределами ЕС, где защита данных может быть слабее.',
      'Правовое основание: ваше согласие при отправке (ст. 6 п. 1 (a) и ст. 49 п. 1 (a) GDPR). Его можно отозвать в любой момент: напишите мне, и я удалю отзыв с сайта и из резервных копий. То, что было сделано до отзыва согласия, остаётся законным.')}
    ${h('Telegram-бот')}
    ${p('Бот этого сайта предназначен только для меня. Если ему напишет кто-то другой, сохранятся номер в Telegram, имя, имя пользователя и время, чтобы я видел чужие обращения (ст. 6 п. 1 (f) GDPR). По просьбе я удалю запись.')}
    ${h('Вход в управление сайтом')}
    ${p('Панелью управления пользуюсь только я. Попытки входа сохраняются с IP-адресом, браузером, введённым логином и временем, чтобы замечать атаки (ст. 6 п. 1 (f) GDPR). Хранится не больше 200 последних записей. О попытках входа бот может сообщить мне в Telegram.')}
    ${h('Демо-проекты')}
    ${list('<b>ZITAT:</b> ваши вопросы и документы обрабатывает мой сервер. Документы есть только в оперативной памяти и исчезают не позже чем через 30 минут после последнего вопроса. Компаниям, которые делают ИИ, ничего не передаётся.',
      '<b>PAUZA и KANTE:</b> заказы и записи привязаны к случайному номеру и хранятся только в оперативной памяти.',
      '<b>Остальные:</b> работают с вымышленными данными или считают прямо в вашем браузере.')}
    ${p('Пожалуйста, не вводите в демо секретные данные. Правовое основание: ст. 6 п. 1 (f) GDPR. Мой законный интерес: дать попробовать мои работы.')}
    ${h('Что хранится в вашем браузере')}
    ${p('Только то, что нужно для работы: выбранный язык, корзина и случайный номер в демо и cookie для отзывов. Согласие на это не требуется (§ 25 абз. 2 № 2 TDDDG). Всё можно удалить в настройках браузера.')}
    ${h('Ссылки')}
    ${p('Некоторые ссылки ведут на другие сайты, например GitHub или Telegram. Данные попадут туда, только если вы откроете ссылку.')}
    ${h('Ваши права')}
    ${p('Вы можете запросить свои данные, исправить их, удалить, ограничить их обработку или получить в удобном для переноса виде (ст. 15–18 и 20 GDPR).',
      '<strong>Вы можете в любой момент возразить против обработки на основании законного интереса по причинам, связанным с вашей ситуацией (ст. 21 GDPR).</strong>',
      'Достаточно написать мне. Также можно пожаловаться в орган по защите данных, например по месту жительства (ст. 77 GDPR).',
      'Указывать данные не обязательно. Без имени и текста нельзя только оставить отзыв. Автоматических решений о людях здесь нет.')}
    <p class="legal__date">Версия: ${UPDATED.ru}</p>`,
};

const PAGES = { impressum: imprint, datenschutz: privacy };

/** Готовая страница на двух языках. Нужный показывает CSS по языку документа, без JS виден немецкий */
function render(name, owner) {
  const text = PAGES[name];
  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Nine Studio</title>
  <link rel="stylesheet" href="/css/style.css">
  <script src="/js/i18n.js" defer></script>
</head>
<body class="legal-page" data-title-key="legal.${name}.title">
  <header class="legal-head"><div class="container legal-head__inner">
    <a href="/" class="logo"><span class="logo__text">Nine <b>Studio</b></span></a>
    <div class="lang" role="group" data-i18n-aria="lang.switch"><button type="button" class="lang__btn" data-lang="ru">RU</button><button type="button" class="lang__btn" data-lang="de">DE</button></div>
  </div></header>
  <main class="container legal">
    <article lang="de">${text.de(owner)}</article>
    <article lang="ru">${text.ru(owner)}</article>
  </main>
  <footer class="footer"><div class="container footer__inner">
    <a href="/" data-i18n="legal.home">Startseite</a>
    <nav class="footer__legal"><a href="/impressum">Impressum</a><a href="/datenschutz" data-i18n="footer.privacy">Datenschutz</a></nav>
  </div></footer>
</body>
</html>
`;
}

module.exports = { clean, render, PAGES: Object.keys(PAGES) };
