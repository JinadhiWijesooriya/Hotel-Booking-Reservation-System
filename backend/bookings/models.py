from decimal import Decimal
import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user supporting customer preferences, loyalty tiers, WhatsApp opt-in, and roles."""

    ROLE_CHOICES = [
        ("customer", "Customer"),
        ("host", "Hotel Partner"),
        ("admin", "Admin"),
    ]

    TIER_CHOICES = [
        ("Silver", "Silver"),
        ("Gold", "Gold"),
        ("Platinum", "Platinum"),
    ]

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="customer")
    phone = models.CharField(max_length=32, blank=True, default="")
    whatsapp_opt_in = models.BooleanField(default=True)
    preferred_language = models.CharField(max_length=10, default="en")
    preferred_currency = models.CharField(max_length=10, default="USD")
    avatar_url = models.URLField(blank=True, default="")
    loyalty_points = models.PositiveIntegerField(default=0)
    loyalty_tier = models.CharField(max_length=20, choices=TIER_CHOICES, default="Silver")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    def recalculate_tier(self) -> str:
        if self.loyalty_points >= 5000:
            self.loyalty_tier = "Platinum"
        elif self.loyalty_points >= 1500:
            self.loyalty_tier = "Gold"
        else:
            self.loyalty_tier = "Silver"
        return self.loyalty_tier

    def __str__(self) -> str:
        return f"{self.email} ({self.role})"


class Hotel(models.Model):
    PROPERTY_TYPES = [
        ("Hotel", "Hotel"),
        ("Resort", "Resort"),
        ("Boutique", "Boutique"),
        ("Villa", "Villa"),
        ("Ryokan", "Ryokan"),
        ("Palace", "Palace"),
    ]

    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True, max_length=220)
    tagline = models.CharField(max_length=280, blank=True, default="")
    description = models.TextField()
    city = models.CharField(max_length=120, db_index=True)
    country = models.CharField(max_length=120, db_index=True)
    region = models.CharField(max_length=120, blank=True, default="")
    address = models.CharField(max_length=300)
    latitude = models.FloatField()
    longitude = models.FloatField()
    property_type = models.CharField(max_length=40, choices=PROPERTY_TYPES, default="Hotel")
    star_rating = models.PositiveSmallIntegerField(default=5)
    review_score = models.FloatField(default=4.8)
    review_count = models.PositiveIntegerField(default=0)
    price_per_night = models.DecimalField(max_digits=10, decimal_places=2)
    amenities = models.JSONField(default=list)
    highlights = models.JSONField(default=list)
    images = models.JSONField(default=list)
    featured = models.BooleanField(default=False)
    free_cancellation = models.BooleanField(default=True)
    breakfast_included = models.BooleanField(default=False)
    available_rooms = models.PositiveIntegerField(default=10)
    check_in_time = models.CharField(max_length=20, default="15:00")
    check_out_time = models.CharField(max_length=20, default="11:00")
    owner = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_hotels",
    )
    nearby_attractions = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-featured", "-review_score", "price_per_night"]

    def __str__(self) -> str:
        return f"{self.name} — {self.city}, {self.country}"


class RoomType(models.Model):
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="rooms")
    name = models.CharField(max_length=160)
    description = models.TextField(blank=True, default="")
    price_per_night = models.DecimalField(max_digits=10, decimal_places=2)
    max_guests = models.PositiveSmallIntegerField(default=2)
    bed_type = models.CharField(max_length=120, default="1 King Bed")
    size_sqm = models.PositiveIntegerField(default=38)
    amenities = models.JSONField(default=list)
    image_url = models.URLField(blank=True, default="")
    inventory_count = models.PositiveIntegerField(default=5)

    class Meta:
        ordering = ["price_per_night"]

    def __str__(self) -> str:
        return f"{self.hotel.name} · {self.name}"


class Review(models.Model):
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="reviews")
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    author_name = models.CharField(max_length=120)
    rating = models.PositiveSmallIntegerField(default=5)
    title = models.CharField(max_length=200, blank=True, default="")
    comment = models.TextField()
    travel_type = models.CharField(max_length=60, default="Couple")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Booking(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("confirmed", "Confirmed"),
        ("checked_in", "Checked In"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]
    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("refunded", "Refunded"),
    ]

    reference_code = models.CharField(max_length=24, unique=True, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="bookings")
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="bookings")
    room_type = models.ForeignKey(RoomType, on_delete=models.SET_NULL, null=True, blank=True)
    room_name = models.CharField(max_length=160, default="Deluxe Suite")

    guest_name = models.CharField(max_length=160)
    guest_email = models.EmailField()
    guest_phone = models.CharField(max_length=40, blank=True, default="")
    whatsapp_opt_in = models.BooleanField(default=True)
    special_requests = models.TextField(blank=True, default="")

    check_in = models.DateField()
    check_out = models.DateField()
    nights = models.PositiveIntegerField(default=1)
    guests = models.PositiveSmallIntegerField(default=2)

    currency = models.CharField(max_length=10, default="USD")
    subtotal_usd = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    add_ons = models.JSONField(default=list, blank=True)
    add_ons_usd = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    taxes_usd = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    discount_usd = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    points_redeemed = models.PositiveIntegerField(default=0)
    points_earned = models.PositiveIntegerField(default=0)
    total_usd = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    promo_code = models.CharField(max_length=40, blank=True, default="")

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="confirmed")
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default="paid")
    payment_method = models.CharField(max_length=40, default="card")
    payment_reference = models.CharField(max_length=80, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_code:
            self.reference_code = f"LMN-{uuid.uuid4().hex[:8].upper()}"
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.reference_code} — {self.guest_name} @ {self.hotel.name}"


class WishlistItem(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="wishlist")
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="wishlisted_by")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "hotel")


class SavedItinerary(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="itineraries")
    share_token = models.CharField(max_length=32, unique=True, blank=True, editable=False)
    title = models.CharField(max_length=200)
    destination = models.CharField(max_length=120)
    duration_days = models.PositiveSmallIntegerField(default=4)
    travelers = models.PositiveSmallIntegerField(default=2)
    style = models.CharField(max_length=60, default="Balanced")
    budget_tier = models.CharField(max_length=40, default="Luxury")
    summary = models.TextField(blank=True, default="")
    days = models.JSONField(default=list)
    recommended_hotel_ids = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.share_token:
            self.share_token = uuid.uuid4().hex[:16]
        super().save(*args, **kwargs)


class SeasonalPriceRule(models.Model):
    """Dynamic / seasonal pricing multipliers per hotel."""

    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="seasonal_rules")
    label = models.CharField(max_length=120)
    start_date = models.DateField()
    end_date = models.DateField()
    multiplier = models.FloatField(default=1.2)
    weekend_surcharge_pct = models.FloatField(default=0.0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["start_date"]

    def __str__(self) -> str:
        return f"{self.hotel.name} · {self.label} (x{self.multiplier})"


class AuditLog(models.Model):
    """Tracks security, booking, pricing, and admin operations."""

    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    actor_email = models.CharField(max_length=160, blank=True, default="system")
    action = models.CharField(max_length=120)
    entity_type = models.CharField(max_length=60, default="system")
    entity_id = models.CharField(max_length=60, blank=True, default="")
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.action}] {self.actor_email}"


class HotelBlogPost(models.Model):
    """Editorial travel blogger stories and guides linked to each hotel."""

    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="blog_posts")
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="blog_posts")
    title = models.CharField(max_length=220)
    slug = models.SlugField(unique=True, max_length=240)
    author_name = models.CharField(max_length=120)
    author_role = models.CharField(max_length=120, default="Travel Blogger")
    author_avatar = models.URLField(blank=True, default="")
    cover_image = models.URLField(blank=True, default="")
    excerpt = models.TextField()
    content = models.TextField()
    tags = models.JSONField(default=list, blank=True)
    read_time_minutes = models.PositiveSmallIntegerField(default=4)
    likes_count = models.PositiveIntegerField(default=0)
    published_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-published_at"]

    def __str__(self) -> str:
        return f"{self.title} — {self.author_name} ({self.hotel.name})"


class NotificationLog(models.Model):
    CHANNEL_CHOICES = [
        ("email", "Email"),
        ("whatsapp", "WhatsApp"),
    ]
    STATUS_CHOICES = [
        ("sent", "Sent"),
        ("simulated", "Simulated"),
        ("failed", "Failed"),
    ]

    booking = models.ForeignKey(
        Booking,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES)
    recipient = models.CharField(max_length=160)
    subject = models.CharField(max_length=240, blank=True, default="")
    message = models.TextField()
    event_type = models.CharField(max_length=60, default="booking_confirmed")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="simulated")
    provider_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.channel.upper()}] {self.event_type} -> {self.recipient}"
