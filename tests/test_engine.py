import json
import unittest
from datetime import date, datetime, timedelta
from unittest.mock import patch

from airfare.model import Panel, forecast, group_latest, infer, wait_signal
from airfare.service import assemble, bundle
from airfare.source import (
    VN,
    calendar_url,
    collect,
    parse_calendar,
    read_csv,
    serialize,
)
from scripts.watch import minima

T = datetime(2026, 12, 23, 9, 0, tzinfo=VN)
DAY = timedelta(days=1)


def calendar():
    return {
        "From": "SGN",
        "To": "HUI",
        "search_criteria": {
            "Airline": "VJ",
            "Type": "oneway",
            "ADT": "1",
            "CHD": "0",
            "INF": "0",
        },
        "data_depart": {
            "13012027": {
                "Date": "13/01/2027",
                "Airline": "VJ",
                "FlightNumber": "VJ-314",
                "price_last": 610000,
            }
        },
    }


class SourceTests(unittest.TestCase):
    def test_calendar(self):
        batch = parse_calendar(calendar(), "HUI", "VJ", T)
        self.assertEqual(len(batch), 1)
        self.assertEqual(batch[0]["flight"], "VJ314")
        self.assertEqual(batch, read_csv(serialize(batch)))
        self.assertIn("Depart=01%2F01%2F2027", calendar_url("HUI", "VJ", T.date()))
        self.assertIn(
            "Depart=13%2F01%2F2027", calendar_url("HUI", "VJ", date(2027, 1, 13))
        )

    def test_reject_wrong_search(self):
        for dest, air in [("DAD", "VJ"), ("HUI", "VN")]:
            with self.assertRaises(ValueError):
                parse_calendar(calendar(), dest, air, T)

    def test_invalid_data_never_becomes_zero(self):
        for field, value in [
            ("price_last", None),
            ("price_last", 0),
            ("price_last", -5),
            ("Date", "13/01/2026"),
            ("Date", "31/02/2027"),
            ("Airline", "9G"),
            ("FlightNumber", "VN-314"),
            ("FlightNumber", "<script>"),
        ]:
            d = calendar()
            d["data_depart"]["13012027"][field] = value
            self.assertEqual(parse_calendar(d, "HUI", "VJ", T), [])

    def test_codeshare_is_explicit_and_not_trained(self):
        d = calendar()
        d["search_criteria"]["Airline"] = "VN"
        d["data_depart"]["13012027"].update(Airline="BL", FlightNumber="BL-VN6508")
        rows = parse_calendar(d, "HUI", "VN", T)
        self.assertEqual(rows[0]["operator"], "BL")
        self.assertFalse(Panel.bestprice(rows).prices)
        self.assertFalse(minima(rows, "2026-12-23"))

    def test_missing_groups(self):
        def provider(dest, air, stamp):
            if (dest, air) == ("HUI", "VJ"):
                return parse_calendar(calendar(), dest, air, stamp)
            raise TimeoutError()

        rows, missing = collect(T, provider)
        self.assertEqual(len(rows), 1)
        self.assertEqual(len(missing), 3)
        self.assertEqual(collect(datetime(2027, 1, 31, tzinfo=VN), provider), ([], []))

    def test_latest_drops_missing_dates(self):
        a = parse_calendar(calendar(), "HUI", "VJ", T)[0]
        b = {**a, "depart": "2027-01-14", "at": (T + timedelta(hours=1)).isoformat()}
        self.assertEqual(group_latest([a, b]), [b])


