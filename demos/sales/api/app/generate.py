"""Придуманные продажи. Каждый день строится из своей даты, поэтому результат всегда одинаков."""
import math
import random
from datetime import date, datetime, timedelta

from .catalog import CATEGORIES, COLOGNE_CLOSED, LEIPZIG_OPENS, PRODUCTS, STORES

# сезон по месяцам и рост за год для каждой категории
SEASON = {
    "ebike": (.45, .55, .95, 1.35, 1.5, 1.45, 1.25, 1.1, 1.0, .75, .7, .75),
    "bike": (.4, .5, 1.0, 1.45, 1.6, 1.45, 1.2, 1.1, .9, .65, .6, .85),
    "parts": (.7, .7, 1.0, 1.2, 1.2, 1.15, 1.1, 1.05, 1.05, 1.0, .95, .8),
    "wear": (.8, .75, .9, 1.0, 1.05, 1.0, .9, .9, 1.05, 1.25, 1.35, 1.3),
    "service": (.5, .65, 1.45, 1.5, 1.25, 1.1, 1.0, .95, .95, .9, .75, .5),
}
GROWTH = {"ebike": .34, "bike": -.09, "parts": .06, "wear": .03, "service": .18}
SHARE = {"ebike": .035, "bike": .10, "parts": .42, "wear": .20, "service": .245}
WEEKDAY = (.85, .85, .9, 1.0, 1.15, 1.55, 0)  # магазины по воскресеньям закрыты
HOLIDAYS = {(1, 1), (5, 1), (10, 3), (12, 25), (12, 26)}  # в праздники работает только интернет-магазин
START = date(2025, 1, 1)
SKUS = {c: [s for s, p in PRODUCTS.items() if p[0] == c] for c in CATEGORIES}


def _open(store: str, day: date) -> bool:
    if store == "leipzig" and day < LEIPZIG_OPENS:
        return False
    if store == "cologne" and COLOGNE_CLOSED[0] <= day <= COLOGNE_CLOSED[1]:
        return False
    return store == "online" or (day.weekday() != 6 and (day.month, day.day) not in HOLIDAYS)


def day_orders(day: date) -> list[dict]:
    rnd = random.Random(f"bilanz:{day.isoformat()}")
    weather = rnd.uniform(.78, 1.18)
    years = (day - START).days / 365
    sale = 1.9 if day.month == 11 and 22 <= day.day <= 30 else 1.0
    weights = {}
    # между месяцами сезон меняется плавно
    m, f = day.month - 1, (day.day - 1) / 31
    for c in CATEGORIES:
        season = SEASON[c][m] * (1 - f) + SEASON[c][(m + 1) % 12] * f
        weights[c] = SHARE[c] * season * (1 + GROWTH[c]) ** years
    demand = sum(weights.values())
    out = []
    for store, info in STORES.items():
        if not _open(store, day):
            continue
        online = store == "online"
        k = (1.1 if day.weekday() in (0, 6) else .95) * sale if online else WEEKDAY[day.weekday()] * weather * (1 + (sale - 1) * .4)
        if store == "leipzig":  # новый магазин набирает покупателей постепенно
            k *= min(1.0, .45 + (day - LEIPZIG_OPENS).days / 260)
        mean = 21 * info["size"] * k * demand
        cats = [c for c in CATEGORIES if not (online and c == "service")]
        for _ in range(max(0, round(rnd.gauss(mean, math.sqrt(mean))))):
            hour = min(23, max(0, round(rnd.gauss(19.5, 3.2)))) if online else min(19, max(10, round(rnd.gauss(12.5 if day.weekday() == 5 else 16.3, 2.1))))
            first = rnd.choices(cats, [weights[c] for c in cats])[0]
            chosen = [first]
            if first in ("ebike", "bike") and rnd.random() < .55:
                chosen.append(rnd.choice(("wear", "parts")))
            elif rnd.random() < .22:
                chosen.append("parts")
            items = {}
            for c in chosen:
                sku = rnd.choices(SKUS[c], [PRODUCTS[s][5] for s in SKUS[c]])[0]
                qty = 2 if c == "parts" and rnd.random() < .18 else 1
                price = round(PRODUCTS[sku][3] * (.85 if sale > 1 and c != "service" else 1))
                old = items.get(sku)
                items[sku] = {"sku": sku, "cat": c, "qty": qty + (old["qty"] if old else 0), "price": price}
            out.append({
                "_id": f"{day.isoformat()}-{len(out):03d}",
                "day": datetime(day.year, day.month, day.day), "hour": hour, "store": store,
                "items": [{**i, "sum": i["qty"] * i["price"], "cost": i["qty"] * PRODUCTS[i["sku"]][4]} for i in items.values()],
            })
    return out


def days(first: date, last: date):
    while first <= last:
        yield first
        first += timedelta(days=1)
