"""Compare public fares with taxes for the same departure window as the app."""

import json
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.request import urlopen

from airfare.model import group_latest
from airfare.observations import disputed
from airfare.pricing import estimate
from airfare.service import bundle
from airfare.source import collect, now_vn, read_csv, serialize
from airfare.verification import apply_checks

API = "https://tdatvemb.vercel.app/api/fares"


def minima(rows, today):
    groups = {}
    for row in rows:
        if (
            row["operator"] != row["air"]
            or row.get("conflict")
            or not "2027-01-11" <= row["depart"] <= "2027-01-31"
            or row["depart"] <= today
        ):
            continue
        price = row.get("pricing") or estimate(
            row["air"], row["price"], date.fromisoformat(today)
        )
        groups.setdefault(row["dest"] + "-" + row["air"], []).append(
            (price["total"], row)
        )
    result = {}
    for key, fares in groups.items():
        low = min(v for v, _ in fares)
        wins = [r for v, r in fares if v == low]
        verified = [
            {"day": r["depart"], "at": r["at"], "flight": r["flight"]}
            for r in wins
            if r.get("verified") and r["pricing"].get("estimated") is False
        ]
        result[key] = {
            "days": sorted({r["depart"] for r in wins}),
            "price": wins[0]["price"],
            "total": low,
            "confirmed": verified,
        }
        if len(verified) < len(wins):
            result[key]["estimatedTotal"] = low
    return result


def current_rows(stamp):
    """Reject offline, incomplete, stale and mismatched data before comparing."""
    try:
        with urlopen(API, timeout=18) as resp:
            state = json.loads(resp.read(5_000_000))
        age = stamp - datetime.fromisoformat(state["generated"])
        if state["mode"] not in ("live", "partial") or not -timedelta(
            minutes=1
        ) <= age < timedelta(minutes=45):
            raise ValueError("API cache is out of date")
        valid = []
        for r in state["quotes"]:
            if (
                r["dest"] + "-" + r["air"] in state["missing"]
                or r.get("conflict")
                or disputed(r)
            ):
                continue
            when = datetime.fromisoformat(r["at"])
            if when.date() == stamp.date() and -timedelta(
                minutes=1
            ) <= stamp - when < timedelta(hours=1):
                valid.append(r)
        if valid:
            return valid, state["missing"]
    except (OSError, TypeError, KeyError, ValueError):
        pass
    raw, missing = collect(stamp)
    rows, _ = apply_checks(
        [{**r, "pricing": estimate(r["air"], r["price"], stamp.date())} for r in raw],
        stamp,
    )
    return [
        r
        for r in rows
        if not r.get("conflict")
        and not disputed(r)
        and r["dest"] + "-" + r["air"] not in missing
        and stamp - datetime.fromisoformat(r["at"]) < timedelta(hours=1)
    ], missing


def compare(current, previous, fresh, today):
    changes = {}
    latest = dict(previous)
    for group, entry in current.items():
        old = latest.get(group)
        if old:
            # Recompute legacy totals once so a correction in rounding isn't a sale.
            before = old.get("total")
            if not before:
                before = estimate(
                    group.split("-")[1], old["price"], date.fromisoformat(today)
                )["total"]
            if entry["total"] > before:
                seen = {
                    r["depart"]
                    for r in fresh
                    if r["dest"] + "-" + r["operator"] == group
                    and not r.get("conflict")
                }
                if any(d > today and d not in seen for d in old["days"]):
                    continue
            if before != entry["total"] or set(entry["days"]) - set(old["days"]):
                changes[group] = {
                    "previous": {**old, "total": before},
                    "current": entry,
                }
        latest[group] = entry
    return changes, latest


def check():
    path = Path(__file__).resolve().parents[1] / ".cache" / "monitor.json"
    stamp = now_vn()
    today = stamp.date().isoformat()
    fresh, missing = current_rows(stamp)
    base = bundle()[0]
    previous = (
        json.loads(path.read_text())
        if path.exists()
        else {"minima": minima(base, "2026-12-23"), "csv": serialize(base)}
    )
    current = minima(fresh, today)
    changes, latest = compare(current, previous["minima"], fresh, today)
    if fresh:
        path.parent.mkdir(exist_ok=True)
        # Do not insert a carrier total, or a reconstructed base, into model history.
        base_rows = [
            {k: r[k] for k in base[0]}
            for r in fresh
            if r.get("price") and not r.get("verified")
        ]
        rows = group_latest(read_csv(previous["csv"]) + base_rows)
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
