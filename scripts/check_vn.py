"""Read public, tax-inclusive Vietnam Airlines results at collection time.
No account, payment steps or challenge handling. Stop on access denial.
"""

import json
import re
import sys
from datetime import date
from pathlib import Path
from time import monotonic
from urllib.parse import urlencode

from airfare.source import CITIES, now_vn
from airfare.verification import merge_checks

FARES = (
    "phổ thông siêu tiết kiệm",
    "phổ thông tiết kiệm",
    "phổ thông tiêu chuẩn",
    "phổ thông linh hoạt",
    "phổ thông đặc biệt tiêu chuẩn",
    "phổ thông đặc biệt linh hoạt",
)
CITY_LABELS = {"DAD": "Đà Nẵng", "HUI": "Huế"}


def amount(text):
    return int(text.replace(".", ""))


def read_result(text, dest, depart, at):
    """Require the route, current result date, direct operator, cabin and currency."""
    cities = CITY_LABELS[dest]
    day = int(depart[-2:])
    expected = rf"Dưới đây là \d+ chuyến bay từ TP\. Hồ Chí Minh đến {cities} khởi hành .*?, {day} tháng 1, 2027"
    if (
        not re.search(expected, text)
        or "đã bao gồm thuế, phí" not in text
        or "Một chiều" not in text
    ):
        return [], None
    rows = []
    for d, v in re.findall(
        r'- radio "[^"\n]*?, (\d+) tháng 1, 2027 ([\d.]+) VND', text
    ):
        d = int(d)
        if 11 <= d <= 31:
            rows.append(
                {
                    "air": "VN",
                    "dest": dest,
                    "depart": f"2027-01-{d:02}",
                    "at": at,
                    "kind": "calendar",
                    "total": amount(v),
                }
            )
    # Do not convert a business-only calendar cell into a non-business offer.
    flights = []
    sections = re.split(r"Chuyến bay này có \d+ điểm dừng\.", text)
    indices = {}
    for before, stop, block in zip(
        sections, re.findall(r"Chuyến bay này có (\d+) điểm dừng\.", text), sections[1:]
    ):
        tabs = re.findall(r'- tab "([^"\n]+)"', block)
        labels = []
        for name in tabs:
            index = indices.get(name, 0)
            indices[name] = index + 1
            matched = re.search(r"PHỔ THÔNG( ĐẶC BIỆT)? từ ([\d.]+) VND", name)
            if matched:
                labels.append((amount(matched[2]), name, index))
        ops = re.findall(r"VN (\d+) Khai thác bởi ([^\n]+)", block)
        clock = re.findall(r"vào lúc (\d\d:\d\d)", before.split("Ngày khởi hành")[-1])
        if (
            stop != "0"
            or len(ops) != 1
            or ops[0][1].strip() != "Vietnam Airlines"
            or len(clock) != 2
            or not labels
        ):
            continue
        low = min(labels)
        flights.append(
            (
                {
                    "air": "VN",
                    "dest": dest,
                    "depart": depart,
                    "at": at,
                    "kind": "flight",
                    "total": low[0],
                    "flight": "VN" + ops[0][0],
                    "dep": clock[0],
                    "arr": clock[1],
                    "levels": {},
                    "premium": "ĐẶC BIỆT" in low[1],
                },
                labels,
            )
        )
    if not flights:
        return rows, None
    flight, labels = min(flights, key=lambda pair: (pair[0]["total"], pair[0]["dep"]))
    return [r for r in rows if r["depart"] != depart] + [flight], labels


def read_levels(text):
    levels = {}
    for value, label in re.findall(r'- radio "([\d.]+)\s*VND ([^"]+)"', text):
        if label.casefold() in FARES:
            levels[str(FARES.index(label.casefold()))] = amount(value)
    return levels


