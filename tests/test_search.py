import os
import unittest
from datetime import datetime
from unittest.mock import patch

from airfare.search import parse_results, search
from airfare.source import VN

NOW = datetime(2026, 12, 23, 22, 10, tzinfo=VN)
DAY = "2027-01-15"
LEG = {
    "departure_airport": {"id": "SGN", "time": DAY + " 07:10"},
    "arrival_airport": {"id": "HUI", "time": DAY + " 08:35"},
    "airline": "Vietjet Air",
    "flight_number": "VJ 308",
    "travel_class": "Economy",
}
DATA = {
    "search_parameters": {
        "departure_id": "SGN",
        "arrival_id": "HUI",
        "outbound_date": DAY,
        "type": "2",
        "currency": "VND",
    },
    "search_metadata": {"status": "Success", "created_at": "2026-12-23 15:00:00 UTC"},
}


class SearchTest(unittest.TestCase):
    def test_strict_matching(self):
        offers = [
            {"flights": [{**LEG, **patch}], "price": price}
            for patch, price in [
                ({}, 1240000),
                ({}, 1230000),
                ({"travel_class": "Business"}, 120000),
                ({"plane_and_crew_by": "Some other airline"}, 170000),
                ({"flight_number": "VN 6508", "airline": "Vietnam Airlines"}, 121000),
                ({"arrival_airport": {"id": "DAD", "time": DAY + " 08:35"}}, 180000),
            ]
        ]
        result = parse_results({**DATA, "best_flights": offers}, "HUI", DAY, NOW)
        self.assertFalse(result["verified"])
        self.assertEqual([r["price"] for r in result["flights"]], [1230000])
        with self.assertRaises(ValueError):
            parse_results(DATA, "DAD", DAY, NOW)
        with self.assertRaises(ValueError):
            parse_results(DATA, "HUI", DAY, NOW.replace(hour=23))

    @patch.dict(os.environ, {"SERPAPI_KEY": ""})
    @patch("airfare.search.urlopen")
    def test_fail_closed(self, fetch):
        self.assertEqual(search("HUI", DAY, NOW)["error"], "not_configured")
        self.assertEqual(search("HUI", "2027-01-09", NOW)["error"], "invalid")
        fetch.assert_not_called()
