"""Append-only fare storage on the fare-data branch. One price per capture and day."""

import json
import sqlite3
import subprocess
from datetime import date
from pathlib import Path

from airfare.observations import disputed
from airfare.pricing import estimate
from airfare.source import COLUMNS, read_csv, serialize
from airfare.verification import validate
from scripts.check_vn import FARES


def older_captures(folder):
    # Recover observations that earlier versions retained only in Git history.
    if not (folder / ".git").exists():
        return

    def git(*args):
        return subprocess.check_output(["git", "-C", str(folder), *args], text=True)

    for commit in git("log", "-50", "--format=%H", "--", "archive.json").splitlines():
        try:
            yield from read_csv(
                json.loads(git("show", commit + ":archive.json"))["csv"]
            )
        except (subprocess.CalledProcessError, KeyError, ValueError):
            continue


def normalized(rows, checks):
    """Preserve the known product only. BestPrice doesn't identify fare class."""
    for row in rows:
        if row["air"] != row["operator"] or disputed(row):
            continue
        day = date.fromisoformat(row["at"][:10])
        total = estimate(row["air"], row["price"], day)["total"]
        yield (
            row["depart"],
            row["at"],
            row["air"],
            row["flight"],
            "SGN",
            row["dest"],
            None,
            total,
            (date.fromisoformat(row["depart"]) - day).days,
            "BestPrice",
            1,
        )
    for row in checks:
        if not validate(row) or row["kind"] != "flight":
            continue
        lead = (
            date.fromisoformat(row["depart"]) - date.fromisoformat(row["at"][:10])
        ).days
        if lead <= 0:
            continue
        levels = {FARES[int(k)]: price for k, price in row.get("levels", {}).items()}
        if row["total"] not in levels.values():
            levels["phổ thông đặc biệt" if row.get("premium") else "phổ thông"] = row[
                "total"
            ]
        for fare, total in levels.items():
            yield (
                row["depart"],
                row["at"],
                row["air"],
                row["flight"],
                "SGN",
                row["dest"],
                fare,
                total,
                lead,
                "Vietnam Airlines",
                0,
            )


def persist(path: Path, rows, checks):
    """Publish read-only CSV/JSON views. Never overwrite previous captures."""
    with sqlite3.connect(path) as db:
        db.row_factory = sqlite3.Row
        db.executescript("""
        CREATE TABLE IF NOT EXISTS quotes(
            at TEXT, dest TEXT, air TEXT, depart TEXT, flight TEXT, operator TEXT, price INTEGER CHECK(price>0),
            PRIMARY KEY(dest,air,depart,at)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS checks(
            dest TEXT, air TEXT, depart TEXT, at TEXT, payload TEXT,
            PRIMARY KEY(dest,air,depart,at)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS fare_snapshots(
          departure_date TEXT NOT NULL, observed_at TEXT NOT NULL, airline TEXT NOT NULL,
          flight_number TEXT NOT NULL, origin TEXT NOT NULL, destination TEXT NOT NULL,
          fare_class TEXT, total_price INTEGER NOT NULL CHECK(total_price>0),
          days_before_departure INTEGER NOT NULL CHECK(days_before_departure>0),
          source TEXT NOT NULL, estimated INTEGER NOT NULL CHECK(estimated IN (0,1))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS unique_capture ON fare_snapshots(
          departure_date, airline, origin, destination, observed_at, source,
          flight_number, COALESCE(fare_class,''));
        """)
        if not db.execute("SELECT 1 FROM quotes LIMIT 1").fetchone():
            rows = [*older_captures(path.parent), *rows]
        db.executemany(
            "INSERT OR IGNORE INTO quotes VALUES(?,?,?,?,?,?,?)",
            (tuple(r[k] for k in COLUMNS) for r in rows),
        )
        db.executemany(
            "INSERT OR IGNORE INTO checks VALUES(?,?,?,?,?)",
            (
                (r["dest"], r["air"], r["depart"], r["at"], json.dumps(r))
                for r in checks
            ),
        )
        csv = serialize([dict(r) for r in db.execute("SELECT * FROM quotes")])
        snapshots = [
            json.loads(r[0])
            for r in db.execute("SELECT payload FROM checks ORDER BY at")
        ]
        db.executemany(
            "INSERT OR IGNORE INTO fare_snapshots VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            normalized(read_csv(csv), snapshots),
        )
    db.close()
    return csv, snapshots
