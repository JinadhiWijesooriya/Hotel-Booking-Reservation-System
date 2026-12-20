from django.contrib.auth import get_user_model
from rest_framework import serializers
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
    WishlistItem,
)

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "phone",
            "whatsapp_opt_in",
            "preferred_language",
            "preferred_currency",
            "avatar_url",
            "loyalty_points",
            "loyalty_tier",
            "date_joined",
        ]
        read_only_fields = ["id", "role", "loyalty_points", "loyalty_tier", "date_joined"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = [
            "email",
            "password",
            "first_name",
            "last_name",
            "phone",
            "whatsapp_opt_in",
            "preferred_language",
            "preferred_currency",
        ]

    def create(self, validated_data):
        email = validated_data["email"].lower().strip()
        password = validated_data.pop("password")
        username = email.split("@")[0] + "_" + str(User.objects.count() + 1)
        user = User(
            username=username,
            email=email,
            role="customer",
            **validated_data,
        )
        user.set_password(password)
        user.save()
        return user


class RoomTypeSerializer(serializers.ModelSerializer):
    price_per_night = serializers.FloatField()

    class Meta:
        model = RoomType
        fields = [
            "id",
            "name",
            "description",
            "price_per_night",
            "max_guests",
            "bed_type",
            "size_sqm",
            "amenities",
            "image_url",
            "inventory_count",
        ]


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = [
            "id",
            "hotel",
            "author_name",
            "rating",
            "title",
            "comment",
            "travel_type",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class SeasonalPriceRuleSerializer(serializers.ModelSerializer):
    hotel_name = serializers.CharField(source="hotel.name", read_only=True)

    class Meta:
        model = SeasonalPriceRule
        fields = [
            "id",
            "hotel",
            "hotel_name",
            "label",
            "start_date",
            "end_date",
            "multiplier",
            "weekend_surcharge_pct",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class HotelSerializer(serializers.ModelSerializer):
    price_per_night = serializers.FloatField()
    rooms = RoomTypeSerializer(many=True, read_only=True)
    seasonal_rules = SeasonalPriceRuleSerializer(many=True, read_only=True)
    owner_email = serializers.CharField(source="owner.email", read_only=True, default="")

    class Meta:
        model = Hotel
        fields = [
            "id",
            "name",
            "slug",
            "tagline",
            "description",
            "city",
            "country",
            "region",
            "address",
            "latitude",
            "longitude",
            "property_type",
            "star_rating",
            "review_score",
            "review_count",
            "price_per_night",
            "amenities",
            "highlights",
            "images",
            "featured",
            "free_cancellation",
            "breakfast_included",
            "available_rooms",
            "check_in_time",
            "check_out_time",
            "nearby_attractions",
            "owner_email",
            "rooms",
            "seasonal_rules",
        ]


class HotelBlogPostSerializer(serializers.ModelSerializer):
    hotel_name = serializers.CharField(source="hotel.name", read_only=True)
    hotel_city = serializers.CharField(source="hotel.city", read_only=True)
    hotel_country = serializers.CharField(source="hotel.country", read_only=True)

    class Meta:
        model = HotelBlogPost
        fields = [
            "id",
            "hotel",
            "hotel_name",
            "hotel_city",
            "hotel_country",
            "title",
            "slug",
            "author_name",
            "author_role",
            "author_avatar",
            "cover_image",
            "excerpt",
            "content",
            "tags",
            "read_time_minutes",
            "likes_count",
            "published_at",
        ]
        read_only_fields = ["id", "slug", "likes_count", "published_at"]


class HotelDetailSerializer(HotelSerializer):
    reviews = ReviewSerializer(many=True, read_only=True)
    blog_posts = HotelBlogPostSerializer(many=True, read_only=True)

    class Meta(HotelSerializer.Meta):
        fields = HotelSerializer.Meta.fields + ["reviews", "blog_posts"]


class NotificationLogSerializer(serializers.ModelSerializer):
    booking_ref = serializers.CharField(source="booking.reference_code", read_only=True, default="")
    hotel_name = serializers.CharField(source="booking.hotel.name", read_only=True, default="")

    class Meta:
        model = NotificationLog
        fields = [
            "id",
            "booking",
            "booking_ref",
            "hotel_name",
            "channel",
            "recipient",
            "subject",
            "message",
            "event_type",
            "status",
            "provider_response",
            "created_at",
        ]


class BookingSerializer(serializers.ModelSerializer):
    hotel_name = serializers.CharField(source="hotel.name", read_only=True)
    hotel_city = serializers.CharField(source="hotel.city", read_only=True)
    hotel_country = serializers.CharField(source="hotel.country", read_only=True)
    hotel_image = serializers.SerializerMethodField()
    subtotal_usd = serializers.FloatField(read_only=True)
    add_ons_usd = serializers.FloatField(read_only=True)
    taxes_usd = serializers.FloatField(read_only=True)
    discount_usd = serializers.FloatField(read_only=True)
    total_usd = serializers.FloatField(read_only=True)
    notifications = NotificationLogSerializer(many=True, read_only=True)

    class Meta:
        model = Booking
        fields = [
            "id",
            "reference_code",
            "hotel",
            "hotel_name",
            "hotel_city",
            "hotel_country",
            "hotel_image",
            "room_type",
            "room_name",
            "guest_name",
            "guest_email",
            "guest_phone",
            "whatsapp_opt_in",
            "special_requests",
            "check_in",
            "check_out",
            "nights",
            "guests",
            "currency",
            "subtotal_usd",
            "add_ons",
            "add_ons_usd",
            "taxes_usd",
            "discount_usd",
            "points_redeemed",
            "points_earned",
            "total_usd",
            "promo_code",
            "status",
            "payment_status",
            "payment_method",
            "payment_reference",
            "notifications",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "reference_code",
            "subtotal_usd",
            "add_ons_usd",
            "taxes_usd",
            "discount_usd",
            "points_redeemed",
            "points_earned",
            "total_usd",
            "status",
            "payment_status",
            "payment_reference",
            "created_at",
        ]

    def get_hotel_image(self, obj):
        return obj.hotel.images[0] if obj.hotel and obj.hotel.images else ""


class WishlistSerializer(serializers.ModelSerializer):
    hotel = HotelSerializer(read_only=True)

    class Meta:
        model = WishlistItem
        fields = ["id", "hotel", "created_at"]


class SavedItinerarySerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedItinerary
        fields = [
            "id",
            "share_token",
            "title",
            "destination",
            "duration_days",
            "travelers",
            "style",
            "budget_tier",
            "summary",
            "days",
            "recommended_hotel_ids",
            "created_at",
        ]
        read_only_fields = ["id", "share_token", "created_at"]


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor_email",
            "action",
            "entity_type",
            "entity_id",
            "details",
            "created_at",
        ]
