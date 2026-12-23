const icons = {
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h.01M12 15h.01M16 15h.01"/>',
  bell: '<path d="M18 9a6 6 0 1 0-12 0c0 7-3 6-3 9h18c0-3-3-2-3-9M10 21q2 2 4 0"/>',
  chart: '<path d="M3 3v17h18M7 14l5-5 3 3 6-7"/>',
  refresh:
    '<path d="M20 5v5h-5M4 19v-5h5M20 10a8.2 8.2 0 0 0-15-3M4 14a8.2 8.2 0 0 0 15 3"/>',
  plane:
    '<path fill="currentColor" stroke="none" d="M9.7 21.5 12 14 5 14l-2.5 3H1l1-5-1-5h1.5L5 10h7L9.7 2.5h2.5L17 10h4c3 0 3 4 0 4h-4l-4.8 7.5z"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  open: '<path d="M5 19 19 5M6 5h13v13"/>',
  check: '<path d="m5 12 5 5L20 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  circle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  trend: '<path d="m3 6 7 7 4-4 7 8M14 17h7v-7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-3h.01"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  swap: '<path d="M3 8h18l-5-5m5 13H3l5 5"/>',
  sliders:
    '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  star: '<path fill="currentColor" stroke="none" d="m12 1 3.4 7.1L23 9l-5.5 5.5L19 22l-7-3.6L5 22l1.5-7.5L1 9l7.6-.9z"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  pin: '<path d="M20 10q0 6-8 12-8-6-8-12a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
  spark:
    '<path d="M12 3c0 6 3 9 9 9-6 0-9 3-9 9 0-6-3-9-9-9 6 0 9-3 9-9zM19 2v4m-2-2h4"/>',
};
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const $ = (id) => document.getElementById(id);
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const cities = { HUI: "Huế", DAD: "Đà Nẵng" },
  airlines = { VJ: "Vietjet Air", VN: "Vietnam Airlines" };
const pad = (n) => String(n).padStart(2, "0");
const iso = (day) => "2027-01-" + pad(day);
const dayOf = (q) => Number(q.depart.slice(-2));
const vnDate = (d) =>
  new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
const today = () => vnDate(new Date());
const fmtDay = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
const after = (d, n) =>
  new Date(Date.parse(d.slice(0, 10)) + 86400000 * n)
    .toISOString()
    .slice(0, 10);
