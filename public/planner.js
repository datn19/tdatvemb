/* One adult, one way. Price and preference calculations have no DOM dependencies. */
const tripPlan = (() => {
  const classes = {
    VJ: [
      ["Eco", 0],
      ["Deluxe", 20],
      ["SkyBoss", 30],
    ],
    VN: [
      ["Phổ thông siêu tiết kiệm", 23],
      ["Phổ thông tiết kiệm", 23],
      ["Phổ thông tiêu chuẩn", 23],
      ["Phổ thông linh hoạt", 23],
      ["Phổ thông đặc biệt tiêu chuẩn", 32],
      ["Phổ thông đặc biệt linh hoạt", 32],
    ],
  };
  const carrierUrl = (air, dest, depart) => {
    if (air === "VJ")
      return (
        "https://www.vietjetair.com/vi?" +
        new URLSearchParams({
          departAirport: "SGN",
          arrivalAirport: dest,
          departDate: depart,
          tripType: "oneway",
          adultCount: 1,
          currency: "VND",
        })
      );
    return (
      "https://www.vietnamairlines.com/vn/vi/?" +
      new URLSearchParams({ from: "SGN", to: dest, departureDate: depart })
    );
  };
  function comparePrice(q, bag, transfer = 0) {
    return (
      q.pricing.total +
      (bag && q.air === "VJ" ? q.pricing.extra20kg : 0) +
      (q.dest === "DAD" ? transfer : 0)
    );
  }
  function rank(quotes, selected, opts) {
    // Exclude unpriced or partner-operated inventory. All costs are VND per passenger.
    return quotes
      .filter(
        (q) =>
          q.pricing &&
          q.air === q.operator &&
          Math.abs(Date.parse(q.depart) - Date.parse(selected)) <=
            opts.span * 86400000,
      )
      .map((q) => {
        const cost = comparePrice(q, opts.bag, opts.transfer);
        const distance =
          Math.abs(Date.parse(q.depart) - Date.parse(selected)) / 86400000;
        const future = q.pricing.daily?.[0];
        const saving = q.pricing.floor ? q.pricing.total - q.pricing.floor : 0;
        const watch =
          q.forecast &&
          !q.forecast.extended &&
          q.forecast.wait &&
          future &&
          future.total <= q.pricing.total;
        return { q, cost, distance, watch: !!watch, saving };
      })
      .sort(
        (a, b) =>
          a.cost - b.cost ||
          a.distance - b.distance ||
          (a.q.dest === "HUI" ? 0 : 1) - (b.q.dest === "HUI" ? 0 : 1) ||
          a.q.depart.localeCompare(b.q.depart),
      );
  }
  function rankClasses(rows, bag, extra) {
    return rows
      .filter(
        (r) =>
          classes[r.air]?.[r.index] &&
          Number.isInteger(r.price) &&
          r.price >= 1000 &&
          r.price <= 20000000,
      )
      .map((r) => {
        const [label, kg] = classes[r.air][r.index];
        const add = bag && kg < 20 ? extra : 0;
        return { ...r, label, kg, add, cost: r.price + add };
      })
      .sort((a, b) => a.cost - b.cost || b.kg - a.kg);
  }
  // A calculated total never satisfies an airline-price watch. For a raw watch,
  // no amount is preferable to treating a missing base as zero.
  function allowAlert(q, w, now) {
    const age = now - Date.parse(q.at);
    if (
      !Number.isFinite(age) ||
      age < 0 ||
      age >= 3600000 ||
      q.air !== q.operator ||
      q.conflict
    )
      return false;
    if (!w.gross) return Number.isInteger(q.price) && q.price > 0;
    return (
      Number.isInteger(q.pricing?.total) &&
      q.pricing.total > 0 &&
      ((q.verified === true && q.pricing.estimated === false) ||
        w.allowEstimate === true)
    );
  }
  return { classes, carrierUrl, rank, comparePrice, rankClasses, allowAlert };
})();
if (typeof module !== "undefined") module.exports = tripPlan;
