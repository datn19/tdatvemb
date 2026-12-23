// Read-only comparison view. Never feed modeled rows to watch or booking logic.
let dayFilter = "all",
  horizon = 7;
const airColors = { VJ: "#e3424f", VN: "#008b88" };
const bothAir = ["VJ", "VN"];
const visibleAir = () => (carrier ? [carrier] : bothAir);
const compareRows = (city = dest) =>
  data.outlook.items.filter((r) => r.dest === city && r.depart > today());
const rowsAt = (day = selected) =>
  compareRows().filter((r) => dayOf(r) === day);
const ordered = (rows) =>
  [...rows].sort(
    (a, b) => a.total - b.total || a.depart.localeCompare(b.depart),
  );
const activeRow = () => {
  const rows = rowsAt();
  return rows.find((r) => r.air === (showAir || carrier)) || ordered(rows)[0];
};
const sourceText = (r) =>
  ({
    carrier: "Trang hãng",
    screen: "Ảnh lịch Vietjet",
    bestprice: "BestPrice",
    cache: "Lịch đã lưu",
    neighbors: "Mô hình ngày gần nhất",
  })[r.source];
const seenText = (r) =>
  r.at.length > 10 ? stamp(r.at) : fmtDay(r.at) + "/" + r.at.slice(0, 4);
const currentTotal = (r) =>
  r.kind === "actual" &&
  data.mode !== "saved" &&
  tripPlan.recent(r.at, Date.now()) &&
  !data.missing.includes(r.dest + "-" + r.air);
const styleOf = (r) =>
  currentTotal(r)
    ? "actual"
    : r.kind === "predicted"
      ? "predicted"
      : "reference";
const confidence = (r) =>
  currentTotal(r)
    ? "Cao tại lúc kiểm tra"
    : r.source === "bestprice" &&
        data.mode !== "saved" &&
        tripPlan.recent(r.at, Date.now())
      ? "Trung bình cho giá gốc"
      : "Thấp";
const kindText = (r) =>
  ({ actual: "Giá thực tế", reference: "Tham khảo", predicted: "Dự đoán" })[
    styleOf(r)
  ];
const markPrice = (r, short = false) =>
  (currentTotal(r) ? "" : "≈ ") + (short ? compact(r.total) : vnd(r.total));
const byDay = (rows, day) => rows.filter((r) => dayOf(r) === day);
const dLabel = (r) => fmtDay(r.depart);
const rises = (rows) =>
  rows
    .map((r) => {
      const prev = rows.find(
        (p) => p.air === r.air && dayOf(p) === dayOf(r) - 1,
      );
      return prev && { prev, r, diff: r.total - prev.total };
    })
    .filter((v) => v && v.diff > 0)
    .sort((a, b) => b.diff - a.diff);
