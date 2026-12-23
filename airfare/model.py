"""Causal feature construction and small, dependency-free forest inference."""

from collections import defaultdict
from datetime import date, timedelta
from statistics import median

from airfare.observations import disputed

DAY = timedelta(days=1)
HORIZON = 7
FEATURES = [
    "days_left",
    "vietjet",
    "weekend",
    "relative_fare",
    "rank",
    "change_1d",
    "has_1d",
    "above_3d_low",
    "competitor",
    "hue",
]


def group_latest(rows):
    """A missing quote in a successful update is missing, never forward-filled."""
    batches = {}
    for row in rows:
        key = (row["dest"], row["air"], row["at"][:10])
        batches[key] = max(batches.get(key, ""), row["at"])
    return [r for r in rows if batches[r["dest"], r["air"], r["at"][:10]] == r["at"]]


class Panel:
    """One source and price definition per panel. Key is (destination, carrier, departure)."""

    def __init__(self, rows):
        self.prices = defaultdict(dict)
        market = defaultdict(list)
        for dest, air, depart, seen, price in rows:
            if seen >= depart or price <= 0:
                continue
            days = self.prices[dest, air, depart]
            days[seen] = min(price, days.get(seen, price))
        for (dest, air, depart), days in self.prices.items():
            for seen, price in days.items():
                market[dest, air, seen].append(price)
        self.market = {key: sorted(v) for key, v in market.items()}

    @classmethod
    def bestprice(cls, rows):
        return cls(
            (
                r["dest"],
                r["air"],
                date.fromisoformat(r["depart"]),
                date.fromisoformat(r["at"][:10]),
                r["price"],
            )
            for r in group_latest(rows)
            if r["operator"] == r["air"] and not disputed(r)
        )

    def features(self, key, seen):
        dest, air, depart = key
        days = self.prices[key]
        price = days[seen]
        peers = self.market[dest, air, seen]
        previous = days.get(seen - DAY)
        recent = [days.get(seen - i * DAY, price) for i in range(4)]
        other = self.prices.get((dest, "VN" if air == "VJ" else "VJ", depart), {}).get(
            seen
        )
        return [
            (depart - seen).days,
            int(air == "VJ"),
            int(depart.weekday() >= 5),
            price / median(peers),
            sum(p < price for p in peers) / len(peers),
            price / previous - 1 if previous else 0,
            int(previous is not None),
            price / min(recent) - 1,
            price / other if other else 1,
            int(dest == "HUI"),
        ]

    def samples(self):
        """Require every future day through the horizon, never substitute a missed scrape."""
        for key, days in self.prices.items():
            for seen, price in sorted(days.items()):
                n = min(HORIZON, (key[2] - seen).days - 1)
                if n < 1:
                    continue
                ahead = [days.get(seen + DAY * i) for i in range(1, n + 1)]
                if None in ahead:
                    continue
                floor = min(price, *ahead)
                saving = 1 - floor / price
                drop = int(floor <= 0.95 * price)
                best_step = (ahead.index(floor) + 1) if drop else 0
                yield {
                    "origin": seen,
                    "end": seen + n * DAY,
                    "price": price,
                    "air": key[1],
                    "dest": key[0],
                    "tomorrow": ahead[0],
                    "floor": floor,
                    "path": [p / price - 1 for p in ahead],
                    "x": self.features(key, seen),
                    "y": [saving, drop, ahead[0] / price - 1, best_step],
                }


def wait_signal(x, pred):
    # Re-evaluate tomorrow. Avoid gambling near departure or at the bottom of the calendar.
    saving, chance, change, _ = pred
    return (
        x[0] > 3
        and x[4] >= 0.2
        and saving >= 0.035
        and chance >= 0.35
        and change < 0.01
    )


def leaf_nodes(trees, x):
    for nodes in trees:
        index = 0
        for _ in range(8):
            if nodes[index][0] < 0:
                break
            feature, threshold, left, right = nodes[index]
            index = left if x[feature] <= threshold else right
        else:
            raise ValueError("Malformed tree")
        yield nodes[index]


def daily_changes(trees, x, n):
    """At each lead, average only leaves with real labels for that specific day."""
    sums, counts = [0] * n, [0] * n
    for leaf in leaf_nodes(trees, x):
        for i, value in enumerate(leaf[6][:n] if len(leaf) > 6 else []):
            sums[i] += value
            counts[i] += 1
    return [total / count / 100000 for total, count in zip(sums, counts) if count]


def infer(trees, x):
    totals = [0.0] * 4
    distribution = defaultdict(float)
    for leaf in leaf_nodes(trees, x):
        totals = [a + b for a, b in zip(totals, leaf[1:5])]
        for bucket, weight in leaf[5]:
            distribution[bucket] += weight
    quantiles = []
    mass = 0
    for bucket, weight in sorted(distribution.items()):
        mass += weight / len(trees)
        while len(quantiles) < 3 and mass >= (0.1, 0.5, 0.9)[len(quantiles)]:
            quantiles.append(bucket / 10000)
    return [v / len(trees) for v in totals], quantiles


def forecast(panel, row, model):
    if row["air"] != row["operator"]:
        return None
    key = row["dest"], row["air"], date.fromisoformat(row["depart"])
    seen = date.fromisoformat(row["at"][:10])
    x = panel.features(key, seen)
    n = min(HORIZON, x[0] - 1)
    if n < 1 or not model.get("trees"):
        return None
    result, (low, typical, high) = infer(model["trees"], x)
    _, probability, change, step = result
    price = row["price"]

    def fare(discount):
        return min(price, max(1000, round(price * (1 - discount) / 1000) * 1000))

    return {
        "horizon": n,
        "daily": [
            max(1000, round(price * (1 + delta) / 1000) * 1000)
            for delta in daily_changes(model["trees"], x, n)
        ],
        "floor": fare(typical),
        "low": fare(high),
        "high": fare(low),
        "drop": round(probability * 100),
        "tomorrowChange": round(change * 100, 1),
        "wait": wait_signal(x, result),
        "bestStep": max(1, min(n, round(step / probability)))
        if probability > 0
        else None,
        "extended": x[0] > model["maxLead"],
        "local": model["targetCounts"].get(row["dest"], 0),
    }
