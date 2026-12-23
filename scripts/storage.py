"""Append-only fare storage on the fare-data branch. One price per capture and day."""

import json
import sqlite3
import subprocess
from pathlib import Path

from airfare.source import COLUMNS, read_csv, serialize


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
    db.close()
    return csv, snapshots
