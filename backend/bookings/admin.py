from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from bookings.models import (
    AuditLog,
    Booking,
    Hotel,
    HotelBlogPost,
    NotificationLog,
    Review,
    RoomType,
    SavedItinerary,
    SeasonalPriceRule,
    User,
    WishlistItem,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("email", "first_name", "last_name", "role", "preferred_currency", "whatsapp_opt_in")
    fieldsets = BaseUserAdmin.fieldsets + (
        ("LuminaStay Profile", {"fields": ("role", "phone", "whatsapp_opt_in", "preferred_language", "preferred_currency")}),
    )


class RoomInline(admin.TabularInline):
    model = RoomType
    extra = 1


@admin.register(Hotel)
class HotelAdmin(admin.ModelAdmin):
    list_display = ("name", "city", "country", "property_type", "price_per_night", "review_score", "featured")
    list_filter = ("property_type", "country", "featured")
    search_fields = ("name", "city", "country")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [RoomInline]


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("reference_code", "guest_name", "hotel", "check_in", "check_out", "total_usd", "status", "payment_status")
    list_filter = ("status", "payment_status", "currency")
    search_fields = ("reference_code", "guest_name", "guest_email", "hotel__name")


@admin.register(NotificationLog)
class NotificationLogAdmin(admin.ModelAdmin):
    list_display = ("channel", "event_type", "recipient", "status", "created_at")
    list_filter = ("channel", "status", "event_type")


admin.site.register(Review)
admin.site.register(WishlistItem)
admin.site.register(SavedItinerary)
admin.site.register(SeasonalPriceRule)
admin.site.register(AuditLog)
admin.site.register(HotelBlogPost)
