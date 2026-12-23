import unittest
from datetime import date

from airfare.model import daily_changes
from airfare.pricing import estimate, price_quote
from airfare.service import bundle
from scripts.watch import minima


class TestTotals(unittest.TestCase):
    def test_vj_domestic(self):
        p = estimate("VJ", 610000, date(2026, 12, 23))
        self.assertEqual(p["vat"], 70000)
        self.assertEqual(p["total"], 1062181)
        self.assertEqual(p["extra20kg"], 216000)
        self.assertTrue(p["estimated"])

    def test_vn_does_not_tax_fees_twice(self):
        p = estimate("VN", 889000, date(2026, 12, 23))
        self.assertEqual(p["vat"], 71120)
        self.assertEqual(p["total"], 1528181)
        self.assertEqual(p["distribution"], 0)
        self.assertEqual(p["rounding"], -120)

    def test_issue_date_not_flight_date(self):
        r = {
            "at": "2026-12-30T18:00:00+07:00",
            "depart": "2027-01-11",
            "price": 610000,
            "air": "VJ",
        }
        p = price_quote(
            r,
            {"low": 560000, "floor": 600000, "high": 610000, "daily": [610000, 610000]},
        )
        self.assertEqual([v["rate"] for v in p["daily"]], [8, 10])
        self.assertEqual(p["daily"][0]["total"], p["total"])
        self.assertEqual(p["daily"][1]["total"], p["total"] + 17500)
        self.assertEqual(
            p["floor"], estimate("VJ", 600000, date(2026, 12, 30))["total"]
        )

    def test_invalid_inputs(self):
        for air, base in (("BL", 100000), ("VJ", 0), ("VN", True)):
            with self.assertRaises(ValueError):
                estimate(air, base, date(2026, 12, 30))

    def test_daily_predictions_use_only_observed_horizons(self):
        trees = [[[-1, 0, 0, 0, 0, [], [1000, -2000]]], [[-1, 0, 0, 0, 0, [], [-1000]]]]
        self.assertEqual(daily_changes(trees, [], 7), [0, -0.02])
        self.assertEqual(daily_changes(trees, [], 1), [0])

    def test_backtest_and_alert_data(self):
        rows, model = bundle()
        curve = model["historical"]["daily"]
        self.assertEqual([p["day"] for p in curve], list(range(1, 8)))
        self.assertEqual(curve[0]["n"], model["historical"]["n"])
        self.assertGreater(curve[0]["n"], curve[-1]["n"])
        for group, item in minima(rows, "2026-12-23").items():
            self.assertEqual(
                item["estimatedTotal"],
                estimate(group.split("-")[1], item["price"], date(2026, 12, 23))[
                    "total"
                ],
            )