function bookSignal(r) {
  if (!r || !r.path.length)
    return ["Kiểm tra ngay", "Không còn đủ ngày để dự báo trước chuyến bay."];
  const future = r.path.slice(0, 7);
  const diff = future.at(-1) - r.total;
  const change =
    diff === 0
      ? "đi ngang"
      : (diff > 0 ? "tăng " : "giảm ") + vnd(Math.abs(diff));
  const prefix = `Dự báo ${change} sau ${future.length} ngày. `;
  if (!currentTotal(r) || !r.local || r.extended || r.forestDays < 1)
    return [
      r.wait && !r.extended ? "Theo dõi thêm" : "Kiểm tra giá hãng",
      prefix +
        "Chưa đủ dữ liệu để kết luận nên mua hay chờ. Kiểm tra lại tổng thanh toán trước khi đặt.",
    ];
  if (r.wait && future[0] <= r.total)
    return [
      "Chờ một ngày",
      prefix +
        "Nếu linh hoạt, so sánh lại vào " +
        fmtDay(after(data.outlook.asOf, 1)) +
        ".",
    ];
  return [
    "Cân nhắc mua ngay",
    prefix + "Mô hình chưa cho thấy lợi ích rõ ràng khi chờ thêm.",
  ];
}
function summaryCards(rows) {
  if (!rows.length) return "";
  const best = rows[0],
    dates = [
      ...new Set(rows.filter((r) => r.total === best.total).map(dLabel)),
    ];
  const last = ordered(byDay(rows, Math.max(...rows.map(dayOf))))[0];
  const first = ordered(byDay(rows, Math.min(...rows.map(dayOf))))[0];
  const delta = last.total - first.total;
  const names = [
    ...new Set(rows.filter((r) => r.total === best.total).map((r) => r.air)),
  ].map((a) => airlines[a]);
  return `<div class="statsRow">${[
    [
      "pin",
      "Giá thấp nhất dự kiến",
      markPrice(best),
      kindText(best) + " · gồm thuế phí",
    ],
    [
      "calendar",
      "Ngày bay tiết kiệm nhất",
      dates[0] + "/2027",
      dates.length > 1
        ? "Cùng mức giá · " + dates.slice(1).join(", ")
        : weekday(dayOf(best)),
    ],
    [
      "plane",
      "Hãng có giá tốt nhất",
      names.join(" / "),
      "SGN → " + dest + " · " + dLabel(best),
    ],
    [
      "trend",
      "Xu hướng theo ngày bay",
      delta ? (delta > 0 ? "+" : "−") + vnd(Math.abs(delta)) : "Không đổi",
      dLabel(first) + " → " + dLabel(last) + " · " + bookSignal(best)[0],
    ],
  ]
    .map(
      ([symbol, label, val, caption]) =>
        `<article class="card statBox"><span>${icon(symbol, 16)}${label}</span><strong>${val}</strong><small>${caption}</small></article>`,
    )
    .join("")}</div>`;
}
function chartReadout(rows, day) {
  const pair = byDay(rows, day);
  return `<strong>${pad(day)}/01</strong>${pair.map((r) => `<span><b style="color:${airColors[r.air]}">${r.air}</b> ${markPrice(r)} <small>${sourceText(r)} · ${confidence(r)}</small></span>`).join("")}${pair.length === 2 ? `<span>Chênh ≈ ${vnd(Math.abs(pair[0].total - pair[1].total))}</span>` : ""}`;
}
// SVG strokes share fractional coordinates with accessible HTML point targets.
function lineGraph(
  series,
  labels,
  active,
  isPurchase = false,
  extremes = [],
  surge,
) {
  const plotted = series.flatMap((s) => s.points.filter(Boolean));
  if (!plotted.length)
    return '<p class="leadNote">Không có dữ liệu phù hợp cho khoảng ngày này.</p>';
  const values = plotted.flatMap((r) => [
    r.total,
    r.low || r.total,
    r.high || r.total,
  ]);
  const min = Math.min(...values),
    max = Math.max(...values);
  const rough = Math.max((max - min) / 4, 10000);
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * pow >= rough) * pow;
  const bottom = Math.max(
    0,
    Math.floor(min / step) * step - step * (min % step === 0),
  );
  const count = Math.max(3, Math.ceil((max - bottom) / step));
  const y = (v) => 100 - ((v - bottom) / step / count) * 100;
  const n = labels.length,
    x = (i) => (n === 1 ? 50 : (i * 100) / (n - 1));
  const xy = (i, v) => x(i) + "," + y(v);
  const tickCount = matchMedia("(max-width: 640px)").matches ? 6 : 15;
  const stride = Math.ceil(n / tickCount);
  const lines = series
    .map(({ points, color }) => {
      let s = "";
      points.forEach((r, i) => {
        const p = points[i - 1];
        if (!p || !r) return;
        if (r.low && p.low)
          s += `<polygon points="${xy(i - 1, p.low)} ${xy(i, r.low)} ${xy(i, r.high)} ${xy(i - 1, p.high)}" fill="${color}" opacity=".09"/>`;
        s += `<line x1="${x(i - 1)}" y1="${y(p.total)}" x2="${x(i)}" y2="${y(r.total)}" stroke="${color}" stroke-width="2.5" vector-effect="non-scaling-stroke" ${p.kind === "predicted" || r.kind === "predicted" ? 'stroke-dasharray="5 4"' : ""}/>`;
      });
      return s;
    })
    .join("");
  const markers = series
    .map(({ points, color }) =>
      points
        .map((r, i) =>
          r
            ? `<i class="graphMark ${r.kind === "predicted" ? "hollow" : ""} ${extremes.includes(r) ? "record" : ""}" style="left:${x(i)}%;top:${y(r.total)}%;--series:${color}"></i>`
            : "",
        )
        .join(""),
    )
    .join("");
  const peak = surge ? labels.indexOf(dayOf(surge.r)) : -1;
  return `<div class="visual ${isPurchase ? "buyGraph" : "flightGraph"}">
 <div class="plotArea">
 ${Array.from({ length: count + 1 }, (_, i) => `<div class="gridTick" style="top:${y(bottom + step * i)}%"><span>${compact(bottom + step * i)}</span></div>`).join("")}
 ${peak > 0 ? `<div class="riseZone" style="left:${x(peak - 1)}%;width:${x(1) - x(0)}%"></div>` : ""}
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
 ${markers}
 ${labels
   .map((label, i) => {
     const desc = series
       .map((s) => (s.points[i] ? s.name + " " + vnd(s.points[i].total) : ""))
       .join(" ");
     const tick =
       i === 0 || i === n - 1 || (i % stride === 0 && i <= n - 1 - stride / 2);
     return `<button class="hitColumn ${i === active ? "active" : ""}" style="left:${x(i)}%;width:${(n > 1 && (i === 0 || i === n - 1) ? 50 : 100) / Math.max(1, n - 1)}%" ${isPurchase ? 'data-buy="' + i + '"' : 'data-chart-day="' + label + '"'} aria-pressed="${i === active}" aria-label="${isPurchase ? label.full : "Bay " + pad(label) + "/01"} · ${desc}">${tick ? `<span>${isPurchase ? label.short : pad(label)}</span>` : ""}</button>`;
   })
   .join("")}</div></div>`;
}
function mainGraph(rows) {
  const days = Array.from(
    { length: focus ? 21 : 31 },
    (_, i) => i + (focus ? 11 : 1),
  );
  const series = visibleAir().map((a) => ({
    color: airColors[a],
    name: airlines[a],
    points: days.map((day) =>
      rows.find((r) => dayOf(r) === day && r.air === a),
    ),
  }));
  const low = rows[0],
    high = rows.at(-1),
    rise = rises(rows)[0];
  const note = (row, title) =>
    `<button data-chart-day="${dayOf(row)}"><b>${title}</b> ${dLabel(row)} · ${row.air} · ${markPrice(row)}</button>`;
  return `<section class="card analysis" id="overview">
 <div class="heading"><div><h2>Giá vé theo ngày bay</h2><p class="leadNote">Tháng 1/2027 · Tổng mỗi người gồm thuế phí (VNĐ)</p></div>
 <div class="seriesSwitch">${bothAir.map((air) => `<button data-series="${air}" style="--series:${airColors[air]}" aria-pressed="${visibleAir().includes(air)}"><i></i>${airlines[air]}</button>`).join("")}</div></div>
 <div class="readout" id="fareReadout">${chartReadout(rows, selected)}</div>
 ${lineGraph(series, days, days.indexOf(selected), false, [low, high], rise)}
 <div class="graphKey"><span class="solidKey">Có giá ghi nhận</span><span class="dashKey">Dự đoán</span>${rows.some((r) => r.low) ? '<span class="bandKey">Khoảng tham khảo</span>' : ""}<span>≈ Tổng ước tính hoặc giá cũ</span></div>
 ${low ? `<div class="extremes">${note(low, "Thấp nhất")}${note(high, "Cao nhất")}${rise ? `<button data-chart-day="${dayOf(rise.r)}"><b>Tăng mạnh nhất</b> ${dLabel(rise.prev)} → ${dLabel(rise.r)} · ${rise.r.air} · +${vnd(rise.diff)}</button>` : ""}</div>` : ""}
 </section>`;
}
function dashboardCalendar(rows) {
  const start = focus ? 11 : 1;
  const byDate = Array.from({ length: 32 - start }, (_, i) =>
    ordered(byDay(rows, i + start)),
  );
  const daily = byDate
    .map((day) => day[0]?.total)
    .filter(Boolean)
    .sort((a, b) => a - b);
  const min = daily[0],
    low = daily[Math.floor(daily.length / 3)],
    high = daily[Math.floor((2 * daily.length) / 3)];
  return `<section class="card calendar"><div class="heading"><h2>Tháng 1, 2027</h2><div class="filters"><button data-action="filter" class="select">${icon("sliders", 16)}${airlines[carrier] || "Cả hai hãng"}${icon("down", 14)}</button></div></div>
 <div class="chips calendarFilters">${[
   ["all", "Tất cả"],
   ["actual", "Giá thực tế"],
   ["predicted", "Giá dự đoán"],
   ["cheap", "Ngày rẻ nhất"],
 ]
   .map(
     ([key, label]) =>
       `<button data-day-filter="${key}" aria-pressed="${dayFilter === key}">${label}</button>`,
   )
   .join("")}</div>
 ${dayFilter !== "all" && !rows.some((r) => dayFilter === "cheap" || styleOf(r) === dayFilter) ? `<p class="missingNote">${dayFilter === "actual" ? "Chưa có tổng giá hãng xác minh trong 60 phút qua." : "Không có giá phù hợp với bộ lọc này."} <button data-day-filter="all">Xem tất cả</button></p>` : ""}
 <div class="calKeys"><span>Thấp</span><span>Trung bình</span><span>Cao</span><span>Đang chọn</span></div>
 <div class="days unified ${focus ? "focusedDates" : ""}">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => `<div class="dow">${d}</div>`).join("")}
 ${byDate
   .map((day, i) => {
     const num = i + start,
       price = day[0]?.total;
     const visible = day.filter((r) =>
       dayFilter === "cheap"
         ? price === min
         : dayFilter === "all" || styleOf(r) === dayFilter,
     );
     const shown = visible[0]?.total;
     const tone = !shown
       ? ""
       : shown <= low
         ? "low"
         : shown >= high
           ? "high"
           : "medium";
     const missing = !visible.length;
     return `<button class="day ${missing ? "blank" : tone}" data-day="${num}" aria-pressed="${num === selected}" ${iso(num) <= today() ? "disabled" : ""} aria-label="Ngày ${num} tháng 1, ${visible.map((r) => r.air + " " + kindText(r) + " " + markPrice(r)).join(", ") || "ngoài bộ lọc"}">
 <span>${num}${watches.some((w) => w.dest === dest && w.day === num) ? icon("bell", 11) : price && price === min ? icon("star", 11) : ""}</span>
 ${visibleAir()
   .map((a) => {
     const r = visible.find((v) => v.air === a);
     return `<strong class="${r ? styleOf(r) : "none"}">${r ? `<small>${a}</small>${r.kind === "predicted" ? "≈" : ""}${compact(r.total)}` : ""}</strong>`;
   })
   .join("")}</button>`;
   })
   .join("")}</div>
 <p class="leadNote">VJ trước, VN sau · ● Giá hãng mới · ◆ Tham khảo · ≈ Dự đoán. Màu nền theo giá thấp nhất trong ngày.</p>

 </section>`;
}

