"""Combine the last archived days with an on-demand calendar refresh."""

import json
import os
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from pathlib import Path
from threading import Lock
from urllib.request import urlopen

from airfare.model import FEATURES, Panel, forecast, group_latest
from airfare.observations import disputed, references
from airfare.outlook import build
from airfare.pricing import price_quote
from airfare.source import collect, now_vn, read_csv
from airfare.verification import apply_checks

DATA = Path(__file__).resolve().parents[1] / "data"
ARCHIVE = "https://raw.githubusercontent.com/datn19/tdatvemb/fare-data/"
BOOKING = json.loads((DATA / "booking.json").read_text())
LOCK = Lock()
CACHE = {}


def bundle():
    return read_csv((DATA / "observations.csv").read_text()), json.loads(
        (DATA / "model.json").read_text()
    )


def load_archive():
    if not os.environ.get("VERCEL") and not os.environ.get("USE_ARCHIVE"):
        local = DATA.parent / ".cache" / "monitor.json"
        if local.is_file():
            rows = read_csv(json.loads(local.read_text())["csv"])
            if rows:
                return (rows, bundle()[1], True)
        return (*bundle(), False)
    try:
        with urlopen(ARCHIVE + "archive.json", timeout=5) as resp:
            archive = json.loads(resp.read(8_000_000))
        rows, model = read_csv(archive["csv"]), archive["model"]
        if (
            not rows
            or model["features"] != FEATURES
            or not 1 <= len(model["trees"]) <= 128
        ):
            raise ValueError("Incompatible archive")
        model = model if model.get("version") == 2 else bundle()[1]
        model["carrierChecks"] = archive.get("checks", [])
        model["booking"] = archive.get("booking", BOOKING)
        return rows, model, True
    except (KeyError, ValueError, TypeError, OSError):
        return (*bundle(), False)


def assemble(rows, model, now, missing=(), mode="saved", archive=False):
    captures = [r for r in rows if datetime.fromisoformat(r["at"]) <= now]
    rows = group_latest(captures)
    panel = Panel.bestprice(rows)
    latest, history = {}, {}
    for r in sorted(rows, key=lambda row: row["at"]):
        group = r["dest"] + "-" + r["air"]
        latest[group] = r["at"]
        if r["operator"] == r["air"] and not disputed(r):
            key = group + "-" + r["depart"]
            history.setdefault(key, []).append([r["at"][:10], r["price"]])
    quotes = []
    conflicts = []
    for row in rows:
        group = row["dest"] + "-" + row["air"]
        if (
            row["at"] != latest[group]
            or date.fromisoformat(row["depart"]) <= now.date()
        ):
            continue
        if disputed(row):
            conflicts.append({k: row[k] for k in ("air", "dest", "depart")})
            continue
        prediction = forecast(panel, row, model)
        quotes.append(
            {
                **row,
                "forecast": prediction,
                "pricing": price_quote(row, prediction),
                "history": history.get(group + "-" + row["depart"], [])
                if row["operator"] == row["air"]
                else [],
            }
        )
    quotes, checks = apply_checks(quotes, now, model.get("carrierChecks"))
    observations = references(now, model.get("carrierChecks"))
    outlook = build(
        captures,
        quotes,
        observations,
        model.get("carrierChecks", []),
        now,
        mode,
        missing,
        model.get("booking", BOOKING),
        {
            (c["dest"], c["air"], c["depart"])
            for c in checks.values()
            if c["kind"] == "noEconomy"
        },
    )
    return {
        "outlook": outlook,
        "checks": checks,
        "observations": observations,
        "conflicts": conflicts,
        "source": "BestPrice",
        "generated": now.isoformat(),
        "mode": mode,
        "archived": archive,
        "missing": list(missing),
        "quotes": quotes,
        "model": {
            k: v
            for k, v in model.items()
            if k not in ("trees", "carrierChecks", "booking")
        },
    }


def refresh():
    now = now_vn()
    with ThreadPoolExecutor(max_workers=2) as pool:
        historical = pool.submit(load_archive)
        live, missing = collect(now)
        rows, model, remote = historical.result()
    state = "partial" if live and missing else "live" if live else "saved"
    try:
        return assemble(rows + live, model, now, missing, state, remote)
    except (KeyError, TypeError, ArithmeticError, IndexError, ValueError):
        if not remote:
            raise
        rows, model = bundle()
        return assemble(rows + live, model, now, missing, state, False)


def get_fares():
    with LOCK:
        if (
            CACHE.get("expires", 0) < time.monotonic()
            or CACHE["result"]["outlook"]["asOf"] != now_vn().date().isoformat()
        ):
            result = refresh()
            CACHE.update(
                result=result,
                expires=time.monotonic() + (810 if result["mode"] == "live" else 90),
            )
        return CACHE["result"]
