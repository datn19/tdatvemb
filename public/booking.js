// Pure date arithmetic. Calendar dates are local to Vietnam and independent of browser TZ.
const bookingPlan = (() => {
  const delta = (a, b) =>
    Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
  const shift = (d, k) =>
    new Date(Date.parse(d) + k * 86400000).toISOString().slice(0, 10);
  const lowest = (values) =>
    values.reduce(
      (best, p) => (!best || p.total < best.total ? p : best),
      null,
    );
  function bounds(now, depart, range) {
    const until = shift(depart, -1);
    if (now > until) return null;
    if (
      range.type === "custom" &&
      range.from <= until &&
      range.to >= now &&
      range.from <= range.to
    )
      return {
        from: range.from < now ? now : range.from,
        to: range.to > until ? until : range.to,
      };
    const limit = range.type === "quick" ? shift(now, range.size - 1) : until;
    return { from: now, to: limit > until ? until : limit };
  }
  function records(item) {
    if (item.source === "carrier") return item.carrierHistory;
    if (item.source === "bestprice" || item.source === "cache")
      return item.history;
    return [];
  }
  function analyze(outlook, dest, depart, now, range, airlines) {
    const items = outlook.items.filter(
      (r) => r.dest === dest && r.depart === depart && airlines.includes(r.air),
    );
    const window = bounds(now, depart, range);
    if (!window || !items.length || outlook.asOf > now) return null;
    const { from, to } = window;
    const quotes = items.map((item) => {
      const { air } = item;
      const raw = records(item).filter(
        ([at]) => at.slice(0, 10) <= outlook.asOf,
      );
      const history = new Map(
        raw.map(([at, total]) => [at.slice(0, 10), { at, total }]),
      );
      function amount(at) {
        const i = delta(at, outlook.asOf);
        return i < 0
          ? history.get(at)?.total
          : i === 0
            ? item.total
            : item.path[i - 1];
      }
      function price(at) {
        const total = amount(at);
        if (!(total > 0)) return null;
        const i = delta(at, outlook.asOf);
        const previous = amount(shift(at, -1));
        const margin = item.margins?.[i];
        return {
          air,
          at,
          total,
          kind: i < 0 ? "history" : i === 0 ? item.kind : "predicted",
          prev: previous,
          change: previous ? total - previous : null,
          percent: previous ? 100 * (total / previous - 1) : null,
          low: margin ? Math.max(1, total - margin) : null,
          high: margin ? total + margin : null,
        };
      }
      return { item, air, history, price, raw };
    });
    const entry = (at) => {
      const fares = quotes.map((q) => q.price(at)).filter(Boolean);
      return {
        at,
        full: at.slice(8) + "/" + at.slice(5, 7) + "/" + at.slice(0, 4),
        short: at.slice(8) + "/" + at.slice(5, 7),
        left: delta(depart, at),
        fares,
        best: lowest(fares),
      };
    };
    const days = Array.from({ length: delta(to, from) + 1 }, (_, i) =>
      entry(shift(from, i)),
    ).filter((d) => d.best);
    if (!days.length) return null;
    const today = entry(now).best;
    const values = days.flatMap((d) => d.fares);
    const min = lowest(values),
      max = values.reduce((a, b) => (a.total >= b.total ? a : b));
    const ordered = days.map((d) => d.best.total).sort((a, b) => a - b);
    const lower = ordered[Math.floor((ordered.length - 1) / 3)],
      upper = ordered[Math.floor((2 * (ordered.length - 1)) / 3)];
    let later = Infinity;
    for (const day of [...days].reverse()) {
      const value = day.best.total;
      day.level = value <= lower ? "low" : value >= upper ? "high" : "mid";
      day.wait = later < value;
      later = Math.min(later, value);
    }
    const tie = days.filter((d) => d.best.total === min.total);
    const first = days.findIndex((d) => d.at === min.at);
    let last = first;
    while (days[last + 1]?.best.total === min.total) last++;
    const ahead = Math.min(7, delta(depart, now) - 1);
    const trend = entry(shift(now, ahead)).best;
    const history = [];
    const prior = quotes
      .flatMap((q) => [...q.history.keys()])
      .filter((d) => d < now)
      .sort();
    if (prior.length && from === now && outlook.asOf === now)
      for (let at = prior[0]; at < now; at = shift(at, 1))
        history.push(entry(at));
    return {
      now,
      from,
      to,
      depart,
      quotes,
      days,
      history,
      prior: prior.length > 0,
      today,
      min,
      max,
      tie,
      windowEnd: days[last].at,
      ahead,
      trend,
      saving: today ? today.total - min.total : null,
      wait: today && min.total < today.total,
    };
  }
  function sortDays(days, order) {
    return [...days].sort(
      (a, b) =>
        (order === "price" ? a.best.total - b.best.total : 0) ||
        a.at.localeCompare(b.at),
    );
  }
  return { bounds, analyze, sortDays, lowest, shift, delta };
})();
if (typeof module !== "undefined") module.exports = bookingPlan;