function unifiedDetail() {
  const rows = rowsAt(),
    r = activeRow();
  if (!r)
    return `<h2>${pad(selected)}/01/2027</h2><p class="leadNote">Chưa đủ dữ liệu. Kiểm tra trực tiếp trên hãng.</p>${bothAir.map((a) => searchButton(a, "secondary")).join("")}`;
  const q = dailyQuotes().find((t) => t.air === r.air);
  const neighbors = ordered(
    compareRows().filter(
      (t) =>
        t.air === r.air && Math.abs(dayOf(t) - selected) === 1 && inRange(t),
    ),
  );
  const alternative = neighbors[0];
  const gap = rows.length === 2 ? rows[0].total - rows[1].total : null;
  const [title, text] = bookSignal(r);
  return `<div class="heading"><h2>${weekday(selected)}, ${pad(selected)}/01/2027</h2><button class="seeTiers" data-action="tiers">Hạng vé ${icon("down", 14)}</button></div>
 <div class="fareList">${bothAir
   .map((air) => {
     const t = rows.find((v) => v.air === air);
     return `<button class="offer" data-air="${air}" aria-pressed="${air === r.air}">${airline({ air })}<strong>${t ? markPrice(t) : "Tra cứu"}<small>${t ? kindText(t) : "Chưa đủ dữ liệu"}</small></strong><i>${air === r.air ? icon("check", 12) : ""}</i></button>`;
   })
   .join("")}</div>
 <p class="deltaLine">${gap == null ? "Chưa đủ giá so sánh" : gap === 0 ? "Hai hãng cùng mức giá" : `${gap > 0 ? rows[1].air : rows[0].air} thấp hơn khoảng ${vnd(Math.abs(gap))}`} · Gồm thuế phí</p>
 <div class="facts">
 <div><span>${r.air} · ${sourceText(r)}</span><b>${seenText(r)}</b></div>
 <div><span>Độ tin cậy</span><b>${confidence(r)}</b></div>
 ${r.low ? `<div><span>Khoảng dự kiến</span><b>${r.low.toLocaleString("vi-VN")} – ${vnd(r.high)}</b></div>` : ""}
 ${r.base ? `<div><span>${r.source === "screen" ? "Giá trên ảnh" : "Giá gốc"}</span><b>${vnd(r.base)}</b></div>` : ""}
 </div>
 <p class="explainSource">${r.source === "screen" ? "Tạm coi giá khởi điểm trong ảnh là giá gốc để ước tính. Ảnh chưa cho biết tổng sau thuế. Đã loại mức BestPrice bị lệch." : r.kind === "predicted" ? "Chưa có giá của chuyến phù hợp. Ước tính từ các ngày gần nhất cùng hãng và chặng." : r.source === "carrier" ? (currentTotal(r) ? "Giá hãng đã gồm thuế tại thời điểm kiểm tra." : "Giá hãng đã lưu, chưa xác nhận còn chỗ.") : "Tạm tính thuế phí theo biểu phí hãng. Lịch BestPrice có thể trễ."} ${q ? `<button data-fees="${keyOf(q)}">Chi tiết giá</button>` : ""}</p>
 <div class="adjacent">${neighbors
   .sort((a, b) => dayOf(a) - dayOf(b))
   .map(
     (v) =>
       `<button data-day="${dayOf(v)}"><small>${dLabel(v)} · ${v.air}</small><strong>${markPrice(v)}</strong></button>`,
   )
   .join("")}</div>
 ${alternative?.total < r.total ? `<p class="deal">Đổi sang ${dLabel(alternative)} có thể tiết kiệm ${vnd(r.total - alternative.total)}.</p>` : ""}
 <div class="advice caution"><h3>${icon("time", 19)} ${title}</h3><p>${text}</p></div>
 <div class="actions">${searchButton(r.air, "primary")}${q ? `<button class="secondary" data-watch="${keyOf(q)}">${icon("bell", 16)}${tracked(q) ? "Đã lưu" : "Theo dõi"}</button>` : ""}</div>
 ${q ? `<button data-info="${keyOf(q)}" class="more">Lịch sử và dự báo chi tiết ${icon("arrow", 14)}</button>` : ""}
 ${googleButton()}`;
}
function purchaseSeries(r) {
  // Preserve the original timestamps. A trend never borrows another departure's history.
  const useCarrier = r.source === "carrier" && r.carrierHistory.length;
  const raw = useCarrier
    ? r.carrierHistory
    : r.source === "screen"
      ? []
      : r.history;
  const many = new Set(raw.map((p) => p[0].slice(0, 10))).size > 2;
  const history = many
    ? [...new Map(raw.map((p) => [p[0].slice(0, 10), p])).values()]
    : raw;
  const points = history.map(([at, total]) => ({
    at,
    total,
    kind: "reference",
    full: stamp(at),
    short: many ? fmtDay(at) : at.slice(11, 16),
  }));
  const origin = data.outlook.asOf;
  if (
    !points.length ||
    points.at(-1).total !== r.total ||
    points.at(-1).at.slice(0, 10) !== origin
  )
    points.push({
      at: origin,
      total: r.total,
      kind: r.kind,
      full: fmtDay(origin) + " · Mốc ước tính",
      short: fmtDay(origin),
    });
  const index = points.length - 1;
  r.path.slice(0, horizon).forEach((total, i) => {
    const at = after(origin, i + 1);
    points.push({
      at,
      total,
      kind: "predicted",
      full: fmtDay(at) + " · Dự đoán",
      short: fmtDay(at),
    });
  });
  return { points, index, raw, useCarrier };
}
function purchaseText(p) {
  return `<span>${p.full}</span><strong>${p.kind === "predicted" ? "≈ " : ""}${vnd(p.total)}</strong>`;
}
function purchaseGraph(r) {
  if (!r) return "";
  const { points, index, raw, useCarrier } = purchaseSeries(r);
  const range = Math.min(horizon, r.path.length);
  const lowest = points
    .slice(index)
    .reduce((a, b) => (a.total <= b.total ? a : b));
  const days = new Set(raw.map((p) => p[0].slice(0, 10))).size;
  const diff = points.at(-1).total - r.total;
  return `<section class="card analysis buyPanel" id="purchase"><div class="heading"><div><h2>Giá theo thời điểm mua</h2><p class="leadNote">${airlines[r.air]} · SGN → ${r.dest} · Bay ngày ${dLabel(r)}/2027</p></div>
 <div class="chips">${[7, 14, 30].map((n) => `<button data-horizon="${n}" aria-pressed="${n === horizon}">${n} ngày</button>`).join("")}</div></div>
 <div class="readout" id="buyReadout">${purchaseText(points[index])}</div>
 ${lineGraph([{ name: r.air, points, color: airColors[r.air] }], points, index, true)}
 <div class="graphKey"><span class="solidKey">${!raw.length ? "Mốc ước tính" : useCarrier ? "Lịch sử trên hãng" : "Lịch sử BestPrice quy đổi"}</span><span class="dashKey">Dự đoán theo ngày mua</span><span>${raw.length} lần ghi nhận · ${days} ngày</span></div>
 <div class="purchaseSummary"><div><span>Đáy trên đường dự báo</span><b>≈ ${vnd(lowest.total)} · ${fmtDay(lowest.at)}</b></div><div><span>Thay đổi sau ${range} ngày</span><b>${diff ? (diff > 0 ? "+" : "−") + vnd(Math.abs(diff)) : "Không đổi"}</b></div>${r.floor ? `<div><span>Đáy mô hình phân vị · ${r.forestDays} ngày</span><b>≈ ${vnd(r.floor)}</b></div>` : ""}</div>
 <p class="leadNote">${range < horizon ? "Chỉ còn " + range + " ngày dự báo trước khi bay. " : ""}${days < 2 ? "Chưa đủ lịch sử nhiều ngày cho vé này. " : ""}${r.forestDays ? "Dùng rừng ngẫu nhiên trong " + r.forestDays + " ngày đầu. " : ""}${r.extended ? "Ngày bay ngoài phạm vi huấn luyện. " : ""}${range > r.forestDays ? "Phần còn lại dùng trung vị biến động theo thời gian trước chuyến bay từ Đà Nẵng 2025. Khi thiếu mẫu, giữ nguyên mức gần nhất và điều chỉnh thuế nếu biết giá gốc. " : ""}Các mốc ghi nhận trong ngày được xếp theo thứ tự thời gian. Độ tin cậy thấp cho tháng 1/2027.</p></section>`;
}
function methodology() {
  const validation = data.outlook.validation;
  return `<section class="card comparison methods"><div class="heading"><h2>Nguồn giá và phương pháp dự báo</h2><a href="#mo-hinh">Xem kiểm thử ${icon("arrow", 15)}</a></div>
 <p class="leadNote">Ưu tiên tổng tiền của đúng chuyến trên hãng. Giá lưu và giá gốc BestPrice cộng thuế phí chỉ để tham khảo. Không tính hành lý mua thêm. Các ngày thiếu giá dùng tối đa 5 ngày gần nhất cùng hãng, cùng chặng, kết hợp nội suy, thứ trong tuần, số ngày trước chuyến bay và khoảng cách đến Tết 06/02/2027. Nhu cầu cận Tết được phản ánh qua giá lân cận, chưa đo trực tiếp.</p>
 <p class="leadNote">Vùng mờ dùng phân vị 80% của sai số tuyệt đối khi lần lượt ẩn từng ngày rồi dự đoán lại. Đây là khoảng tham khảo, chưa bao gồm sai số biểu phí. Sai số trung bình trên chặng đang chọn</p>
 <div class="methodScores">${bothAir
   .map((a) => {
     const v = validation[dest + "-" + a];
     return `<span>${a} · ${v ? vnd(v.mae) + " trên " + v.n + " ngày" : "Chưa đủ mẫu"}</span>`;
   })
   .join("")}</div>
 <p class="leadNote">Đáy trên đường dự báo là điểm thấp nhất của các giá từng ngày. Đáy phân vị là trung vị của các mức thấp nhất dự đoán trong cả kỳ. Hai kết quả có thể khác nhau. Lịch thu thập tự động mỗi 6 giờ. Giờ Việt Nam.</p></section>`;
}
function dashboard() {
  const rows = ordered(
    compareRows().filter((r) => inRange(r) && visibleAir().includes(r.air)),
  );
  if (selected === null || iso(selected) <= today())
    selected = rows.length ? dayOf(rows[0]) : 11;
  const r = activeRow();
  const alt = ordered(
    compareRows(dest === "HUI" ? "DAD" : "HUI").filter(
      (t) => inRange(t) && visibleAir().includes(t.air),
    ),
  )[0];
  return `${tripHeader()}
 ${data.mode !== "live" || data.outlook.asOf !== today() ? `<div class="notice">${icon("info")} ${data.mode === "partial" ? "Thiếu dữ liệu mới cho " + data.missing.join(", ") + ". " : ""}Dùng dữ liệu lưu và ước tính tại ${stamp(data.generated)}. Không coi giá lưu là giá còn bán.</div>` : ""}
 ${summaryCards(rows)}${mainGraph(rows)}
 <div class="grid">${dashboardCalendar(rows)}<aside class="card detail" id="detail">${unifiedDetail()}</aside></div>
 ${purchaseGraph(r)}
 ${suggestions()}
 ${alt ? `<button class="card alternative" data-dest="${alt.dest}">${icon("swap", 19)} <span>Đến <b>${cities[alt.dest]}</b> · ${alt.air} từ <strong>${markPrice(alt)}</strong> · ${dLabel(alt)}/2027</span>${icon("arrow", 18)}</button>` : ""}
 ${compare()}${methodology()}`;
}
function highlightChart(target) {
  const col = target.closest(".hitColumn");
  if (!col) return;
  const wrap = col.closest(".plotArea");
  wrap.querySelector(".hovered")?.classList.remove("hovered");
  col.classList.add("hovered");
  if (col.dataset.chartDay) {
    $("fareReadout").innerHTML = chartReadout(
      compareRows().filter((r) => visibleAir().includes(r.air)),
      Number(col.dataset.chartDay),
    );
  } else {
    const p = purchaseSeries(activeRow()).points[Number(col.dataset.buy)];
    if (p) $("buyReadout").innerHTML = purchaseText(p);
  }
}
for (const event of ["pointerover", "focusin", "pointerdown"])
  document.addEventListener(event, (e) => highlightChart(e.target));
