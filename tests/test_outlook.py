import json
import unittest
from datetime import date, datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from airfare.outlook import build
from airfare.pricing import estimate
from airfare.source import read_csv
from scripts.storage import persist

now = datetime.fromisoformat("2026-12-23T22:10:00+07:00")
sample = {
    "air": "VJ",
    "dest": "HUI",
    "depart": "2027-01-20",
    "at": now.isoformat(),
    "operator": "VJ",
    "flight": "VJ308",
    "price": 740000,
}


def view(rows, quotes=(), unavailable=()):
    return build(rows, quotes, [], [], now, "live", [], {}, unavailable)["items"]


class OutlookTests(unittest.TestCase):
    def test_calendar(self):
        snapshot = json.loads(
            (Path(__file__).parents[1] / "public/snapshot.json").read_text()
        )
        today = date.fromisoformat(snapshot["outlook"]["asOf"])
        items = [r for r in snapshot["outlook"]["items"] if r["depart"] >= "2027-01-11"]
        expected = {
            (a, d, f"2027-01-{i}")
            for a in ("VJ", "VN")
            for d in ("HUI", "DAD")
            for i in range(11, 32)
            if date(2027, 1, i) > today
        }
        self.assertEqual(expected, {(r["air"], r["dest"], r["depart"]) for r in items})
        for r in items:
            self.assertGreater(r["total"], 0)
            self.assertEqual(
                len(r["path"]),
                min(30, (date.fromisoformat(r["depart"]) - today).days - 1),
            )
            self.assertNotEqual(r["kind"], "actual")

    def test_history_and_interpolation(self):
        earlier = dict(sample, at="2026-12-23T16:10:00+07:00", price=690000)
        future = dict(sample, at="2026-12-23T23:10:00+07:00")
        rows = view(
            [sample, earlier, future, dict(sample, depart="2027-01-21", price=800000)]
        )
        by_day = {r["depart"]: r for r in rows}
        target = by_day["2027-01-20"]
        self.assertEqual(
            [t for t, _ in target["history"]], [earlier["at"], sample["at"]]
        )
        self.assertEqual(target["total"], estimate("VJ", 740000, now.date())["total"])
        self.assertEqual(by_day["2027-01-19"]["kind"], "predicted")
        self.assertFalse(by_day["2027-01-19"]["history"])
        self.assertEqual({(r["dest"], r["air"]) for r in rows}, {("HUI", "VJ")})

    def test_exclusions(self):
        self.assertFalse(view([]))
        self.assertFalse(
            view(
                [
                    dict(sample, operator="BL"),
                    dict(sample, price=610000, depart="2027-01-13"),
                ]
            )
        )
        self.assertFalse(view([sample], [dict(sample, conflict=True)]))
        rows = view([sample], unavailable={("HUI", "VJ", "2027-01-19")})
        self.assertFalse(any(r["depart"] == "2027-01-19" for r in rows))

    def test_verified_total(self):
        quote = dict(
            sample, verified=True, pricing={"estimated": False, "total": 1234000}
        )
        item = next(
            r for r in view([sample], [quote]) if r["depart"] == sample["depart"]
        )
        self.assertEqual((item["kind"], item["total"]), ("actual", 1234000))

    def test_storage(self):
        with TemporaryDirectory() as root:
            db = Path(root) / "fares.sqlite"
            persist(db, [sample], [])
            csv, checks = persist(
                db, [sample, dict(sample, at="2026-12-23T20:10:00+07:00")], []
            )
            self.assertEqual(len(read_csv(csv)), 2)
            self.assertEqual(checks, [])
