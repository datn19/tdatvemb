"""Keep public carrier checks separate from the model's pre-tax observations."""

import json
import re
from datetime import datetime, timedelta
from pathlib import Path

CHECKS = Path(__file__).resolve().parents[1] / "data" / "checks.json"
CHECK_TTL = timedelta(hours=6)


def _amount(value):
    return type(value) is int and 100_000 <= value <= 20_000_000


def validate(r):
    """Allow only expected, structured data into the UI, never provider HTML."""
    if (
        not isinstance(r, dict)
        or r.get("air") != "VN"
        or r.get("dest") not in ("DAD", "HUI")
    ):
        return False
    if not re.fullmatch(r"2027-01-(1[1-9]|2[0-9]|3[01])", str(r.get("depart"))):
        return False
    if not re.fullmatch(r"202[67]-\d\d-\d\dT\d\d:\d\d:\d\d\+07:00", str(r.get("at"))):
        return False
    try:
        datetime.fromisoformat(r["at"])
    except ValueError:
        return False
    if r.get("kind") == "noEconomy":
        return r.get("total") is None
    if not _amount(r.get("total")):
        return False
    if r.get("kind") == "calendar":
        return True
    if r.get("kind") != "flight" or not re.fullmatch(
        "VN[0-9]{2,4}", str(r.get("flight"))
    ):
        return False
    if not all(
        re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(r.get(k))) for k in ("dep", "arr")
    ):
        return False
    levels = r.get("levels", {})
    return isinstance(levels, dict) and all(
        k in list("012345") and _amount(v) and v >= r["total"]
        for k, v in levels.items()
    )


def merge_checks(*sources):
    latest = {}
    for rows in sources:
        if not isinstance(rows, list):
            continue
        for r in rows:
            if not validate(r):
                continue
            key = (r["dest"], r["depart"])
            prior = latest.get(key)
            # A calendar cannot replace detailed observations unless it is newer
            # and contradicts them, or the observation is outside the current cycle.
            if prior and prior["at"] >= r["at"]:
                continue
            if (
                prior
                and prior["kind"] == "flight"
                and r["kind"] == "calendar"
                and prior["total"] == r["total"]
                and datetime.fromisoformat(r["at"])
                - datetime.fromisoformat(prior["at"])
                < CHECK_TTL
            ):
                continue
            latest[key] = r
    return list(latest.values())


def apply_checks(quotes, now, checks=None):
    recent = {}
    for check in merge_checks(json.loads(CHECKS.read_text()), checks):
        try:
            at = datetime.fromisoformat(check["at"])
        except ValueError:
            continue
        if not (
            timedelta(0) <= now - at < CHECK_TTL
            and now.date() == at.date()
            and check["depart"] > now.date().isoformat()
        ):
            continue
        recent[check["dest"] + "-" + check["depart"]] = check
    # Never treat a calendar's unclassified minimum as a confirmed flight or cabin.
    by_day = {q["dest"] + "-" + q["depart"]: q for q in quotes if q["air"] == "VN"}
    output = [q for q in quotes if q["air"] != "VN"]
    for key in sorted(set(by_day) | set(recent)):
        q = by_day.get(key)
        c = recent.get(key)
        if c and c["kind"] == "noEconomy":
            continue
        if not c or c["kind"] == "calendar":
            if q:
                if c and q["pricing"]["total"] != c["total"]:
                    q["conflict"] = True
                output.append(q)
            continue
        # A direct observed fare supplants a partner fare, without inventing a
        # pre-tax target or transferring a prediction between different products.
        matched = (
            q
            and q["operator"] == "VN"
            and q["pricing"]["total"] == c["total"]
            and q["flight"] == c["flight"]
        )
        if not matched:
            q = {"price": None, "history": [], "forecast": None, "pricing": {}}
        q.update(
            air="VN",
            operator="VN",
            dest=c["dest"],
            depart=c["depart"],
            flight=c["flight"],
            at=c["at"],
        )
        q["pricing"].update(estimated=False, issued=c["at"][:10], total=c["total"])
        q["verified"] = True
        output.append(q)
    return output, recent
