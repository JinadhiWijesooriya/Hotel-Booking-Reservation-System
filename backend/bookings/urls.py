from django.urls import path
from bookings import views

urlpatterns = [
    # Auth, Social OAuth & Profile
    path("auth/register/", views.register_view, name="register"),
    path("auth/login/", views.login_view, name="login"),
    path("auth/social/", views.social_login_view, name="social-login"),
    path("auth/me/", views.me_view, name="me"),
    path("addons/", views.addons_catalog_view, name="addons-catalog"),
    # Hotel Discovery, Compare & Reviews
    path("hotels/", views.hotels_list, name="hotels-list"),
    path("hotels/compare/", views.compare_hotels_view, name="hotels-compare"),
    path("hotels/<int:pk>/", views.hotel_detail, name="hotel-detail"),
    path("hotels/<int:pk>/reviews/", views.add_hotel_review, name="hotel-reviews"),
    path("hotels/<int:pk>/blogs/", views.hotel_blogs_view, name="hotel-blogs"),
    # Travel Bloggers & Stories
    path("blogs/", views.blogs_list_create, name="blogs-list"),
    path("blogs/<int:pk>/like/", views.blog_like_view, name="blog-like"),
    path("bloggers/", views.bloggers_list_view, name="bloggers-list"),
    path("bloggers/<slug:slug>/", views.blogger_detail_view, name="blogger-detail"),
    # Bookings, Modifications, Payments & Invoice
    path("bookings/quote/", views.price_quote, name="booking-quote"),
    path("bookings/", views.bookings_view, name="bookings"),
    path("bookings/<int:pk>/modify/", views.modify_booking, name="booking-modify"),
    path("bookings/<int:pk>/cancel/", views.cancel_booking, name="booking-cancel"),
    path("bookings/<int:pk>/invoice/", views.booking_invoice_view, name="booking-invoice"),
    # Wishlist, AI Trip Planner, Share & ICS Calendar Export
    path("wishlist/", views.wishlist_view, name="wishlist"),
    path("ai/plan/", views.ai_trip_planner, name="ai-trip-planner"),
    path("itineraries/", views.itineraries_view, name="itineraries"),
    path("itineraries/share/<str:token>/", views.itinerary_share_view, name="itinerary-share"),
    path("itineraries/share/<str:token>/ics/", views.itinerary_ics_view, name="itinerary-ics"),
    # Host / Partner Portal & Seasonal Pricing
    path("host/dashboard/", views.host_dashboard_view, name="host-dashboard"),
    path("host/seasonal-rules/", views.host_create_seasonal_rule, name="host-seasonal-create"),
    path("host/seasonal-rules/<int:pk>/", views.host_delete_seasonal_rule, name="host-seasonal-delete"),
    # Admin Dashboard, Exports, Audit Logs & Notifications
    path("admin/overview/", views.admin_overview, name="admin-overview"),
    path("admin/bookings/", views.admin_bookings_list, name="admin-bookings"),
    path("admin/bookings/export/", views.admin_export_bookings_csv, name="admin-bookings-export"),
    path("admin/bookings/<int:pk>/", views.admin_update_booking, name="admin-booking-update"),
    path("admin/bookings/<int:pk>/remind/", views.admin_send_reminder, name="admin-booking-remind"),
    path("admin/hotels/", views.admin_hotels, name="admin-hotels"),
    path("admin/hotels/<int:pk>/", views.admin_delete_hotel, name="admin-hotel-delete"),
    path("admin/audit-logs/", views.admin_audit_logs, name="admin-audit-logs"),
    path("admin/notifications/", views.admin_notifications, name="admin-notifications"),
]
