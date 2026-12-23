import unittest
from datetime import datetime, timedelta

from airfare.pricing import estimate
from airfare.source import VN
from airfare.verification import apply_checks, validate
from scripts.check_vn import read_levels, read_result
from scripts.watch import compare, minima

STAMP = datetime(2026, 12, 23, 18, 35, tzinfo=VN)
BASE = {
    "dest": "DAD",
    "air": "VN",
    "price": 1029000,
    "operator": "BL",
    "depart": "2027-01-24",
    "flight": "VN6528",
    "at": STAMP.isoformat(),
}


class TestVerification(unittest.TestCase):
    def test_direct_replaces_partner_and_is_not_added_to_base(self):
        quotes, checks = apply_checks(
            [{**BASE, "pricing": estimate("VN", BASE["price"], STAMP.date())}], STAMP
        )
        q = next(
            q for q in quotes if q["dest"] == "DAD" and q["depart"] == BASE["depart"]
        )
        self.assertEqual(
            (q["operator"], q["flight"], q["pricing"]["total"]),
            ("VN", "VN148", 1528181),
        )
        self.assertFalse(q["pricing"]["estimated"])
        self.assertIsNone(q["price"])
        self.assertIsNone(q["forecast"])
        self.assertEqual(checks["DAD-2027-01-24"]["levels"]["4"], 2713181)
        self.assertEqual(minima([q], "2026-12-23")["DAD-VN"]["total"], 1528181)

    def test_unclassified_calendar_cannot_identify_cabin(self):
        q = {
            **BASE,
            "operator": "VN",
            "depart": "2027-01-22",
            "flight": "VN7100",
            "price": 749000,
            "pricing": estimate("VN", 749000, STAMP.date()),
        }
        quotes, _ = apply_checks([q], STAMP)
        result = next(r for r in quotes if r["flight"] == q["flight"])
        self.assertTrue(result["conflict"])
        self.assertFalse(minima([result], "2026-12-23"))

    def test_stale_future_and_business_filtered(self):
        self.assertFalse(apply_checks([], STAMP + timedelta(hours=1))[1])
        self.assertFalse(apply_checks([], STAMP - timedelta(hours=1))[1])
        q = {**BASE, "dest": "HUI", "depart": "2027-01-30", "price": 4299000}
        self.assertFalse(
            any(row["depart"] == q["depart"] for row in apply_checks([q], STAMP)[0])
        )

    def test_strict_validation(self):
        _, observed = apply_checks([], STAMP)
        q = observed["HUI-2027-01-13"]
        for patch in (
            {"total": 0},
            {"levels": {"6": q["total"]}},
            {"flight": "BL1234"},
            {"at": "2026-02-31T18:00:00+07:00"},
            {"air": "VJ"},
            {"dep": "25:10"},
        ):
            self.assertFalse(validate({**q, **patch}))

    def test_rendered_tax_inclusive_contract(self):
        # Extracts from the publicly rendered one-passenger result, no session data.
        rendered = """
        Một chiều từ TP. Hồ Chí Minh đến Huế
        Giá dưới đây đã bao gồm thuế, phí
        - radio "Thứ Tư, 13 tháng 1, 2027 1.528.181 VND giá rẻ nhất"
        Dưới đây là 7 chuyến bay từ TP. Hồ Chí Minh đến Huế khởi hành vào Thứ Tư, 13 tháng 1, 2027.
        Ngày khởi hành ngày mai vào lúc 05:45Ngày đến vào lúc 07:15Chuyến bay này có 0 điểm dừng.
        - generic: VN 6508 Khai thác bởi Pacific Airlines
        - tab "PHỔ THÔNG từ 1.200.181 VND Chi tiết giá vé"
        Ngày khởi hành vào lúc 20:30Ngày đến vào lúc 22:00Chuyến bay này có 0 điểm dừng.
        - generic: VN 1376 Khai thác bởi Vietnam Airlines
        - tab "PHỔ THÔNG từ 1.528.181 VND giá vé rẻ nhất Chi tiết giá vé"
        - tab "THƯƠNG GIA từ 2.875.181 VND Chi tiết giá vé"
        - radio "1.528.181VND Phổ Thông Tiết Kiệm"
        - radio "2.875.181VND Thương Gia Linh Hoạt"
        """
        args = ("HUI", "2027-01-13", STAMP.isoformat())
        rows, _ = read_result(rendered, *args)
        self.assertEqual((rows[-1]["flight"], rows[-1]["total"]), ("VN1376", 1528181))
        self.assertEqual(read_levels(rendered), {"1": 1528181})
        self.assertEqual(
            read_result(rendered.replace("đã bao gồm", "chưa gồm"), *args)[0], []
        )
        self.assertEqual(read_result(rendered, "DAD", *args[1:])[0], [])

    def test_missing_dates_and_rounding_migration_are_not_alerts(self):
        old = {
            "HUI-VN": {
                "price": 889000,
                "days": ["2027-01-13"],
                "estimatedTotal": 1528301,
            }
        }
        match = {"HUI-VN": {"price": 889000, "days": ["2027-01-13"], "total": 1528181}}
        self.assertFalse(compare(match, old, [], "2026-12-23")[0])
        higher = {
            "HUI-VN": {"price": 1029000, "days": ["2027-01-15"], "total": 1679181}
        }
        self.assertFalse(compare(higher, match, [], "2026-12-23")[0])
        self.assertTrue(compare(match, higher, [], "2026-12-23")[0])


class TestCarrierHistory(unittest.TestCase):
    def test_conflicts_quarantined_without_inventing_total(self):
        from airfare.model import Panel
        from airfare.observations import disputed, references
        from airfare.service import assemble, bundle

        stamp = STAMP.replace(hour=23)
        row = {
            "air": "VJ",
            "operator": "VJ",
            "dest": "HUI",
            "depart": "2027-01-13",
            "at": stamp.isoformat(),
            "price": 610000,
            "flight": "VJ314",
        }
        self.assertTrue(disputed(row))
        self.assertTrue(disputed({**row, "depart": "2027-01-16"}))
        for changes in [
            {"dest": "DAD"},
            {"price": 740000},
            {"depart": "2027-01-18"},
            {"air": "VN"},
            {"verified": True},
        ]:
            self.assertFalse(disputed({**row, **changes}))
        self.assertFalse(Panel.bestprice([row]).prices)
        payload = assemble([row], bundle()[1], stamp, mode="live")
        self.assertEqual(payload["quotes"], [])
        self.assertEqual(
            payload["conflicts"], [{"air": "VJ", "dest": "HUI", "depart": "2027-01-13"}]
        )
        history = {r["depart"]: r for r in references(stamp) if r["air"] == "VJ"}
        self.assertEqual(history["2027-01-13"]["from"], 740000)
        self.assertFalse(history["2027-01-13"]["flights"])
        self.assertNotIn("total", history["2027-01-13"])
        self.assertEqual(
            [r["flight"] for r in history["2027-01-15"]["flights"]],
            ["VJ308", "VJ306", "VJ314"],
        )
        self.assertFalse(references(stamp.replace(year=2027, month=2)))
