"""Public domestic fee schedules, one adult from SGN. No checkout or availability claims."""

from datetime import date, timedelta

TAX_CHANGE = date(2027, 1, 1)


def estimate(air, base, issued):
    # VAT on fare and pre-tax services only. VN's management surcharge already includes VAT.
    if air not in ("VJ", "VN") or type(base) is not int or base <= 0:
        raise ValueError("Invalid pricing request")
    rate = 8 if issued < TAX_CHANGE else 10
    vietjet = air == "VJ"
    system = 215000 if vietjet else 450000
    distribution = 50000 if vietjet else 0
    taxable = base + (system + distribution if vietjet else 0)
    vat = (taxable * rate + 50) // 100
    # Observed VN totals on SGN-HUI and SGN-DAD match truncation to whole
    # thousands for the taxable component. Keep this distinct from the statutory rate.
    rounding = 0 if vietjet else -(vat % 1000)
    # The two public tables currently show different gross AX amounts.
    airport = 99000 if vietjet else 100000
    security = 18181
    total = base + system + distribution + airport + security + vat + rounding
    return {
        "estimated": True,
        "issued": issued.isoformat(),
        "base": base,
        "rate": rate,
        "vat": vat,
        "rounding": rounding,
        "system": system,
        "distribution": distribution,
        "airport": airport,
        "security": security,
        "total": total,
        "extra20kg": 200000 * (100 + rate) // 100 if vietjet else None,
    }


def price_quote(row, forecast):
    """Preserve the original quote and the base-price ML targets in the API."""
    issued = date.fromisoformat(row["at"][:10])
    air = row["air"]
    pricing = estimate(air, row["price"], issued)
    if forecast:
        # A predicted minimum has no unique issue date. Hold fees constant for this comparison.
        for k in ("floor", "low", "high"):
            pricing[k] = estimate(air, forecast[k], issued)["total"]
        pricing["daily"] = []
        for i, base in enumerate(forecast["daily"], 1):
            day = issued + timedelta(days=i)
            next_price = estimate(air, base, day)
            pricing["daily"].append(
                {
                    "date": day.isoformat(),
                    "base": base,
                    "total": next_price["total"],
                    "rate": next_price["rate"],
                }
            )
    return pricing
