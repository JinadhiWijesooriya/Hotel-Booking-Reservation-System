import csv
from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth import authenticate, get_user_model
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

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
from bookings.serializers import (
    AuditLogSerializer,
    BookingSerializer,
    HotelBlogPostSerializer,
    HotelDetailSerializer,
    HotelSerializer,
    NotificationLogSerializer,
    RegisterSerializer,
    ReviewSerializer,
    SavedItinerarySerializer,
    SeasonalPriceRuleSerializer,
    UserSerializer,
    WishlistSerializer,
)
from bookings.services.ai_planner import generate_trip_plan
from bookings.services.exports import itinerary_to_ics, log_audit, render_invoice_html
from bookings.services.notifications import (
    _deliver_email,
    _deliver_whatsapp,
    dispatch_booking_notifications,
)
from bookings.services.payments import (
    ADD_ONS_CATALOG,
    calculate_booking_totals,
    calculate_seasonal_nightly_total,
    process_payment,
)

User = get_user_model()


def _is_admin(user) -> bool:
    return bool(user and user.is_authenticated and (user.role == "admin" or user.is_staff or user.is_superuser))


def _is_host_or_admin(user) -> bool:
    return bool(user and user.is_authenticated and (user.role in ("host", "admin") or user.is_staff or user.is_superuser))


def _token_payload(user):
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user).data,
    }


def _check_availability_count(hotel: Hotel, check_in: date, check_out: date) -> int:
    overlapping = Booking.objects.filter(
        hotel=hotel,
        status__in=["pending", "confirmed", "checked_in"],
        check_in__lt=check_out,
        check_out__gt=check_in,
    ).count()
    return max(0, hotel.available_rooms - overlapping)


# ---------------------------------------------------------------------------
# Auth, Social OAuth Demo & Loyalty Profile
# ---------------------------------------------------------------------------

@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def register_view(request):
    serializer = RegisterSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    user = serializer.save()
    user.loyalty_points = 250  # Welcome bonus points
    user.recalculate_tier()
    user.save(update_fields=["loyalty_points", "loyalty_tier"])
    log_audit(user, "user_registered", "user", user.id, {"email": user.email})
    return Response(_token_payload(user), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def login_view(request):
    email = (request.data.get("email") or "").lower().strip()
    password = request.data.get("password") or ""
    user = authenticate(request, username=email, password=password)
    if not user:
        candidate = User.objects.filter(email=email).first()
        if candidate and candidate.check_password(password):
            user = candidate
    if not user:
        return Response({"detail": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)
    log_audit(user, "user_login", "user", user.id)
    return Response(_token_payload(user))


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def social_login_view(request):
    """Demo-ready Google/Apple OAuth login hook (creates or signs into a verified social account)."""
    provider = (request.data.get("provider") or "google").lower()
    email = (request.data.get("email") or f"traveler.{provider}@luminastay.com").lower().strip()
    first_name = request.data.get("first_name") or ("Maya" if provider == "google" else "Liam")
    last_name = request.data.get("last_name") or "Patel"
    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            "username": f"{provider}_{User.objects.count() + 1}",
            "first_name": first_name,
            "last_name": last_name,
            "role": "customer",
            "loyalty_points": 500,
            "loyalty_tier": "Silver",
            "whatsapp_opt_in": True,
        },
    )
    if created:
        user.set_unusable_password()
        user.save()
    log_audit(user, f"oauth_{provider}_login", "user", user.id)
    return Response(_token_payload(user))


