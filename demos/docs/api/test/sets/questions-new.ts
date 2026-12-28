// Контрольные вопросы: написаны после настройки поиска, пороги по ним не подбирались
export const NEW: Record<'ru' | 'de', [string, string | null][]> = {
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
};
