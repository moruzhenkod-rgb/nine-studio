"""Вымышленная сеть веломагазинов: магазины, категории, товары и события."""
from datetime import date

STORES = {
    "berlin": {"ru": "Берлин", "de": "Berlin", "size": 1.30},
    "hamburg": {"ru": "Гамбург", "de": "Hamburg", "size": 1.00},
    "munich": {"ru": "Мюнхен", "de": "München", "size": 1.10},
    "cologne": {"ru": "Кёльн", "de": "Köln", "size": 0.85},
    "leipzig": {"ru": "Лейпциг", "de": "Leipzig", "size": 0.70},
    "online": {"ru": "Интернет-магазин", "de": "Online-Shop", "size": 1.25},
}
CATEGORIES = {
    "ebike": {"ru": "Электровелосипеды", "de": "E-Bikes"},
    "bike": {"ru": "Велосипеды", "de": "Fahrräder"},
    "parts": {"ru": "Запчасти", "de": "Ersatzteile"},
    "wear": {"ru": "Одежда и шлемы", "de": "Kleidung und Helme"},
    "service": {"ru": "Ремонт", "de": "Werkstatt"},
}
# артикул: категория, название, цена и себестоимость в центах, популярность внутри категории
PRODUCTS = {
    "e-city": ("ebike", "Городской E-City 5", "E-City 5", 249900, 182000, 5),
    "e-tour": ("ebike", "Туристический E-Tour 7", "E-Tour 7", 319900, 236000, 4),
    "e-cargo": ("ebike", "Грузовой E-Cargo", "E-Cargo", 459900, 349000, 1),
    "e-fold": ("ebike", "Складной E-Fold", "E-Fold", 189900, 141000, 2),
    "b-city": ("bike", "Городской Tram 3", "Citybike Tram 3", 64900, 42000, 5),
    "b-gravel": ("bike", "Гравийный Schotter", "Gravelbike Schotter", 149900, 101000, 3),
    "b-road": ("bike", "Шоссейный Pfeil", "Rennrad Pfeil", 189900, 131000, 1),
    "b-mtb": ("bike", "Горный Kamm 29", "Mountainbike Kamm 29", 119900, 81000, 2),
    "b-kids": ("bike", "Детский Floh 20", "Kinderrad Floh 20", 34900, 21000, 4),
    "p-tyre": ("parts", "Покрышка 28″", "Reifen 28″", 3490, 1700, 6),
    "p-chain": ("parts", "Цепь", "Kette", 2990, 1300, 5),
    "p-light": ("parts", "Комплект фонарей", "Lichtset", 5990, 2900, 4),
    "p-lock": ("parts", "Замок", "Faltschloss", 7990, 3900, 4),
    "p-pads": ("parts", "Тормозные колодки", "Bremsbeläge", 1890, 600, 5),
    "w-helmet": ("wear", "Шлем", "Helm", 7990, 3600, 5),
    "w-jacket": ("wear", "Дождевик", "Regenjacke", 8990, 3800, 3),
    "w-gloves": ("wear", "Перчатки", "Handschuhe", 2990, 1100, 4),
    "s-check": ("service", "Техосмотр", "Inspektion", 6900, 2500, 5),
    "s-flat": ("service", "Замена камеры", "Schlauchwechsel", 1900, 700, 6),
    "s-gears": ("service", "Настройка передач", "Schaltung einstellen", 3500, 1100, 3),
}
LEIPZIG_OPENS = date(2026, 3, 14)
COLOGNE_CLOSED = (date(2026, 9, 7), date(2026, 9, 26))
EVENTS = [
    {"day": LEIPZIG_OPENS.isoformat(), "ru": "Открылся Лейпциг", "de": "Leipzig eröffnet", "store": "leipzig"},
    {"day": COLOGNE_CLOSED[0].isoformat(), "ru": "Ремонт в Кёльне", "de": "Umbau in Köln", "store": "cologne"},
]