const weekdays = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];
const weekday = (day) => weekdays[new Date(iso(day)).getUTCDay()];
const vnd = (n) => n.toLocaleString("vi-VN") + " ₫";
const compact = (n) =>
  n >= 1e6
    ? (n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + "tr"
    : Math.round(n / 1000) + "k";
const stamp = (d) => d.slice(11, 16) + " · " + fmtDay(d);
const byPrice = (a, b) =>
  a.pricing.total - b.pricing.total || a.depart.localeCompare(b.depart);
const keyOf = (q) => q.dest + "-" + q.air + "-" + dayOf(q);
const ext = (url, label, cls = "link") =>
  `<a class="${cls}" href="${url}" target="_blank" rel="noopener noreferrer">${label}${icon("open", 16)}</a>`;
const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
function save(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
let watches = load("veve.watches", []),
  selected = null,
  carrier = "",
  dest = "HUI",
  codeshare = false,
  focus = true;
let data = null,
  syncing = false,
  timer,
  page;
const range = () => (focus ? "11 – 31/01" : "Cả tháng");
function toast(text) {
  clearTimeout(timer);
  $("toast").textContent = text;
  $("toast").className = "show";
  timer = setTimeout(() => ($("toast").className = ""), 3900);
}
const allQuotes = () => data.quotes.filter((q) => q.depart > today());
const quotes = (city = dest, air = carrier) =>
  allQuotes()
    .filter(
      (q) =>
        q.dest === city &&
        (!air || q.air === air) &&
        (codeshare || q.operator === q.air),
    )
    .sort(byPrice);
const inRange = (q) => !focus || dayOf(q) >= 11;
const cheapest = (city = dest) => quotes(city).find(inRange);
const match = (watch) =>
  allQuotes().find(
    (q) => keyOf(q) === watch.id && q.operator === watch.operator,
  );
const stale = (q) =>
  q.conflict ||
  data.mode === "saved" ||
  Date.now() - Date.parse(q.at) > 6 * 3600000 ||
  q.at.slice(0, 10) !== today() ||
  (!q.verified && data.missing.includes(q.dest + "-" + q.air));
const carrierCheck = (q) =>
  q?.air === "VN" ? data.checks?.[q.dest + "-" + q.depart] : null;
const displayFare = (q) => (q.verified ? "" : "≈ ") + vnd(q.pricing.total);
function checkNote(air, q) {
  const c = carrierCheck({ air, dest, depart: iso(selected) });
  if (c?.kind === "noEconomy")
    return (
      "Lúc " +
      stamp(c.at) +
      ", hãng không hiển thị vé ngoài thương gia cho chuyến thẳng phù hợp."
    );
  if (c?.kind === "flight" && q?.verified)
    return `<b>Giá hãng · ${c.flight}</b> · ${c.dep} → ${c.arr}${c.arr < c.dep ? " (+1 ngày)" : ""} · ${stamp(c.at)}${c.premium ? " · Phổ thông đặc biệt" : ""}`;
  if (c?.kind === "calendar")
    return `Lịch Vietnam Airlines từ ${vnd(c.total)} lúc ${stamp(c.at)}. Chưa xác nhận hãng khai thác và hạng vé.${q?.conflict ? " Có chênh lệch với BestPrice." : ""}`;
  if (q)
    return `Giá gốc BestPrice ${vnd(q.price)} lúc ${stamp(q.at)}. Tổng đã cộng thuế phí ước tính, chưa được hãng xác nhận.`;
  return "Chưa có giá phù hợp. Mở website hãng để kiểm tra.";
}
const tracked = (q) =>
  watches.some((w) => w.id === keyOf(q) && w.operator === q.operator);
const google = (q) => {
  // Google Flights one-way link for one adult, economy, zero stops. Search only.
  const leg =
    "\x12\x0a" +
    q.depart +
    "\x28\x00\x32\x02" +
    q.air +
    "\x6a\x07\x08\x01\x12\x03SGN\x72\x07\x08\x01\x12\x03" +
    q.dest;
  const raw =
    "\x08\x1c\x10\x02\x1a" +
    String.fromCharCode(leg.length) +
    leg +
    "\x40\x01\x48\x01\x70\x01\x82\x01\x0b\x08" +
    "\xff".repeat(9) +
    "\x01\x98\x01\x02";
  return (
    "https://www.google.com/travel/flights/search?tfs=" +
    btoa(raw).replaceAll("/", "_").replaceAll("+", "-").replace(/=+$/, "") +
    "&hl=vi&gl=VN&curr=VND"
  );
};
function booking(q) {
  const p = new URLSearchParams({
    From: "Hồ Chí Minh (SGN)",
    From_Code: "SGN",
    To: cities[q.dest] + " (" + q.dest + ")",
    To_Code: q.dest,
    Depart: fmtDay(q.depart) + "/2027",
    Type: "oneway",
    ADT: 1,
    CHD: 0,
    INF: 0,
    Airline: q.air,
    is_domistic: 1,
  });
  return "https://www.bestprice.vn/ve-may-bay/tim-kiem-ve?" + p;
}
function airline(q) {
  return `<span class="airline"><b class="air ${q.air}">${q.air}</b>${airlines[q.air]}${q.operator === "BL" ? " · BL" : ""}</span>`;
}
function status() {
  $("count").textContent = watches.length || "";
  if (!data) return;
  const latest = data.quotes
    .map((q) => q.at)
    .sort()
    .at(-1);
  const label = {
    live: "Cập nhật",
    partial: "Thiếu dữ liệu",
    saved: "Bản lưu",
  }[data.mode];
  $("status").innerHTML =
    `<span class="dot ${data.mode === "live" ? "ok" : ""}"></span><span>${label} </span>${latest ? stamp(latest) : "Hết kỳ bay"}`;
  $("status").title =
    "Giờ Việt Nam (UTC+7). Dữ liệu lịch giá BestPrice có thể trễ.";
}
function render() {
  if (!data) return;
  status();
  page = ["theo-doi", "mo-hinh"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "gia";
  document.querySelectorAll("[data-page]").forEach((a) => {
    if (a.dataset.page === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("app").innerHTML =
    page === "gia" ? home() : page === "theo-doi" ? tracking() : modelPage();
  $("footer").innerHTML =
    `<footer><span>© VéVề 2027 · Giờ Việt Nam (UTC+7)</span><span>Nguồn giá &nbsp; ${ext("https://www.bestprice.vn/ve-may-bay/ho-chi-minh-di-hue", "BestPrice · Huế")} &nbsp; ${ext("https://www.bestprice.vn/ve-may-bay/ho-chi-minh-di-da-nang", "Đà Nẵng")}</span></footer>`;
}
function home() {
  const other = dest === "HUI" ? "DAD" : "HUI",
    list = quotes(),
    best = cheapest(),
    alt = cheapest(other);
  if (selected === null || iso(selected) <= today())
    selected = best ? dayOf(best) : 11;
  const q = currentQuote();
  return `<section class="hero ${dest}">
    <div class="scene">${scene(dest === "HUI")}</div>
    <div class="heroText">
      <div class="meta">${icon("plane", 16)} Một chiều <em></em> ${icon("user", 15)} 1 người lớn <em></em> Phổ thông</div>
      <h1>TP. Hồ Chí Minh ${icon("arrow", 32)} <span>${cities[dest]}</span></h1>
      <div class="switch" aria-label="Chọn điểm đến">${Object.keys(cities)
        .map(
          (k) =>
            `<button data-dest="${k}" aria-pressed="${k === dest}">${cities[k]} <small>${k}</small></button>`,
        )
        .join("")}</div>
    </div>
  </section>
  ${data.mode !== "live" ? `<div class="notice">${icon("info")} ${data.mode === "partial" ? "Dùng bản lưu cho " + data.missing.join(", ") + "." : "Đang hiển thị dữ liệu đã lưu."} Hãy kiểm tra giá và chỗ trống trước khi đặt.</div>` : ""}
  <div class="grid">
    <section class="card calendar">
      <div class="heading"><h2>Tháng 1, 2027</h2><div class="filters">
      <button data-action="range" class="select" aria-label="Chọn khoảng ngày bay">${icon("calendar", 16)}${range()}${icon("down", 14)}</button>
      <button data-action="filter" class="select" aria-label="Lọc theo hãng bay">${icon("sliders", 16)}${airlines[carrier] || "Cả hai hãng"}${icon("down", 14)}</button>
      </div></div>
      <div class="legend"><span><i class="sample cheap"></i>Rẻ nhất</span><span><i class="sample good"></i>Giá tốt</span><span><i class="sample higher"></i>Giá cao</span><span class="unit">≈ Tổng ước tính gồm thuế</span></div>
      ${calendar(list, best)}
      <div class="cal-foot">${icon("info", 16)}<span>${
        !best
          ? "Chưa có giá cho lựa chọn này."
          : `Thấp nhất trong kỳ <strong>${displayFare(best)}</strong> vào ${list
              .filter(
                (r) => inRange(r) && r.pricing.total === best.pricing.total,
              )
              .map((r) => fmtDay(r.depart))
              .join(", ")}.`
      }</span></div>
    </section>
    <aside class="card detail" id="detail">${detail(q)}</aside>
  </div>
  ${compare()}<div class="insights">${plot(q)}${suggestions()}</div>
  ${alt ? `<button class="card alternative" data-dest="${other}">${icon("swap", 20)} <span>Bay đến <b>${cities[other]}</b> từ <strong>${displayFare(alt)}</strong> · ${fmtDay(alt.depart)}/2027</span>${icon("arrow", 20)}</button>` : ""}
  <div class="explain">${icon("info")}<span>Một chiều, 1 người lớn. Dấu ≈ là tổng tạm tính từ giá gốc BestPrice và biểu phí hãng. Giá hãng là báo giá đã quan sát tại thời điểm ghi trên vé, có thể thay đổi. Dự báo dựa trên các lần ghi nhận giá, có thể bỏ lỡ khuyến mãi ngắn. <a href="#mo-hinh">Xem độ chính xác</a></span></div>`;
}
function calendar(list, best) {
  const days = Array.from({ length: 31 }, (_, i) =>
    list.find((q) => dayOf(q) === i + 1),
  );
  const sorted = days
    .filter((q) => q && inRange(q))
    .map((q) => q.pricing.total)
    .sort((a, b) => a - b);
  const good = sorted[Math.floor(sorted.length * 0.33)],
    high = sorted[Math.floor(sorted.length * 0.67)];
  return `<div class="days">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => `<div class="dow">${d}</div>`).join("")}
    ${days
      .map((q, i) => {
        const day = i + 1,
          outside = focus && day < 11,
          expired = iso(day) <= today();
        const tier =
          !q || outside
            ? ""
            : q.pricing.total === best?.pricing.total
              ? "cheap"
              : q.pricing.total <= good
                ? "good"
                : q.pricing.total >= high
                  ? "higher"
                  : "";
        const saved = watches.some((w) => w.dest === dest && w.day === day);
        return `<button class="day ${tier} ${outside ? "outside" : ""}" data-day="${day}" ${expired ? "disabled" : ""} aria-pressed="${selected === day}" aria-label="Ngày ${day} tháng 1, ${q ? vnd(q.pricing.total) : "chưa có giá"}${outside ? ", ngoài khoảng đã chọn" : ""}">
        <span>${day}${saved ? icon("bell", 13) : tier === "cheap" ? icon("star", 13) : ""}</span>
        <strong>${q ? compact(q.pricing.total) : "—"}</strong></button>`;
      })
      .join("")}</div>`;
}
function recommendation(q) {
  const f = q.forecast;
  if (q.conflict)
    return [
      "Hai nguồn lệch giá",
      "Mở trang hãng để kiểm tra tổng tiền và hãng khai thác.",
      "info",
      "caution",
    ];
  if (stale(q))
    return [
      "Giá cần xác minh",
      "Cập nhật lại giá trước khi quyết định.",
      "time",
      "caution",
    ];
  if (!f && q.verified)
    return [
      "Đã tra cứu trên hãng",
      "Giá đã gồm thuế phí lúc " +
        stamp(q.at) +
        ". Chưa đủ dữ liệu cùng loại vé để dự báo.",
      "circle",
      "buy",
    ];
  if (!f)
    return q.operator === "BL"
      ? [
          "Chuyến liên danh",
          "Pacific Airlines khai thác. Chưa đủ dữ liệu dự báo riêng.",
          "info",
          "caution",
        ]
      : [
          "Sát ngày bay",
          "Kiểm tra ngay giá cuối cùng và chỗ trống.",
          "time",
          "caution",
        ];
  if (f.wait && q.pricing.daily?.[0]?.total > q.pricing.total)
    return [
      "Cân nhắc mua sớm",
      "Giá gồm thuế phí ngày mai có thể cao hơn. So sánh giờ bay trước khi quyết định.",
      "time",
      "caution",
    ];
  if (f.extended && f.wait)
    return [
      "Theo dõi thêm",
      "Ngày bay xa hơn phạm vi huấn luyện. Kiểm tra lại vào " +
        fmtDay(after(q.at, 1)) +
        " nếu lịch linh hoạt.",
      "time",
      "caution",
    ];
  if (f.wait)
    return [
      "Đợi thêm 1 ngày",
      `Kiểm tra lại ${fmtDay(after(q.at, 1))}. Nếu giá giảm mạnh, mô hình ước tính đáy vào khoảng ${fmtDay(after(q.at, f.bestStep))}.`,
      "time",
      "wait",
    ];
  if (iso(dayOf(q)) <= after(q.at, 3))
    return [
      "Nên mua sớm",
      "Chỉ còn vài ngày đến lúc khởi hành. Ưu tiên giữ chỗ nếu giờ bay phù hợp.",
      "circle",
      "buy",
    ];
  if (
    q.pricing.total === quotes(dest, "").find(inRange)?.pricing.total &&
    inRange(q)
  )
    return [
      "Ưu tiên mua sớm",
      `Rẻ nhất trong kỳ đã chọn. Tổng tiền chỉ cao hơn đáy ước tính ${vnd(q.pricing.total - q.pricing.floor)}.`,
      "circle",
      "buy",
    ];
  return [
    "Nghiêng về mua",
    "Lợi ích của việc chờ chưa đủ rõ. Nếu linh hoạt, hãy so sánh các ngày rẻ hơn.",
    "circle",
    "buy",
  ];
}
const taxesUrl =
  "https://www.vietnamairlines.com/vn/vi/buy-tickets-other-products/fare-conditions/taxes-fee-charges-surcharges";
const sources = {
  VJ: [
    "https://www.vietjetair.com/vi/pages/dieu-kien-ve-1641466500765",
    "https://www.vietjetair.com/vi/pages/phi-va-le-phi-1578483039924",
  ],
  VN: [
    "https://www.vietnamairlines.com/vn/vi/buy-tickets-other-products/fare-conditions/fare-types",
    taxesUrl + "/vietnam-airlines-surcharges",
  ],
};
const taxTable =
  taxesUrl +
  "/passenger-service-charges-security-screening-service-charges-and-value-added-tax";
const checkedBags =
  "https://www.vietnamairlines.com/vn/vi/travel-information/baggage/baggage-allowance-checked-baggage";
const direct = (q) => tripPlan.carrierUrl(q.air, q.dest, q.depart);
const dailyQuotes = () => quotes(dest, "").filter((q) => dayOf(q) === selected);
const currentQuote = () => {
  const rows = dailyQuotes();
  return rows.find((q) => q.air === (showAir || carrier)) || rows[0];
};
const dateKey = () => dest + "-" + selected;
let showAir = "",
  chartDay = 0;
const preferences = { bag: false, span: 0, transfer: null };
const manual = new Map();
const userRates = () =>
  (manual.get(dateKey()) || []).filter(
    (row) => Date.now() - row.time < 15 * 60000,
  );
function offerList(active) {
  const options = dailyQuotes();
  return `<div class="fareList" aria-label="Giá hai hãng ngày ${pad(selected)}/01">${Object.keys(
    airlines,
  )
    .map((air) => {
      const q = options.find((q) => q.air === air),
        isActive = q && q.air === active?.air;
      const hidden =
        !q &&
        allQuotes().some(
          (r) =>
            r.dest === dest &&
            dayOf(r) === selected &&
            r.air === air &&
            r.operator === "BL",
        );
      return `<button class="offer" data-air="${air}" aria-pressed="${!!isActive}" ${q ? "" : "disabled"}>
      ${airline(q || { air })}<span>${q ? q.flight : hidden ? "Liên danh" : ""}</span>
      <strong>${q ? displayFare(q) : "Chưa có giá"}</strong>
      <i>${isActive ? icon("check", 12) : ""}</i></button>`;
    })
    .join("")}</div>`;
}
function detail(q) {
  const date = `${weekday(selected)}, ${pad(selected)}/01/2027`;
  const header = `<div class="heading"><h2>${date}</h2><button class="seeTiers" data-action="tiers">Hạng vé ${icon("down", 14)}</button></div>
  ${offerList(q)}<div class="taxLine"><span>${q?.verified ? "Giá hãng gồm thuế · " + stamp(q.at) : q ? "≈ Sau thuế · " + stamp(q.at) : "Chưa xác minh giá"}</span>${q ? `<button data-fees="${keyOf(q)}">Chi tiết ${icon("info", 14)}</button>` : ""}</div>`;
  if (!q)
    return (
      header +
      `<div class="empty">${icon("calendar", 28)}<h3>Thiếu giá ngày này</h3><p>Chưa thể xác nhận còn vé. Bạn có thể kiểm tra trực tiếp trên hai hãng.</p>
    ${Object.keys(airlines)
      .map((air) =>
        ext(
          direct({ air, dest, depart: iso(selected) }),
          airlines[air],
          "secondary",
        ),
      )
      .join(" ")}</div>`
    );
  const [title, reason, symbol, style] = recommendation(q),
    f = q.forecast,
    p = q.pricing;
  return (
    header +
    `<div class="advice ${style}"><h3>${icon(symbol, 21)} ${title}</h3><p>${reason}</p></div>
    ${
      f
        ? `<div class="stats">
       <div><span>Đáy dự báo ${f.horizon} ngày <button class="info" aria-label="Giải thích dự báo" data-info="${keyOf(q)}">${icon("info", 15)}</button></span><strong>${vnd(p.floor)}</strong></div>
       <div class="band"><span>Khoảng ước tính</span><strong>${p.low.toLocaleString("vi-VN")} – ${vnd(p.high)}</strong></div>
       <div><span>Xác suất giá gốc giảm ≥ 5%</span><strong>${f.drop}%</strong></div></div>
       <div class="confidence">${icon("chart", 15)} ${f.extended ? "Ngoài khoảng huấn luyện" : !f.local ? (dest === "HUI" ? "Suy rộng từ Đà Nẵng" : "Dữ liệu Đà Nẵng 2025") : "Đang học từ giá tháng 1"} · Thử nghiệm</div>`
        : "<p>Chưa có dự báo cho lựa chọn này.</p>"
    }
    <div class="actions">${ext(direct(q), q.air === "VJ" ? "Mở Vietjet" : "Mở Vietnam Airlines", "primary")}<button class="secondary" data-watch="${keyOf(q)}">${icon("bell", 17)}${tracked(q) ? "Đã lưu" : "Theo dõi"}</button></div>
    <button data-info="${keyOf(q)}" class="more">Lịch sử và dự báo chi tiết ${icon("arrow", 15)}</button>`
  );
}
function fees(q) {
  const p = q.pricing;
  if (q.verified) {
    const check = carrierCheck(q);
    return modal(
      "Giá hãng · " + q.flight,
      `<p>SGN → ${q.dest} · ${fmtDay(q.depart)} · ${check.dep} – ${check.arr}</p>
     <h3>${vnd(p.total)} gồm thuế phí</h3>
     <p>Vietnam Airlines hiển thị giá này cho 1 người lớn lúc ${stamp(check.at)}. Chưa gồm dịch vụ mua thêm. Giá trên trang thanh toán có thể thay đổi.</p>
     <div class="breakdown">${Object.entries(check.levels || {})
       .map(
         ([k, v]) =>
           `<div><span>${tripPlan.classes.VN[k][0]}</span><b>${vnd(v)}</b></div>`,
       )
       .join("")}</div>
     <div class="actions">${ext(direct(q), "Đối chiếu trên hãng", "primary")}</div>`,
    );
  }
  const lines = [
    ["Giá gốc BestPrice", p.base],
    ["Phí hệ thống" + (q.air === "VN" ? " (đã có VAT)" : ""), p.system],
    ["Phí phân phối", p.distribution],
    [`VAT ${p.rate}% trên phần chịu thuế`, p.vat],
    ["Phục vụ hành khách tại SGN", p.airport],
    ["Soi chiếu an ninh", p.security],
    ["Điều chỉnh làm tròn tham khảo", p.rounding],
    ["Tổng ước tính", p.total],
  ];
  modal(
    "Thuế và phí · " + q.flight,
    `<p>SGN → ${q.dest} · Bay ${fmtDay(q.depart)} · Báo giá lúc ${stamp(q.at)}</p>
 <div class="breakdown">${lines
   .filter((r) => r[1])
   .map(([k, v]) => `<div><span>${k}</span><b>${vnd(v)}</b></div>`)
   .join("")}</div>
 <p>Áp dụng cho 1 người lớn, mua trực tuyến, tính theo ngày xuất vé ${fmtDay(p.issued)}/${p.issued.slice(0, 4)}. Tạm tính VAT 8% đến 31/12/2026, 10% từ 01/01/2027. Phí sân bay theo bảng từng hãng.</p>
 <p>Chưa tính phí dịch vụ tùy chọn, hành lý mua thêm hoặc phụ thu phát sinh. Hãng có thể điều chỉnh giá và làm tròn khác. Kiểm tra tổng tiền trước khi thanh toán.</p>
 <div class="sources">${ext(sources[q.air][1], "Phí " + airlines[q.air])}${ext(taxTable, "Thuế nội địa")}</div>
 <div class="actions">${ext(direct(q), "Kiểm tra tại hãng", "primary")}</div>`,
  );
}
function extraBag() {
  return (
    dailyQuotes().find((q) => q.air === "VJ")?.pricing.extra20kg ??
    (today() < "2027-01-01" ? 216000 : 220000)
  );
}
function compare() {
  const options = dailyQuotes();
  const rows = userRates();
  const ranked = tripPlan.rankClasses(rows, preferences.bag, extraBag());
  const best = ranked[0];
  return `<section class="card comparison" id="tiers"><div class="heading"><h2>Hạng vé đi ${cities[dest]} <span>· ${pad(selected)}/01/2027</span></h2>
 <button data-action="codeshare" role="switch" aria-checked="${codeshare}" class="toggle"><i></i>Gồm chuyến do Pacific Airlines khai thác</button></div>
 <p class="leadNote">Giá hãng kèm giờ kiểm tra đã gồm thuế phí. Dấu ≈ là ước tính. Chỉ hạng có báo giá được xác minh mới hiện số tiền tự động.</p>
 <div class="pair">${Object.keys(airlines)
   .map((air) => {
     const q = options.find((v) => v.air === air);
     const c = carrierCheck(q);
     const levels = q?.verified ? c?.levels : null;
     return `<article class="catalog"><div class="catalogTitle">${airline(q || { air })}${q ? `<button data-fees="${keyOf(q)}">Từ ${displayFare(q)} ${icon("info", 14)}</button>` : "Chưa có giá"}</div>
  <div class="quoteSource ${q?.verified ? "confirmed" : q?.conflict ? "warn" : ""}">${checkNote(air, q)}</div>
  <div class="classRows">${tripPlan.classes[air]
    .map(([title, kg], i) => {
      const input = ranked.find((t) => t.air === air && t.index === i);
      return `<button class="tierRow" data-edit="${air}-${i}">
      <span>${title}</span><small>${kg ? kg + " kg" : "Chưa gồm"}</small>
      <b class="${input ? "manually" : levels?.[i] ? "airPrice" : ""}">${input ? "✎ " + vnd(input.price) : levels?.[i] ? vnd(levels[i]) : "Nhập giá"}</b></button>`;
    })
    .join("")}</div>
  <div class="tierBottom">${ext(direct({ air, dest, depart: iso(selected) }), "Kiểm tra trên " + airlines[air], "secondary")}
  ${ext(sources[air][0], "Điều kiện vé")}</div></article>`;
   })
   .join("")}</div>
 <div class="catalogNote">${icon("info", 16)}<span>Cột kg là hành lý ký gửi tiêu chuẩn trên chuyến nội địa do hãng khai thác. Hạng đặc biệt tùy chuyến. Hãng có thể yêu cầu bạn chọn lại ngày và chặng. Giá tự nhập đã gồm thuế, được so sánh riêng trong 15 phút.</span></div>
 ${
   best
     ? `<div class="manualResult"><span>${icon("circle", 18)} <strong>${ranked.length > 1 ? "Rẻ nhất trong " + ranked.length + " giá bạn nhập" : "Giá bạn nhập"}</strong></span><b>${airlines[best.air]} · ${best.label} · ${vnd(best.cost)}</b>
 <small>${best.add ? "Đã cộng " + vnd(best.add) + " cho 20 kg ký gửi. " : ""}${ranked.length > 1 ? "Thấp hơn lựa chọn kế tiếp " + vnd(ranked[1].cost - best.cost) + "." : "Nhập thêm giá để so sánh."}</small><button data-action="clearRates">Xóa giá đã nhập</button></div>`
     : ""
 }
 </section>`;
}
function editRate(code) {
  const [air, idx] = code.split("-"),
    index = Number(idx),
    [name] = tripPlan.classes[air][index];
  const rows = userRates(),
    prev = rows.find((r) => r.air === air && r.index === index);
  modal(
    name,
    `<p>${airlines[air]} · SGN → ${dest} · ${pad(selected)}/01/2027</p>
 <form id="rateForm">
 <label for="classPrice">Tổng tiền trên hãng, gồm thuế phí</label>
 <div class="input"><input inputmode="numeric" type="number" min="1000" max="20000000" id="classPrice" step="1" required value="${prev?.price || ""}"> ₫</div>
 <p>Nhập cho một người lớn, chưa cộng hành lý mua thêm. Giá chỉ dùng để so sánh hạng vé, không đưa vào mô hình. Đóng trang sẽ xóa giá này.</p>
 <div class="actions"><button type="submit" class="primary">Lưu giá</button>${prev ? '<button type="button" id="forget" class="secondary">Bỏ giá</button>' : ""}</div></form>
 <p>${ext(direct({ air, dest, depart: iso(selected) }), "Tra cứu trên " + airlines[air])}</p>`,
  );
  const key = dateKey();
  const commit = (price) => {
    const updated = rows.filter((r) => r !== prev);
    if (price) updated.push({ air, index, price, time: Date.now() });
    manual.set(key, updated);
    if (price)
      setTimeout(
        () => {
          if (
            manual.get(key) === updated &&
            page === "gia" &&
            key === dateKey()
          )
            render();
        },
        15 * 60000 + 100,
      );
    $("dialog").close();
    render();
  };
  $("rateForm").onsubmit = (e) => {
    e.preventDefault();
    commit(Number($("classPrice").value));
  };
  if (prev) $("forget").onclick = () => commit(null);
  $("classPrice").focus();
}
function plot(q) {
  if (!q || !q.pricing.daily?.length || q.at.slice(0, 10) !== today())
    return `<section class="card comparison chart"><h2>Dự báo theo ngày mua</h2><p class="leadNote">Chưa đủ giá mới cho chặng này để vẽ dự báo. Chọn một hãng hoặc ngày khác.</p></section>`;
  const p = q.pricing;
  const points = [{ date: p.issued, total: p.total, rate: p.rate }, ...p.daily];
  const values = points.map((r) => r.total);
  const step = Math.max(
    10000,
    Math.ceil((Math.max(...values) - Math.min(...values)) / 30000) * 10000,
  );
  const min = Math.floor(Math.min(...values) / step) * step;
  const span = Math.max(3, Math.ceil((Math.max(...values) - min) / step));
  const x = (i) => (100 * i) / (points.length - 1),
    y = (v) => 100 - ((v - min) / (step * span)) * 100;
  const path = points.map(({ total }, i) => x(i) + "," + y(total)).join(" ");
  const marks = Array.from({ length: span + 1 }, (_, i) => min + step * i);
  if (chartDay >= points.length) chartDay = 0;
  const error = data.model.historical.daily?.[Math.max(chartDay - 1, 0)];
  return `<section class="card comparison chart" id="chart">
 <div class="heading"><h2>Dự báo theo ngày mua</h2>${airline(q)}</div>
 <p class="leadNote">Bay SGN → ${q.dest} ngày ${fmtDay(q.depart)} · ${stale(q) ? "Bản lưu " + stamp(q.at) : "Tổng ước tính"}</p>
 <div class="chartValue" aria-live="polite">${pointLabel(points[chartDay], chartDay, p.total)}</div>
 <div class="plot">
 ${marks.map((v) => `<div class="tick" style="top:${y(v)}%"><span>${compact(v)}</span></div>`).join("")}
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" class="curve">
  <defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#554ade" stop-opacity=".21"/><stop offset="1" stop-color="#554ade" stop-opacity=".02"/></linearGradient></defs>
  <polygon fill="url(#shade)" points="0,100 ${path} 100,100"/>
  <polyline points="${path}" stroke="#554ade" stroke-width="2.6" vector-effect="non-scaling-stroke" stroke-linejoin="round" fill="none"/></svg>
 ${points.map(({ date, total }, i) => `<button aria-label="${fmtDay(date)} · ${vnd(total)}" aria-pressed="${chartDay === i}" data-point="${i}" style="left:${x(i)}%;--point:${y(total)}%"><i></i><span>${fmtDay(date)}</span></button>`).join("")}
 </div>
 <div class="chartLegend"><span><i></i>Giá hôm nay</span><span><i></i>Dự báo</span></div>
 <p class="errorNote">${error ? errorText(error) : ""}</p>
 <p class="leadNote">Đường biểu diễn giá trung bình dự báo từng ngày. Đáy là trung vị của các mức thấp nhất trong cả kỳ.${points.at(-1).rate !== p.rate ? " Biểu đồ tính VAT 10% từ 01/01, còn đáy giữ thuế suất hôm nay." : ""}</p></section>`;
}
function errorText(e) {
  return `Ngày +${e.day} · Sai số trung bình ${vnd(e.mae)} so với ${vnd(e.baseline)} nếu giữ nguyên giá (Đà Nẵng 2025).`;
}
function pointLabel(point, i, base) {
  const diff = point.total - base;
  return `<span>${i ? "Mua " + fmtDay(point.date) : "Hôm nay"}</span><strong>${vnd(point.total)}</strong>${i ? `<b class="${diff > 0 ? "up" : "down"}">${diff ? (diff > 0 ? "+" : "−") + vnd(Math.abs(diff)) : "Giữ giá"}</b>` : ""}`;
}
function inspectPoint(b) {
  const q = currentQuote(),
    p = q?.pricing;
  if (!p?.daily) return;
  const i = Number(b.dataset.point);
  chartDay = i;
  const pt = i ? p.daily[i - 1] : { date: p.issued, total: p.total };
  if (!pt) return;
  $("chart").querySelector(".chartValue").innerHTML = pointLabel(
    pt,
    i,
    p.total,
  );
  $("chart")
    .querySelectorAll("[data-point]")
    .forEach((el) => el.setAttribute("aria-pressed", el === b));
  const e = data.model.historical.daily?.[Math.max(i - 1, 0)];
  if (e) $("chart").querySelector(".errorNote").textContent = errorText(e);
}
function suggestions() {
  const { bag, span, transfer } = preferences;
  const cross = transfer !== null;
  const pool = allQuotes().filter(
    (q) =>
      !q.conflict &&
      inRange(q) &&
      (cross || q.dest === dest) &&
      q.operator === q.air,
  );
  const live = pool.filter((q) => !stale(q));
  const eligible = live.length
    ? live
    : pool.filter((q) => q.at.slice(0, 10) === today());
  const choices = tripPlan.rank(eligible, iso(selected), preferences);
  const winner = choices[0],
    q = winner?.q;
  const next = choices.find((r) => r.cost > winner.cost);
  const tips = [];
  if (q) {
    const todayBest = choices.find(
      (c) => c.q.depart === iso(selected) && c.q.dest === dest,
    );
    if (todayBest && todayBest.cost > winner.cost)
      tips.push(
        `${q.dest !== dest ? "Đổi sân bay" : "Đổi ngày bay"} giúp tiết kiệm khoảng ${vnd(todayBest.cost - winner.cost)} so với vé rẻ nhất đi ${cities[dest]} ngày ${pad(selected)}/01.${q.dest !== dest ? " Cân nhắc thêm thời gian di chuyển." : ""}`,
      );
    else if (next)
      tips.push(
        `Thấp hơn ${vnd(next.cost - winner.cost)} so với ${airlines[next.q.air]} đi ${cities[next.q.dest]} ngày ${fmtDay(next.q.depart)} ở mức giá kế tiếp.`,
      );
    if (!q.verified)
      tips.push(
        "Mức này là ước tính. Hãy kiểm tra tổng trên hãng trước khi mua.",
      );
    if (stale(q))
      tips.push(
        "Đang so sánh các giá đã lưu trong ngày. Hãy xác minh trên hãng trước khi quyết định.",
      );
    else if (q.forecast) {
      const f = q.forecast;
      if (winner.watch)
        tips.push(
          `Nếu còn linh hoạt, xem lại ngày ${fmtDay(after(q.at, 1))}. Xác suất giá gốc giảm ít nhất 5% trong ${f.horizon} ngày là ${f.drop}%.`,
        );
      else if (f.wait)
        tips.push(
          "Tín hiệu chờ chưa rõ. Kiểm tra lại ngày mai nếu giờ bay và lịch về còn linh hoạt.",
        );
      else
        tips.push(
          `Nếu giờ bay phù hợp, ưu tiên mua sớm. Mức chênh với đáy ước tính là ${vnd(winner.saving)}. Giá có thể tăng trước Tết.`,
        );
    }
    if (bag)
      tips.push(
        `Đã tính ${vnd(extraBag())} cho gói 20 kg mua cùng vé Eco, giả định vé Vietjet thấp nhất là Eco. Phổ thông Vietnam Airlines thường gồm 23 kg. Kiểm tra điều kiện từng vé.`,
      );
    if (!cross) {
      const both = tripPlan.rank(
        allQuotes().filter((v) => !stale(v) && inRange(v)),
        q.depart,
        { bag, span: 0, transfer: 0 },
      );
      const [h, d] = ["HUI", "DAD"].map((code) =>
        both.find((item) => item.q.dest === code),
      );
      if (h && d)
        tips.push(
          h.cost > d.cost
            ? `Ngày ${fmtDay(q.depart)}, bay Đà Nẵng chỉ tiết kiệm nếu chi phí đi tiếp về Huế thấp hơn ${vnd(h.cost - d.cost)}.`
            : `Ngày ${fmtDay(q.depart)}, giá bay thẳng Huế không cao hơn giá đi Đà Nẵng, ngay cả trước khi cộng tiền xe.`,
        );
    } else
      tips.push(
        `Đã cộng ${vnd(transfer)} cho phương án đi từ Đà Nẵng về Huế. Chưa tính thời gian đi xe.`,
      );
  }
  return `<section class="card comparison plan"><div class="heading"><h2>${icon("spark", 18)} Gợi ý cho chuyến về</h2><button class="seeTiers" data-action="prefs">${icon("sliders", 15)} Tùy chỉnh</button></div>
 <p class="leadNote">Xếp hạng theo tổng chi phí của cả hai hãng, chỉ tính chuyến do chính hãng khai thác.</p>
 <div class="chips"><button aria-pressed="${bag}" data-action="bag">${bag ? icon("check", 14) : "+"} Ký gửi 20 kg</button><button aria-pressed="${span !== 0}" data-action="span">${span ? icon("check", 14) : "+"} Linh hoạt ±3 ngày</button>
 <button data-action="prefs" aria-pressed="${cross}">${cross ? "Xe về Huế · " + compact(transfer) : "+ Phí xe về Huế"}</button></div>
 ${
   q
     ? `<button class="winner" data-pick="${keyOf(q)}"><span><b>${q.flight} · ${cities[q.dest]} · ${fmtDay(q.depart)}</b><small>${stale(q) ? "Giá lưu " + stamp(q.at) : winner.watch ? "Xem lại ngày mai" : "Xem phân tích vé"}</small></span><strong>${q.verified && !bag && !cross ? "" : "≈ "}${vnd(winner.cost)}</strong>${icon("arrow", 17)}</button>
 <ul class="tips">${tips.map((t) => `<li>${t}</li>`).join("")}</ul>`
     : "<p>Chưa đủ giá mới để xếp hạng. Kiểm tra lại trên hai hãng.</p>"
 }
 </section>`;
}
function editPreferences() {
  modal(
    "Tùy chỉnh gợi ý",
    `<form id="options">
 <p>Ưu tiên hành trình có tổng tiền thấp nhất. Khi nhập chi phí xe, hệ thống so sánh cả hai sân bay để về Huế.</p>
 <label class="checkbox"><input type="checkbox" id="checkedBag" ${preferences.bag ? "checked" : ""}> Cần 20 kg hành lý ký gửi</label>
 <label class="checkbox"><input type="checkbox" id="flexible" ${preferences.span ? "checked" : ""}> Có thể bay lệch tối đa 3 ngày</label>
 <label for="transfer">Tiền xe từ Đà Nẵng về Huế</label><div class="input"><input id="transfer" type="number" min="0" max="10000000" step="1" inputmode="numeric" placeholder="Chỉ xét sân bay đã chọn" value="${preferences.transfer ?? ""}"> ₫</div>
 <p>Để trống nếu bạn chỉ muốn đến ${cities[dest]}. Chọn 0 nếu có người đón miễn phí.</p>
 <div class="actions"><button class="primary" type="submit">Áp dụng</button></div></form>`,
  );
  $("options").onsubmit = (e) => {
    e.preventDefault();
    preferences.bag = $("checkedBag").checked;
    preferences.span = $("flexible").checked ? 3 : 0;
    preferences.transfer =
      $("transfer").value === "" ? null : Number($("transfer").value);
    $("dialog").close();
    render();
  };
}
function tracking() {
  return `<section class="card page"><h1>Vé đang theo dõi</h1>
    <p>Ngưỡng mới tính theo tổng ước tính gồm thuế phí. Ngưỡng giá được lưu trên trình duyệt này. Khi trang mở, ứng dụng kiểm tra khoảng 15 phút một lần. Lịch giá có thể cập nhật chậm hơn.</p>
    ${
      watches.length
        ? watches
            .map((w) => {
              const q = match(w),
                hit = q && canAlert(q, w) && watchValue(q, w) <= w.target;
              return `<div class="watchItem"><div><h3>SGN ${icon("arrow", 16)} ${w.dest} · ${pad(w.day)}/01/2027</h3>${airline(w)}</div>
      <div><strong>${q && watchValue(q, w) ? (w.gross ? displayFare(q) : vnd(q.price)) : "Chưa có giá"}</strong><small>${hit ? "Đã đạt ngưỡng" : q && stale(q) ? "Giá đã cũ" : "Mục tiêu"} · ${vnd(w.target)} · ${w.gross ? (w.allowEstimate ? "Gồm giá ước tính" : "Chỉ giá hãng") : "Giá gốc"}</small></div>
      <div class="actions">${q ? `<button data-view="${w.id}" class="secondary">Xem vé</button><button data-watch="${w.id}" class="secondary">Sửa</button>` : ""}<button data-remove="${w.id}" class="bell" aria-label="Bỏ theo dõi">${icon("trash")}</button></div>
      </div>`;
            })
            .join("")
        : `<div class="empty">${icon("bell", 34)}<h2>Chưa có vé nào</h2><p>Chọn ngày bay trên lịch, sau đó bấm Theo dõi.</p><a href="#gia" class="primary">Mở lịch giá</a></div>`
    }
    <h2>Theo dõi qua email</h2><p>Để nhận email khi đóng ứng dụng, mở Google Flights từ cửa sổ Theo dõi của từng vé, đăng nhập và bật “Theo dõi giá”. Lưu tại đây không bật thông báo của Google.</p>
    ${ext("https://www.google.com/travel/flights/saves?hl=vi&gl=VN&curr=VND", "Quản lý giá đã theo dõi trên Google Flights")}
  </section>`;
}
function score(t) {
  const names = {
    QRF: "Rừng phân vị",
    RF: "Random Forest",
    ET: "Extra Trees",
    Now: "Giữ giá hiện tại",
  };
  return `<p>${t.n} dự báo qua ${t.folds} ngày kiểm thử từ ${fmtDay(t.start)} đến ${fmtDay(t.end)}/${t.end.slice(0, 4)}. Chỉ huấn luyện với những khoảng giá đã kết thúc trước ngày dự báo.</p>
    <div class="table"><table><thead><tr><th>Ước tính đáy</th><th>MAE</th><th>RMSE</th><th>Điểm Brier</th><th>Tiết kiệm / lượt</th></tr></thead>
    <tbody>${Object.keys(names)
      .map((k) => {
        const r = t.results[k];
        return `<tr><th>${names[k]}</th><td>${vnd(r.mae)}</td><td>${vnd(r.rmse)}</td><td>${r.brier.toFixed(4)}</td><td>${vnd(r.saving)}</td></tr>`;
      })
      .join("")}</tbody></table></div>
    <p>MAE là độ lệch tuyệt đối trung bình, RMSE nhấn mạnh lỗi lớn. Điểm Brier đo sai số xác suất giảm từ 5%. Cả ba càng thấp càng tốt. Khoảng phân vị 10–90% chứa ${(t.coverage * 100).toFixed(1)}% số đáy thực tế trong mẫu kiểm thử.</p>
    <p>Quy tắc dùng Random Forest đề xuất đợi ${t.results.RF.waits}/${t.n} lần. Khi đợi, phép thử giả định mua vào hôm sau. Chi phí cao hơn đáy thực tế trung bình ${vnd(t.results.RF.regret)}. Hai dòng rừng phân vị và Random Forest dùng chung quyết định, khác cách ước tính đáy.</p>`;
}
function modelPage() {
  const m = data.model;
  return `<section class="card page">
    <h1>Dự báo và kiểm thử</h1>
    <p>Đáy là giá thấp nhất ghi nhận từ lúc xem đến hết 7 ngày tiếp theo, dừng vào ngày trước khi bay. Cùng chặng, hãng và ngày khởi hành, giá có thể đến từ những số hiệu chuyến khác nhau.</p>
    <h2>Kiểm thử theo thời gian · SGN → DAD, 2025</h2>
    ${score(m.historical)}
    <div class="notice">${icon("info")}<span>Trên mẫu này, lấy giá hôm nay làm đáy có MAE thấp hơn mô hình. Rừng phân vị giảm lỗi lớn theo RMSE. Kết quả cũ không chứng minh hiệu quả trong tháng 1/2027 hay trên đường bay Huế.</span></div>
    <h2>Dữ liệu tháng 1/2027</h2>
    <p>${allQuotes().filter((r) => r.air === r.operator).length} báo giá trên chuyến do chính hãng khai thác và ${allQuotes().filter((r) => r.air !== r.operator).length} chuyến liên danh đang có trong lịch. Đã đủ chuỗi để học cho ${m.targetCounts.HUI || 0} mẫu đi Huế và ${m.targetCounts.DAD || 0} mẫu đi Đà Nẵng. ${data.archived ? "Đang dùng kho dữ liệu đã đồng bộ." : "Đang dùng mô hình đóng gói. Chưa xác nhận đồng bộ kho tự động."}</p>
    ${m.evaluation ? score(m.evaluation) : "<p>Chưa đủ ngày theo dõi để kiểm thử giá mới. Mỗi mẫu cần đủ quan sát hằng ngày đến hết khoảng dự báo.</p>"}
    <h2>Máy học đưa ra gợi ý thế nào?</h2>
    <ol>
    <li><b>Thu thập và làm sạch.</b> Lịch BestPrice cho 1 người lớn, một chiều. Kiểm tra mã chặng, số hiệu, hãng, ngày và giá dương. Tách chuyến liên danh, bỏ giá trống. Giữ lần cập nhật gần nhất mỗi ngày theo giờ Việt Nam.</li>
    <li><b>Học mức giảm tương đối.</b> Dữ liệu ban đầu có ${m.sourceRows.toLocaleString("vi-VN")} báo giá Traveloka đi Đà Nẵng trong ${m.days} ngày, tạo ${m.n} mẫu đủ quan sát. Không cộng gộp mức tiền từ hai nguồn. Mô hình học từ số ngày còn lại, hãng, ngày cuối tuần, giá so với các ngày khác và diễn biến trước đó.</li>
    <li><b>Ước tính đáy.</b> Rừng phân vị lấy trung vị của phân phối mức giảm từ 64 cây rồi quy đổi theo giá hiện tại. Phần trăm giảm là ước tính chưa hiệu chỉnh. Giai đoạn cận Tết, ngày bay xa và đường bay khác có thể sai số lớn.</li>
    <li><b>Quyết định.</b> Đợi một ngày khi còn trên 3 ngày, giá ngoài nhóm 20% rẻ nhất của hãng, mức tiết kiệm kỳ vọng từ 3,5%, xác suất giảm ít nhất 5% từ 35% và giá ngày mai dự báo tăng dưới 1%. Các ngưỡng là quy tắc tham khảo. Kiểm tra lại khi có giá mới.</li>
    </ol>
    <h2>Dự báo theo ngày mua</h2>
    <p>Với mỗi ngày tới, lấy trung bình mức thay đổi giá trong các lá của rừng, chỉ tính những mẫu quan sát được ngày đó. Quy đổi sang đồng theo giá gốc rồi thêm phí và thuế của ngày mua. Kiểm thử ở dưới dùng giá ban đầu từ nguồn lịch sử.</p>
    <div class="table"><table><thead><tr><th>Ngày mua</th><th>Số mẫu</th><th>MAE mô hình</th><th>MAE giữ giá</th></tr></thead><tbody>${m.historical.daily.map((r) => `<tr><td>+${r.day} ngày</td><td>${r.n}</td><td>${vnd(r.mae)}</td><td>${vnd(r.baseline)}</td></tr>`).join("")}</tbody></table></div>
    <h2>Hệ khuyến nghị và tổng chi phí</h2>
    <p>Gợi ý xếp theo tổng tiền gồm thuế, phí, hành lý và tiền đi tiếp đã chọn. Khi bằng tiền, ưu tiên ngày gần nhất với yêu cầu rồi đến sân bay Huế. Ưu tiên giá mới, loại chuyến liên danh. Nếu mất kết nối, chỉ so sánh các báo giá lưu trong ngày và tạm dừng gợi ý mua. Giá từng hạng bạn nhập được so sánh riêng. Mô hình dự báo trên giá gốc, đáy và khoảng dự báo dùng thuế suất tại ngày cập nhật. Khoản mua thêm không tham gia dự báo.</p>
    <p>Mỗi bảng phí có thể thay đổi. Phí phục vụ khách đi từ SGN trên bảng Vietjet là 99.000 ₫, bảng Vietnam Airlines là 100.000 ₫. Tính VAT 8% đến hết 2026 và giả định áp dụng 10% từ 2027 theo lịch công bố. Không cộng VAT lần nữa lên phụ thu đã gồm thuế của Vietnam Airlines.</p>
    <div class="sources">${ext(sources.VJ[1], "Phí Vietjet")}${ext(sources.VN[1], "Phí Vietnam Airlines")}${ext(taxTable, "Thuế nội địa")}${ext(checkedBags, "Hành lý Vietnam Airlines")}</div>
    <h2>Nguồn và giới hạn</h2>
    <p>Hãng có thể đổi giá, mở hoặc đóng hạng đặt chỗ theo nhu cầu và lượng ghế. Mô hình không quan sát số ghế còn lại hay thuật toán nội bộ của hai hãng. Lịch giá tổng hợp chỉ có mức thấp nhất nguồn trả về.</p>
    <div class="sources">${ext("https://www.iata.org/en/programs/airline-distribution/retailing/dynamic-offers/", "IATA · Định giá động")}${ext("https://doi.org/10.1145/956750.956767", "Etzioni và cộng sự · Mua hay đợi")}${ext("https://github.com/AnhThy3447/AirScience_DS108", "AirScience · Dữ liệu SGN–DAD")}${ext("https://blog.google/products-and-platforms/products/travel/google-flights-find-deals/", "Google · Theo dõi giá")}</div>
  </section>`;
}
function modal(title, body) {
  const box = $("dialog");
  box.innerHTML = `<div class="heading"><h2 id="d-title">${title}</h2><button class="bell" aria-label="Đóng" data-action="close">${icon("close")}</button></div>${body}`;
  box.showModal();
}
function info(q) {
  if (!q.price) return fees(q);
  const f = q.forecast;
  const history = q.history;
  modal(
    "Giá gốc · " + q.flight + " · " + fmtDay(q.depart),
    `
  <p>SGN → ${q.dest} · Ghi nhận lúc ${stamp(q.at)} · ${vnd(q.price)} trước thuế phí</p>
  ${
    f
      ? `<h3>Đáy đến ${fmtDay(after(q.at, f.horizon))} · ${vnd(f.floor)}</h3>
    <p>Khoảng phân vị 10–90% từ ${vnd(f.low)} đến ${vnd(f.high)}. Đây là khoảng ước tính của mô hình cho giá thấp nhất của hãng trong ngày bay đã chọn, tính cả hiện tại.</p>
    <p>Giá ngày mai ước tính thay đổi ${f.tomorrowChange.toLocaleString("vi-VN")}%. Xác suất giảm ít nhất 5% trong kỳ là ${f.drop}%, chưa hiệu chỉnh cho tháng 1.</p>
    <p>${!f.local ? "Huấn luyện từ SGN–DAD năm 2025. " : ""}${q.dest === "HUI" && !f.local ? "Đang suy rộng sang Huế. " : ""}${f.extended ? "Thời gian đến ngày bay vượt phạm vi huấn luyện. " : ""}Giá có thể tăng nhanh gần Tết.</p>`
      : "<p>Chưa có dự báo cho vé này.</p>"
  }
  <h3>Giá gốc cuối mỗi ngày</h3>
  ${!history.length ? "<p>Chưa có lịch sử riêng.</p>" : `<div class="history">${history.map(([d, p]) => `<div><small>${fmtDay(d)}</small><span><i style="width:${(100 * p) / Math.max(...history.map((x) => x[1]))}%"></i></span><b>${vnd(p)}</b></div>`).join("")}</div>`}
  <p><a href="#mo-hinh" data-action="close">Xem phương pháp và sai số</a></p><div class="sources">${ext(direct(q), "Mở " + airlines[q.air])}${ext(google(q), "Google Flights")}${ext(booking(q), "BestPrice")}</div>`,
  );
}
const watchValue = (q, w) => (w.gross ? q.pricing.total : q.price);
const canAlert = (q, w) => !stale(q) && tripPlan.allowAlert(q, w, Date.now());
function editWatch(q) {
  const id = keyOf(q),
    w = watches.find((x) => x.id === id);
  modal(
    "Theo dõi giá vé",
    `<p>TP. Hồ Chí Minh → ${cities[q.dest]} · ${fmtDay(q.depart)}/2027<br>${airlines[q.air]}${q.operator === "BL" ? " · Pacific Airlines khai thác" : ""} · ${displayFare(q)} gồm thuế phí</p>
    <form id="target"><label for="limit">Báo khi tổng gồm thuế phí không quá</label>
    <div class="input"><input id="limit" name="limit" type="number" inputmode="numeric" min="1000" max="20000000" step="1" required value="${(w?.gross ? w.target : 0) || q.pricing.floor || q.pricing.total}"> ₫</div>
    <p>${w && !w.gross ? `Mốc cũ ${vnd(w.target)} trước thuế. Lưu để đổi sang mốc tổng tiền. ` : ""}Ngưỡng áp dụng cho giá thấp nhất cùng hãng, chặng và ngày, trên trình duyệt này khi trang đang mở.</p>
    <label class="checkbox"><input type="checkbox" id="estimates" ${w?.allowEstimate ? "checked" : ""}> Cho phép báo cả giá ước tính</label>
    <p>Mặc định chỉ báo khi có giá từ đúng chuyến do hãng khai thác, vừa kiểm tra trong 60 phút. Nếu chưa xác minh được, hệ thống sẽ chờ. Vietjet hiện chỉ có giá ước tính.</p>
    ${"Notification" in window && Notification.permission !== "denied" ? '<label class="checkbox"><input type="checkbox" id="push" ' + (w?.push ? "checked" : "") + "> Nhận thông báo trình duyệt</label>" : ""}
    <div class="actions"><button type="submit" class="primary">Lưu theo dõi</button>${w ? `<button type="button" class="secondary" data-remove="${id}">Bỏ theo dõi</button>` : ""}</div></form>
    <hr><h3>Nhận email khi đóng trang</h3><p>Mở Google Flights, kiểm tra ngày và hãng rồi bật “Theo dõi giá” trong tài khoản Google.</p>${ext(google(q), "Mở Google Flights")}`,
  );
  $("target").onsubmit = async (e) => {
    e.preventDefault();
    const target = Number($("limit").value);
    let push = !!$("push")?.checked;
    if (push) {
      try {
        push = (await Notification.requestPermission()) === "granted";
      } catch {
        push = false;
      }
    }
    const entry = {
      id,
      dest: q.dest,
      day: dayOf(q),
      air: q.air,
      operator: q.operator,
      gross: true,
      allowEstimate: $("estimates").checked,
      target,
      push,
    };
    watches = [...watches.filter((x) => x.id !== id), entry];
    const stored = save("veve.watches", watches);
    const msg = !stored
      ? "Chỉ lưu được trong phiên này"
      : !push && $("push")?.checked
        ? "Đã lưu. Trình duyệt chưa cấp quyền thông báo."
        : "Đã lưu theo dõi giá trên trình duyệt này.";
    $("dialog").close();
    render();
    toast(
      canAlert(q, entry) && q.pricing.total <= target && stored
        ? "Đã đạt ngưỡng · " + displayFare(q) + ". " + msg
        : msg,
    );
  };
}
function alerts() {
  for (const w of watches) {
    const q = match(w);
    if (!q || !canAlert(q, w) || watchValue(q, w) > w.target) {
      w.last = null;
      continue;
    }
    const amount = watchValue(q, w);
    const text = `SGN → ${q.dest} · ${fmtDay(q.depart)} đạt ngưỡng ${vnd(amount)} ${w.gross ? (q.verified ? "(giá hãng gồm thuế)" : "(ước tính gồm thuế)") : "giá gốc"}`;
    if (w.last !== amount) {
      toast(text);
      if (
        w.push &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification("VéVề", { body: text, tag: w.id });
        } catch {
          /* In-page alert remains available. */
        }
      }
      w.last = amount;
    }
  }
  save("veve.watches", watches);
}
function chooseRange() {
  modal(
    "Khoảng ngày bay",
    `<p>Ưu tiên giá thấp nhất trong tháng 1/2027.</p>${["11 – 31/01 · Về quê", "01 – 31/01 · Cả tháng"].map((name, i) => `<button class="choice" data-range="${i}">${name}${focus === (i === 0) ? icon("check") : ""}</button>`).join("")}`,
  );
}
function chooseAir() {
  modal(
    "Hãng hàng không",
    ["", "VJ", "VN"]
      .map(
        (k) =>
          `<button class="choice" data-filter="${k}">${k ? airline({ air: k }) : "Cả hai hãng"}${carrier === k ? icon("check") : ""}</button>`,
      )
      .join("") +
      `<p>Giá theo hãng khai thác. Bạn có thể thêm chuyến liên danh trong phần so sánh hai hãng.</p>`,
  );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button, a[data-action]");
  if (!b) return;
  const d = b.dataset;
  if (d.action === "close") return $("dialog").close();
  if (d.action === "range") return chooseRange();
  if (d.action === "filter") return chooseAir();
  if (d.action === "tiers")
    return $("tiers").scrollIntoView({ behavior: "smooth", block: "start" });
  if (d.action === "prefs") return editPreferences();
  if (d.edit) return editRate(d.edit);
  if (d.point) return inspectPoint(b);
  if (d.action === "clearRates") {
    manual.delete(dateKey());
    return render();
  }
  if (d.action === "bag") {
    preferences.bag = !preferences.bag;
    return render();
  }
  if (d.action === "span") {
    preferences.span = preferences.span ? 0 : 3;
    return render();
  }
  if (d.watch || d.info || d.fees) {
    const q = allQuotes().find(
      (r) => keyOf(r) === (d.watch || d.info || d.fees),
    );
    if (!q) return toast("Vé này đã thay đổi. Vui lòng cập nhật.");
    return d.watch ? editWatch(q) : d.fees ? fees(q) : info(q);
  }
  if (
    d.pick ||
    d.view ||
    d.dest ||
    d.day ||
    d.range ||
    d.air ||
    d.action === "codeshare" ||
    "filter" in d
  ) {
    showAir = "";
    chartDay = 0;
  }
  if (d.pick) {
    const r = allQuotes().find((q) => keyOf(q) === d.pick);
    if (!r) return;
    dest = r.dest;
    selected = dayOf(r);
    carrier = "";
    showAir = r.air;
  } else if (d.remove) {
    watches = watches.filter((x) => x.id !== d.remove);
    save("veve.watches", watches);
    toast("Đã bỏ theo dõi");
  } else if (d.view) {
    const w = watches.find((x) => x.id === d.view);
    dest = w.dest;
    carrier = w.air;
    codeshare = w.operator === "BL";
    selected = w.day;
    if (selected < 11) focus = false;
    location.hash = "gia";
    return;
  } else if (d.dest) {
    dest = d.dest;
    selected = null;
  } else if (d.day) {
    selected = Number(d.day);
    if (selected < 11) focus = false;
  } else if (d.range) {
    focus = d.range === "0";
    selected = null;
  } else if ("filter" in d) {
    carrier = d.filter;
    selected = null;
  } else if (d.air) {
    showAir = d.air;
  } else if (d.action === "codeshare") {
    codeshare = !codeshare;
  } else return;
  $("dialog").close();
  render();
  if (d.day)
    document
      .querySelector('[data-day="' + selected + '"]')
      ?.focus({ preventScroll: true });
  if (d.dest) window.scrollTo({ top: 0, behavior: "smooth" });
  if (d.pick)
    $("detail").scrollIntoView({ behavior: "smooth", block: "center" });
  if (d.day && matchMedia("(max-width: 850px)").matches)
    $("detail").scrollIntoView({ behavior: "smooth", block: "nearest" });
});
for (const name of ["focusin", "pointerover"])
  document.addEventListener(name, (e) => {
    const b = e.target.closest("[data-point]");
    if (b) inspectPoint(b);
  });
window.addEventListener("hashchange", () => {
  $("dialog").close();
  render();
  window.scrollTo(0, 0);
});
window.addEventListener("storage", () => {
  watches = load("veve.watches", []);
  render();
});
async function sync(manual = false) {
  if (syncing) return;
  syncing = true;
  $("refresh").classList.add("busy");
  try {
    const last = data?.generated;
    const response = await fetch("/api/fares", {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw Error();
    const fresh = await response.json();
    if (
      !fresh.checks ||
      fresh.model?.version !== 2 ||
      !Array.isArray(fresh.quotes)
    )
      throw Error();
    data = fresh;
    if (manual)
      toast(
        last === data.generated
          ? "Đã có bản mới nhất trong bộ nhớ đệm."
          : data.mode === "live"
            ? "Đã cập nhật lịch giá."
            : "Chưa có đủ dữ liệu mới.",
      );
  } catch {
    if (!data)
      try {
        data = await (await fetch("/snapshot.json")).json();
      } catch {}
    if (data) data.mode = "saved";
    if (manual) toast("Không kết nối được nguồn giá. Đang dùng bản lưu.");
  } finally {
    syncing = false;
    $("refresh").classList.remove("busy");
    if (data) {
      render();
      alerts();
    } else {
      $("app").innerHTML =
        '<div class="empty">Không tải được giá. Hãy nhấn nút cập nhật để thử lại.</div>';
      $("status").textContent = "Ngoại tuyến";
    }
  }
}
$("refresh").onclick = () => sync(true);
fetch("/snapshot.json")
  .then((r) => r.json())
  .then((s) => {
    if (!data) {
      data = s;
      render();
    }
  })
  .catch(() => {});
sync();
setInterval(() => sync(), 15 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (
    !document.hidden &&
    (!data || Date.now() - Date.parse(data.generated) > 900000)
  )
    sync();
});
