"""One public BestPrice low-fare calendar per route and marketing carrier."""

import csv
import io
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

VN = timezone(timedelta(hours=7))
CITIES = {"HUI": "Huế", "DAD": "Đà Nẵng"}
CARRIERS = ("VJ", "VN")
COLUMNS = ("at", "dest", "air", "depart", "flight", "operator", "price")
ENDPOINT = "https://www.bestprice.vn/ajax-get-flight-cheapest.html"


def now_vn():
    return datetime.now(VN).replace(microsecond=0)


def calendar_url(dest, air, today):
    first = max(today, date(2027, 1, 1))
    params = {
        "From": "Hồ Chí Minh (SGN)",
        "From_Code": "SGN",
        "To": f"{CITIES[dest]} ({dest})",
        "To_Code": dest,
        "Depart": first.strftime("%d/%m/%Y"),
        "Type": "oneway",
        "ADT": 1,
        "CHD": 0,
        "INF": 0,
        "is_domistic": 1,
        "is_search_cheapest": 1,
        "Airline": air,
        "airline_depart": air,
    }
    return ENDPOINT + "?" + urlencode(params)


def parse_calendar(data, dest, air, stamp):
    criteria = data.get("search_criteria", {})
    if (
        data.get("From"),
        data.get("To"),
        criteria.get("Airline"),
        criteria.get("Type"),
        str(criteria.get("ADT")),
        str(criteria.get("CHD")),
        str(criteria.get("INF")),
    ) != ("SGN", dest, air, "oneway", "1", "0", "0"):
        raise ValueError("Unexpected search criteria")
    rows = []
    for key, item in data["data_depart"].items():
        try:
            day = datetime.strptime(item["Date"], "%d/%m/%Y").date()
            price = item["price_last"]
            operator, flight = item["Airline"], item["FlightNumber"]
            if (
                key != day.strftime("%d%m%Y")
                or (day.year, day.month) != (2027, 1)
                or day <= stamp.date()
                or type(price) is not int
                or not 0 < price <= 20_000_000
            ):
                continue
            if operator == air and re.fullmatch(air + r"-\d{1,5}", flight):
                number = flight.replace("-", "")
            elif (
                air == "VN"
                and operator == "BL"
                and re.fullmatch(r"BL-VN\d{1,5}", flight)
            ):
                number = flight[3:]
            else:
                continue
            rows.append(
                {
                    "at": stamp.isoformat(),
                    "dest": dest,
                    "air": air,
                    "depart": day.isoformat(),
                    "flight": number,
                    "operator": operator,
                    "price": price,
                }
            )
        except (KeyError, TypeError, ValueError):
            continue
    return rows


def fetch_calendar(dest, air, stamp):
    req = Request(
        calendar_url(dest, air, stamp.date()),
        headers={
            "Accept": "application/json",
            "User-Agent": "VeVe/1.0 (fare calendar)",
        },
    )
    with urlopen(req, timeout=6) as response:
        return parse_calendar(json.loads(response.read(1_000_000)), dest, air, stamp)


def fetch_resilient(dest, air, stamp):
    try:
        return fetch_calendar(dest, air, stamp)
    except HTTPError as exc:
        if exc.code not in (500, 502, 503, 504) or exc.headers.get("Retry-After"):
            raise
    except (ConnectionError, TimeoutError):
        pass
    time.sleep(1.25)
    return fetch_calendar(dest, air, stamp)


def collect(stamp=None, fetch=fetch_resilient):
    stamp = stamp or now_vn()
    if stamp.date() >= date(2027, 1, 31):
        return [], []
    rows, missing = [], []
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {
            (dest, air): pool.submit(fetch, dest, air, stamp)
            for dest in CITIES
            for air in CARRIERS
        }
        for key, job in jobs.items():
            try:
                batch = job.result()
                if not batch:
                    missing.append("-".join(key))
                rows.extend(batch)
            except (OSError, ValueError, KeyError, AttributeError, TypeError):
                missing.append("-".join(key))
    return rows, missing


def read_csv(text):
    output = []
    for row in csv.DictReader(io.StringIO(text)):
        try:
            stamp = datetime.fromisoformat(row["at"])
            depart = date.fromisoformat(row["depart"])
            price = int(row["price"])
            if (
                stamp.tzinfo is None
                or row["dest"] not in CITIES
                or row["air"] not in CARRIERS
                or not re.fullmatch(row["air"] + r"\d{1,5}", row["flight"])
                or row["operator"]
                not in ([row["air"], "BL"] if row["air"] == "VN" else ["VJ"])
                or (depart.year, depart.month) != (2027, 1)
                or not 0 < price <= 20_000_000
                or stamp.astimezone(VN).date() >= depart
            ):
                continue
            output.append(
                {
                    **{k: row[k] for k in COLUMNS},
                    "at": stamp.astimezone(VN).isoformat(),
                    "price": price,
                }
            )
        except (TypeError, ValueError, KeyError):
            continue
    return output


def serialize(rows):
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=COLUMNS, lineterminator="\n")
    writer.writeheader()
    for row in sorted(rows, key=lambda x: (x["at"], x["dest"], x["air"], x["depart"])):
        writer.writerow(row)
    return buf.getvalue()