document.addEventListener("pointerout", (e) => {
  const area = e.target.closest(".plotArea");
  if (!area || area.contains(e.relatedTarget) || e.pointerType === "touch")
    return;
  area.querySelector(".hovered")?.classList.remove("hovered");
  const active = area.querySelector(".active");
  if (active) highlightChart(active);
});

function budgetPlan() {
  const { span, bag, transfer } = preferences;
  const options = data.outlook.items
    .filter(
      (t) =>
        t.depart > today() &&
        inRange(t) &&
        (transfer !== null || t.dest === dest) &&
        Math.abs(dayOf(t) - selected) <= span &&
        visibleAir().includes(t.air),
    )
    .map((t) => ({
      ...t,
      cost:
        t.total +
        (t.air === "VJ" && bag ? extraBag() : 0) +
        (t.dest === "DAD" ? transfer || 0 : 0),
    }))
    .sort(
      (a, b) =>
        a.cost - b.cost ||
        Math.abs(dayOf(a) - selected) - Math.abs(dayOf(b) - selected),
    );
  if (!options.length) return "";
  const [best, second] = options;
  const [title, text] = bookSignal(best);
  return `<div class="budgetPlan"><h3>${title} · ${airlines[best.air]} đi ${cities[best.dest]} ngày ${dLabel(best)}</h3>
 <p>Chi phí dự kiến <b>≈ ${vnd(best.cost)}</b>${second && second.cost > best.cost ? ", thấp hơn khoảng " + vnd(second.cost - best.cost) + " so với " + second.air + " đi " + cities[second.dest] + " ngày " + dLabel(second) : ""}. ${text}</p>
 ${bag || transfer !== null ? `<p>${bag ? "Giả định cộng " + vnd(extraBag()) + " cho Eco Vietjet, Vietnam Airlines có sẵn hành lý. " : ""}${transfer !== null ? "Tiền xe từ Đà Nẵng về Huế " + vnd(transfer) + "." : ""}</p>` : ""}</div>`;
}
