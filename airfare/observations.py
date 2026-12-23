"""Non-live observations. Never supply a price, timestamp or flight to a live quote."""

import json

from airfare.verification import CHECKS, merge_checks

RECORDS = json.loads(CHECKS.with_name("carrier_observations.json").read_text())


def _screens():
    for report in RECORDS:
        if (report["origin"], report["air"], report["currency"], report["adults"]) != (
            "SGN",
            "VJ",
            "VND",
            1,
        ):
            continue
        for row in report["days"]:
            yield (
                (report["dest"], report["air"], row["depart"]),
                (report["receivedOn"], row),
            )


SCREENS = dict(_screens())


def disputed(q):
    """Quarantine only the contradicted amount on that exact route and day.

    A repeated fetch of the same BestPrice calendar is not new evidence.
    """
    if q.get("verified"):
        return False
    report = SCREENS.get((q["dest"], q["air"], q["depart"]))
    if not report:
        return False
    received, row = report
    return (
        q["at"][:10] >= received
        and row.get("disputedBase") is not None
        and q.get("price") == row["disputedBase"]
        and q["price"] != row["from"]
    )


def references(now, archive=None):
    today = now.date().isoformat()
    out = []
    for (dest, air, depart), (received, row) in SCREENS.items():
        if received <= today < depart:
            out.append(
                {
                    "air": air,
                    "dest": dest,
                    "depart": depart,
                    "receivedOn": received,
                    "source": "carrier_screen",
                    "from": row["from"],
                    "flights": row.get("flights", []),
                }
            )
    for r in merge_checks(json.loads(CHECKS.read_text()), archive):
        if r["kind"] == "flight" and r["at"] <= now.isoformat() and today < r["depart"]:
            out.append({**r, "source": "carrier_history"})
    return out
