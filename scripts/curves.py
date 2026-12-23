"""Build a small, reproducible table of longer-horizon changes from the training CSV."""

import json
from collections import defaultdict
from statistics import median

from airfare.model import Panel
from scripts.training import DATA, history


def curve(rows):
    pairs = defaultdict(list)
    for (_, air, depart), days in Panel(rows).prices.items():
        for start, price in days.items():
            for end, amount in days.items():
                if end > start:
                    key = f"{air}-{(depart - start).days}-{(end - start).days}"
                    pairs[key].append(amount / price)
    return {
        k: [round(median(v), 6), len(v)]
        for k, v in sorted(pairs.items())
        if len(v) >= 8
    }


if __name__ == "__main__":
    (DATA / "ratios.json").write_text(
        json.dumps(curve(history()), separators=(",", ":")) + "\n"
    )
