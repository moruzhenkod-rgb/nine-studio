"""Вымышленная сеть веломагазинов: магазины, категории, товары и события."""
from datetime import date

STORES = {
    "berlin": {"ru": "Берлин", "de": "Berlin", "en": "Berlin", "size": 1.30},
    "hamburg": {"ru": "Гамбург", "de": "Hamburg", "en": "Hamburg", "size": 1.00},
    "munich": {"ru": "Мюнхен", "de": "München", "en": "Munich", "size": 1.10},
    "cologne": {"ru": "Кёльн", "de": "Köln", "en": "Cologne", "size": 0.85},
    "leipzig": {"ru": "Лейпциг", "de": "Leipzig", "en": "Leipzig", "size": 0.70},
    "online": {"ru": "Интернет-магазин", "de": "Online-Shop", "en": "Online shop", "size": 1.25},
}
CATEGORIES = {
    "ebike": {"ru": "Электровелосипеды", "de": "E-Bikes", "en": "E-bikes"},
    "bike": {"ru": "Велосипеды", "de": "Fahrräder", "en": "Bicycles"},
    "parts": {"ru": "Запчасти", "de": "Ersatzteile", "en": "Parts"},
    "wear": {"ru": "Одежда и шлемы", "de": "Kleidung und Helme", "en": "Clothing and helmets"},
    "service": {"ru": "Ремонт", "de": "Werkstatt", "en": "Repairs"},
}
# артикул: категория, название, цена и себестоимость в центах, популярность внутри категории, название по-английски
PRODUCTS = {
    "e-city": ("ebike", "Городской E-City 5", "E-City 5", 249900, 182000, 5, "E-City 5 city e-bike"),
    "e-tour": ("ebike", "Туристический E-Tour 7", "E-Tour 7", 319900, 236000, 4, "E-Tour 7 touring e-bike"),
    "e-cargo": ("ebike", "Грузовой E-Cargo", "E-Cargo", 459900, 349000, 1, "E-Cargo bike"),
    "e-fold": ("ebike", "Складной E-Fold", "E-Fold", 189900, 141000, 2, "E-Fold folding e-bike"),
    "b-city": ("bike", "Городской Tram 3", "Citybike Tram 3", 64900, 42000, 5, "Tram 3 city bike"),
    "b-gravel": ("bike", "Гравийный Schotter", "Gravelbike Schotter", 149900, 101000, 3, "Schotter gravel bike"),
    "b-road": ("bike", "Шоссейный Pfeil", "Rennrad Pfeil", 189900, 131000, 1, "Pfeil road bike"),
    "b-mtb": ("bike", "Горный Kamm 29", "Mountainbike Kamm 29", 119900, 81000, 2, "Kamm 29 mountain bike"),
    "b-kids": ("bike", "Детский Floh 20", "Kinderrad Floh 20", 34900, 21000, 4, "Floh 20 kids’ bike"),
    "p-tyre": ("parts", "Покрышка 28″", "Reifen 28″", 3490, 1700, 6, "Tyre 28″"),
    "p-chain": ("parts", "Цепь", "Kette", 2990, 1300, 5, "Chain"),
    "p-light": ("parts", "Комплект фонарей", "Lichtset", 5990, 2900, 4, "Light set"),
    "p-lock": ("parts", "Замок", "Faltschloss", 7990, 3900, 4, "Folding lock"),
    "p-pads": ("parts", "Тормозные колодки", "Bremsbeläge", 1890, 600, 5, "Brake pads"),
    "w-helmet": ("wear", "Шлем", "Helm", 7990, 3600, 5, "Helmet"),
    "w-jacket": ("wear", "Дождевик", "Regenjacke", 8990, 3800, 3, "Rain jacket"),
    "w-gloves": ("wear", "Перчатки", "Handschuhe", 2990, 1100, 4, "Gloves"),
    "s-check": ("service", "Техосмотр", "Inspektion", 6900, 2500, 5, "Bike check"),
    "s-flat": ("service", "Замена камеры", "Schlauchwechsel", 1900, 700, 6, "Inner tube replacement"),
    "s-gears": ("service", "Настройка передач", "Schaltung einstellen", 3500, 1100, 3, "Gear adjustment"),
}
LEIPZIG_OPENS = date(2026, 3, 14)
COLOGNE_CLOSED = (date(2026, 9, 7), date(2026, 9, 26))
EVENTS = [
    {"day": LEIPZIG_OPENS.isoformat(), "ru": "Открылся Лейпциг", "de": "Leipzig eröffnet", "en": "Leipzig opened", "store": "leipzig"},
    {"day": COLOGNE_CLOSED[0].isoformat(), "ru": "Ремонт в Кёльне", "de": "Umbau in Köln", "en": "Cologne refit", "store": "cologne"},
]