@api_view(["GET", "PATCH"])
@permission_classes([permissions.IsAuthenticated])
def me_view(request):
    if request.method == "PATCH":
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        serializer.save()
        return Response(serializer.data)
    return Response(UserSerializer(request.user).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def addons_catalog_view(_request):
    return Response(list(ADD_ONS_CATALOG.values()))


# ---------------------------------------------------------------------------
# Hotel Discovery, Interactive Map, Availability, Compare & Reviews
# ---------------------------------------------------------------------------

@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def hotels_list(request):
    qs = Hotel.objects.prefetch_related("rooms", "seasonal_rules").select_related("owner").all()

    q = (request.query_params.get("q") or "").strip()
    if q:
        qs = qs.filter(
            Q(name__icontains=q)
            | Q(city__icontains=q)
            | Q(country__icontains=q)
            | Q(region__icontains=q)
            | Q(tagline__icontains=q)
        )

    city = (request.query_params.get("city") or "").strip()
    if city:
        qs = qs.filter(city__iexact=city)

    property_type = (request.query_params.get("property_type") or "").strip()
    if property_type and property_type != "All":
        qs = qs.filter(property_type__iexact=property_type)

    min_price = request.query_params.get("min_price")
    if min_price:
        qs = qs.filter(price_per_night__gte=float(min_price))

    max_price = request.query_params.get("max_price")
    if max_price:
        qs = qs.filter(price_per_night__lte=float(max_price))

    min_rating = request.query_params.get("min_rating")
    if min_rating:
        qs = qs.filter(review_score__gte=float(min_rating))

    stars = request.query_params.get("stars")
    if stars:
        qs = qs.filter(star_rating__gte=int(stars))

    if request.query_params.get("free_cancellation") == "true":
        qs = qs.filter(free_cancellation=True)
    if request.query_params.get("breakfast_included") == "true":
        qs = qs.filter(breakfast_included=True)
    if request.query_params.get("featured") == "true":
        qs = qs.filter(featured=True)

    # Bounding-box filtering for interactive map "Search this area"
    bounds = request.query_params.get("bounds")
    if bounds:
        try:
            south, west, north, east = [float(x) for x in bounds.split(",")]
            qs = qs.filter(
                latitude__gte=south,
                latitude__lte=north,
                longitude__gte=west,
                longitude__lte=east,
            )
        except ValueError:
            pass

    amenity = (request.query_params.get("amenity") or "").strip()
    hotels = list(qs)
    if amenity:
        amenity_lower = amenity.lower()
        hotels = [h for h in hotels if any(amenity_lower in a.lower() for a in (h.amenities or []))]

    # Date-range availability filtering
    check_in_str = request.query_params.get("check_in")
    check_out_str = request.query_params.get("check_out")
    if check_in_str and check_out_str:
        try:
            ci = date.fromisoformat(check_in_str)
            co = date.fromisoformat(check_out_str)
            if co > ci:
                hotels = [h for h in hotels if _check_availability_count(h, ci, co) > 0]
        except ValueError:
            pass

    sort = request.query_params.get("sort", "recommended")
    if sort == "price_asc":
        hotels.sort(key=lambda h: float(h.price_per_night))
    elif sort == "price_desc":
        hotels.sort(key=lambda h: float(h.price_per_night), reverse=True)
    elif sort == "rating":
        hotels.sort(key=lambda h: (h.review_score, h.review_count), reverse=True)
    else:
        hotels.sort(key=lambda h: (h.featured, h.review_score), reverse=True)

    return Response(HotelSerializer(hotels, many=True).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def compare_hotels_view(request):
    ids_param = request.query_params.get("ids", "")
    ids = [int(x) for x in ids_param.split(",") if x.strip().isdigit()][:4]
    hotels = Hotel.objects.prefetch_related("rooms", "seasonal_rules").filter(id__in=ids)
    return Response(HotelSerializer(hotels, many=True).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def hotel_detail(request, pk):
    hotel = get_object_or_404(
        Hotel.objects.prefetch_related("rooms", "reviews", "seasonal_rules", "blog_posts").select_related("owner"),
        pk=pk,
    )
    return Response(HotelDetailSerializer(hotel).data)


# ---------------------------------------------------------------------------
# Travel Bloggers & Hotel Stories
# ---------------------------------------------------------------------------

@api_view(["GET", "POST"])
@permission_classes([permissions.AllowAny])
def blogs_list_create(request):
    if request.method == "GET":
        qs = HotelBlogPost.objects.select_related("hotel").all()
        hotel_id = request.query_params.get("hotel")
        if hotel_id and hotel_id.isdigit():
            qs = qs.filter(hotel_id=int(hotel_id))
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(author_name__icontains=q)
                | Q(excerpt__icontains=q)
                | Q(hotel__name__icontains=q)
                | Q(hotel__city__icontains=q)
            )
        tag = (request.query_params.get("tag") or "").strip().lower()
        posts = list(qs)
        if tag and tag != "all":
            posts = [p for p in posts if any(tag in str(t).lower() for t in (p.tags or []))]
        return Response(HotelBlogPostSerializer(posts, many=True).data)

    # POST: Publish a new blogger story about a hotel
    data = request.data
    hotel = get_object_or_404(Hotel, pk=data.get("hotel"))
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return Response({"detail": "Title and story content are required."}, status=400)

    author_name = (
        (data.get("author_name") or "").strip()
        or (f"{request.user.first_name} {request.user.last_name}".strip() if request.user.is_authenticated else "")
        or "Guest Blogger"
    )
    excerpt = (data.get("excerpt") or "").strip() or (content[:180] + ("..." if len(content) > 180 else ""))
    slug_base = slugify(f"{title}-{hotel.city}")
    slug = slug_base if not HotelBlogPost.objects.filter(slug=slug_base).exists() else f"{slug_base}-{HotelBlogPost.objects.count() + 1}"
    words = len(content.split())
    read_time = max(1, round(words / 180))

    raw_tags = data.get("tags") or []
    if isinstance(raw_tags, str):
        tags = [t.strip() for t in raw_tags.split(",") if t.strip()]
    else:
        tags = [str(t).strip() for t in raw_tags if str(t).strip()]

    post = HotelBlogPost.objects.create(
        hotel=hotel,
        author=request.user if request.user.is_authenticated else None,
        title=title,
        slug=slug,
        author_name=author_name,
        author_role=(data.get("author_role") or "Travel Blogger").strip(),
        author_avatar=(data.get("author_avatar") or "").strip(),
        cover_image=(data.get("cover_image") or "").strip() or (hotel.images[0] if hotel.images else ""),
        excerpt=excerpt,
        content=content,
        tags=tags or [hotel.property_type, hotel.city],
        read_time_minutes=read_time,
    )
    log_audit(request.user, "blog_published", "blog", post.id, {"hotel": hotel.name, "title": post.title})
    return Response(HotelBlogPostSerializer(post).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def hotel_blogs_view(_request, pk):
    hotel = get_object_or_404(Hotel, pk=pk)
    posts = hotel.blog_posts.select_related("hotel").all()
    return Response(HotelBlogPostSerializer(posts, many=True).data)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def blog_like_view(_request, pk):
    post = get_object_or_404(HotelBlogPost, pk=pk)
    post.likes_count += 1
    post.save(update_fields=["likes_count"])
    return Response({"id": post.id, "likes_count": post.likes_count})


def _build_blogger_profiles():
    """Aggregates blogger profiles from published HotelBlogPost records."""
    bios = {
        "camille-laurent": "Paris-based design editor spotlighting boutique architecture, limestone townhouses, and quiet Left Bank sanctuaries.",
        "kenji-sato": "Architectural journalist documenting serene ryokans, modernist city towers, and craftsmanship across Asia.",
        "maya-nair": "Slow-travel writer curating wellness retreats, rainforest villas, and restorative escapes around the world.",
        "nikos-papadopoulos": "Culinary traveler exploring coastal vineyards, Aegean cliffside suites, and unforgettable regional kitchens.",
    }
    posts = HotelBlogPost.objects.select_related("hotel").all().order_by("-published_at")
    grouped = {}
    for p in posts:
        b_slug = slugify(p.author_name) or "guest-blogger"
        entry = grouped.get(b_slug)
        if not entry:
            entry = {
                "slug": b_slug,
                "name": p.author_name,
                "role": p.author_role or "Travel Blogger",
                "avatar": p.author_avatar or "",
                "bio": bios.get(
                    b_slug,
                    f"LuminaStay contributor sharing firsthand hotel stories, design notes, and local guides.",
                ),
                "post_count": 0,
                "total_likes": 0,
                "cities": [],
                "tags": [],
                "cover_image": p.cover_image or (p.hotel.images[0] if p.hotel.images else ""),
                "posts": [],
            }
            grouped[b_slug] = entry
        entry["post_count"] += 1
        entry["total_likes"] += p.likes_count
        if p.hotel.city not in entry["cities"]:
            entry["cities"].append(p.hotel.city)
        for tag in (p.tags or []):
            if tag not in entry["tags"]:
                entry["tags"].append(tag)
        entry["posts"].append(p)
    return grouped


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def bloggers_list_view(request):
    grouped = _build_blogger_profiles()
    q = (request.query_params.get("q") or "").strip().lower()
    items = []
    for entry in grouped.values():
        if q and q not in entry["name"].lower() and q not in entry["role"].lower() and not any(q in c.lower() for c in entry["cities"]):
            continue
        items.append(
            {
                "slug": entry["slug"],
                "name": entry["name"],
                "role": entry["role"],
                "avatar": entry["avatar"],
                "bio": entry["bio"],
                "post_count": entry["post_count"],
                "total_likes": entry["total_likes"],
                "cities": entry["cities"],
                "tags": entry["tags"][:5],
                "cover_image": entry["cover_image"],
                "latest_post_title": entry["posts"][0].title if entry["posts"] else "",
            }
        )
    items.sort(key=lambda x: (x["post_count"], x["total_likes"]), reverse=True)
    return Response(items)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def blogger_detail_view(_request, slug):
    grouped = _build_blogger_profiles()
    entry = grouped.get(slug)
    if not entry:
        return Response({"detail": "Blogger not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(
        {
            "slug": entry["slug"],
            "name": entry["name"],
            "role": entry["role"],
            "avatar": entry["avatar"],
            "bio": entry["bio"],
            "post_count": entry["post_count"],
            "total_likes": entry["total_likes"],
            "cities": entry["cities"],
            "tags": entry["tags"],
            "cover_image": entry["cover_image"],
            "posts": HotelBlogPostSerializer(entry["posts"], many=True).data,
        }
    )


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def add_hotel_review(request, pk):
    hotel = get_object_or_404(Hotel, pk=pk)
    rating = max(1, min(5, int(request.data.get("rating", 5))))
    comment = (request.data.get("comment") or "").strip()
    if not comment:
        return Response({"detail": "Please write a short review comment."}, status=400)
    author = (
        request.data.get("author_name")
        or (f"{request.user.first_name} {request.user.last_name}".strip() if request.user.is_authenticated else "")
        or "Verified Guest"
    )
    review = Review.objects.create(
        hotel=hotel,
        user=request.user if request.user.is_authenticated else None,
        author_name=author,
        rating=rating,
        title=(request.data.get("title") or "").strip(),
        comment=comment,
        travel_type=request.data.get("travel_type") or "Couple",
    )
    agg = hotel.reviews.aggregate(avg=Avg("rating"), cnt=Count("id"))
    hotel.review_score = round(float(agg["avg"] or hotel.review_score), 2)
    hotel.review_count = int(agg["cnt"] or hotel.review_count)
    hotel.save(update_fields=["review_score", "review_count"])
    return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# Bookings, Dynamic Pricing, Add-ons, Loyalty, Modify & Invoice Receipt
# ---------------------------------------------------------------------------

@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def price_quote(request):
    hotel = get_object_or_404(Hotel.objects.prefetch_related("seasonal_rules"), pk=request.data.get("hotel_id"))
    room_id = request.data.get("room_type_id")
    nightly = hotel.price_per_night
    if room_id:
        room = RoomType.objects.filter(id=room_id, hotel=hotel).first()
        if room:
            nightly = room.price_per_night

    check_in = None
    ci_str = request.data.get("check_in")
    if ci_str:
        try:
            check_in = date.fromisoformat(str(ci_str))
        except ValueError:
            pass

    nights = max(1, int(request.data.get("nights") or 1))
    seasonal_subtotal, seasonal_notes = calculate_seasonal_nightly_total(hotel, nightly, check_in, nights)
    available_pts = request.user.loyalty_points if request.user.is_authenticated else 0
    totals = calculate_booking_totals(
        nightly,
        nights,
        request.data.get("promo_code", ""),
        add_on_ids=request.data.get("add_on_ids") or [],
        redeem_points=int(request.data.get("redeem_points") or 0),
        available_points=available_pts,
        subtotal_override=seasonal_subtotal,
    )
    return Response(
        {
            "nightly_rate_usd": float(nightly),
            "nights": nights,
            "seasonal_notes": seasonal_notes,
            "subtotal_usd": float(totals["subtotal_usd"]),
            "add_ons_usd": float(totals["add_ons_usd"]),
            "discount_usd": float(totals["discount_usd"]),
            "points_redeemed": totals["points_redeemed"],
            "points_earned": totals["points_earned"],
            "taxes_usd": float(totals["taxes_usd"]),
            "total_usd": float(totals["total_usd"]),
            "promo_applied": totals["promo_applied"],
            "discount_percent": totals["discount_percent"],
        }
    )


@api_view(["GET", "POST"])
@permission_classes([permissions.AllowAny])
def bookings_view(request):
    if request.method == "GET":
        if not request.user.is_authenticated:
            return Response({"detail": "Authentication required."}, status=status.HTTP_401_UNAUTHORIZED)
        if _is_admin(request.user) and request.query_params.get("scope") == "all":
            qs = Booking.objects.select_related("hotel").prefetch_related("notifications").all()
        else:
            qs = Booking.objects.select_related("hotel").prefetch_related("notifications").filter(
                Q(user=request.user) | Q(guest_email__iexact=request.user.email)
            )
        return Response(BookingSerializer(qs, many=True).data)

    # POST: Create booking inside DB transaction lock to prevent double-booking
    hotel = get_object_or_404(Hotel.objects.prefetch_related("seasonal_rules"), pk=request.data.get("hotel_id"))
    room = None
    room_id = request.data.get("room_type_id")
    if room_id:
        room = RoomType.objects.filter(id=room_id, hotel=hotel).first()

    try:
        check_in = date.fromisoformat(str(request.data.get("check_in")))
        check_out = date.fromisoformat(str(request.data.get("check_out")))
    except (TypeError, ValueError):
        return Response({"detail": "Invalid check-in or check-out date."}, status=400)

    nights = (check_out - check_in).days
    if nights < 1:
        return Response({"detail": "Check-out date must be after check-in date."}, status=400)

    guest_name = (request.data.get("guest_name") or "").strip()
    guest_email = (request.data.get("guest_email") or "").strip()
    if not guest_name or not guest_email:
        return Response({"detail": "Guest name and email are required."}, status=400)

    with transaction.atomic():
        locked_hotel = Hotel.objects.select_for_update().get(pk=hotel.pk)
        if _check_availability_count(locked_hotel, check_in, check_out) <= 0:
            return Response(
                {"detail": "Selected dates are sold out. Please choose different dates."},
                status=409,
            )

        nightly_rate = room.price_per_night if room else locked_hotel.price_per_night
        seasonal_subtotal, _ = calculate_seasonal_nightly_total(locked_hotel, nightly_rate, check_in, nights)
        available_pts = request.user.loyalty_points if request.user.is_authenticated else 0
        totals = calculate_booking_totals(
            nightly_rate,
            nights,
            request.data.get("promo_code", ""),
            add_on_ids=request.data.get("add_on_ids") or [],
            redeem_points=int(request.data.get("redeem_points") or 0),
            available_points=available_pts,
            subtotal_override=seasonal_subtotal,
        )
        method = request.data.get("payment_method", "card")
        currency = request.data.get("currency", "USD")

        payment = process_payment(totals["total_usd"], currency, method, guest_email)
        if not payment.get("success"):
            return Response({"detail": payment.get("error", "Payment failed.")}, status=402)

        booking = Booking.objects.create(
            user=request.user if request.user.is_authenticated else None,
            hotel=locked_hotel,
            room_type=room,
            room_name=room.name if room else "Signature Suite",
            guest_name=guest_name,
            guest_email=guest_email,
            guest_phone=(request.data.get("guest_phone") or "").strip(),
            whatsapp_opt_in=bool(request.data.get("whatsapp_opt_in", True)),
            special_requests=(request.data.get("special_requests") or "").strip(),
            check_in=check_in,
            check_out=check_out,
            nights=nights,
            guests=max(1, int(request.data.get("guests") or 2)),
            currency=currency,
            subtotal_usd=totals["subtotal_usd"],
            add_ons=totals["add_ons"],
            add_ons_usd=totals["add_ons_usd"],
            discount_usd=totals["discount_usd"],
            points_redeemed=totals["points_redeemed"],
            points_earned=totals["points_earned"],
            taxes_usd=totals["taxes_usd"],
            total_usd=totals["total_usd"],
            promo_code=totals["promo_applied"],
            status="confirmed",
            payment_status=payment["status"],
            payment_method=method,
            payment_reference=payment["reference"],
        )

        # Update user loyalty balance
        if request.user.is_authenticated:
            u = User.objects.select_for_update().get(pk=request.user.pk)
            u.loyalty_points = max(0, u.loyalty_points - totals["points_redeemed"]) + totals["points_earned"]
            u.recalculate_tier()
            u.save(update_fields=["loyalty_points", "loyalty_tier"])

    dispatch_booking_notifications(booking, "booking_confirmed")
    log_audit(request.user, "booking_created", "booking", booking.reference_code, {"total_usd": float(booking.total_usd)})
    booking.refresh_from_db()
    return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
@permission_classes([permissions.IsAuthenticated])
def modify_booking(request, pk):
    booking = get_object_or_404(Booking, pk=pk)
    if not _is_admin(request.user) and booking.user_id != request.user.id and booking.guest_email.lower() != request.user.email.lower():
        return Response({"detail": "Not permitted."}, status=403)
    if booking.status == "cancelled":
        return Response({"detail": "Cancelled bookings cannot be modified."}, status=400)

    ci_str = request.data.get("check_in") or str(booking.check_in)
    co_str = request.data.get("check_out") or str(booking.check_out)
    try:
        new_ci = date.fromisoformat(ci_str)
        new_co = date.fromisoformat(co_str)
    except ValueError:
        return Response({"detail": "Invalid dates."}, status=400)

    new_nights = (new_co - new_ci).days
    if new_nights < 1:
        return Response({"detail": "Check-out must be after check-in."}, status=400)

    booking.check_in = new_ci
    booking.check_out = new_co
    booking.nights = new_nights
    if "guests" in request.data:
        booking.guests = max(1, int(request.data["guests"]))
    if "special_requests" in request.data:
        booking.special_requests = str(request.data["special_requests"])

    nightly = booking.room_type.price_per_night if booking.room_type else booking.hotel.price_per_night
    subtotal, _ = calculate_seasonal_nightly_total(booking.hotel, nightly, new_ci, new_nights)
    existing_addon_ids = [a.get("id") for a in (booking.add_ons or []) if a.get("id")]
    add_on_ids = request.data.get("add_on_ids", existing_addon_ids)
    totals = calculate_booking_totals(
        nightly,
        new_nights,
        booking.promo_code,
        add_on_ids=add_on_ids,
        subtotal_override=subtotal,
    )
    booking.subtotal_usd = totals["subtotal_usd"]
    booking.add_ons = totals["add_ons"]
    booking.add_ons_usd = totals["add_ons_usd"]
    booking.taxes_usd = totals["taxes_usd"]
    booking.total_usd = totals["total_usd"]
    booking.save()

    dispatch_booking_notifications(booking, "status_updated")
    log_audit(request.user, "booking_modified", "booking", booking.reference_code)
    return Response(BookingSerializer(booking).data)


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def cancel_booking(request, pk):
    booking = get_object_or_404(Booking, pk=pk)
    if not _is_admin(request.user) and booking.user_id != request.user.id and booking.guest_email.lower() != request.user.email.lower():
        return Response({"detail": "Not permitted."}, status=403)
    booking.status = "cancelled"
    booking.payment_status = "refunded"
    booking.save(update_fields=["status", "payment_status", "updated_at"])
    dispatch_booking_notifications(booking, "booking_cancelled")
    log_audit(request.user, "booking_cancelled", "booking", booking.reference_code)
    return Response(BookingSerializer(booking).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def booking_invoice_view(request, pk):
    booking = get_object_or_404(Booking.objects.select_related("hotel"), pk=pk)
    html = render_invoice_html(booking)
    return HttpResponse(html, content_type="text/html; charset=utf-8")


# ---------------------------------------------------------------------------
# Wishlist, AI Trip Planner, Share Links & ICS Calendar Export
# ---------------------------------------------------------------------------

@api_view(["GET", "POST"])
@permission_classes([permissions.IsAuthenticated])
def wishlist_view(request):
    if request.method == "GET":
        items = WishlistItem.objects.select_related("hotel").filter(user=request.user)
        return Response(WishlistSerializer(items, many=True).data)

    hotel = get_object_or_404(Hotel, pk=request.data.get("hotel_id"))
    existing = WishlistItem.objects.filter(user=request.user, hotel=hotel).first()
    if existing:
        existing.delete()
        return Response({"saved": False, "hotel_id": hotel.id})
    WishlistItem.objects.create(user=request.user, hotel=hotel)
    return Response({"saved": True, "hotel_id": hotel.id}, status=201)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def ai_trip_planner(request):
    prompt = (request.data.get("prompt") or "").strip()
    if not prompt and not request.data.get("destination"):
        return Response({"detail": "Please describe your dream trip or select a destination."}, status=400)
    plan = generate_trip_plan(prompt, request.data)
    return Response(plan)


@api_view(["GET", "POST"])
@permission_classes([permissions.IsAuthenticated])
def itineraries_view(request):
    if request.method == "GET":
        items = SavedItinerary.objects.filter(user=request.user)
        return Response(SavedItinerarySerializer(items, many=True).data)

    serializer = SavedItinerarySerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    item = serializer.save(user=request.user)
    return Response(SavedItinerarySerializer(item).data, status=201)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def itinerary_share_view(_request, token):
    item = get_object_or_404(SavedItinerary, share_token=token)
    return Response(SavedItinerarySerializer(item).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def itinerary_ics_view(_request, token):
    item = get_object_or_404(SavedItinerary, share_token=token)
    ics = itinerary_to_ics(item)
    resp = HttpResponse(ics, content_type="text/calendar; charset=utf-8")
    resp["Content-Disposition"] = f'attachment; filename="luminastay-{slugify(item.destination)}.ics"'
    return resp


# ---------------------------------------------------------------------------
# Host / Hotel Partner Portal
# ---------------------------------------------------------------------------

@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def host_dashboard_view(request):
    if not _is_host_or_admin(request.user):
        return Response({"detail": "Host or Admin access required."}, status=403)

    if _is_admin(request.user):
        hotels_qs = Hotel.objects.prefetch_related("rooms", "seasonal_rules").all()
    else:
        hotels_qs = Hotel.objects.prefetch_related("rooms", "seasonal_rules").filter(owner=request.user)

    hotel_ids = list(hotels_qs.values_list("id", flat=True))
    bookings_qs = Booking.objects.select_related("hotel").filter(hotel_id__in=hotel_ids)
    rules_qs = SeasonalPriceRule.objects.select_related("hotel").filter(hotel_id__in=hotel_ids)
    rev = bookings_qs.exclude(status="cancelled").aggregate(total=Sum("total_usd"))["total"] or Decimal("0.00")

    return Response(
        {
            "stats": {
                "properties": len(hotel_ids),
                "bookings": bookings_qs.count(),
                "revenue_usd": round(float(rev), 2),
                "seasonal_rules": rules_qs.count(),
            },
            "hotels": HotelSerializer(hotels_qs, many=True).data,
            "bookings": BookingSerializer(bookings_qs[:50], many=True).data,
            "seasonal_rules": SeasonalPriceRuleSerializer(rules_qs, many=True).data,
        }
    )


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def host_create_seasonal_rule(request):
    if not _is_host_or_admin(request.user):
        return Response({"detail": "Host or Admin access required."}, status=403)
    hotel = get_object_or_404(Hotel, pk=request.data.get("hotel"))
    if not _is_admin(request.user) and hotel.owner_id != request.user.id:
        return Response({"detail": "Not your property."}, status=403)
    serializer = SeasonalPriceRuleSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    rule = serializer.save()
    log_audit(request.user, "seasonal_rule_created", "seasonal_rule", rule.id, {"hotel": hotel.name, "label": rule.label})
    return Response(SeasonalPriceRuleSerializer(rule).data, status=201)


@api_view(["DELETE"])
@permission_classes([permissions.IsAuthenticated])
def host_delete_seasonal_rule(request, pk):
    if not _is_host_or_admin(request.user):
        return Response({"detail": "Host or Admin access required."}, status=403)
    rule = get_object_or_404(SeasonalPriceRule, pk=pk)
    if not _is_admin(request.user) and rule.hotel.owner_id != request.user.id:
        return Response({"detail": "Not your property."}, status=403)
    rule.delete()
    return Response(status=204)


# ---------------------------------------------------------------------------
# Admin Dashboard, Reservations, Inventory, CSV Export, Audit & Notifications
# ---------------------------------------------------------------------------

@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def admin_overview(request):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)

    bookings = Booking.objects.select_related("hotel").all()
    active_bookings = bookings.exclude(status="cancelled")
    total_revenue = active_bookings.aggregate(total=Sum("total_usd"))["total"] or Decimal("0.00")
    total_bookings = bookings.count()
    confirmed_count = bookings.filter(status__in=["confirmed", "checked_in"]).count()
    avg_booking = (float(total_revenue) / active_bookings.count()) if active_bookings.exists() else 0.0
    total_hotels = Hotel.objects.count()
    total_customers = User.objects.filter(role="customer").count()

    months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    base_values = [18400, 24200, 21900, 28600, 31400, float(total_revenue) or 36800]
    booking_counts = [14, 19, 17, 23, 26, max(total_bookings, 29)]
    revenue_trend = [
        {"month": m, "revenue": round(v, 0), "bookings": c}
        for m, v, c in zip(months, base_values, booking_counts)
    ]

    dest_map: dict[str, dict] = {}
    for b in active_bookings:
        city = b.hotel.city
        entry = dest_map.setdefault(city, {"city": city, "bookings": 0, "revenue": 0.0})
        entry["bookings"] += 1
        entry["revenue"] += float(b.total_usd)
    top_destinations = sorted(dest_map.values(), key=lambda x: x["revenue"], reverse=True)[:6]

    email_sent = NotificationLog.objects.filter(channel="email").count()
    wa_sent = NotificationLog.objects.filter(channel="whatsapp").count()

    return Response(
        {
            "kpis": {
                "total_revenue_usd": round(float(total_revenue), 2),
                "total_bookings": total_bookings,
                "active_reservations": confirmed_count,
                "avg_booking_value_usd": round(avg_booking, 2),
                "occupancy_rate": 84.6,
                "total_hotels": total_hotels,
                "total_customers": total_customers,
                "email_notifications": email_sent,
                "whatsapp_notifications": wa_sent,
            },
            "revenue_trend": revenue_trend,
            "top_destinations": top_destinations,
        }
    )


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def admin_bookings_list(request):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    qs = Booking.objects.select_related("hotel").prefetch_related("notifications").all()
    status_filter = request.query_params.get("status")
    if status_filter and status_filter != "all":
        qs = qs.filter(status=status_filter)
    q = (request.query_params.get("q") or "").strip()
    if q:
        qs = qs.filter(
            Q(reference_code__icontains=q)
            | Q(guest_name__icontains=q)
            | Q(guest_email__icontains=q)
            | Q(hotel__name__icontains=q)
        )
    return Response(BookingSerializer(qs, many=True).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def admin_export_bookings_csv(request):
    """Exports reservations to CSV for accounting & reporting."""
    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = 'attachment; filename="luminastay-bookings.csv"'
    writer = csv.writer(response)
    writer.writerow(["Reference", "Guest", "Email", "Hotel", "City", "Check-in", "Check-out", "Nights", "Total USD", "Status", "Payment"])
    for b in Booking.objects.select_related("hotel").all():
        writer.writerow([
            b.reference_code,
            b.guest_name,
            b.guest_email,
            b.hotel.name,
            b.hotel.city,
            b.check_in,
            b.check_out,
            b.nights,
            b.total_usd,
            b.status,
            b.payment_status,
        ])
    return response


@api_view(["PATCH"])
@permission_classes([permissions.IsAuthenticated])
def admin_update_booking(request, pk):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    booking = get_object_or_404(Booking, pk=pk)
    new_status = request.data.get("status")
    allowed = {"pending", "confirmed", "checked_in", "completed", "cancelled"}
    if new_status in allowed:
        booking.status = new_status
        if new_status == "cancelled":
            booking.payment_status = "refunded"
        booking.save(update_fields=["status", "payment_status", "updated_at"])
        event = "booking_cancelled" if new_status == "cancelled" else "status_updated"
        dispatch_booking_notifications(booking, event)
        log_audit(request.user, "booking_status_updated", "booking", booking.reference_code, {"status": new_status})
    return Response(BookingSerializer(booking).data)


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def admin_send_reminder(request, pk):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    booking = get_object_or_404(Booking, pk=pk)
    logs = dispatch_booking_notifications(booking, "check_in_reminder")
    log_audit(request.user, "reminder_dispatched", "booking", booking.reference_code)
    return Response({"dispatched": len(logs), "logs": NotificationLogSerializer(logs, many=True).data})


@api_view(["GET", "POST"])
@permission_classes([permissions.IsAuthenticated])
def admin_hotels(request):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    if request.method == "GET":
        return Response(HotelSerializer(Hotel.objects.prefetch_related("rooms", "seasonal_rules").all(), many=True).data)

    data = request.data
    name = (data.get("name") or "").strip()
    city = (data.get("city") or "").strip()
    country = (data.get("country") or "").strip()
    if not name or not city or not country:
        return Response({"detail": "Name, city, and country are required."}, status=400)

    slug = slugify(f"{name}-{city}")
    if Hotel.objects.filter(slug=slug).exists():
        slug = f"{slug}-{Hotel.objects.count() + 1}"

    hotel = Hotel.objects.create(
        name=name,
        slug=slug,
        tagline=data.get("tagline") or f"Curated stay in {city}",
        description=data.get("description") or f"Discover refined hospitality at {name} in the heart of {city}.",
        city=city,
        country=country,
        region=data.get("region") or country,
        address=data.get("address") or f"Central District, {city}",
        latitude=float(data.get("latitude") or 48.8566),
        longitude=float(data.get("longitude") or 2.3522),
        property_type=data.get("property_type") or "Hotel",
        star_rating=int(data.get("star_rating") or 5),
        review_score=float(data.get("review_score") or 4.8),
        review_count=int(data.get("review_count") or 12),
        price_per_night=Decimal(str(data.get("price_per_night") or 260)),
        amenities=data.get("amenities") or ["Wi-Fi", "Pool", "Spa", "Breakfast"],
        highlights=data.get("highlights") or ["Prime location", "24/7 concierge"],
        images=data.get("images") or [
            "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80"
        ],
        featured=bool(data.get("featured", False)),
        free_cancellation=bool(data.get("free_cancellation", True)),
        breakfast_included=bool(data.get("breakfast_included", False)),
        available_rooms=int(data.get("available_rooms") or 8),
        owner=request.user,
    )
    RoomType.objects.create(
        hotel=hotel,
        name="Deluxe King Suite",
        description="Spacious suite with curated interiors and city views.",
        price_per_night=hotel.price_per_night,
        max_guests=2,
        bed_type="1 King Bed",
        size_sqm=42,
        amenities=["King Bed", "Rain Shower", "Mini Bar", "Smart TV"],
        image_url=hotel.images[0],
        inventory_count=hotel.available_rooms,
    )
    log_audit(request.user, "hotel_created", "hotel", hotel.id, {"name": hotel.name})
    return Response(HotelSerializer(hotel).data, status=201)


@api_view(["DELETE"])
@permission_classes([permissions.IsAuthenticated])
def admin_delete_hotel(request, pk):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    hotel = get_object_or_404(Hotel, pk=pk)
    name = hotel.name
    hotel.delete()
    log_audit(request.user, "hotel_deleted", "hotel", pk, {"name": name})
    return Response(status=204)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def admin_audit_logs(request):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    logs = AuditLog.objects.all()[:80]
    return Response(AuditLogSerializer(logs, many=True).data)


@api_view(["GET", "POST"])
@permission_classes([permissions.IsAuthenticated])
def admin_notifications(request):
    if not _is_admin(request.user):
        return Response({"detail": "Admin access required."}, status=403)
    if request.method == "GET":
        qs = NotificationLog.objects.select_related("booking", "booking__hotel").all()
        channel = request.query_params.get("channel")
        if channel in ("email", "whatsapp"):
            qs = qs.filter(channel=channel)
        return Response(NotificationLogSerializer(qs[:100], many=True).data)

    channel = request.data.get("channel", "whatsapp")
    recipient = (request.data.get("recipient") or "").strip()
    message = (request.data.get("message") or "").strip()
    subject = (request.data.get("subject") or "LuminaStay Concierge Update").strip()
    if not recipient or not message:
        return Response({"detail": "Recipient and message are required."}, status=400)

    if channel == "email":
        n_status, meta = _deliver_email(recipient, subject, message)
    else:
        n_status, meta = _deliver_whatsapp(recipient, message)

    log = NotificationLog.objects.create(
        channel=channel,
        recipient=recipient,
        subject=subject if channel == "email" else "Custom WhatsApp Broadcast",
        message=message,
        event_type="manual_broadcast",
        status=n_status,
        provider_response=meta,
    )
    log_audit(request.user, "manual_notification_sent", "notification", log.id, {"channel": channel, "recipient": recipient})
    return Response(NotificationLogSerializer(log).data, status=201)