def search(page, dest, day):
    from playwright.sync_api import Error as BrowserError

    depart = f"2027-01-{day:02}"
    query = urlencode({"from": "SGN", "to": dest, "departureDate": depart})
    response = page.goto(
        "https://www.vietnamairlines.com/vn/vi/?" + query,
        wait_until="domcontentloaded",
        timeout=30000,
    )
    if response is None or response.status >= 400:
        raise RuntimeError("Website did not accept search")
    print("Official site loaded", response.status, dest, day, flush=True)
    # Wait for the booking widget, not the most recent search card or a hidden
    # version of the widget used at the other breakpoint.
    submit = (
        page.get_by_role("button", name="Tìm chuyến bay", exact=True)
        .filter(visible=True)
        .first
    )
    submit.wait_for(timeout=28000)
    print("Official form visible", flush=True)
    reject = page.get_by_role("button", name="Từ chối tất cả", exact=True)
    try:
        reject.wait_for(timeout=4000)
        reject.click(timeout=5000)
    except BrowserError:
        if reject.is_visible():
            raise
    # The responsive booking widget may show the city, IATA code or both.
    # Acceptance is gated on the full city, date, direction, currency, taxes
    # and operating carrier in the result itself, never a prefilled control.
    form = page.locator("body").aria_snapshot()
    print(
        "Booking inputs",
        "SGN" in form,
        dest in form,
        CITY_LABELS[dest] in form,
        f"{day:02}/01/2027" in form,
        flush=True,
    )
    submit.click(timeout=12000)
    print("Official one-way search submitted", flush=True)
    # The airline may render the result in the booking tab, in a new tab
    # or in an embedded booking frame. Use the same accessibility text for
    # readiness and extraction. A screen-reader label need not be a text node.
    stop = monotonic() + 55
    ctx = page.context
    rows, labels = [], None
    while monotonic() < stop:
        active = ctx.pages[-1]
        active.wait_for_timeout(1400)
        for frame in active.frames:
            if frame != active.main_frame and ".vietnamairlines.com/" not in frame.url:
                continue
            try:
                body = frame.locator("body")
                content = body.aria_snapshot(timeout=2000)
            except BrowserError:
                continue
            if re.search(
                r"Access Denied|403 Forbidden|verify you are human|xác minh bạn là con người",
                content,
                re.IGNORECASE,
            ):
                raise RuntimeError("Official search unavailable")
            if "Chi tiết giá vé" not in content:
                continue
            rows, labels = read_result(content, dest, depart, now_vn().isoformat())
            if rows:
                page = frame
                break
        if rows:
            break
    if not rows:
        text = active.locator("body").aria_snapshot(timeout=4000)
        signals = [
            "SGN",
            "HUI",
            "DAD",
            "VND",
            "USD",
            "Chọn chuyến bay",
            "PHỔ THÔNG",
            "Chi tiết giá vé",
            "Dưới đây là",
            "đã bao gồm thuế",
            "One way",
            "Economy",
            "An error",
            "loading",
            "hết hạn",
            "đang tải",
            "not available",
            "Tìm chuyến bay",
            "Oops",
            "sự cố",
            "tạm thời",
        ]
        print(
            "Official rendered status",
            len(text),
            len(ctx.pages),
            len(active.frames),
            [s for s in signals if s.lower() in text.lower()],
            flush=True,
        )
        raise RuntimeError("No matched carrier results")
    print("Official results visible", flush=True)
    if labels:
        for _, name, idx in labels:
            try:
                tab = page.get_by_role("tab", name=name, exact=True).nth(idx)
                tab.click(timeout=6000)
                if page.get_by_role("tab", selected=True).count() != 1:
                    break
                family = (
                    "Phổ Thông Đặc Biệt"
                    if "ĐẶC BIỆT" in name
                    else "Phổ Thông (?!Đặc Biệt)"
                )
                page.get_by_role(
                    "radio", name=re.compile(r"VND " + family, re.IGNORECASE)
                ).first.wait_for(timeout=5000)
                rows[-1]["levels"].update(read_levels(body.aria_snapshot()))
            except BrowserError:
                break
    return rows


def update(path):
    # This collector is optional: public calendars and model updates remain available
    # when the booking website or a locally installed Chrome is unavailable.
    from playwright.sync_api import Error as BrowserError
    from playwright.sync_api import sync_playwright

    today = now_vn().date()
    checks = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(locale="vi-VN", timezone_id="Asia/Ho_Chi_Minh")
        for dest in CITIES:
            first = 13 if today < date(2027, 1, 13) else 16
            last = 24 if today < date(2027, 1, 24) else 29
            for day in (first, last):
                if date(2027, 1, day) <= today:
                    continue
                page = ctx.new_page()
                try:
                    items = search(page, dest, day)
                    print(
                        dest,
                        day,
                        "calendar/flight observations",
                        len(items),
                        flush=True,
                    )
                    checks.extend(items)
                except (BrowserError, RuntimeError, ValueError) as error:
                    if not page.is_closed():
                        text = page.locator("body").inner_text(timeout=4000).lower()
                        categories = [
                            "access denied",
                            "403",
                            "captcha",
                            "vui lòng chọn",
                            "vui lòng nhập",
                            "chọn chuyến bay",
                            "khởi hành",
                            "điểm đến",
                            "lỗi",
                            "hết hạn",
                        ]
                        print(
                            "Form status",
                            [label for label in categories if label in text],
                            flush=True,
                        )
                    print(
                        "Official search unavailable",
                        type(error).__name__,
                        dest,
                        day,
                        flush=True,
                    )
                    path.write_text(json.dumps(merge_checks(checks)))
                    return
                finally:
                    for opened in list(ctx.pages):
                        opened.close()
        browser.close()
    path.write_text(json.dumps(merge_checks(checks)))


if __name__ == "__main__":
    update(Path(sys.argv[1]))