class PredictionTests(unittest.TestCase):
    def setUp(self):
        self.start = date(2026, 12, 27)
        self.key = ("DAD", "VJ", date(2027, 1, 13))
        self.rows = [
            (*self.key, self.start + DAY * i, p)
            for i, p in enumerate([100, 120, 95, 91, 87, 85, 90, 93, 5])
        ]

    def test_minimum_window_and_next_price(self):
        first = next(Panel(self.rows).samples())
        self.assertEqual(first["floor"], 85)
        self.assertEqual(first["tomorrow"], 120)
        self.assertEqual(first["end"], self.start + DAY * 7)
        self.assertEqual(first["y"][3], 5)

    def test_missed_day_and_future_do_not_leak(self):
        a, b = Panel(self.rows), Panel(self.rows[:2])
        self.assertEqual(
            a.features(self.key, self.start), b.features(self.key, self.start)
        )
        self.assertFalse(list(Panel(self.rows[:3] + self.rows[4:]).samples()))

    def test_today_included_horizon_stops_before_flight(self):
        days = [
            (self.key[0], self.key[1], self.start + DAY * 3, r[3], p)
            for r, p in zip(self.rows, [10, 20, 30, 1])
        ]
        samples = list(Panel(days).samples())
        self.assertEqual(len(samples), 2)
        self.assertEqual(samples[0]["floor"], 10)
        self.assertEqual(samples[0]["end"], self.start + DAY * 2)

    def test_policy(self):
        self.assertFalse(wait_signal([2, 1, 0, 1, 0.9], [0.1, 0.8, 0, 2]))
        self.assertFalse(wait_signal([9, 1, 0, 1, 0.1], [0.1, 0.8, 0, 2]))
        self.assertTrue(wait_signal([9, 1, 0, 1, 0.9], [0.1, 0.8, 0, 2]))
        self.assertFalse(wait_signal([9, 1, 0, 1, 0.9], [0.1, 0.8, 0.1, 2]))

    def test_export_matches_sklearn(self):
        import numpy as np

        from scripts.training import RandomForestRegressor, export, fit

        examples = [
            {"x": [i / 90, i % 7], "y": [i / 200, int(i > 50), i / 300, i % 6]}
            for i in range(100)
        ]
        forest = fit(examples, RandomForestRegressor)
        trees = export(forest, examples)
        for r in examples[::7]:
            values, quantiles = infer(trees, r["x"])
            np.testing.assert_allclose(values, forest.predict([r["x"]])[0], atol=1e-7)
            self.assertEqual(quantiles, sorted(quantiles))

    def test_bad_tree_stops(self):
        with self.assertRaises(ValueError):
            infer([[[0, 0, 0, 0]]], [1])

    def test_backtest_uses_only_matured_labels(self):
        from scripts import training

        rows = [
            {
                "x": [i % 2],
                "origin": self.start,
                "end": self.start + DAY,
                "y": [0, 0, 0, 0],
                "price": 100,
                "tomorrow": 100,
                "floor": 100,
            }
            for i in range(70)
        ]
        rows.append(
            {**rows[0], "origin": self.start + DAY, "end": self.start + DAY * 2}
        )
        rows.append(
            {**rows[0], "origin": self.start + DAY * 2, "end": self.start + DAY * 3}
        )
        with patch.object(training, "fit", wraps=training.fit) as trainer:
            result = training.backtest(rows)
        self.assertEqual(result["n"], 1)
        self.assertEqual(len(trainer.call_args_list[0].args[0]), 70)

    def test_reference_model(self):
        rows, model = bundle()
        self.assertTrue(model["historical"]["n"] > 300)
        stamp = max(datetime.fromisoformat(r["at"]) for r in rows)
        data = assemble(rows, model, stamp)
        json.dumps(data, allow_nan=False)
        for row in data["quotes"]:
            f = row["forecast"]
            if f:
                self.assertTrue(0 < f["low"] <= f["floor"] <= f["high"] <= row["price"])
                self.assertTrue(0 <= f["drop"] <= 100)
        self.assertFalse(
            assemble(rows, model, datetime(2027, 2, 1, tzinfo=VN))["quotes"]
        )
        self.assertIsNone(forecast(Panel([]), {"operator": "BL", "air": "VN"}, model))

    def test_monitor_ignores_early_departures(self):
        r = parse_calendar(calendar(), "HUI", "VJ", T)[0]
        obs = [r, {**r, "depart": "2027-01-02", "price": 1}]
        self.assertEqual(minima(obs, "2027-01-01")["HUI-VJ"]["price"], 610000)
        self.assertEqual(minima(obs, "2027-01-13"), {})


if __name__ == "__main__":
    unittest.main()
