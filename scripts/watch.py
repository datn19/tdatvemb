"""Check minima within the 11–31 January window and keep local monitoring state."""

import json
from datetime import date
from pathlib import Path

from airfare.model import group_latest
from airfare.pricing import estimate
from airfare.service import bundle
from airfare.source import collect, now_vn, read_csv, serialize


def minima(rows, today):
    groups = {}
    for row in rows:
        if (
            row["operator"] != row["air"]
            or not "2027-01-11" <= row["depart"] <= "2027-01-31"
            or row["depart"] <= today
        ):
            continue
        group = row["dest"] + "-" + row["air"]
        groups.setdefault(group, []).append(row)
    output = {}
    for group, values in groups.items():
        lowest = min(r["price"] for r in values)
        days = sorted({r["depart"] for r in values if r["price"] == lowest})
        output[group] = {
            "price": lowest,
            "days": days,
            "estimatedTotal": estimate(
                group.split("-")[1], lowest, date.fromisoformat(today)
            )["total"],
        }
    return output


def check():
    path = Path(__file__).resolve().parents[1] / ".cache" / "monitor.json"
    stamp = now_vn()
    fresh, missing = collect(stamp)
    base = bundle()[0]
    previous = (
        json.loads(path.read_text())
        if path.exists()
        else {"minima": minima(base, "2026-12-23"), "csv": serialize(base)}
    )
    current = minima(fresh, stamp.date().isoformat())
    changes = {}
    latest = previous["minima"]
    for group, entry in current.items():
        old = latest.get(group)
        if old and entry["price"] > old["price"]:
            seen = {
                r["depart"] for r in fresh if r["dest"] + "-" + r["operator"] == group
            }
            if any(d > stamp.date().isoformat() and d not in seen for d in old["days"]):
                continue
        if old and (
            old["price"] != entry["price"]
            or old.get("estimatedTotal", entry["estimatedTotal"])
            != entry["estimatedTotal"]
            or set(entry["days"]) - set(old["days"])
        ):
            changes[group] = {"previous": old, "current": entry}
        latest[group] = entry
    if fresh:
        path.parent.mkdir(exist_ok=True)
        rows = group_latest(read_csv(previous["csv"]) + fresh)
        temp = path.with_suffix(".tmp")
        temp.write_text(json.dumps({"minima": latest, "csv": serialize(rows)}))
        temp.replace(path)
    print(
        json.dumps(
            {
                "checked": stamp.isoformat(),
                "missing": missing,
                "fresh": current,
                "changes": changes,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    check()
