"""Tax-inclusive comparison layer. Its estimates never enter source history or alerts."""

from collections import defaultdict
from datetime import date, datetime, timedelta
from statistics import median

from airfare.observations import disputed
from airfare.pricing import estimate
from airfare.verification import validate

TET = date(2027, 2, 6)
DAY = timedelta(days=1)


def neighbors(target, support, today):
    """Nearest dates on the same route and carrier; account for the pre-Tet ramp."""

    def distance(d):
        same_weekday = d.weekday() == target.weekday()
        weekend = (d.weekday() >= 5) == (target.weekday() >= 5)
        # Scale lead time and distance to the holiday more strongly near travel.
        lead = abs((d - target).days) / max(1, (target - today).days)
        holiday = abs((d - target).days) / max(1, (TET - target).days)
        return (
            (abs((d - target).days) + 1)
            * (1 + lead + holiday)
            * (1 if same_weekday else 1.2 if weekend else 1.6)
        )

    dates = sorted((d for d in support if d != target), key=distance)[:5]
    if not dates:
        return None
    weights = [1 / distance(d) ** 2 for d in dates]
    prices = [support[d] for d in dates]
    level = sum(p * w for p, w in zip(prices, weights)) / sum(weights)
    left = [d for d in support if d < target]
    right = [d for d in support if d > target]
    if left and right:
        a, b = max(left), min(right)
        linear = support[a] + (support[b] - support[a]) * (target - a) / (b - a)
        level = median([linear, level])
    elif len(prices) >= 3:
        # Outside coverage, favor the nearest days and do not extrapolate a spike.
        level = median([level, median(prices[:3])])
    return round(level / 1000) * 1000


