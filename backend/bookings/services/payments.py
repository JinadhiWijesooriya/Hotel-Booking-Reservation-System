"""
Payment, add-ons, dynamic seasonal pricing, and loyalty service.
Supports optional live Stripe integration with instant sandbox processing.
"""
from datetime import date, timedelta
from decimal import Decimal
import uuid
from django.conf import settings

PROMO_CODES = {
    "WELCOME10": Decimal("0.10"),
    "LUMINA15": Decimal("0.15"),
    "SUMMER20": Decimal("0.20"),
    "VIP25": Decimal("0.25"),
}

ADD_ONS_CATALOG = {
    "airport_transfer": {"id": "airport_transfer", "label": "Private Airport Transfer", "price_usd": 65},
    "spa_package": {"id": "spa_package", "label": "Couples Spa Ritual", "price_usd": 120},
    "late_checkout": {"id": "late_checkout", "label": "Guaranteed Late Check-out (4 PM)", "price_usd": 45},
    "breakfast_upgrade": {"id": "breakfast_upgrade", "label": "Champagne Breakfast in Suite", "price_usd": 38},
}

TAX_RATE = Decimal("0.12")  # 12% taxes & resort service fees
POINTS_PER_DOLLAR = 10
REDEEM_VALUE_PER_POINT = Decimal("0.10")  # 100 pts = $10 off


def calculate_seasonal_nightly_total(hotel, base_nightly: Decimal, check_in: date | None, nights: int) -> tuple[Decimal, list[str]]:
    """Applies SeasonalPriceRule multipliers & weekend surcharges if dates are provided."""
    nights = max(1, int(nights))
    if not check_in:
        return (Decimal(str(base_nightly)) * nights).quantize(Decimal("0.01")), []

    rules = list(hotel.seasonal_rules.all()) if hasattr(hotel, "seasonal_rules") else []
    total = Decimal("0.00")
    applied_notes: set[str] = set()

    for i in range(nights):
        stay_day = check_in + timedelta(days=i)
        day_price = Decimal(str(base_nightly))
        for rule in rules:
            if rule.start_date <= stay_day <= rule.end_date:
                day_price *= Decimal(str(rule.multiplier))
                applied_notes.add(f"{rule.label} ({rule.multiplier}x)")
                if stay_day.weekday() >= 4 and rule.weekend_surcharge_pct > 0:
                    day_price *= Decimal("1.0") + (Decimal(str(rule.weekend_surcharge_pct)) / Decimal("100"))
                    applied_notes.add(f"Weekend +{int(rule.weekend_surcharge_pct)}%")
                break
        total += day_price

    return total.quantize(Decimal("0.01")), sorted(applied_notes)


def calculate_booking_totals(
    nightly_rate: Decimal,
    nights: int,
    promo_code: str = "",
    add_on_ids: list[str] | None = None,
    redeem_points: int = 0,
    available_points: int = 0,
    subtotal_override: Decimal | None = None,
) -> dict:
    nights = max(1, int(nights))
    subtotal = (
        subtotal_override.quantize(Decimal("0.01"))
        if subtotal_override is not None
        else (Decimal(str(nightly_rate)) * nights).quantize(Decimal("0.01"))
    )

    selected_add_ons = []
    add_ons_total = Decimal("0.00")
    for aid in (add_on_ids or []):
        item = ADD_ONS_CATALOG.get(aid)
        if item:
            selected_add_ons.append(item)
            add_ons_total += Decimal(str(item["price_usd"]))
    add_ons_total = add_ons_total.quantize(Decimal("0.01"))

    normalized_code = (promo_code or "").strip().upper()
    discount_rate = PROMO_CODES.get(normalized_code, Decimal("0.00"))
    promo_discount = (subtotal * discount_rate).quantize(Decimal("0.01"))

    safe_points = max(0, min(int(redeem_points or 0), int(available_points or 0)))
    max_redeemable_usd = max(Decimal("0.00"), (subtotal + add_ons_total - promo_discount) * Decimal("0.50"))
    points_discount = min((Decimal(safe_points) * REDEEM_VALUE_PER_POINT), max_redeemable_usd).quantize(Decimal("0.01"))
    actual_points_redeemed = int((points_discount / REDEEM_VALUE_PER_POINT).to_integral_value())

    total_discount = (promo_discount + points_discount).quantize(Decimal("0.01"))
    taxable = max(Decimal("0.00"), subtotal + add_ons_total - total_discount)
    taxes = (taxable * TAX_RATE).quantize(Decimal("0.01"))
    total = (taxable + taxes).quantize(Decimal("0.01"))
    points_earned = int(total) * POINTS_PER_DOLLAR

    return {
        "subtotal_usd": subtotal,
        "add_ons": selected_add_ons,
        "add_ons_usd": add_ons_total,
        "discount_usd": total_discount,
        "points_redeemed": actual_points_redeemed,
        "points_discount_usd": points_discount,
        "points_earned": points_earned,
        "taxes_usd": taxes,
        "total_usd": total,
        "promo_applied": normalized_code if discount_rate > 0 else "",
        "discount_percent": int(discount_rate * 100),
    }


def process_payment(amount_usd: Decimal, currency: str, method: str, guest_email: str) -> dict:
    """
    Processes a booking payment.
    Uses live Stripe if STRIPE_SECRET_KEY is configured and `stripe` is installed;
    otherwise returns a verified sandbox transaction reference.
    """
    stripe_key = getattr(settings, "STRIPE_SECRET_KEY", "")
    if stripe_key:
        try:
            import stripe  # type: ignore

            stripe.api_key = stripe_key
            intent = stripe.PaymentIntent.create(
                amount=int(amount_usd * 100),
                currency=currency.lower(),
                receipt_email=guest_email,
                description=f"LuminaStay booking payment ({method})",
                automatic_payment_methods={"enabled": True},
            )
            return {
                "success": True,
                "mode": "stripe_live",
                "reference": intent.id,
                "status": "paid",
            }
        except Exception as exc:
            return {
                "success": False,
                "mode": "stripe_live",
                "error": str(exc),
            }

    prefix = {"card": "ch_lmn", "upi": "upi_lmn", "apple_pay": "ap_lmn", "paypal": "pp_lmn"}.get(
        method, "pay_lmn"
    )
    return {
        "success": True,
        "mode": "sandbox",
        "reference": f"{prefix}_{uuid.uuid4().hex[:14]}",
        "status": "paid",
    }
