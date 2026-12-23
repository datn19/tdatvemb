const { test } = require("node:test");
const assert = require("node:assert/strict");
const plan = require("../public/planner.js");
const quote = (air, dest, day, total) => ({
  air,
  dest,
  operator: air,
  depart: "2027-01-" + day,
  pricing: { total, extra20kg: air === "VJ" ? 216000 : null },
});
const day = "2027-01-13";
const opts = { bag: false, span: 0, transfer: 0 };
test("both direct links carry the exact route and date", () => {
  for (const air of ["VN", "VJ"])
    for (const dest of ["DAD", "HUI"]) {
      const url = new URL(plan.carrierUrl(air, dest, day));
      assert.equal(
        url.hostname,
        air === "VN" ? "www.vietnamairlines.com" : "www.vietjetair.com",
      );
      const values = [...url.searchParams.values()];
      for (const value of ["SGN", dest, day]) assert.ok(values.includes(value));
    }
});
test("the bag can reverse the preferred airline", () => {
  const rows = [
    quote("VN", "HUI", 13, 1200000),
    quote("VJ", "HUI", 13, 1062181),
  ];
  assert.equal(plan.rank(rows, day, opts)[0].q.air, "VJ");
  assert.equal(plan.rank(rows, day, { ...opts, bag: true })[0].q.air, "VN");
});
test("transfer charge, flexibility, ties and partner filtering", () => {
  const rows = [
    quote("VN", "HUI", 13, 1200000),
    quote("VJ", "DAD", 13, 1000000),
    quote("VJ", "HUI", 15, 890000),
    quote("VJ", "HUI", 17, 720000),
    { ...quote("VN", "HUI", 13, 500000), operator: "BL" },
  ];
  assert.equal(plan.rank(rows, day, opts)[0].q.dest, "DAD");
  assert.equal(
    plan.rank(rows, day, { ...opts, transfer: 200000 })[0].q.dest,
    "HUI",
  );
  assert.equal(plan.rank(rows, day, { ...opts, span: 3 })[0].cost, 890000);
});
test("compare only non-business user quotes without double-counting VAT or bags", () => {
  const rows = [
    { air: "VJ", index: 0, price: 1000000 },
    { air: "VJ", index: 1, price: 1100000 },
    { air: "VN", index: 99, price: 500000 },
  ];
  const result = plan.rankClasses(rows, true, 216000);
  assert.equal(result[0].label, "Deluxe");
  assert.equal(result[0].cost, 1100000);
  assert.equal(result[1].cost, 1216000);
  assert.equal(result.length, 2);
  assert.ok(!/business|thương gia/i.test(JSON.stringify(plan.classes)));
});
test("unverified totals, missing prices, codeshares, conflicts and stale observations cannot trigger an airline watch", () => {
  const q = {
    ...quote("VN", "HUI", 13, 1528181),
    at: "2026-12-23T18:17:00+07:00",
  };
  const now = Date.parse(q.at) + 500;
  const w = { gross: true };
  assert.equal(plan.allowAlert(q, w, now), false);
  assert.equal(plan.allowAlert(q, { gross: false }, now), false);
  assert.equal(plan.allowAlert(q, { ...w, allowEstimate: true }, now), true);
  q.pricing.estimated = false;
  q.verified = true;
  assert.equal(plan.allowAlert(q, w, now), true);
  assert.equal(plan.allowAlert({ ...q, operator: "BL" }, w, now), false);
  assert.equal(plan.allowAlert({ ...q, conflict: true }, w, now), false);
  assert.equal(plan.allowAlert(q, w, now + 3600000), false);
  assert.equal(plan.allowAlert(q, w, now - 600), false);
});

test("calendar never substitutes a calculated total for a carrier quote", () => {
  const q = {
    ...quote("VJ", "HUI", 13, 1062181),
    price: 610000,
    at: "2026-12-23T18:17:00+07:00",
  };
  q.pricing.estimated = true;
  const now = Date.parse(q.at),
    data = { mode: "live", missing: [] };
  assert.equal(plan.amount(q, false), 610000);
  assert.equal(plan.amount(q, true), null);
  assert.equal(plan.current(q, data, now), true);
  assert.equal(plan.current(q, data, now + 3600000), false);
  assert.equal(plan.current(q, { ...data, mode: "saved" }, now), false);
  assert.equal(
    plan.current(q, { mode: "partial", missing: ["HUI-VJ"] }, now),
    false,
  );
  for (const patch of [
    { conflict: true },
    { operator: "BL" },
    { price: null },
    { verified: true },
  ])
    assert.equal(plan.current({ ...q, ...patch }, data, now), false);
  assert.equal(
    plan.recent(
      "2026-12-23T23:53:00+07:00",
      Date.parse("2026-12-24T00:04:00+07:00"),
    ),
    false,
  );
});
test("only the same flight, date, route, timestamp and total pass carrier verification", () => {
  const at = "2026-12-23T18:17:00+07:00",
    now = Date.parse(at);
  const q = {
    ...quote("VN", "HUI", 13, 1528181),
    verified: true,
    flight: "VN1376",
    at,
    price: null,
  };
  q.pricing.estimated = false;
  const c = {
    air: q.air,
    dest: q.dest,
    depart: q.depart,
    kind: "flight",
    flight: q.flight,
    total: q.pricing.total,
    at,
  };
  const valid = (patch) =>
    plan.current(
      q,
      { mode: "live", checks: { ["HUI-" + day]: { ...c, ...patch } } },
      now,
    );
  assert.equal(valid({}), true);
  assert.equal(plan.amount(q, true), 1528181);
  assert.equal(plan.amount(q, false), null);
  for (const patch of [
    { air: "VJ" },
    { dest: "DAD" },
    { depart: "2027-01-12" },
    { at: "" },
    { total: 1400000 },
    { kind: "calendar" },
    { flight: "VN148" },
  ])
    assert.equal(valid(patch), false);
});
