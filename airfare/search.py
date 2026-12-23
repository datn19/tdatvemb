"""Optional, on-demand Google Flights comparison. Never classified as airline verified."""

import json
import os
import re
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode
from urllib.request import urlopen

from airfare.source import CITIES, VN

NAMES = {"VJ": {"vietjet", "vietjet air"}, "VN": {"vietnam airlines"}}


def enabled():
    return bool(os.getenv("SERPAPI_KEY"))


def parse_results(data, dest, depart, now):
    params = data["search_parameters"]
    meta = data["search_metadata"]
    if (
        meta.get("status") != "Success"
        or data.get("error")
        or (
            params.get("departure_id"),
            params.get("arrival_id"),
            params.get("outbound_date"),
            params.get("currency"),
        )
        != ("SGN", dest, depart, "VND")
        or params.get("return_date")
        or str(params.get("type")) != "2"
        or str(params.get("adults", 1)) != "1"
        or any(
            int(params.get(k, 0))
            for k in ("children", "infants_in_seat", "infants_on_lap")
        )
    ):
        raise ValueError("search mismatch")
    at = (
        datetime.strptime(meta["created_at"], "%Y-%m-%d %H:%M:%S UTC")
        .replace(tzinfo=UTC)
        .astimezone(VN)
    )
    if not timedelta(0) <= now - at < timedelta(hours=1):
        raise ValueError("expired")
    flights = {}
    for item in data.get("best_flights", []) + data.get("other_flights", []):
        if item.get("layovers") or len(item.get("flights", [])) != 1:
            continue
        leg = item["flights"][0]
        m = re.fullmatch(r"(VJ|VN) ?([0-9]{2,4})", leg.get("flight_number", ""))
        price = item.get("price")
        if not m or type(price) is not int or not 100000 <= price <= 20000000:
            continue
        air, n = m.groups()
        if (
            leg.get("airline", "").lower() not in NAMES[air]
            or leg.get("travel_class") != "Economy"
            or leg.get("plane_and_crew_by")
            or leg.get("operated_by")
            or (air == "VN" and len(n) == 4 and n.startswith("6"))
            or re.search(
                "operated by|codeshare|pacific airlines",
                str(leg.get("extensions", [])),
                re.IGNORECASE,
            )
        ):
            continue
        orig, end = leg["departure_airport"], leg["arrival_airport"]
        if (orig["id"], end["id"]) != ("SGN", dest):
            continue
        dep, arr = (datetime.strptime(t["time"], "%Y-%m-%d %H:%M") for t in (orig, end))
        if dep.date().isoformat() != depart or not timedelta(0) < arr - dep < timedelta(
            hours=4
        ):
            continue
        key = air + n
        if key not in flights or price < flights[key]["price"]:
            flights[key] = {
                "air": air,
                "flight": key,
                "dep": dep.strftime("%H:%M"),
                "arr": arr.strftime("%H:%M"),
                "price": price,
                "nextDay": arr.date() > dep.date(),
            }
    return {
        "dest": dest,
        "depart": depart,
        "at": at.isoformat(),
        "source": "Google Flights",
        "verified": False,
        "flights": sorted(flights.values(), key=lambda r: (r["price"], r["dep"])),
    }


def search(dest, depart, now):
    if (
        dest not in CITIES
        or not max(now.date().isoformat(), "2027-01-10") < depart <= "2027-01-31"
        or not re.fullmatch("2027-01-[123][0-9]", depart)
    ):
        return {"error": "invalid"}
    if not enabled():
        return {"error": "not_configured"}
    params = {
        "engine": "google_flights",
        "type": 2,
        "departure_id": "SGN",
        "arrival_id": dest,
        "outbound_date": depart,
        "adults": 1,
        "stops": 1,
        "travel_class": 1,
        "currency": "VND",
        "include_airlines": "VN,VJ",
        "gl": "vn",
        "hl": "en",
        "api_key": os.environ["SERPAPI_KEY"],
    }
    try:
        with urlopen(
            "https://serpapi.com/search.json?" + urlencode(params), timeout=12
        ) as resp:
            return parse_results(json.loads(resp.read(2000000)), dest, depart, now)
    except (OSError, KeyError, ValueError, TypeError, AttributeError):
        return {"error": "unavailable"}
