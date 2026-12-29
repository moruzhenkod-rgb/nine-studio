// Контрольные вопросы: написаны после настройки поиска, пороги по ним не подбирались
export const NEW: Record<'ru' | 'de' | 'en', [string, string | null][]> = {
  ru: [
    ['Мне дадут день на переезд?', 'один оплачиваемый день'], ['Когда начальник ответит на мою заявку?', 'пяти рабочих дней'], ['В какие дни все должны быть в офисе?', 'По понедельникам'], ['Сколько дней можно сидеть с больным ребёнком?', 'до 15 дней'],
    ['Какой объём у бака?', '1,2 литра'], ['Какое молоко лучше для капучино?', 'холодное молоко'], ['Машина перегрелась, сколько ждать?', 'на 15 минут'], ['Нужен ли чек для ремонта?', 'Сохраните чек'], ['Сколько длится чистка от накипи?', '25 минут'],
    ['Есть ли шлем?', 'шлем'], ['Начался ливень, что с бронью?', 'дождь или гроза'], ['Надо ли мыть велосипед?', 'Мыть велосипед'], ['Можно ли заплатить картой?', 'картой или наличными'], ['Можно ли кататься в лесу?', 'По лесным тропам'],
    ['Сколько весит кофемашина?', null], ['Можно ли курить в офисе?', null], ['Где находится пункт проката?', null], ['Когда день зарплаты?', null], ['Сколько будет 2+2?', null], ['Как поменять пароль?', null],
  ],
  de: [
    ['Bekomme ich einen Tag für den Umzug frei?', 'einen bezahlten Tag'], ['Wann antwortet der Chef auf meinen Antrag?', 'fünf Arbeitstagen'], ['An welchem Tag müssen alle ins Büro?', 'Montags'], ['Wie viele Tage gibt es für ein krankes Kind?', '15 Tage'],
    ['Wie groß ist der Tank?', '1,2 Liter'], ['Welche Milch eignet sich für Cappuccino?', 'kalte Milch'], ['Die Maschine ist zu heiß, wie lange warten?', '15 Minuten'], ['Brauche ich den Kassenbon für die Reparatur?', 'Kassenbon'], ['Wie lange dauert das Entkalken?', '25 Minuten'],
    ['Gibt es einen Helm?', 'Helm'], ['Es regnet stark, was ist mit meiner Buchung?', 'starkem Regen'], ['Muss ich das Rad putzen?', 'Putzen müssen Sie'], ['Kann ich mit Karte zahlen?', 'Karte oder bar'], ['Darf ich im Wald fahren?', 'Auf Waldwegen'],
    ['Wie schwer ist die Kaffeemaschine?', null], ['Darf ich im Büro rauchen?', null], ['Wo ist die Verleihstation?', null], ['Wann kommt das Gehalt?', null], ['Was ist 2+2?', null], ['Wie ändere ich mein Passwort?', null],
  ],
  en: [
    ['Do I get a day off for moving?', 'one paid day'], ['When will my boss answer my request?', 'five working days'], ['On which day does everyone have to be in the office?', 'On Mondays'], ['How many days can I stay with a sick child?', '15 days'],
    ['How big is the tank?', '1.2 litres'], ['Which milk is best for a cappuccino?', 'cold milk'], ['The machine is too hot, how long should I wait?', '15 minutes'], ['Do I need the receipt for a repair?', 'Keep the receipt'], ['How long does descaling take?', '25 minutes'],
    ['Do you have helmets?', 'helmet'], ['It is pouring, what about my booking?', 'heavy rain'], ['Do I have to wash the bike?', 'clean the bike'], ['Can I pay by card?', 'by card or in cash'], ['Can I ride in the forest?', 'forest trails'],
    ['How heavy is the coffee machine?', null], ['Can I smoke in the office?', null], ['Where is the rental station?', null], ['When is payday?', null], ['What is 2+2?', null], ['How do I change my password?', null],
  ],
};
