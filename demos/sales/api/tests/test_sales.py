"""Отчёт из MongoDB сверяется с простым пересчётом тех же заказов на Python."""
import os
import uuid
from datetime import date, timedelta

import pytest

os.environ.setdefault("MONGO_DB", f"test_{uuid.uuid4().hex[:8]}")
from fastapi.testclient import TestClient  # noqa: E402

from app import main  # noqa: E402
from app.catalog import COLOGNE_CLOSED, LEIPZIG_OPENS, PRODUCTS  # noqa: E402
from app.generate import day_orders, days  # noqa: E402
from app.report import Query, build, pipeline  # noqa: E402

A, B = date(2026, 3, 1), date(2026, 3, 20)


def test_generator_is_stable_and_plausible():
    assert day_orders(A) == day_orders(A)
    sunday = date(2026, 5, 10)
    for closed in (sunday, date(2026, 5, 1), date(2025, 12, 25)):
        assert {o["store"] for o in day_orders(closed)} == {"online"}
    assert not any(o["store"] == "leipzig" for o in day_orders(LEIPZIG_OPENS - timedelta(days=1)))
    assert any(o["store"] == "leipzig" for o in day_orders(LEIPZIG_OPENS))
    assert not any(o["store"] == "cologne" for o in day_orders(COLOGNE_CLOSED[0]))
    for o in day_orders(date(2026, 5, 12)):
        assert o["items"] and all(i["sum"] > i["cost"] > 0 and PRODUCTS[i["sku"]][0] == i["cat"] for i in o["items"])
        assert not (o["store"] == "online" and any(i["cat"] == "service" for i in o["items"]))


def test_weekdays_line_up():
    assert (A - timedelta(days=Query(A, B, "year").shift)).weekday() == A.weekday()
    assert Query(A, B, "prev").shift == 20


@pytest.fixture(scope="module")
def orders():
    if os.getenv("NO_DB"):
        pytest.skip("без базы")
    rows = [o for lo, hi in ((A - timedelta(days=25), B), (A - timedelta(days=364), B - timedelta(days=364))) for d in days(lo, hi) for o in day_orders(d)]
    main.db.orders.insert_many(rows)
    main.db.filled.insert_one({"_id": (main.today() - timedelta(days=1)).isoformat()})
    yield main.db.orders
    main.db.client.drop_database(main.db.name)


@pytest.mark.parametrize("compare", ["year", "prev"])
@pytest.mark.parametrize("stores,cats", [((), ()), (("berlin", "online"), ()), ((), ("parts",)), (("munich",), ("ebike", "wear"))])
def test_report_matches_plain_python(orders, compare, stores, cats):
    q = Query(A, B, compare, stores, cats)
    r = build(orders, q)

    def plain(back, use_stores=True, use_cats=True):
        for d in days(A - timedelta(days=back), B - timedelta(days=back)):
            for o in day_orders(d):
                items = [i for i in o["items"] if not (use_cats and cats) or i["cat"] in cats]
                if items and (not (use_stores and stores) or o["store"] in stores):
                    yield d, o, items

    for side, back in (("now", 0), ("prev", q.shift)):
        rows = list(plain(back))
        assert r["kpi"]["revenue"][side] == sum(i["sum"] for _, _, it in rows for i in it)
        assert r["kpi"]["cost"][side] == sum(i["cost"] for _, _, it in rows for i in it)
        assert r["kpi"]["orders"][side] == len(rows)
        assert sum(p[side] for p in r["series"]) == r["kpi"]["revenue"][side]
        for s in r["stores"]:
            assert s[side] == sum(i["sum"] for _, o, it in plain(back, use_stores=False) if o["store"] == s["id"] for i in it)
        for c in r["cats"]:
            assert c[side] == sum(i["sum"] for _, _, it in plain(back, use_cats=False) for i in it if i["cat"] == c["id"])
    assert sum(p["revenue"] for p in r["products"]) == r["kpi"]["revenue"]["now"]
    if cats:
        assert {p["cat"] for p in r["products"]} <= set(cats)


def test_smoothing_uses_previous_week(orders):
    q = Query(A, B, "prev")
    long = Query(A, A + timedelta(days=62), "prev")
    assert not q.smooth and long.smooth
    assert pipeline(long, A, B)[0]["$match"]["day"]["$gte"].date() == A - timedelta(days=6)
    first = build(orders, long)["series"][0]["now"]
    week = [sum(i["sum"] for o in day_orders(A - timedelta(days=n)) for i in o["items"]) for n in range(7)]
    assert first == round(sum(week) / 7)


def test_http(orders):
    c = TestClient(main.app)  # без with: фоновое наполнение в тестах не нужно
    last = main.today() - timedelta(days=1)
    ok = {"first": (last - timedelta(days=29)).isoformat(), "last": last.isoformat()}
    a, b = c.get("/api/sales/report", params=ok), c.get("/api/sales/report", params={**ok, "stores": "berlin,nope"})
    assert a.status_code == b.status_code == 200 and len(a.json()["series"]) == 30
    for bad in ({"first": "x"}, {"first": "2020-01-01"}, {"first": "2099-01-01"}, {"compare": "$where"}):
        assert c.get("/api/sales/report", params={**ok, **bad}).status_code == 422
    csv = c.get("/api/sales/export.csv", params=ok)
    assert csv.status_code == 200 and csv.text.startswith("\ufeffТовар;")
    en = c.get("/api/sales/export.csv", params={**ok, "lang": "en"}).text.splitlines()
    assert en[0] == "\ufeffProduct,Category,Sold,Revenue (€),Comparison (€)" and all(len(r.split(",")) == 5 for r in en)
    assert c.get("/openapi.json").status_code == 404
