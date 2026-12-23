"""Save a complete day panel incrementally, then update the static fallback and archive."""

import argparse
import json
from pathlib import Path

from airfare.model import group_latest
from airfare.service import BOOKING, DATA, assemble, bundle
from airfare.source import collect, now_vn, read_csv, serialize
from airfare.verification import CHECKS, validate
from scripts.storage import persist

ROOT = DATA.parent


def update(archive=None, offline=False, retrain=True, checks_file=None):
    path = DATA / "observations.csv"
    rows = read_csv(path.read_text())
    now = now_vn()
    checks = json.loads(CHECKS.read_text())
    all_checks = list(checks)
    if archive and archive.exists():
        old = json.loads(archive.read_text())
        rows.extend(read_csv(old["csv"]))
        all_checks.extend(old.get("checks", []))
    if checks_file and checks_file.exists():
        all_checks.extend(json.loads(checks_file.read_text()))

    if not offline:
        fresh, missing = collect(now)
        if not fresh and not (
            checks_file
            and checks_file.exists()
            and any(validate(c) for c in json.loads(checks_file.read_text()))
        ):
            raise SystemExit("No new quotes. Skipping publication.")
        print("Received", len(fresh), "quotes. Unavailable:", missing)
        rows.extend(fresh)
    unique = {(r["at"], r["dest"], r["air"], r["depart"]): r for r in rows}
    raw = list(unique.values())
    if archive:
        csv, all_checks = persist(
            archive.with_name("fares.sqlite"),
            raw,
            [c for c in all_checks if validate(c)],
        )
        raw = read_csv(csv)
    rows = group_latest(raw)
    path.write_text(serialize(rows))
    booking = BOOKING
    if retrain:
        from scripts.booking_model import train as train_booking
        from scripts.training import train

        train()
        booking = train_booking(rows)
    rows, model = bundle()
    snapshot = assemble(
        raw, {**model, "carrierChecks": all_checks, "booking": booking}, now
    )
    (ROOT / "public" / "snapshot.json").write_text(
        json.dumps(snapshot, separators=(",", ":")) + "\n"
    )
    if archive:
        archive.write_text(
            json.dumps(
                {"csv": csv, "model": model, "checks": all_checks, "booking": booking},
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
