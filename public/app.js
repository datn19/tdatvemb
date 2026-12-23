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
    ? (n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 3 }) + "tr"
    : (n / 1000).toLocaleString("vi-VN") + "k";
const stamp = (d) => d.slice(11, 16) + " · " + fmtDay(d);
const byPrice = (a, b) => a.price - b.price || a.depart.localeCompare(b.depart);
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
  Date.now() - Date.parse(q.at) > 6 * 3600000 ||
  q.at.slice(0, 10) !== today() ||
  data.missing.includes(q.dest + "-" + q.air);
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
  const q = list.find((r) => dayOf(r) === selected);
  const sameDay = quotes(other).find((r) => dayOf(r) === selected);
  const delta =
    sameDay && q && !stale(q) && !stale(sameDay)
      ? (q.price - sameDay.price) * (dest === "HUI" ? 1 : -1)
      : null;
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
      <div class="legend"><span><i class="sample cheap"></i>Rẻ nhất</span><span><i class="sample good"></i>Giá tốt</span><span><i class="sample higher"></i>Giá cao</span><span class="unit">VND · Chưa gồm thuế phí</span></div>
      ${calendar(list, best)}
      <div class="cal-foot">${icon("info", 16)}<span>${
        !best
          ? "Chưa có giá cho lựa chọn này."
          : `Giá thấp nhất trong kỳ <strong>${vnd(best.price)}</strong> vào ${list
              .filter((r) => inRange(r) && r.price === best.price)
              .map((r) => fmtDay(r.depart))
              .join(", ")}.`
      }</span></div>
    </section>
    <aside class="card detail" id="detail">${detail(q)}</aside>
  </div>
  ${compare(delta)}
  ${alt ? `<button class="card alternative" data-dest="${other}">${icon("swap", 20)} <span>Bay đến <b>${cities[other]}</b> từ <strong>${vnd(alt.price)}</strong> · ${fmtDay(alt.depart)}/2027</span>${icon("arrow", 20)}</button>` : ""}
  <div class="explain">${icon("info")}<span>Giá cơ bản một chiều cho 1 người lớn, chưa tính thuế, phí và dịch vụ mua thêm. Dự báo dựa trên các lần ghi nhận giá, có thể bỏ lỡ khuyến mãi ngắn. <a href="#mo-hinh">Xem độ chính xác</a></span></div>`;
}
function calendar(list, best) {
  const days = Array.from({ length: 31 }, (_, i) =>
    list.find((q) => dayOf(q) === i + 1),
  );
  const sorted = days
    .filter((q) => q && inRange(q))
    .map((q) => q.price)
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
            : q.price === best?.price
              ? "cheap"
              : q.price <= good
                ? "good"
                : q.price >= high
                  ? "higher"
                  : "";
        const saved = watches.some((w) => w.dest === dest && w.day === day);
        return `<button class="day ${tier} ${outside ? "outside" : ""}" data-day="${day}" ${expired ? "disabled" : ""} aria-pressed="${selected === day}" aria-label="Ngày ${day} tháng 1, ${q ? vnd(q.price) : "chưa có giá"}${outside ? ", ngoài khoảng đã chọn" : ""}">
        <span>${day}${saved ? icon("bell", 13) : tier === "cheap" ? icon("star", 13) : ""}</span>
        <strong>${q ? compact(q.price) : "—"}</strong></button>`;
      })
      .join("")}</div>`;
}
function recommendation(q) {
  const f = q.forecast;
  if (stale(q))
    return [
      "Giá cần xác minh",
      "Cập nhật lại giá trước khi quyết định.",
      "time",
      "caution",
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
  if (q.price === cheapest()?.price && inRange(q))
    return [
      "Nên mua ngay",
      "Giá đang thấp nhất trong khoảng đã chọn. Kiểm tra tổng tiền trước khi đặt.",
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
function detail(q) {
  const date = `${weekday(selected)}, ${pad(selected)}/01/2027`;
  if (!q)
    return `<h2>${date}</h2><div class="empty">${icon("calendar", 28)}<h3>Chưa có báo giá phù hợp</h3><p>Có thể nguồn giá chưa cập nhật hoặc chỉ có chuyến liên danh.</p><button class="secondary" data-action="filter">Chọn lại hãng bay</button></div>`;
  const [title, reason, symbol, style] = recommendation(q),
    f = q.forecast;
  return `<div class="heading"><h2>${date}</h2><button class="bell ${tracked(q) ? "saved" : ""}" data-watch="${keyOf(q)}" aria-label="${tracked(q) ? "Sửa theo dõi" : "Theo dõi giá"}">${icon("bell", 19)}</button></div>
    <div class="price">${vnd(q.price)}</div>
    <div class="flight">${airline(q)}<em></em>${q.flight}<small class="asof">${stamp(q.at)}</small></div>
    <div class="advice ${style}"><h3>${icon(symbol, 21)} ${title}</h3><p>${reason}</p></div>
    ${
      f
        ? `<div class="stats">
      <div><span>Đáy dự báo ${f.horizon} ngày <button class="info" aria-label="Giải thích dự báo" data-info="${keyOf(q)}">${icon("info", 15)}</button></span><strong>${vnd(f.floor)}</strong></div>
      <div class="band"><span>Khoảng ước tính</span><strong>${f.low.toLocaleString("vi-VN")} – ${vnd(f.high)}</strong></div>
      <div><span>Xác suất giảm từ 5%</span><strong>${f.drop}%</strong></div>
    </div>
    <div class="confidence">${icon("chart", 15)} ${f.extended ? "Ngoài khoảng huấn luyện" : !f.local ? (dest === "HUI" ? "Ước tính từ dữ liệu Đà Nẵng" : "Dùng lịch sử Đà Nẵng 2025") : "Đang học từ giá tháng 1"} · Thử nghiệm</div>`
        : "<p>Chưa có dự báo cho lựa chọn này.</p>"
    }
    <div class="actions">${ext(booking(q), "Kiểm tra vé", "primary")}<button class="secondary" data-watch="${keyOf(q)}">${icon("bell", 17)}${tracked(q) ? "Đã lưu" : "Theo dõi"}</button></div>
    <button data-info="${keyOf(q)}" class="more">Lịch sử và dự báo chi tiết ${icon("arrow", 15)}</button>`;
}
function compare(delta) {
  const options = quotes(dest, "").filter((q) => dayOf(q) === selected);
  return `<section class="card comparison"><div class="heading"><h2>So sánh hai hãng <span>· ${pad(selected)}/01</span></h2><button data-action="codeshare" role="switch" aria-checked="${codeshare}" class="toggle"><i></i>Gồm chuyến do Pacific Airlines khai thác</button></div>
    <div class="pair">${Object.keys(airlines)
      .map((air) => {
        const q = options.find((r) => r.air === air);
        return `<button class="offer" data-air="${air}" ${q ? "" : "disabled"}>${airline(q || { air })}<span>${q ? q.flight : ""}</span><strong>${q ? vnd(q.price) : "Chưa có giá"}</strong>${icon("arrow", 17)}</button>`;
      })
      .join("")}</div>
    ${delta === null ? "" : `<p class="transfer">${icon("pin", 16)}<span>Ngày ${pad(selected)}/01, ${delta > 0 ? "giá đi Đà Nẵng thấp hơn " + vnd(delta) + ". So sánh khoản chênh này với chi phí đi tiếp về Huế." : delta === 0 ? "hai điểm đến có cùng giá cơ bản." : "giá đi Huế thấp hơn " + vnd(-delta) + " so với đi Đà Nẵng."}</span></p>`}
    </section>`;
}
function tracking() {
  return `<section class="card page"><h1>Vé đang theo dõi</h1>
    <p>Ngưỡng giá được lưu trên trình duyệt này. Khi trang mở, ứng dụng kiểm tra khoảng 15 phút một lần. Lịch giá có thể cập nhật chậm hơn.</p>
    ${
      watches.length
        ? watches
            .map((w) => {
              const q = match(w),
                hit = q && !stale(q) && q.price <= w.target;
              return `<div class="watchItem"><div><h3>SGN ${icon("arrow", 16)} ${w.dest} · ${pad(w.day)}/01/2027</h3>${airline(w)}</div>
      <div><strong>${q ? vnd(q.price) : "Chưa có giá"}</strong><small>${hit ? "Đã đạt ngưỡng" : q && stale(q) ? "Giá đã cũ" : "Mục tiêu"} · ${vnd(w.target)}</small></div>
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
    <p>${allQuotes().filter((r) => r.air === r.operator).length} báo giá trực tiếp của hai hãng và ${allQuotes().filter((r) => r.air !== r.operator).length} chuyến liên danh đang có trong lịch. Đã đủ chuỗi để học cho ${m.targetCounts.HUI || 0} mẫu đi Huế và ${m.targetCounts.DAD || 0} mẫu đi Đà Nẵng. ${data.archived ? "Đang dùng kho dữ liệu đã đồng bộ." : "Đang dùng mô hình đóng gói. Chưa xác nhận đồng bộ kho tự động."}</p>
    ${m.evaluation ? score(m.evaluation) : "<p>Chưa đủ ngày theo dõi để kiểm thử giá mới. Mỗi mẫu cần đủ quan sát hằng ngày đến hết khoảng dự báo.</p>"}
    <h2>Máy học đưa ra gợi ý thế nào?</h2>
    <ol>
    <li><b>Thu thập và làm sạch.</b> Lịch BestPrice cho 1 người lớn, một chiều. Kiểm tra mã chặng, số hiệu, hãng, ngày và giá dương. Tách chuyến liên danh, bỏ giá trống. Giữ lần cập nhật gần nhất mỗi ngày theo giờ Việt Nam.</li>
    <li><b>Học mức giảm tương đối.</b> Dữ liệu ban đầu có ${m.sourceRows.toLocaleString("vi-VN")} báo giá Traveloka đi Đà Nẵng trong ${m.days} ngày, tạo ${m.n} mẫu đủ quan sát. Không cộng gộp mức tiền từ hai nguồn. Mô hình học từ số ngày còn lại, hãng, ngày cuối tuần, giá so với các ngày khác và diễn biến trước đó.</li>
    <li><b>Ước tính đáy.</b> Rừng phân vị lấy trung vị của phân phối mức giảm từ 64 cây rồi quy đổi theo giá hiện tại. Phần trăm giảm là ước tính chưa hiệu chỉnh. Giai đoạn cận Tết, ngày bay xa và đường bay khác có thể sai số lớn.</li>
    <li><b>Quyết định.</b> Đợi một ngày khi còn trên 3 ngày, giá ngoài nhóm 20% rẻ nhất của hãng, mức tiết kiệm kỳ vọng từ 3,5%, xác suất giảm ít nhất 5% từ 35% và giá ngày mai dự báo tăng dưới 1%. Các ngưỡng là quy tắc tham khảo. Kiểm tra lại khi có giá mới.</li>
    </ol>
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
  const f = q.forecast;
  const history = q.history;
  modal(
    "Giá vé " + q.flight + " · " + fmtDay(q.depart),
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
  <h3>Giá ở lần cập nhật cuối mỗi ngày</h3>
  ${!history.length ? "<p>Chưa có lịch sử riêng.</p>" : `<div class="history">${history.map(([d, p]) => `<div><small>${fmtDay(d)}</small><span><i style="width:${(100 * p) / Math.max(...history.map((x) => x[1]))}%"></i></span><b>${vnd(p)}</b></div>`).join("")}</div>`}
  <p><a href="#mo-hinh" data-action="close">Xem phương pháp và sai số</a></p>${ext(google(q), "So sánh trên Google Flights", "secondary")}`,
  );
}
function editWatch(q) {
  const id = keyOf(q),
    w = watches.find((x) => x.id === id);
  modal(
    "Theo dõi giá vé",
    `<p>TP. Hồ Chí Minh → ${cities[q.dest]} · ${fmtDay(q.depart)}/2027<br>${airlines[q.air]}${q.operator === "BL" ? " · Pacific Airlines khai thác" : ""} · ${vnd(q.price)}</p>
    <form id="target"><label for="limit">Báo khi giá trước thuế phí bằng hoặc dưới</label>
    <div class="input"><input id="limit" name="limit" type="number" inputmode="numeric" min="1000" max="20000000" step="1" required value="${w?.target || q.forecast?.floor || q.price}"> ₫</div>
    <p>Ngưỡng áp dụng cho giá thấp nhất cùng hãng, chặng và ngày, trên trình duyệt này khi trang đang mở.</p>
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
      !stale(q) && q.price <= target && stored
        ? "Đã đạt ngưỡng · " + vnd(q.price) + ". " + msg
        : msg,
    );
  };
}
function alerts() {
  for (const w of watches) {
    const q = match(w);
    if (!q || stale(q) || q.price > w.target) {
      w.last = null;
      continue;
    }
    const text = `SGN → ${q.dest} · ${fmtDay(q.depart)} đạt ngưỡng ${vnd(q.price)}`;
    if (w.last !== q.price) {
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
      w.last = q.price;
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
  if (d.watch || d.info) {
    const q = allQuotes().find((r) => keyOf(r) === (d.watch || d.info));
    if (!q) return toast("Vé này đã thay đổi. Vui lòng cập nhật.");
    return d.watch ? editWatch(q) : info(q);
  }
  if (d.remove) {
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
    carrier = d.air;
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
  if ((d.day || d.air) && matchMedia("(max-width: 850px)").matches)
    $("detail").scrollIntoView({ behavior: "smooth", block: "nearest" });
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
    if (!fresh.model || !Array.isArray(fresh.quotes)) throw Error();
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
