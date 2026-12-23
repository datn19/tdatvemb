"""Select one direct multi-horizon predictor per airline using purged time splits."""

import json
from collections import defaultdict
from datetime import date

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from airfare.booking import features, group
from airfare.model import Panel, group_latest
from airfare.observations import disputed
from airfare.pricing import estimate
from airfare.source import read_csv
from scripts.training import DATA, history


def local_history(rows):
    for row in group_latest(rows):
        if row["operator"] != row["air"] or disputed(row):
            continue
        seen = date.fromisoformat(row["at"][:10])
        # Use a fixed fee schedule while training. Tax changes are handled at inference.
        total = estimate(row["air"], row["price"], date(2026, 12, 31))["total"]
        yield row["dest"], row["air"], date.fromisoformat(row["depart"]), seen, total


def pairs(panel):
    for (dest, air, depart), days in panel.prices.items():
        for origin, price in sorted(days.items()):
            peers = panel.market[dest, air, origin]
            for target, value in sorted(days.items()):
                if not origin < target < depart:
                    continue
                yield {
                    "dest": dest,
                    "air": air,
                    "origin": origin,
                    "end": target,
                    "depart": depart,
                    "x": features(dest, depart, origin, target, price, days, peers),
                    "price": price,
                    "y": value / price,
                }


def fit(rows):
    forest = RandomForestRegressor(
        n_estimators=32,
        max_depth=6,
        min_samples_leaf=18,
        max_features=0.75,
        random_state=19,
        n_jobs=1,
    )
    return forest.fit([r["x"] for r in rows], [r["y"] for r in rows])


def export(forest):
    trees = []
    for estimator in forest.estimators_:
        tr = estimator.tree_
        trees.append(
            [
                [round(float(tr.value[i, 0, 0]), 9)]
                if feature < 0
                else [
                    int(feature),
                    float(tr.threshold[i]),
                    int(tr.children_left[i]),
                    int(tr.children_right[i]),
                ]
                for i, feature in enumerate(tr.feature)
            ]
        )
    return trees


def folds(rows):
    # Hold all labels ending on or after the first origin in each test block out.
    dates = sorted({r["origin"] for r in rows})
    for start in range(0, len(dates), 3):
        block = dates[start : start + 3]
        train = [r for r in rows if r["end"] < block[0]]
        test = [r for r in rows if r["origin"] in block]
        if len(train) >= 100 and test:
            yield train, test


def train_airline(rows):
    outputs = []
    for train, test in folds(rows):
        pred = fit(train).predict([r["x"] for r in test])
        outputs.extend((r, p) for r, p in zip(test, pred))
    dates = sorted({r["origin"] for r, _ in outputs})
    split = dates[len(dates) * 2 // 3]
    validation = [(r, p) for r, p in outputs if r["end"] < split]
    held = [(r, p) for r, p in outputs if r["origin"] >= split]

    def error(r, p, w):
        return r["price"] * (1 + w * (p - 1) - r["y"])

    def rmse(data, w):
        return float(np.sqrt(np.mean([error(r, p, w) ** 2 for r, p in data])))

    # Project relative changes onto the forest prediction. This minimizes squared
    # relative error across markets without overweighting high-priced tickets.
    denominator = sum((p - 1) ** 2 for r, p in validation)
    weight = (
        round(
            max(
                0,
                min(
                    1, sum((p - 1) * (r["y"] - 1) for r, p in validation) / denominator
                ),
            ),
            6,
        )
        if denominator
        else 0
    )
    # Historical errors are for daily values, not the minimum across dates.
    residuals = defaultdict(list)
    for r, p in held:
        residuals[group(r["x"][1])].append(
            (abs(error(r, p, weight)) / r["price"], r["depart"], r["x"][1])
        )
    bands = {}
    for k, values in residuals.items():
        distinct = len({v[1] for v in values})
        if len(values) >= 30 and distinct >= 5:
            bands[k] = {
                "error": round(float(np.quantile([v[0] for v in values], 0.8)), 6),
                "n": len(values),
                "departures": distinct,
                "maxStep": max(v[2] for v in values),
            }
    return {
        "weight": weight,
        "trainPairs": len(rows),
        "maxLead": max(r["x"][0] for r in rows),
        "localPairs": {
            dest: sum(r["dest"] == dest and r["origin"].year >= 2026 for r in rows)
            for dest in ("HUI", "DAD")
        },
        "selectionN": len(validation),
        "testN": len(held),
        "testStart": str(split),
        "testEnd": str(dates[-1]),
        "testRMSE": round(rmse(held, weight)),
        "baselineRMSE": round(rmse(held, 0)),
        "testMAE": round(float(np.mean([abs(error(r, p, weight)) for r, p in held]))),
        "bands": bands,
        "trees": export(fit(rows)),
    }


def train(rows):
    samples = list(pairs(Panel([*history(), *local_history(rows)])))
    return {
        air: train_airline([s for s in samples if s["air"] == air])
        for air in ("VJ", "VN")
    }


if __name__ == "__main__":
    model = train(read_csv((DATA / "observations.csv").read_text()))
    (DATA / "booking.json").write_text(json.dumps(model, separators=(",", ":")) + "\n")
    print({k: {n: v for n, v in m.items() if n != "trees"} for k, m in model.items()})
