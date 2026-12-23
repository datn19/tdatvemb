"""Direct forecasts for a fixed departure. Inference uses only the standard library."""

from datetime import date, timedelta
from statistics import median

from airfare.pricing import estimate

DAY = timedelta(days=1)
FEATURES = [
    "lead",
    "horizon",
    "target_lead",
    "origin_dow",
    "purchase_dow",
    "departure_dow",
    "weekend_purchase",
    "weekend_departure",
    "departure_holiday_distance",
    "purchase_holiday_distance",
    "departure_peak",
    "days_to_tet",
    "hue",
    "relative_price",
    "rank",
    "change_1",
    "change_7",
    "change_14",
    "change_30",
    "has_1",
    "has_7",
    "has_14",
    "has_30",
    "observed_days",
]
HOLIDAYS = tuple(
    date.fromisoformat(x)
    for x in (
        "2025-01-01",
        "2025-01-29",
        "2025-04-30",
        "2025-05-01",
        "2025-09-02",
        "2026-01-01",
        "2026-02-17",
        "2026-04-30",
        "2026-05-01",
        "2026-09-02",
        "2027-01-01",
        "2027-02-06",
        "2027-04-30",
        "2027-05-01",
        "2027-09-02",
    )
)


def distance(day):
    return min(abs((holiday - day).days) for holiday in HOLIDAYS)


def features(dest, depart, origin, target, total, days, peers):
    """Same-market comparisons are cross-sectional. Lags use this departure only."""
    before = [days.get(origin - n * DAY) for n in (1, 7, 14, 30)]
    holiday = distance(depart)
    return [
        (depart - origin).days,
        (target - origin).days,
        (depart - target).days,
        origin.weekday(),
        target.weekday(),
        depart.weekday(),
        int(target.weekday() >= 5),
        int(depart.weekday() >= 5),
        holiday,
        distance(target),
        int(holiday <= 7),
        (date(2025, 1, 29) - depart).days
        if depart.year == 2025
        else (date(2027, 2, 6) - depart).days,
        int(dest == "HUI"),
        total / median(peers),
        sum(p < total for p in peers) / len(peers),
        *(total / p - 1 if p else 0 for p in before),
        *(int(bool(p)) for p in before),
        sum(d <= origin for d in days),
    ]


def group(step):
    return "1–7" if step <= 7 else "8–14" if step <= 14 else "15+"


def ratio(model, x):
    if not model or not model["weight"]:
        return 1
    values = []
    for tree in model["trees"]:
        i = 0
        for _ in range(10):
            node = tree[i]
            if len(node) == 1:
                values.append(node[0])
                break
            feature, boundary, left, right = node
            i = left if x[feature] <= boundary else right
        else:
            raise ValueError("Invalid booking model")
    return 1 + model["weight"] * (sum(values) / len(values) - 1)


def attach(outlook, models):
    """One dated value per purchase day, until the day before departure."""
    origin = date.fromisoformat(outlook["asOf"])
    for item in outlook["items"]:
        air, dest = item["air"], item["dest"]
        depart = date.fromisoformat(item["depart"])
        model = models.get(air)
        raw = item["carrierHistory"] if item["source"] == "carrier" else item["history"]
        days = {
            date.fromisoformat(at[:10]): value
            for at, value in raw
            if at[:10] <= outlook["asOf"]
        }
        peers = [
            q["total"]
            for q in outlook["items"]
            if q["air"] == air
            and q["dest"] == dest
            and q["kind"] != "predicted"
            and q["at"][:10] == outlook["asOf"]
        ] or [item["total"]]
        path = []
        margins = {}
        total = item["total"]
        for step in range(1, (depart - origin).days):
            target = origin + step * DAY
            x = features(dest, depart, origin, target, total, days, peers)
            # Transfer relative changes, never the absolute level of a different route.
            value = round(total * ratio(model, x))
            if item["base"]:
                value += (
                    estimate(air, item["base"], target)["total"]
                    - estimate(air, item["base"], origin)["total"]
                )
            path.append(max(1, value))
            band = model.get("bands", {}).get(group(step)) if model else None
            if (
                band
                and step <= band["maxStep"]
                and x[0] <= model["maxLead"]
                and item["kind"] != "predicted"
            ):
                margins[str(step)] = round(total * band["error"])
        item["margins"] = margins
        item["path"] = path
        item["extended"] = not model or (depart - origin).days > model["maxLead"]
    outlook["booking"] = {
        air: {k: v for k, v in model.items() if k != "trees"}
        for air, model in models.items()
    }


def timeline(payload, dest, departure, start=None, end=None):
    """Date-keyed API view; same data as the browser's full calendar payload."""
    outlook = payload["outlook"]
    today = date.fromisoformat(outlook["asOf"])
    depart = date.fromisoformat(departure)
    first = date.fromisoformat(start) if start else today
    last = date.fromisoformat(end) if end else depart - DAY
    if (
        dest not in ("HUI", "DAD")
        or (depart.year, depart.month) != (2027, 1)
        or not today <= first <= last < depart
    ):
        raise ValueError("Invalid purchase interval")
    rows = [
        q for q in outlook["items"] if q["dest"] == dest and q["depart"] == departure
    ]
    days = []
    for offset in range((first - today).days, (last - today).days + 1):
        day = today + DAY * offset
        point = {
            "purchase_date": day.isoformat(),
            "days_before_departure": (depart - day).days,
            "fares": {},
        }
        for item in rows:
            values = [item["total"], *item["path"]]
            margin = item["margins"].get(str(offset))
            point["fares"][item["air"]] = {
                "interval_vnd": [
                    max(1, values[offset] - margin),
                    values[offset] + margin,
                ]
                if margin
                else None,
                "total_price": values[offset],
                "kind": "predicted" if offset else item["kind"],
                "change_vnd": values[offset] - values[offset - 1] if offset else None,
                "anchor_source": item["source"],
                "observed_at": item["at"],
            }
        days.append(point)
    return {
        "origin": "SGN",
        "destination": dest,
        "departure_date": departure,
        "as_of": outlook["asOf"],
        "generated": payload["generated"],
        "mode": payload["mode"],
        "currency": "VND",
        "days": days,
        "models": outlook["booking"],
    }
