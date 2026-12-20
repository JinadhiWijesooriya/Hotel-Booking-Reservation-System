"""
Invoice / Receipt HTML generator, ICS calendar export, and AuditLog helper.
"""
from datetime import date, timedelta
from html import escape
from bookings.models import AuditLog, Booking, SavedItinerary


def log_audit(user, action: str, entity_type: str = "system", entity_id: str = "", details: dict | None = None):
    try:
        AuditLog.objects.create(
            actor=user if (user and getattr(user, "is_authenticated", False)) else None,
            actor_email=getattr(user, "email", "system") if (user and getattr(user, "is_authenticated", False)) else "system",
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id or ""),
            details=details or {},
        )
    except Exception:
        pass


def render_invoice_html(booking: Booking) -> str:
    add_on_rows = "".join(
        f"<tr><td>{escape(str(item.get('label', 'Add-on')))}</td><td style='text-align:right'>${float(item.get('price_usd', 0)):.2f}</td></tr>"
        for item in (booking.add_ons or [])
    )
    discount_row = (
        f"<tr><td>Discounts &amp; Loyalty Redemption {f'({escape(booking.promo_code)})' if booking.promo_code else ''}</td>"
        f"<td style='text-align:right;color:#047857'>-${float(booking.discount_usd):.2f}</td></tr>"
        if float(booking.discount_usd) > 0
        else ""
    )

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Invoice {escape(booking.reference_code)} — LuminaStay</title>
<style>
  body {{ font-family: Inter, -apple-system, sans-serif; color: #0f172a; max-width: 720px; margin: 40px auto; padding: 0 24px; }}
  .header {{ display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0D5C58; padding-bottom: 20px; }}
  .brand {{ font-size: 26px; font-weight: 800; color: #0D5C58; }}
  .meta {{ text-align: right; font-size: 13px; color: #475569; }}
  .card {{ background: #FAF9F7; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin: 22px 0; display: flex; justify-content: space-between; font-size: 13px; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }}
  th, td {{ padding: 11px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; }}
  th {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }}
  .total td {{ font-weight: 800; font-size: 16px; border-top: 2px solid #0f172a; border-bottom: none; }}
  .badge {{ display: inline-block; background: #d1fae5; color: #065f46; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; }}
  .print-btn {{ margin-top: 28px; background: #0D5C58; color: #fff; border: none; padding: 10px 20px; border-radius: 10px; font-weight: 600; cursor: pointer; }}
  @media print {{ .print-btn {{ display: none; }} }}
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">LuminaStay</div>
      <div style="font-size:12px;color:#64748b;margin-top:4px;">Global Hotel &amp; Travel Booking Platform</div>
    </div>
    <div class="meta">
      <div><strong>Receipt / Tax Invoice</strong></div>
      <div>Ref: {escape(booking.reference_code)}</div>
      <div>Issued: {booking.created_at.strftime('%Y-%m-%d')}</div>
      <div style="margin-top:6px;"><span class="badge">{escape(booking.payment_status)}</span></div>
    </div>
  </div>

  <div class="card">
    <div>
      <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Billed To</div>
      <div style="font-weight:700;margin-top:4px;">{escape(booking.guest_name)}</div>
      <div>{escape(booking.guest_email)}</div>
      <div>{escape(booking.guest_phone or '')}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Stay Details</div>
      <div style="font-weight:700;margin-top:4px;">{escape(booking.hotel.name)}</div>
      <div>{escape(booking.hotel.city)}, {escape(booking.hotel.country)}</div>
      <div>{escape(booking.room_name)}</div>
      <div>{booking.check_in} → {booking.check_out} ({booking.nights} nights · {booking.guests} guests)</div>
    </div>
  </div>

  <table>
    <thead>
      <tr><th>Description</th><th style="text-align:right">Amount (USD)</th></tr>
    </thead>
    <tbody>
      <tr><td>Accommodation — {escape(booking.room_name)} ({booking.nights} night(s))</td><td style="text-align:right">${float(booking.subtotal_usd):.2f}</td></tr>
      {add_on_rows}
      {discount_row}
      <tr><td>Taxes &amp; Resort Service Fees (12%)</td><td style="text-align:right">${float(booking.taxes_usd):.2f}</td></tr>
      <tr class="total"><td>Total Paid ({escape(booking.payment_method.upper())})</td><td style="text-align:right">${float(booking.total_usd):.2f}</td></tr>
    </tbody>
  </table>

  <p style="font-size:12px;color:#64748b;margin-top:18px;">
    Payment Reference: <code>{escape(booking.payment_reference or 'N/A')}</code> · Loyalty Points Earned: <strong>+{booking.points_earned}</strong>
  </p>

  <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
</body>
</html>"""


def itinerary_to_ics(itinerary: SavedItinerary) -> str:
    """Exports a SavedItinerary to RFC-5545 iCalendar (.ics) format."""
    start = date.today() + timedelta(days=14)
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//LuminaStay//AI Trip Planner//EN",
        "CALSCALE:GREGORIAN",
        f"X-WR-CALNAME:{itinerary.title}",
    ]
    for idx, day in enumerate(itinerary.days or []):
        d = start + timedelta(days=idx)
        dt = d.strftime("%Y%m%d")
        dt_end = (d + timedelta(days=1)).strftime("%Y%m%d")
        desc = (
            f"Morning: {day.get('morning', {}).get('title', '')}\\n"
            f"Afternoon: {day.get('afternoon', {}).get('title', '')}\\n"
            f"Evening: {day.get('evening', {}).get('title', '')}"
        )
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:lumina-{itinerary.share_token}-d{idx+1}@luminastay.com",
                f"DTSTART;VALUE=DATE:{dt}",
                f"DTEND;VALUE=DATE:{dt_end}",
                f"SUMMARY:{day.get('title', f'Day {idx+1} in {itinerary.destination}')}",
                f"LOCATION:{itinerary.destination}",
                f"DESCRIPTION:{desc}",
                "END:VEVENT",
            ]
        )
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"
