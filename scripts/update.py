"""Save a complete day panel incrementally, then update the static fallback and archive."""

import argparse
import json
from pathlib import Path

from airfare.model import group_latest
from airfare.service import DATA, assemble, bundle
from airfare.source import collect, now_vn, read_csv, serialize
from airfare.verification import CHECKS, merge_checks

ROOT = DATA.parent


def update(archive=None, offline=False, retrain=True, checks_file=None):
    path = DATA / "observations.csv"
    rows = read_csv(path.read_text())
    now = now_vn()
    checks = json.loads(CHECKS.read_text())
    if archive and archive.exists():
        old = json.loads(archive.read_text())
        rows.extend(read_csv(old["csv"]))
        checks = merge_checks(checks, old.get("checks", []))
    if checks_file and checks_file.exists():
        checks = merge_checks(checks, json.loads(checks_file.read_text()))

    if not offline:
        fresh, missing = collect(now)
        if not fresh:
            raise SystemExit("No new quotes. Skipping publication.")
        print("Received", len(fresh), "quotes. Unavailable:", missing)
        rows.extend(fresh)
    unique = {(r["at"], r["dest"], r["air"], r["depart"]): r for r in rows}
    rows = group_latest(unique.values())
    path.write_text(serialize(rows))
    if retrain:
        from scripts.training import train

        train()
    rows, model = bundle()
    snapshot = assemble(rows, {**model, "carrierChecks": checks}, now)
    (ROOT / "public" / "snapshot.json").write_text(
        json.dumps(snapshot, separators=(",", ":")) + "\n"
    )
    if archive:
        archive.write_text(
            json.dumps(
                {"csv": path.read_text(), "model": model, "checks": checks},
                separators=(",", ":"),
            )
            + "\n"
        )
    print(len(rows), "archived,", len(snapshot["quotes"]), "current")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--checks", type=Path)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--skip-training", action="store_true")
    args = parser.parse_args()
    update(args.archive, args.offline, not args.skip_training, args.checks)
