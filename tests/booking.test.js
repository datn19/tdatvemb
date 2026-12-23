const { test } = require("node:test");
const assert = require("node:assert/strict");
const { analyze, sortDays, bounds } = require("../public/booking");
const fixture = require("../public/snapshot.json").outlook;
const start = fixture.asOf,
  depart = "2027-01-17";
const both = ["VJ", "VN"];
const view = (range, now = start) =>
  analyze(fixture, "HUI", depart, now, range, both);

test("17 January stays fixed across the requested 18 purchase dates", () => {
  const p = view({ type: "custom", from: "2026-12-24", to: "2027-01-10" });
  assert.equal(p.days.length, 18);
  assert.equal(p.days[0].left, 24);
  assert.equal(p.days.at(-1).left, 7);
  for (const d of p.days) {
    assert.equal(d.fares.length, 2);
    for (const f of d.fares) {
      const r = fixture.items.find(
        (r) => r.dest === "HUI" && r.depart === depart && r.air === f.air,
      );
      const idx = (Date.parse(d.at) - Date.parse(start)) / 86400000 - 1;
      assert.equal(f.total, r.path[idx]);
      assert.equal(f.change, f.total - (idx ? r.path[idx - 1] : r.total));
    }
  }
  const sorted = sortDays(p.days, "price");
  assert.equal(sorted[0].best.total, p.min.total);
  assert.deepEqual(sortDays(sorted, "date"), p.days);
  assert.equal(p.saving, p.today.total - p.min.total);
  assert.equal(
    p.max.total,
    Math.max(...p.days.flatMap((d) => d.fares.map((f) => f.total))),
  );
});

test("all horizons include today and never include departure", () => {
  for (const size of [7, 14, 30, 60, 90]) {
    const p = view({ type: "quick", size });
    assert.equal(p.from, start);
    assert.equal(p.days.length, Math.min(size, 25));
    assert(p.to < depart);
  }
  assert.equal(view({ type: "all" }).to, "2027-01-16");
  assert.equal(bounds(depart, depart, { type: "all" }), null);
  assert.equal(view({ type: "all" }, "2027-01-16").days.length, 1);
  assert.equal(
    view({ type: "all" }, "2027-01-16").today.total,
    view({ type: "all" }).days.at(-1).best.total,
  );
});

test("only real observations of this departure enter history, never advice", () => {
  const example = {
    asOf: "2027-01-14",
    items: [
      {
        air: "VJ",
        dest: "HUI",
        depart,
        source: "bestprice",
        total: 160,
        kind: "reference",
        path: [110, 110],
        history: [
          ["2027-01-12T10:00", 80],
          ["2027-01-12T11:00", 85],
        ],
      },
      {
        air: "VN",
        dest: "HUI",
        depart,
        source: "carrier",
        total: 140,
        kind: "reference",
        path: [150, 155],
        history: [["2027-01-13T10:00", 40]],
        carrierHistory: [],
      },
      { air: "VJ", dest: "DAD", depart, total: 11 },
      { air: "VJ", dest: "HUI", depart: "2027-01-19", total: 5 },
    ],
  };
  const p = analyze(
    example,
    "HUI",
    depart,
    example.asOf,
    { type: "all" },
    both,
  );
  assert.equal(p.history[0].best.total, 85);
  assert.equal(p.history[1].fares.length, 0);
  assert.equal(p.today.air, "VN");
  assert.equal(p.min.air, "VJ");
  assert.equal(p.min.at, "2027-01-15");
  assert.equal(p.windowEnd, "2027-01-16");
  assert.equal(p.saving, 30);
  assert(p.wait);
  assert(!p.days[1].wait);
  assert.equal(
    analyze(example, "HUI", "2027-01-16", example.asOf, { type: "all" }, both),
    null,
  );
});
