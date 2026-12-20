"""
Automated Email & WhatsApp notification service.
Uses live SMTP / Meta WhatsApp Cloud API when credentials are configured,
and persists every message in NotificationLog for full Admin Dashboard inspection.
"""
from django.conf import settings
from django.core.mail import send_mail
import requests
from bookings.models import Booking, NotificationLog


def _deliver_email(recipient: str, subject: str, body: str) -> tuple[str, dict]:
    if getattr(settings, "EMAIL_HOST", "") and getattr(settings, "EMAIL_HOST_USER", ""):
        try:
            send_mail(
                subject=subject,
                message=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[recipient],
                fail_silently=False,
            )
            return "sent", {"provider": "smtp", "host": settings.EMAIL_HOST}
        except Exception as exc:
            return "failed", {"provider": "smtp", "error": str(exc)}
    return "simulated", {"provider": "smtp_sandbox", "note": "Configure EMAIL_HOST in .env for live delivery."}


def _deliver_whatsapp(recipient_phone: str, message: str) -> tuple[str, dict]:
    token = getattr(settings, "WHATSAPP_ACCESS_TOKEN", "")
    phone_id = getattr(settings, "WHATSAPP_PHONE_NUMBER_ID", "")
    if token and phone_id and recipient_phone:
        try:
            url = f"https://graph.facebook.com/v20.0/{phone_id}/messages"
            resp = requests.post(
                url,
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                json={
                    "messaging_product": "whatsapp",
                    "to": recipient_phone.replace(" ", "").replace("-", ""),
                    "type": "text",
                    "text": {"body": message},
                },
                timeout=10,
            )
            data = resp.json() if resp.content else {}
            if resp.ok:
                return "sent", {"provider": "meta_whatsapp", "response": data}
            return "failed", {"provider": "meta_whatsapp", "response": data}
        except Exception as exc:
            return "failed", {"provider": "meta_whatsapp", "error": str(exc)}
    return "simulated", {
        "provider": "whatsapp_sandbox",
        "note": "Configure WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID for live Cloud API delivery.",
    }


def dispatch_booking_notifications(booking: Booking, event_type: str = "booking_confirmed") -> list[NotificationLog]:
    """Automatically sends Email + WhatsApp updates for booking lifecycle events."""
    logs: list[NotificationLog] = []
    hotel = booking.hotel

    templates = {
        "booking_confirmed": (
            f"Booking Confirmed: {hotel.name} ({booking.reference_code})",
            (
                f"Hello {booking.guest_name},\n\n"
                f"Your reservation at {hotel.name} ({hotel.city}, {hotel.country}) is confirmed!\n\n"
                f"• Reference: {booking.reference_code}\n"
                f"• Room: {booking.room_name}\n"
                f"• Check-in: {booking.check_in} (from {hotel.check_in_time})\n"
                f"• Check-out: {booking.check_out} (by {hotel.check_out_time})\n"
                f"• Guests: {booking.guests} · {booking.nights} night(s)\n"
                f"• Total Paid: ${booking.total_usd} USD\n\n"
                f"We look forward to welcoming you!\n— The LuminaStay Concierge Team"
            ),
            (
                f"✨ *LuminaStay Booking Confirmed!*\n"
                f"Ref: *{booking.reference_code}*\n"
                f"🏨 {hotel.name}, {hotel.city}\n"
                f"🛏 {booking.room_name}\n"
                f"📅 {booking.check_in} → {booking.check_out} ({booking.nights} nights)\n"
                f"👥 {booking.guests} guest(s) · Paid: *${booking.total_usd}*\n"
                f"Reply *HELP* anytime for concierge assistance."
            ),
        ),
        "booking_cancelled": (
            f"Booking Cancelled: {booking.reference_code}",
            (
                f"Hello {booking.guest_name},\n\n"
                f"Your reservation {booking.reference_code} at {hotel.name} has been cancelled.\n"
                f"Any eligible refund will be processed back to your original payment method within 3–5 business days.\n\n"
                f"— The LuminaStay Support Team"
            ),
            (
                f"ℹ️ *LuminaStay Update*\n"
                f"Reservation *{booking.reference_code}* at {hotel.name} has been cancelled.\n"
                f"Refund status: *{booking.payment_status.upper()}*. Need help rebooking? Visit LuminaStay."
            ),
        ),
        "status_updated": (
            f"Reservation Update: {hotel.name} ({booking.reference_code})",
            (
                f"Hello {booking.guest_name},\n\n"
                f"Your reservation {booking.reference_code} at {hotel.name} has been updated to: "
                f"{booking.get_status_display()}.\n\n"
                f"— The LuminaStay Concierge Team"
            ),
            (
                f"🔔 *LuminaStay Reservation Update*\n"
                f"Ref: *{booking.reference_code}* ({hotel.name})\n"
                f"New Status: *{booking.get_status_display()}*"
            ),
        ),
        "check_in_reminder": (
            f"Check-in Reminder: {hotel.name} awaits you!",
            (
                f"Hello {booking.guest_name},\n\n"
                f"Excited for your upcoming stay at {hotel.name}!\n"
                f"Check-in starts at {hotel.check_in_time} on {booking.check_in}.\n"
                f"Address: {hotel.address}\n"
                f"Reference: {booking.reference_code}\n\n"
                f"Safe travels!\n— LuminaStay"
            ),
            (
                f"🧳 *Ready for {hotel.city}?*\n"
                f"Reminder for *{hotel.name}* (Ref: *{booking.reference_code}*)\n"
                f"📍 {hotel.address}\n"
                f"🕒 Check-in from {hotel.check_in_time} on {booking.check_in}."
            ),
        ),
    }

    subject, email_body, wa_body = templates.get(event_type, templates["status_updated"])

    # Email notification
    email_status, email_meta = _deliver_email(booking.guest_email, subject, email_body)
    logs.append(
        NotificationLog.objects.create(
            booking=booking,
            channel="email",
            recipient=booking.guest_email,
            subject=subject,
            message=email_body,
            event_type=event_type,
            status=email_status,
            provider_response=email_meta,
        )
    )

    # WhatsApp notification (if opted in or phone provided)
    if booking.whatsapp_opt_in and booking.guest_phone:
        wa_status, wa_meta = _deliver_whatsapp(booking.guest_phone, wa_body)
        logs.append(
            NotificationLog.objects.create(
                booking=booking,
                channel="whatsapp",
                recipient=booking.guest_phone,
                subject=f"WhatsApp: {event_type.replace('_', ' ').title()}",
                message=wa_body,
                event_type=event_type,
                status=wa_status,
                provider_response=wa_meta,
            )
        )

    return logs
