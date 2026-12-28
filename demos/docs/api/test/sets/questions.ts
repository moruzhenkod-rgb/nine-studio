// Вопросы, по которым настроен и проверяется поиск. Справа — слова из предложения с ответом.
export const ANSWERED: Record<'ru' | 'de', [string, string][]> = {
  ru: [
    ['Сколько у меня отпуска?', '28 рабочих дней'], ['Когда можно взять весь отпуск, если я только устроился?', 'после шести месяцев'], ['За сколько времени подавать заявление на отпуск?', 'за три недели'],
    ['Что будет с отпуском, который я не отгулял?', '31 марта'], ['Во сколько предупредить начальника, что я болею?', 'до 9 часов'], ['Когда нужна справка от врача?', 'дольше трёх дней'],
    ['Кто платит, если я болею два месяца?', 'больничная касса'], ['Я заболел в отпуске, дни пропадут?', 'не считаются отпуском'], ['У меня заболел сын, что делать?', 'остаться с ним дома'],
    ['Можно ли работать удалённо?', 'до двух дней в неделю'], ['Можно поработать из Испании?', 'из другой страны'], ['Дают ли выходной на свадьбу?', 'два оплачиваемых'],
    ['Кофе горчит, что делать?', 'помол крупнее'], ['Кофе получается водянистый', 'помол мельче'], ['Можно чистить уксусом?', 'Уксус повреждает'], ['Почему мигает красная лампочка?', 'закончилась вода'],
    ['Как часто убирать накипь?', 'каждые три месяца'], ['Можно мыть детали в посудомойке?', 'посудомоечную машину'], ['Сколько кофе класть на чашку?', '8 граммов'], ['Какая гарантия?', 'два года'],
    ['Сколько стоит электровелосипед на день?', '32 евро'], ['Какой залог?', '50 евро'], ['Со скольки лет можно взять велосипед?', 'старше 18'], ['Можно отменить бронь бесплатно?', 'за 24 часа'],
    ['Что если я опоздаю с возвратом?', '5 евро'], ['Велосипед украли, что делать?', 'в полицию'], ['Можно поехать в другую страну на велосипеде?', 'за границу нельзя'], ['На сколько хватает батареи?', '80 километров'], ['Я проколол шину', 'спустило колесо'],
  ],
  de: [
    ['Wie viel Urlaub habe ich?', '28 Arbeitstage'], ['Ich bin neu, wann darf ich den ganzen Urlaub nehmen?', 'nach sechs Monaten'], ['Wie früh muss ich Urlaub beantragen?', 'drei Wochen'],
    ['Was passiert mit Resturlaub?', '31. März'], ['Bis wann muss ich mich krankmelden?', 'bis 9 Uhr'], ['Ab wann brauche ich ein Attest?', 'länger als drei Tage'],
    ['Wer zahlt, wenn ich zwei Monate krank bin?', 'zahlt die Krankenkasse'], ['Ich war im Urlaub krank, sind die Tage weg?', 'nicht als Urlaub'], ['Meine Tochter ist krank, was nun?', 'zu Hause bleiben'],
    ['Darf ich im Homeoffice arbeiten?', 'zwei Tage pro Woche'], ['Kann ich aus Spanien arbeiten?', 'Aus dem Ausland'], ['Bekomme ich frei für meine Hochzeit?', 'zwei bezahlte'],
    ['Mein Kaffee ist bitter, was tun?', 'mahlen Sie gröber'], ['Der Kaffee schmeckt wässrig', 'mahlen Sie feiner'], ['Darf ich Essig zum Entkalken nehmen?', 'Essig beschädigt'], ['Warum blinkt die rote Lampe?', 'Wassertank ist leer'],
    ['Wie oft muss ich entkalken?', 'alle drei Monate'], ['Kann der Siebträger in die Spülmaschine?', 'Spülmaschine'], ['Wie viel Kaffee pro Tasse?', '8 Gramm'], ['Wie lange habe ich Garantie?', 'zwei Jahre'],
    ['Was kostet ein E-Bike am Tag?', '32 Euro'], ['Wie hoch ist die Kaution?', '50 Euro'], ['Wie alt muss ich sein?', 'über 18'], ['Kann ich kostenlos stornieren?', 'Bis 24 Stunden'],
    ['Was kostet es, wenn ich zu spät zurückkomme?', '5 Euro'], ['Mein Rad wurde gestohlen', 'zur Polizei'], ['Darf ich damit nach Österreich fahren?', 'ins Ausland'], ['Wie weit komme ich mit dem Akku?', '80 Kilometer'], ['Ich habe einen Platten', 'platten Reifen'],
  ],
};
// Ответов на эти вопросы в документах нет: чат должен честно это сказать
export const MISSING: Record<'ru' | 'de', string[]> = {
  ru: ['Какая погода завтра?', 'Кто президент Франции?', 'Сколько стоит кофемашина?', 'Какая зарплата у бухгалтера?', 'Есть ли скидка студентам?', 'Как приготовить борщ?', 'Можно ли взять с собой собаку?', 'Какого цвета кофемашина?', 'Как зовут директора?', 'Есть ли столовая в офисе?', 'Привет, как дела?', 'Когда выплачивают премию?'],
  de: ['Wie wird das Wetter morgen?', 'Wer ist Präsident von Frankreich?', 'Was kostet die Kaffeemaschine?', 'Wie viel verdient die Buchhaltung?', 'Gibt es Rabatt für Studierende?', 'Wie koche ich Gulasch?', 'Darf ich meinen Hund mitbringen?', 'Welche Farbe hat die Maschine?', 'Wie heißt der Chef?', 'Gibt es eine Kantine?', 'Hallo, wie geht es dir?', 'Wann wird das Weihnachtsgeld gezahlt?'],
};
