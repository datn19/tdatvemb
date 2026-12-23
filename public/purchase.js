// The selected flight date never changes when a purchase date is inspected.
let purchaseRange = { type: "all" },
  purchaseSort = "date",
  purchaseAir = "",
  showHistory = true,
  purchaseState = null;
const longDate = (at) => fmtDay(at) + "/" + at.slice(0, 4);
const signed = (value) =>
  value === 0 ? "Không đổi" : (value > 0 ? "+" : "−") + vnd(Math.abs(value));
const pct = (value) =>
  value == null
    ? "Chưa có mốc trước"
    : (value > 0 ? "+" : "") +
      value.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) +
      "%";
const bestWindow = (p) =>
  fmtDay(p.min.at) +
  (p.windowEnd === p.min.at ? "" : " – " + fmtDay(p.windowEnd));
const seriesName = (a) =>
  `<span class="seriesName" style="--air:${airColors[a]}"><i></i>${airlines[a]}</span>`;

function purchaseControls(p) {
  const last = after(p.depart, -1);
  const selectedRange =
    purchaseRange.type === "all"
      ? 0
      : purchaseRange.type === "quick"
        ? purchaseRange.size
        : -1;
  return `<div class="card buyControls">
 <div class="lockedDate"><div><small>Ngày bay cố định · SGN → ${dest}</small><b>${weekday(selected)}, ${longDate(p.depart)}</b></div>
 <button data-go="calendar" class="seeTiers">${icon("calendar", 15)} Đổi ngày bay</button></div>
 <div class="purchaseFilters">
 <div class="chips" role="group" aria-label="Khoảng ngày mua">
 ${[0, 7, 14, 30, 60, 90].map((n) => `<button data-horizon="${n}" aria-pressed="${selectedRange === n}">${n ? n + " ngày" : "Đến trước ngày bay"}</button>`).join("")}
 </div>
 <form id="buyRange"><label>Từ ngày mua<input name="from" type="date" required value="${p.from}" min="${p.now}" max="${last}"></label>
 <label>Đến hết ngày<input name="to" type="date" required value="${p.to}" min="${p.now}" max="${last}"></label>
 <button type="submit" class="primary">Áp dụng</button></form>
 ${selectedRange > p.days.length ? `<small>Chỉ còn ${p.days.length} ngày mua, tính cả hôm nay. Dự báo dừng ngày ${longDate(last)}.</small>` : ""}
 </div></div>`;
}
function purchaseCards(p) {
  const q = p.quotes.find((q) => q.air === p.today?.air)?.item;
  const diff = p.today && p.trend ? p.trend.total - p.today.total : null;
  const saved = p.saving;
  const compare =
    saved == null
      ? "Thiếu giá hiện tại"
      : saved < 0
        ? "Đắt hơn hôm nay " + vnd(-saved)
        : "So với mức thấp nhất hôm nay";
  const baseToday =
    q &&
    data.outlook.asOf === p.now &&
    q.at.slice(0, 10) === p.now &&
    q.kind !== "predicted" &&
    data.mode !== "saved";
  const cards = [
    [
      "pin",
      baseToday ? "Giá hiện tại" : "Mốc hôm nay",
      p.today
        ? (baseToday && currentTotal(q) ? "" : "≈ ") + vnd(p.today.total)
        : "Chưa đủ giá",
      q
        ? airlines[q.air] + " · " + (baseToday ? kindText(q) : "Ước tính")
        : "Chưa có báo giá",
    ],
    [
      "chart",
      "Thấp nhất dự kiến",
      "≈ " + vnd(p.min.total),
      airlines[p.min.air] + " · gồm thuế phí",
    ],
    [
      "calendar",
      "Ngày mua tốt nhất",
      bestWindow(p),
      p.tie.length > 1
        ? p.tie.length + " ngày cùng mức thấp nhất"
        : "Còn " +
          bookingPlan.delta(p.depart, p.min.at) +
          " ngày trước chuyến bay",
    ],
    [
      "spark",
      "Có thể tiết kiệm",
      saved == null
        ? "Chưa rõ"
        : (saved > 0 ? "≈ " : "") + vnd(Math.max(0, saved)),
      compare,
    ],
    [
      "trend",
      p.ahead ? "Xu hướng " + p.ahead + " ngày tới" : "Sát ngày khởi hành",
      !p.ahead || diff === null ? "Hết kỳ dự báo" : signed(diff),
      p.ahead
        ? "Giá rẻ nhất · " +
          fmtDay(p.now) +
          " → " +
          fmtDay(after(p.now, p.ahead))
        : "Hôm nay là ngày cuối",
    ],
    [
      "time",
      "Khuyến nghị",
      p.saving == null ||
      data.mode === "saved" ||
      data.outlook.asOf !== p.now ||
      q?.kind === "predicted" ||
      q?.at.slice(0, 10) !== p.now ||
      data.missing.includes(dest + "-" + q?.air)
        ? "Kiểm tra lại"
        : p.min.at > p.from
          ? "Chờ thêm"
          : p.from > p.now
            ? "Mua ngày " + fmtDay(p.from)
            : "Mua ngay",
      p.min.at > p.from
        ? "Xem lại giá ngày " + fmtDay(p.min.at)
        : "Nếu hãng xác nhận tổng tiền",
    ],
  ];
  return `<div class="statsRow bookingStats">${cards.map(([i, k, v, s]) => `<article class="card statBox"><span>${icon(i, 16)}${k}</span><strong>${v}</strong><small>${s}</small></article>`).join("")}</div>`;
}
function buyTip(p, d) {
  return `<div class="tipDate"><strong>Mua ${d.full}</strong><small>Bay ${longDate(p.depart)} · còn ${d.left} ngày</small></div>
 ${p.quotes
   .map((q) => {
     const r = d.fares.find((v) => v.air === q.air);
     if (!r)
       return `<div>${seriesName(q.air)}<small>Không có quan sát</small></div>`;
     const predicted = r.kind === "predicted";
     const type = predicted
       ? "Dự đoán"
       : r.kind === "history"
         ? "Đã ghi nhận"
         : kindText(q.item);
     const interval = r.low
       ? `${vnd(r.low)} – ${vnd(r.high)}`
       : predicted
         ? "Chưa đủ mẫu cho khoảng giá"
         : sourceText(q.item);
     return `<div>${seriesName(r.air)} <b>${predicted || q.item.source !== "carrier" ? "≈ " : ""}${vnd(r.total)}</b>
 <small>${r.change == null ? "Chưa có giá hôm trước" : signed(r.change) + " · " + pct(r.percent)} · ${type}</small>
 <small>${interval}</small></div>`;
   })
   .join("")}`;
}
function purchaseChart(p) {
  const plot = showHistory ? [...p.history, ...p.days] : p.days;
  const series = p.quotes.map((q) => ({
    color: airColors[q.air],
    name: airlines[q.air],
    points: plot.map((d) => d.fares.find((r) => r.air === q.air)),
  }));
  const active = plot.findIndex((d) => d.at === p.min.at);
  purchaseState = { p, plot, active };
  const band = plot.some((d) => d.fares.some((f) => f.low));
  const chart = lineGraph(series, plot, active, true, [p.min, p.max], null, p);
  return `<section class="card analysis buyPanel">
 <div class="heading"><div><h2>Dự đoán giá vé cho chuyến bay ngày ${longDate(p.depart)}</h2>
 <p class="leadNote">SGN → ${dest} · Mua từ ${longDate(p.from)} đến ${longDate(p.to)} · 1 người lớn · Gồm thuế phí</p></div>
 <div class="seriesSwitch">${bothAir.map((a) => `<button data-buy-air="${a}" aria-pressed="${!purchaseAir || purchaseAir === a}" style="--series:${airColors[a]}"><i></i>${airlines[a]}</button>`).join("")}</div></div>
 <div class="buyTip" id="buyReadout" role="status">${buyTip(p, plot[active])}</div>
 <div class="axisCaption"><span>Giá vé (VNĐ)</span><span>Độ tin cậy thấp · ${p.days.length} ngày mua</span></div>
 ${chart}
 <div class="purchaseX">Ngày mua vé · ngày/tháng</div>
 <div class="graphKey"><span class="solidKey">Giá ghi nhận</span><span class="dashKey">Dự báo</span>${band ? '<span class="bandKey">Khoảng tham khảo</span>' : ""}<span class="bestKey">Rẻ nhất</span><span class="worstKey">Đắt nhất</span><span class="windowKey">Mốc mua rẻ</span>${plot.some((d) => d.at === p.now) ? '<span class="nowKey">Hôm nay</span>' : ""}
 ${p.history.length ? `<button class="seeTiers" data-toggle-history="1" aria-pressed="${showHistory}">${showHistory ? "Ẩn lịch sử" : "Thêm lịch sử"}</button>` : ""}</div>
 <p class="leadNote">Rê chuột hoặc chạm để xem giá. Thay đổi tính so với ngày liền trước. ${band ? "Vùng mờ dùng sai số lịch sử Đà Nẵng theo kỳ hạn có đủ mẫu. " : ""}Giá dự đoán có thể khác giá thanh toán.</p>
 </section>`;
}
function purchaseAnalysis(p) {
  const todayPrice = p.today?.total;
  const best = p.min;
  const message =
    p.saving == null
      ? "Chưa đủ giá hôm nay để so sánh."
      : p.min.at > p.from && !p.wait
        ? `Trong khoảng đã chọn, kiểm tra lại giá ngày ${bestWindow(p)}. Mốc hôm nay đang thấp hơn hoặc bằng mức này.`
        : p.wait
          ? `Giá thấp nhất trong khoảng đã chọn thấp hơn hôm nay khoảng ${vnd(p.saving)}. Nếu chưa cần chốt vé, kiểm tra lại vào ${bestWindow(p)}.`
          : p.from > p.now
            ? `Trong khoảng đã chọn, ${bestWindow(p)} rẻ nhất. Mốc hôm nay ${p.saving < 0 ? "thấp hơn khoảng " + vnd(-p.saving) : "cũng ở mức này"}. Kiểm tra tổng thanh toán trước khi đặt.`
            : "Chưa thấy ngày nào rẻ hơn hôm nay trong khoảng này. Có thể mua sớm nếu giá hãng khớp và điều kiện vé phù hợp.";
  const bestItem = p.quotes.find((q) => q.air === best.air).item;
  const m = data.outlook.booking?.[best.air];
  const gap =
    p.from > p.now
      ? Math.abs(p.saving)
      : p.days.length > 1
        ? Math.abs(p.days[1].best.total - p.today.total)
        : null;
  const caution = !!(m && gap !== null && gap < m.testMAE);
  return `<section class="card bookingAdvice"><h2>${icon("spark", 19)} Nên mua vé lúc nào?</h2>
 <p class="decision"><b>${airlines[best.air]} · ${bestWindow(p)} · ≈ ${vnd(best.total)}.</b> ${message}</p>
 <div class="airTrends">${p.quotes
   .map((q) => {
     const vals = p.days
       .map((d) => d.fares.find((x) => x.air === q.air))
       .filter(Boolean);
     if (!vals.length) return "";
     const low = bookingPlan.lowest(vals),
       high = vals.reduce((a, b) => (a.total >= b.total ? a : b));
     const at = vals.indexOf(low),
       last = vals.at(-1);
     const before = low.total - vals[0].total,
       after = last.total - low.total;
     const describe =
       vals.length === 1
         ? "Chỉ có một ngày mua trong khoảng đã chọn."
         : high.total === low.total
           ? "Giá dự kiến đi ngang."
           : `${at > 0 ? "Giảm " + vnd(-before) + " so với " + fmtDay(vals[0].at) + ". " : ""}${after > 0 ? "Sau đó tăng " + vnd(after) + " đến " + fmtDay(last.at) + ". " : ""}Cao nhất ngày ${fmtDay(high.at)} ở mức ${vnd(high.total)}.`;
     return `<article>${seriesName(q.air)}<strong>≈ ${vnd(low.total)} · ${longDate(low.at)}</strong><p>${describe}</p><small>${q.item.kind === "predicted" ? "Mốc ban đầu nội suy" : sourceText(q.item)} · ${seenText(q.item)}</small></article>`;
   })
   .join("")}</div>
 <p class="bookingLimit">${icon("info", 16)} <span><b>Độ tin cậy thấp.</b> ${caution ? "Chênh lệch từ hôm nay đến " + (p.from > p.now ? fmtDay(best.at) : "ngày mai") + " nhỏ hơn sai số trung bình trong kiểm thử (" + vnd(m.testMAE) + "). " : ""}${m && m.testRMSE > m.baselineRMSE ? "Với " + best.air + ", giữ nguyên giá có sai số RMSE thấp hơn mô hình trong kiểm thử. " : ""}${bestItem.extended ? "Ngày bay xa hơn phạm vi đã học. " : ""}Dữ liệu tham chiếu từ Đà Nẵng năm 2025. Chưa kiểm chứng được hiệu quả dịp Tết 2027. ${todayPrice && p.from > p.now ? "Khoản tiết kiệm so với hôm nay, kể cả khi hôm nay nằm ngoài khoảng chọn." : ""}</span></p>
 </section>`;
}

