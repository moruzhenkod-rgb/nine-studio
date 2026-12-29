import json
import logging
import os
import threading
import time
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import redis
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pymongo import MongoClient, UpdateOne
from pymongo.errors import PyMongoError

from .catalog import CATEGORIES, STORES
from .generate import day_orders, days
from .report import Query, build

KEEP = 770  # два года и запас на сравнение
PER_MINUTE = 90
HEAD = {
    "ru": ["Товар", "Категория", "Продано, шт.", "Выручка, €", "Сравнение, €"],
    "de": ["Produkt", "Kategorie", "Stück", "Umsatz, €", "Vergleich, €"],
    "en": ["Product", "Category", "Sold", "Revenue (€)", "Comparison (€)"],
}
log = logging.getLogger("uvicorn.error")

db = MongoClient(os.getenv("MONGO_URL", "mongodb://127.0.0.1:27017"), serverSelectionTimeoutMS=4000)[os.getenv("MONGO_DB", "bilanz")]
cache = redis.Redis.from_url(os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0"), socket_timeout=1, socket_connect_timeout=1, decode_responses=True)
busy = threading.BoundedSemaphore(3)  # тяжёлых расчётов одновременно
stop = threading.Event()


def today() -> date:
    return datetime.now(ZoneInfo("Europe/Berlin")).date()


def fill() -> int:
    """Дописывает недостающие дни до вчерашнего и убирает слишком старые."""
    last, first = today() - timedelta(days=1), today() - timedelta(days=KEEP)
    db.orders.create_index("day")
    have = {d["_id"] for d in db.filled.find({}, {"_id": 1})}
    missing = [d for d in days(first, last) if d.isoformat() not in have]
    added = 0
    for i in range(0, len(missing), 30):
        if stop.is_set():
            break
        part = [(d, day_orders(d)) for d in missing[i:i + 30]]
        rows = [r for _, day in part for r in day]
        db.orders.bulk_write([UpdateOne({"_id": r["_id"]}, {"$set": r}, upsert=True) for r in rows], ordered=False)
        db.filled.insert_many([{"_id": d.isoformat(), "orders": len(day)} for d, day in part])  # отметка только после записи заказов
        added += len(rows)
    old = datetime(first.year, first.month, first.day)
    db.orders.delete_many({"day": {"$lt": old}})
    db.filled.delete_many({"_id": {"$lt": first.isoformat()}})
    return added


def ready() -> bool:
    return db.filled.find_one({"_id": (today() - timedelta(days=1)).isoformat()}) is not None


def to_midnight() -> float:
    zone = ZoneInfo("Europe/Berlin")
    return (datetime.combine(today() + timedelta(days=1), datetime.min.time(), zone) - datetime.now(zone)).total_seconds()


def keeper():
    while not stop.is_set():
        wait = max(1, min(1800, to_midnight() + 1))  # новый день дописываем сразу после полуночи
        try:
            if n := fill():
                log.info("Продажи дополнены: %s заказов", n)
        except PyMongoError as e:
            log.warning("База пока недоступна: %s", type(e).__name__)
            wait = 5
        stop.wait(wait)


@asynccontextmanager
async def life(_app):
    threading.Thread(target=keeper, daemon=True).start()
    yield
    stop.set()


app = FastAPI(title="BILANZ", lifespan=life, docs_url=None, redoc_url=None, openapi_url=None)


@app.exception_handler(PyMongoError)
def mongo_down(_request, _error):
    return JSONResponse({"error": "warming"}, 503)


def limit(request: Request):
    chain = [x.strip() for x in request.headers.get("x-forwarded-for", "").split(",") if x.strip()]
    ip = chain[-2] if len(chain) > 1 else (chain or [request.client.host])[0]  # последний адрес — nginx
    key = f"limit:{ip}:{int(time.time() // 60)}"
    try:
        n, _ = cache.pipeline().incr(key).expire(key, 70).execute()
    except redis.RedisError:
        return
    if n > PER_MINUTE:
        raise HTTPException(429, "slow")


def parse(first: str, last: str, compare: str, stores: str, cats: str) -> Query:
    try:
        a, b = date.fromisoformat(first), date.fromisoformat(last)
    except ValueError:
        raise HTTPException(422, "dates") from None
    top = today() - timedelta(days=1)
    b = min(b, top)
    if not (timedelta(0) <= b - a <= timedelta(days=365)) or a < top - timedelta(days=370) or compare not in ("year", "prev"):
        raise HTTPException(422, "dates")
    pick = lambda text, known: tuple(k for k in known if k in set(text.split(",")))  # порядок не влияет на кэш
    s, c = pick(stores, STORES), pick(cats, CATEGORIES)
    return Query(a, b, compare, () if len(s) == len(STORES) else s, () if len(c) == len(CATEGORIES) else c)


def get_report(q: Query) -> tuple[dict, bool]:
    key = f"report:2:{q.key()}"
    try:
        if hit := cache.get(key):
            return json.loads(hit), True
    except redis.RedisError:
        pass
    if not ready():
        raise HTTPException(503, "warming")
    if not busy.acquire(timeout=10):
        raise HTTPException(503, "busy")
    try:
        data = build(db.orders, q)
    finally:
        busy.release()
    try:
        cache.set(key, json.dumps(data, ensure_ascii=False), ex=6 * 3600)
    except redis.RedisError:
        pass
    return data, False


@app.get("/api/sales/health")
def health():
    return {"ok": True}


@app.get("/api/sales/meta")
def meta():
    if not ready():
        raise HTTPException(503, "warming")
    last = today() - timedelta(days=1)
    names = lambda d: [{"id": k, "ru": v["ru"], "de": v["de"], "en": v["en"]} for k, v in d.items()]
    return {"last": last.isoformat(), "first": (last - timedelta(days=370)).isoformat(), "stores": names(STORES), "cats": names(CATEGORIES), "orders": db.orders.estimated_document_count()}


@app.get("/api/sales/report")
def report(request: Request, response: Response, first: str, last: str, compare: str = "year", stores: str = "", cats: str = ""):
    limit(request)
    q = parse(first, last, compare, stores, cats)
    t = time.perf_counter()
    data, hit = get_report(q)
    response.headers["Cache-Control"] = "no-store"
    return {**data, "ms": round((time.perf_counter() - t) * 1000, 1), "cached": hit}


@app.get("/api/sales/export.csv")
def export(request: Request, first: str, last: str, compare: str = "year", stores: str = "", cats: str = "", lang: str = "ru"):
    limit(request)
    data, _ = get_report(parse(first, last, compare, stores, cats))
    k = lang if lang in HEAD else "ru"
    # Английский Excel ждёт точку в числах и запятую между столбцами
    point, comma = (".", ",") if k == "en" else (",", ";")
    money = lambda c: f"{c / 100:.2f}".replace(".", point)
    head = HEAD[k]
    rows = [head] + [[p[k], CATEGORIES[p["cat"]][k], str(p["qty"]), money(p["revenue"]), money(p["prev"])] for p in data["products"]]
    text = "\ufeff" + "\r\n".join(comma.join(r) for r in rows)
    return Response(text, media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="bilanz-{data["from"]}-{data["to"]}.csv"'})