def errors(support, today):
    # Leave one entire departure date out; not a temporal test of purchase forecasts.
    if len(support) < 8:
        return None
    residuals = sorted(
        abs(v - neighbors(d, support, today)) for d, v in support.items()
    )
    return {
        "n": len(residuals),
        "mae": round(sum(residuals) / len(residuals)),
        "spread": residuals[(len(residuals) - 1) * 4 // 5],
    }


def purchase(row, base, forecast, today, changes):
    """First week from the forest. Later days use matched historical price ratios."""
    depart = date.fromisoformat(row["depart"])
    limit = min(30, (depart - today).days - 1)
    path = []
    daily = (forecast or {}).get("daily", [])
    steps = min(limit, len(daily))
    anchor = daily[steps - 1] if steps else base
    ratio = 1
    coverage = max(
        (int(k.split("-")[1]) for k in changes if k.startswith(row["air"] + "-")),
        default=0,
    )
    start = max(steps, (depart - today).days - coverage)
    matched = 0
    for i in range(1, limit + 1):
        if i <= steps:
            price = estimate(row["air"], daily[i - 1], today + i * DAY)["total"]
        else:
            # A supported lead-time ratio only uses pairs from the same departure.
            lead = (depart - today).days - start
            sample = changes.get(f"{row['air']}-{lead}-{i - start}")
            if sample and sample[1] >= 8:
                ratio = sample[0]
                matched += 1
            if anchor:
                price = estimate(row["air"], round(anchor * ratio), today + i * DAY)[
                    "total"
                ]
            else:
                price = round(row["total"] * ratio)
        path.append(price)
    row.update(path=path, forestDays=steps, matchedDays=matched)
    if steps:
        row["extended"] = forecast["extended"]
        row["local"] = forecast["local"]
        row["wait"] = forecast["wait"]
        row["floor"] = estimate(row["air"], forecast["floor"], today)["total"]


def build(
    rows, quotes, observations, checks, now, mode, missing, changes, unavailable=()
):
    today = now.date()
    result = []
    diagnostics = {}
    conflicts = {
        (r["dest"], r["air"], r["depart"], r["price"])
        for r in quotes
        if r.get("conflict")
    }
    history = defaultdict(dict)
    for r in rows:
        if r["operator"] != r["air"] or disputed(r):
            continue
        key = r["dest"], r["air"], r["depart"]
        if (*key, r["price"]) in conflicts or datetime.fromisoformat(r["at"]) > now:
            continue
        issued = date.fromisoformat(r["at"][:10])
        history[key][r["at"]] = estimate(r["air"], r["price"], issued)["total"]
    carrier_history = defaultdict(dict)
    for c in [*checks, *observations]:
        if c.get("kind") == "flight" and validate(c) and c["at"] <= now.isoformat():
            carrier_history[c["dest"], c["air"], c["depart"]][c["at"]] = c["total"]
    direct = {(r["dest"], r["air"], r["depart"]): r for r in observations}
    market = {
        (r["dest"], r["air"], r["depart"]): r
        for r in quotes
        if r["air"] == r["operator"] and not r.get("conflict")
    }
    days = [date(2027, 1, i) for i in range(1, 32) if date(2027, 1, i) > today]
    for dest in ("HUI", "DAD"):
        for air in ("VJ", "VN"):
            group = dest + "-" + air
            anchors = {}
            meta = {}
            for d in days:
                if (dest, air, d.isoformat()) in unavailable:
                    continue
                key = (dest, air, d.isoformat())
                q = market.get(key)
                ref = direct.get(key)
                base = pred = None
                if q and q.get("verified") and not q["pricing"]["estimated"]:
                    total = q["pricing"]["total"]
                    at = q["at"]
                    kind = (
                        "actual"
                        if mode != "saved" and group not in missing
                        else "reference"
                    )
                    source = "carrier"
                    base = q["price"]
                    pred = q.get("forecast")
                elif (
                    ref
                    and ref.get("kind") == "flight"
                    and (
                        not q
                        or (
                            now - datetime.fromisoformat(ref["at"]) < DAY
                            and ref["total"] == q["pricing"]["total"]
                        )
                    )
                ):
                    total, at = ref["total"], ref["at"]
                    kind, source = "reference", "carrier"
                    if q:
                        base = q["price"]
                        pred = q.get("forecast")
                elif q and q.get("price"):
                    base = q["price"]
                    at = q["at"]
                    total = estimate(air, base, today)["total"]
                    kind, source = "reference", "bestprice"
                    if at[:10] == today.isoformat():
                        pred = q.get("forecast")
                elif ref and ref.get("from"):
                    # Only a scenario, never a tax-verified fare.
                    base = ref["from"]
                    total = estimate(air, base, today)["total"]
                    kind, source, at = "reference", "screen", ref["receivedOn"]
                elif history[key]:
                    at = max(history[key])
                    total = history[key][at]
                    kind, source = "reference", "cache"
                else:
                    continue
                if pred and (not q or q["at"][:10] != today.isoformat()):
                    pred = None
                anchors[d] = total
                meta[d] = (kind, source, at, base, pred)
            report = errors(anchors, today)
            diagnostics[group] = report
            if not anchors:
                continue
            for d in days:
                if (dest, air, d.isoformat()) in unavailable:
                    continue
                key = dest, air, d.isoformat()
                total = anchors.get(d)
                if total:
                    kind, source, at, base, pred = meta[d]
                else:
                    total = neighbors(d, anchors, today)
                    kind, source, at, base, pred = (
                        "predicted",
                        "neighbors",
                        max(v[2] for v in meta.values()),
                        None,
                        None,
                    )
                item = {
                    "dest": dest,
                    "air": air,
                    "depart": d.isoformat(),
                    "total": total,
                    "kind": kind,
                    "source": source,
                    "at": at,
                    "base": base,
                    "history": sorted(history[key].items()),
                    "carrierHistory": sorted(carrier_history[key].items()),
                }
                if report and report["spread"] and kind != "actual":
                    spread = report["spread"]
                    item.update(low=max(1, total - spread), high=total + spread)
                purchase(item, base, pred, today, changes)
                result.append(item)
    return {"items": result, "validation": diagnostics, "asOf": today.isoformat()}
