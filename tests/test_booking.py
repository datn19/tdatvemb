import sqlite3
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

from airfare.booking import FEATURES, features, timeline
from airfare.pricing import estimate
from airfare.service import assemble, bundle
from airfare.source import VN
from scripts.storage import persist


class BookingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.now = datetime(2026, 12, 23, 23, 10, tzinfo=VN)
        cls.payload = assemble(*bundle(), cls.now)

    def test_purchase_view(self):
        result = timeline(self.payload, "HUI", "2027-01-17", "2026-12-24", "2027-01-10")
        self.assertEqual(len(result["days"]), 18)
        self.assertEqual(result["days"][-1]["days_before_departure"], 7)
        for i, d in enumerate(result["days"]):
            self.assertEqual(set(d["fares"]), {"VJ", "VN"})
            for air, quote in d["fares"].items():
                source = next(
                    r
                    for r in self.payload["outlook"]["items"]
                    if r["depart"] == "2027-01-17"
                    and r["dest"] == "HUI"
                    and r["air"] == air
                )
                self.assertEqual(quote["total_price"], source["path"][i])
                self.assertEqual(quote["kind"], "predicted")
        full = timeline(self.payload, "DAD", "2027-01-31")
        self.assertEqual(len(full["days"]), 39)
        self.assertEqual(full["days"][-1]["purchase_date"], "2027-01-30")
        self.assertNotIn("trees", full["models"]["VJ"])

    def test_excludes_invalid_periods(self):
        for a, b in [
            ("2026-12-22", "2027-01-01"),
            ("2026-12-25", "2027-01-17"),
            ("2027-01-11", "2027-01-10"),
        ]:
            with self.assertRaises(ValueError):
                timeline(self.payload, "HUI", "2027-01-17", a, b)

    def test_causal_inputs(self):
        seen = self.now.date()
        depart = date(2027, 1, 17)
        future = seen + timedelta(days=3)

        def inputs(days):
            return features("HUI", depart, seen, future, 900000, days, [900000])

        history = {seen - timedelta(days=7): 1000000, seen: 900000}
        x = inputs(history)
        self.assertEqual(len(x), len(FEATURES))
        self.assertAlmostEqual(x[FEATURES.index("change_7")], -0.1)
        self.assertEqual(x, inputs({**history, future: 1300000}))

    def test_normalized_storage(self):
        quote = {
            "air": "VJ",
            "dest": "HUI",
            "operator": "VJ",
            "flight": "VJ308",
            "at": self.now.isoformat(),
            "depart": "2027-01-17",
            "price": 740000,
        }
        check = {
            "at": self.now.isoformat(),
            "air": "VN",
            "dest": "HUI",
            "depart": "2027-01-17",
            "flight": "VN1376",
            "dep": "18:00",
            "arr": "19:30",
            "total": 1528181,
            "kind": "flight",
            "levels": {"1": 1528181, "2": 1700181},
        }
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "test.sqlite"
            for _ in range(2):
                persist(
                    path,
                    [quote, {**quote, "operator": "BL", "depart": "2027-01-18"}],
                    [check],
                )
            with sqlite3.connect(path) as db:
                prices = db.execute(
                    "select airline,origin,days_before_departure,total_price,estimated,fare_class from fare_snapshots order by total_price"
                ).fetchall()
            self.assertEqual(len(prices), 3)
            self.assertEqual(
                prices[0],
                (
                    "VJ",
                    "SGN",
                    25,
                    estimate("VJ", 740000, self.now.date())["total"],
                    1,
                    None,
                ),
            )
            self.assertEqual(
                prices[1], ("VN", "SGN", 25, 1528181, 0, "phổ thông tiết kiệm")
            )
