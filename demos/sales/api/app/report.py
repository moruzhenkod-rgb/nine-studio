"""Отчёт: один проход по MongoDB на период, сравнение с прошлым и сглаживание."""
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from .catalog import CATEGORIES, EVENTS, PRODUCTS, STORES
from .generate import days

SMOOTH_FROM = 63  # на длинных периодах показываем среднее за 7 дней
_pool = ThreadPoolExecutor(4)


@dataclass(frozen=True)
class Query:
    first: date
    last: date
    compare: str  # year | prev
    stores: tuple[str, ...] = ()
    cats: tuple[str, ...] = ()

    @property
    def length(self) -> int:
        return (self.last - self.first).days + 1

    @property
    def shift(self) -> int:
        # 364 дня = ровно 52 недели: понедельник сравниваем с понедельником
        return 364 if self.compare == "year" else self.length

    @property
    def smooth(self) -> bool:
        return self.length >= SMOOTH_FROM

    def key(self) -> str:
        return ":".join([self.first.isoformat(), self.last.isoformat(), self.compare, "+".join(self.stores), "+".join(self.cats)])


def _at(d: date) -> datetime:
    return datetime(d.year, d.month, d.day)


def pipeline(q: Query, first: date, last: date) -> list[dict]:
    begin = first - timedelta(days=6 if q.smooth else 0)
    inside = {"$match": {"day": {"$gte": _at(first)}}}
    by_store = [{"$match": {"store": {"$in": list(q.stores)}}}] if q.stores else []
    # заказ попадает в отчёт только теми строками, которые подходят под категории
    items = {"$filter": {"input": "$items", "cond": {"$in": ["$$this.cat", list(q.cats)]}}} if q.cats else "$items"
    only_cats = [{"$set": {"items": items}}, {"$match": {"items.0": {"$exists": True}}}] if q.cats else []
    money = {"revenue": {"$sum": {"$sum": "$items.sum"}}}
    return [
        {"$match": {"day": {"$gte": _at(begin), "$lte": _at(last)}}},
        {"$facet": {
            "series": [*by_store, *only_cats, {"$group": {"_id": "$day", **money, "cost": {"$sum": {"$sum": "$items.cost"}}, "orders": {"$sum": 1}}}],
            # разрезы не фильтруются сами собой: видно и выбранное, и остальное
            "stores": [inside, *only_cats, {"$group": {"_id": "$store", **money}}],
            "products": [inside, *by_store, {"$unwind": "$items"}, {"$group": {"_id": "$items.sku", "revenue": {"$sum": "$items.sum"}, "qty": {"$sum": "$items.qty"}}}],
            "heat": [inside, *by_store, *only_cats, {"$group": {"_id": {"d": {"$isoDayOfWeek": "$day"}, "h": {"$floor": {"$divide": ["$hour", 2]}}}, "orders": {"$sum": 1}}}],
        }},
    ]


def _side(orders, q: Query, back: int) -> dict:
    first, last = q.first - timedelta(days=back), q.last - timedelta(days=back)
    raw = next(orders.aggregate(pipeline(q, first, last), maxTimeMS=15000, allowDiskUse=False))
    by_day = {r["_id"].date(): r for r in raw["series"]}
    values = []
    for d in days(first, last):
        window = [by_day.get(d - timedelta(days=i), {}).get("revenue", 0) for i in range(7 if q.smooth else 1)]
        values.append(round(sum(window) / len(window)))
    inside = [r for d, r in by_day.items() if d >= first]
    products = {r["_id"]: r for r in raw["products"]}
    cats = dict.fromkeys(CATEGORIES, 0)
    for sku, r in products.items():
        cats[PRODUCTS[sku][0]] += r["revenue"]
    return {
        "from": first, "to": last, "values": values, "cats": cats, "products": products, "heat": raw["heat"],
        "revenue": sum(r["revenue"] for r in inside), "cost": sum(r["cost"] for r in inside), "orders": sum(r["orders"] for r in inside),
        "stores": {r["_id"]: r["revenue"] for r in raw["stores"]},
    }


def build(orders, q: Query) -> dict:
    now, was = _pool.map(lambda back: _side(orders, q, back), (0, q.shift))
    weekdays = [0] * 7
    for d in days(q.first, q.last):
        weekdays[d.weekday()] += 1
    heat = [[0.0] * 12 for _ in range(7)]
    for r in now["heat"]:
        d = r["_id"]["d"] - 1
        heat[d][int(r["_id"]["h"])] = round(r["orders"] / weekdays[d], 2)
    products = [
        {"sku": s, "cat": p[0], "ru": p[1], "de": p[2], "en": p[6], "qty": now["products"].get(s, {}).get("qty", 0),
         "revenue": now["products"].get(s, {}).get("revenue", 0), "prev": was["products"].get(s, {}).get("revenue", 0)}
        for s, p in PRODUCTS.items() if not q.cats or p[0] in q.cats
    ]
    pair = lambda k: {"now": now[k], "prev": was[k]}
    return {
        "from": now["from"].isoformat(), "to": now["to"].isoformat(), "prevFrom": was["from"].isoformat(), "prevTo": was["to"].isoformat(),
        "smooth": q.smooth, "kpi": {k: pair(k) for k in ("revenue", "cost", "orders")},
        "series": [{"day": d.isoformat(), "now": a, "prev": b} for d, a, b in zip(days(q.first, q.last), now["values"], was["values"])],
        "cats": [{"id": c, "now": now["cats"][c], "prev": was["cats"][c]} for c in CATEGORIES],
        "stores": [{"id": s, "now": now["stores"].get(s, 0), "prev": was["stores"].get(s, 0)} for s in STORES],
        "products": sorted((p for p in products if p["revenue"] or p["prev"]), key=lambda p: -p["revenue"]),
        "heat": heat,
        "events": [e for e in EVENTS if q.first.isoformat() <= e["day"] <= q.last.isoformat() and (not q.stores or e["store"] in q.stores)],
    }