function purchaseTable(p) {
  const sorted = bookingPlan.sortDays(p.days, purchaseSort);
  return `<section class="card bookingTable"><div class="heading"><div><h2>Giá từng ngày mua</h2><p class="leadNote">Bay ${longDate(p.depart)} · ${p.days.length} ngày · Chênh lệch so với hôm trước</p></div>
 <div class="chips"><button data-buy-sort="date" aria-pressed="${purchaseSort === "date"}">Ngày mua</button><button data-buy-sort="price" aria-pressed="${purchaseSort === "price"}">Giá thấp nhất</button></div></div>
 <div class="table" tabindex="0"><table><thead><tr><th>Ngày mua</th><th>Còn lại</th>${p.quotes.map((q) => `<th>${seriesName(q.air)}</th>`).join("")}<th>Mức giá</th><th>Nếu mua hôm đó</th></tr></thead>
 <tbody>${sorted
   .map(
     (
       d,
     ) => `<tr class="${d.best.total === p.min.total ? "bestRow" : ""}" data-purchase-date="${d.at}"><th><button data-inspect="${d.at}">${d.full} ${d.best.total === p.min.total ? icon("star", 13) : ""}</button></th>
 <td>${d.left} ngày</td>
 ${p.quotes
   .map((q) => {
     const r = d.fares.find((v) => v.air === q.air);
     return r
       ? `<td><b>${r.kind !== "actual" || !currentTotal(q.item) ? "≈ " : ""}${vnd(r.total)}</b><small class="${r.change > 0 ? "increase" : r.change < 0 ? "decrease" : ""}">${pct(r.percent)}</small></td>`
       : "<td>Thiếu giá</td>";
   })
   .join("")}
 <td><span class="level ${d.level}">${{ low: "Thấp", mid: "Trung bình", high: "Cao" }[d.level]}</span></td><td>${d.wait ? "Chờ thêm" : "Mua nếu giá khớp"}</td></tr>`,
   )
   .join("")}</tbody></table></div>
 <p class="leadNote">Mức giá theo ba nhóm của giá rẻ nhất mỗi ngày trong khoảng chọn. “Chờ thêm” nghĩa là còn ngày rẻ hơn ở phía sau. Chọn ngày mua trong bảng để xem trên biểu đồ.</p></section>`;
}
function captureHistory(p) {
  const list = p.quotes
    .flatMap((q) =>
      q.raw.map(([at, total]) => ({
        air: q.air,
        at,
        total,
        carrier: q.item.source === "carrier",
      })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
  const dates = new Set(list.map((v) => v.at.slice(0, 10))).size;
  return `<details class="card previousQuotes"><summary>Lịch sử giá cho ngày bay ${longDate(p.depart)} · ${list.length} lượt ghi nhận trong ${dates} ngày</summary>
 <p class="leadNote">${dates < 2 ? "Chưa có đủ hai ngày ghi nhận để so sánh. " : ""}Chỉ lấy cùng chặng, cùng hãng và cùng ngày khởi hành. Mỗi lần lấy giá có thể ghi nhận số hiệu chuyến khác nhau. Biểu đồ dùng mốc cuối ngày của nguồn đang so sánh. Lịch sử được lưu định kỳ mỗi 6 giờ.</p>
 ${list.length ? `<div class="table"><table><thead><tr><th>Lúc kiểm tra</th><th>Hãng</th><th>Nguồn</th><th>Tổng tiền</th></tr></thead><tbody>${list.map((v) => `<tr><th>${stamp(v.at)}/${v.at.slice(0, 4)}</th><td>${v.air}</td><td>${v.carrier ? "Trang hãng" : "BestPrice quy đổi"}</td><td>${v.carrier ? "" : "≈ "}${vnd(v.total)}</td></tr>`).join("")}</tbody></table></div>` : ""}</details>`;
}
function purchasePanel() {
  const now = today(),
    depart = iso(selected);
  if (
    purchaseRange.type === "custom" &&
    (purchaseRange.from >= depart || purchaseRange.to < now)
  )
    purchaseRange = { type: "all" };
  const items = rowsAt();
  if (!items.some((r) => r.air === purchaseAir)) purchaseAir = "";
  const p = bookingPlan.analyze(
    data.outlook,
    dest,
    depart,
    now,
    purchaseRange,
    purchaseAir ? [purchaseAir] : bothAir,
  );
  purchaseState = null;
  if (!p)
    return `<section id="purchase" class="card analysis"><h2>Ngày bay ${longDate(depart)}</h2><p>Chưa đủ dữ liệu hoặc không còn ngày mua trước khi bay. Hãy chọn ngày bay khác.</p></section>`;
  return `<div id="purchase">${purchaseControls(p)}${purchaseCards(p)}${purchaseChart(p)}${purchaseAnalysis(p)}${purchaseTable(p)}${captureHistory(p)}</div>`;
}
function inspectPurchase(index, pin = false) {
  const s = purchaseState;
  if (!s?.plot[index] || !$("buyReadout")) return;
  if (pin) s.active = index;
  const area = document.querySelector(".buyGraph");
  for (const col of area.querySelectorAll(".hitColumn")) {
    col.classList.toggle("hovered", Number(col.dataset.buy) === index);
    col.classList.toggle("active", Number(col.dataset.buy) === s.active);
    col.setAttribute(
      "aria-pressed",
      String(Number(col.dataset.buy) === s.active),
    );
  }
  $("buyReadout").innerHTML = buyTip(s.p, s.plot[index]);
}
function changePurchase(d) {
  if (d.go) {
    if (d.go === "purchase") savePurchaseUrl();
    document
      .querySelector(d.go === "calendar" ? ".grid" : "#purchase")
      ?.scrollIntoView({ block: "start", behavior: "smooth" });
    return true;
  }
  if (d.buy !== undefined) {
    inspectPurchase(+d.buy, true);
    return true;
  }
  if (d.inspect) {
    inspectPurchase(
      purchaseState.plot.findIndex((day) => day.at === d.inspect),
      true,
    );
    document
      .querySelector(".buyPanel")
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
    return true;
  }
  if (d.buySort) {
    purchaseSort = d.buySort;
    document.querySelector(".bookingTable").outerHTML = purchaseTable(
      purchaseState.p,
    );
    return true;
  }
  if (d.horizon !== undefined)
    purchaseRange = +d.horizon
      ? { type: "quick", size: +d.horizon }
      : { type: "all" };
  else if (d.buyAir)
    purchaseAir = purchaseAir ? "" : bothAir.find((a) => a !== d.buyAir);
  else if (d.toggleHistory) showHistory = !showHistory;
  else return false;
  $("purchase").outerHTML = purchasePanel();
  savePurchaseUrl();
  return true;
}
document.addEventListener("submit", (e) => {
  if (e.target.id !== "buyRange") return;
  e.preventDefault();
  const f = e.target.elements,
    from = f.from.value,
    to = f.to.value;
  if (!from || !to || from > to || from < today() || to >= iso(selected)) {
    toast(
      "Chọn khoảng từ hôm nay đến trước ngày bay, ngày bắt đầu không sau ngày kết thúc.",
    );
    return;
  }
  purchaseRange = { type: "custom", from, to };
  $("purchase").outerHTML = purchasePanel();
  savePurchaseUrl();
  $("purchase").scrollIntoView({ block: "start", behavior: "smooth" });
});

function savePurchaseUrl() {
  const p = purchaseState?.p;
  if (!p || !$("purchase")) return;
  const query = new URLSearchParams({ dest, depart: p.depart });
  if (purchaseRange.type === "custom") {
    query.set("start", p.from);
    query.set("end", p.to);
  }
  if (purchaseRange.type === "quick")
    query.set("days", String(purchaseRange.size));
  if (purchaseAir) query.set("air", purchaseAir);
  history.replaceState(null, "", "?" + query + "#purchase");
}
function restorePurchaseUrl() {
  const query = new URLSearchParams(location.search);
  const dep = query.get("depart"),
    city = query.get("dest"),
    air = query.get("air");
  if (
    !["HUI", "DAD"].includes(city) ||
    !/^2027-01-(0[1-9]|[12]\d|3[01])$/.test(dep) ||
    dep <= today()
  )
    return false;
  dest = city;
  selected = Number(dep.slice(-2));
  focus = selected >= 11;
  purchaseAir = bothAir.includes(air) ? air : "";
  const from = query.get("start"),
    to = query.get("end"),
    size = Number(query.get("days"));
  const isDate = (s) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    after(s, 0) === s;
  if (isDate(from) && isDate(to) && from <= to && to < dep && to >= today())
    purchaseRange = { type: "custom", from, to };
  else if ([7, 14, 30, 60, 90].includes(size))
    purchaseRange = { type: "quick", size };
  return location.hash === "#purchase";
}
