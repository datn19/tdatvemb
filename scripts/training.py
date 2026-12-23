"""Train on relative drops. The public research CSV stays outside the deployment."""

import csv
import hashlib
import io
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from sklearn.ensemble import ExtraTreesRegressor, RandomForestRegressor

from airfare.model import FEATURES, Panel, daily_changes, infer, wait_signal
from airfare.source import read_csv

SOURCE = "https://raw.githubusercontent.com/AnhThy3447/AirScience_DS108/c9f30c260324df1f1f6a8179f27281980d30002f/Data/Bronze_layer/DAD.csv"
DIGEST = "3fdf322784fcf921d12138fb315c9f7a45722893aa76b06858e2a8a0c530771d"
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def history():
    path = ROOT / ".cache" / "dad.csv"
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        with urlopen(SOURCE, timeout=30) as response:
            raw = response.read(3_000_000)
        if hashlib.sha256(raw).hexdigest() != DIGEST:
            raise ValueError("Source CSV changed")
        path.write_bytes(raw)
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError("Invalid source CSV")
    for r in csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))):
        carrier = {"VietJet Air": "VJ", "Vietnam Airlines": "VN"}.get(r["brand"])
        if not carrier or "(DAD)" not in r["destination"] or "VND" not in r["price"]:
            continue
        seen = datetime.strptime(r["crawl_date"], "%d-%m-%Y").date()
        depart = datetime.strptime(r["start_day"] + " 2025", "%d thg %m %Y").date()
        price = int(re.sub(r"\D", "", r["price"]))
        if seen < depart and 0 < price < 20_000_000:
            yield "DAD", carrier, depart, seen, price


def fit(rows, estimator):
    forest = estimator(
        n_estimators=64,
        max_depth=6,
        min_samples_leaf=8,
        max_features=0.75,
        random_state=19,
        n_jobs=1,
    )
    return forest.fit([r["x"] for r in rows], [r["y"] for r in rows])


def export(forest, rows):
    trees = []
    x = [r["x"] for r in rows]
    for t, bootstrap in zip(forest.estimators_, forest.estimators_samples_):
        leaves = t.apply(x)
        counts = {}
        paths = {}
        for i in bootstrap:
            counts.setdefault(leaves[i], Counter())[round(rows[i]["y"][0] * 10000)] += 1
            steps = paths.setdefault(leaves[i], [])
            for j, delta in enumerate(rows[i].get("path", ())):
                if len(steps) == j:
                    steps.append([0, 0])
                steps[j][0] += delta
                steps[j][1] += 1
        tr = t.tree_
        nodes = []
        for i, f in enumerate(tr.feature):
            if f < 0:
                hist = counts[i]
                weights = [[k, round(v / hist.total(), 9)] for k, v in hist.items()]
                curve = [round(total / n * 100000) for total, n in paths[i]]
                nodes.append(
                    [-1]
                    + [round(float(x), 8) for x in tr.value[i].ravel()]
                    + [weights, curve]
                )
            else:
                nodes.append(
                    [
                        int(f),
                        float(tr.threshold[i]),
                        int(tr.children_left[i]),
                        int(tr.children_right[i]),
                    ]
                )
        trees.append(nodes)
    return trees


def metrics(pairs):
    err, savings, regret, brier = [], [], [], []
    waits = 0
    for row, pred in pairs:
        wait = wait_signal(row["x"], [pred[-1], *pred[1:4]] if len(pred) == 5 else pred)
        chosen = row["tomorrow"] if wait else row["price"]
        waits += int(wait)
        savings.append(row["price"] - chosen)
        regret.append(chosen - row["floor"])
        brier.append((pred[1] - row["y"][1]) ** 2)
        err.append(row["price"] * (1 - pred[0]) - row["floor"])
    return {
        "mae": round(np.mean(np.abs(err))),
        "rmse": round(np.sqrt(np.mean(np.square(err)))),
        "brier": round(float(np.mean(brier)), 4),
        "waits": waits,
        "saving": round(np.mean(savings)),
        "regret": round(np.mean(regret)),
    }


def backtest(samples, test_from=None):
    """Expanding training window. Purge all labels that have not fully matured."""
    outcomes = {"QRF": [], "RF": [], "ET": [], "Now": []}
    covered = []
    path_errors = {}
    dates = []
    for day in sorted({r["origin"] for r in samples}):
        if test_from and day < test_from:
            continue
        train = [r for r in samples if r["end"] < day]
        test = [r for r in samples if r["origin"] == day]
        if len(train) < 70:
            continue
        dates.append(day.isoformat())
        for key, estimator in (
            ("RF", RandomForestRegressor),
            ("ET", ExtraTreesRegressor),
        ):
            forest = fit(train, estimator)
            pred = forest.predict([r["x"] for r in test])
            if key == "RF":
                trees = export(forest, train)
                for row in test:
                    vals, (lo, med, hi) = infer(trees, row["x"])
                    path = row.get("path", [])
                    for step, (observed, estimated) in enumerate(
                        zip(path, daily_changes(trees, row["x"], len(path))), 1
                    ):
                        path_errors.setdefault(step, []).append(
                            (
                                abs(estimated - observed) * row["price"],
                                abs(observed) * row["price"],
                            )
                        )
                    # Same decision policy as RF. Only the floor point estimate changes.
                    outcomes["QRF"].append((row, [med, *vals[1:], vals[0]]))
                    covered.append(lo <= round(row["y"][0], 4) <= hi)
            outcomes[key].extend(zip(test, pred))
        outcomes["Now"].extend((r, [0, 0, 0, 0]) for r in test)
    if not dates:
        return None
    return {
        "n": len(outcomes["Now"]),
        "daily": [
            {
                "day": step,
                "n": len(err),
                "mae": round(np.mean([x[0] for x in err])),
                "baseline": round(np.mean([x[1] for x in err])),
            }
            for step, err in sorted(path_errors.items())
        ],
        "coverage": round(float(np.mean(covered)), 3),
        "folds": len(dates),
        "start": dates[0],
        "end": dates[-1],
        "results": {key: metrics(pairs) for key, pairs in outcomes.items()},
    }


def train():
    raw = list(history())
    panel = Panel(raw)
    past = list(panel.samples())
    current = list(
        Panel.bestprice(read_csv((DATA / "observations.csv").read_text())).samples()
    )
    test = backtest(past)
    comparisons = (
        backtest(past + current, min(r["origin"] for r in current)) if current else None
    )
    model = {
        "version": 2,
        "features": FEATURES,
        "sourceRows": len(raw),
        "days": len({r[3] for r in raw}),
        "n": len(past),
        "targetCounts": dict(Counter(r["dest"] for r in current)),
        "historical": test,
        "evaluation": comparisons,
        "maxLead": max(r["x"][0] for r in past + current),
        "trees": export(fit(past + current, RandomForestRegressor), past + current),
    }
    (DATA / "model.json").write_text(json.dumps(model, separators=(",", ":")) + "\n")
    print(json.dumps({k: v for k, v in model.items() if k != "trees"}, indent=2))


if __name__ == "__main__":
    train()
