// Вопросы, по которым настроен и проверяется поиск. Справа — слова из предложения с ответом.
export const ANSWERED: Record<'ru' | 'de' | 'en', [string, string][]> = {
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
  en: [
    ['How much holiday do I get?', '28 working days'], ['I am new, when can I take all my holiday?', 'after six months'], ['How early do I have to request holiday?', 'three weeks'],
    ['What happens to holiday I did not use?', '31 March'], ['By when do I have to call in sick?', 'by 9 am'], ['When do I need a doctor\'s note?', 'more than three days'],
    ['Who pays if I am ill for two months?', 'health insurance fund'], ['I was ill on holiday, are the days lost?', 'do not count as holiday'], ['My daughter is ill, what now?', 'stay at home with them'],
    ['Can I work remotely?', 'two days per week'], ['Can I work from Spain?', 'from abroad'], ['Do I get time off for my wedding?', 'two paid days'],
    ['My coffee is bitter, what should I do?', 'coarser grind'], ['The coffee tastes watery', 'finer grind'], ['Can I use vinegar for descaling?', 'Vinegar damages'], ['Why is the red light blinking?', 'water tank is empty'],
    ['How often do I have to descale?', 'every three months'], ['Can I put the filter holder in the dishwasher?', 'dishwasher'], ['How much coffee per cup?', '8 grams'], ['How long is the warranty?', 'two years'],
    ['How much is an e-bike per day?', '32 euros'], ['How much is the deposit?', '50 euros'], ['How old do I have to be?', 'over 18'], ['Can I cancel my booking for free?', 'up to 24 hours'],
    ['What does it cost if I return the bike late?', '5 euros'], ['My bike was stolen', 'to the police'], ['Can I ride to Austria?', 'Trips abroad'], ['How far does the battery take me?', '80 kilometres'], ['I have a puncture', 'flat tyre'],
  ],
};
// Ответов на эти вопросы в документах нет: чат должен честно это сказать
export const MISSING: Record<'ru' | 'de' | 'en', string[]> = {
  ru: ['Какая погода завтра?', 'Кто президент Франции?', 'Сколько стоит кофемашина?', 'Какая зарплата у бухгалтера?', 'Есть ли скидка студентам?', 'Как приготовить борщ?', 'Можно ли взять с собой собаку?', 'Какого цвета кофемашина?', 'Как зовут директора?', 'Есть ли столовая в офисе?', 'Привет, как дела?', 'Когда выплачивают премию?'],
  de: ['Wie wird das Wetter morgen?', 'Wer ist Präsident von Frankreich?', 'Was kostet die Kaffeemaschine?', 'Wie viel verdient die Buchhaltung?', 'Gibt es Rabatt für Studierende?', 'Wie koche ich Gulasch?', 'Darf ich meinen Hund mitbringen?', 'Welche Farbe hat die Maschine?', 'Wie heißt der Chef?', 'Gibt es eine Kantine?', 'Hallo, wie geht es dir?', 'Wann wird das Weihnachtsgeld gezahlt?'],
  en: ['What will the weather be like tomorrow?', 'Who is the president of France?', 'How much does the coffee machine cost?', 'How much does an accountant earn?', 'Is there a student discount?', 'How do I cook a stew?', 'Can I bring my dog?', 'What colour is the machine?', 'What is the name of the director?', 'Is there a canteen?', 'Hello, how are you?', 'When is the Christmas bonus paid?'],
};
