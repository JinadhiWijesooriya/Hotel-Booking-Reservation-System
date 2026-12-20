from datetime import date, timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.utils.text import slugify
from bookings.models import (
    Booking,
    Hotel,
    HotelBlogPost,
    NotificationLog,
    Review,
    RoomType,
    SeasonalPriceRule,
    User,
)
from bookings.services.notifications import dispatch_booking_notifications


HOTELS_DATA = [
    {
        "name": "Hôtel Lumière Saint-Germain",
        "tagline": "Haussmannian elegance steps from the Seine & Louvre",
        "description": "Set in a restored 19th-century mansion on the Left Bank, Hôtel Lumière blends Parisian limestone architecture with velvet interiors, a courtyard garden conservatory, and a Michelin-recognized bistro.",
        "city": "Paris",
        "country": "France",
        "region": "Europe",
        "address": "28 Rue de Seine, 75006 Paris, France",
        "latitude": 48.8551,
        "longitude": 2.3372,
        "property_type": "Boutique",
        "star_rating": 5,
        "review_score": 4.92,
        "review_count": 318,
        "price_per_night": 385,
        "amenities": ["Wi-Fi", "Breakfast", "Spa", "Restaurant", "Airport Shuttle", "Concierge"],
        "highlights": ["5-min walk to the Seine", "Private balcony views", "Curated art library"],
        "images": [
            "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": True,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Aman Tokyo Horizon",
        "tagline": "Sky-high minimalist sanctuary overlooking the Imperial Palace",
        "description": "Rising above Otemachi's financial district, this serene urban retreat draws inspiration from traditional Japanese ryokan design with shoji screens, camphor wood soaking tubs, and a 30-meter granite pool.",
        "city": "Tokyo",
        "country": "Japan",
        "region": "Asia",
        "address": "1-5-6 Otemachi, Chiyoda-ku, Tokyo 100-0004",
        "latitude": 35.6866,
        "longitude": 139.7647,
        "property_type": "Hotel",
        "star_rating": 5,
        "review_score": 4.96,
        "review_count": 412,
        "price_per_night": 540,
        "amenities": ["Wi-Fi", "Pool", "Spa", "Gym", "Restaurant", "Concierge"],
        "highlights": ["Panoramic Mt. Fuji vistas", "Deep-soaking furo tub", "Private tea lounge"],
        "images": [
            "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": True,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Komaneka Ubud Canopy",
        "tagline": "Private infinity pool villas suspended above emerald rice terraces",
        "description": "Surrounded by tropical rainforest and sacred rivers, Komaneka offers handcrafted teak villas, sunrise yoga pavilions, Balinese holistic healing rituals, and organic farm-to-table dining.",
        "city": "Bali",
        "country": "Indonesia",
        "region": "Asia",
        "address": "Jalan Raya Sanggingan, Ubud, Bali 80571",
        "latitude": -8.4982,
        "longitude": 115.2512,
        "property_type": "Villa",
        "star_rating": 5,
        "review_score": 4.89,
        "review_count": 276,
        "price_per_night": 295,
        "amenities": ["Wi-Fi", "Pool", "Spa", "Breakfast", "Airport Shuttle", "Gym"],
        "highlights": ["Heated private plunge pool", "Daily complimentary yoga", "Jungle canopy dining"],
        "images": [
            "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": True,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Caldera Azure Oia Suites",
        "tagline": "Cave-carved whitewashed suites facing the Aegean sunset",
        "description": "Perched dramatically along the volcanic rim of Oia, these luminous Cycladic suites feature heated plunge pools carved into stone terraces, bespoke sunset catamaran charters, and local Assyrtiko wine tastings.",
        "city": "Santorini",
        "country": "Greece",
        "region": "Europe",
        "address": "Nik. Nomikou, Oia 847 02, Santorini, Greece",
        "latitude": 36.4618,
        "longitude": 25.3753,
        "property_type": "Resort",
        "star_rating": 5,
        "review_score": 4.94,
        "review_count": 195,
        "price_per_night": 470,
        "amenities": ["Wi-Fi", "Pool", "Breakfast", "Spa", "Restaurant", "Airport Shuttle"],
        "highlights": ["Unobstructed sunset view", "Heated cave plunge pool", "Champagne breakfast terrace"],
        "images": [
            "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1602002418816-5c0aeef426aa?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": True,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Hoshinoya Arashiyama Ryokan",
        "tagline": "Riverfront cedar pavilions reached by traditional wooden boat",
        "description": "Tucked beside the Oi River in western Kyoto, this storied ryokan preserves century-old woodwork, tatami suites, seasonal kaiseki cuisine, and morning temple meditation.",
        "city": "Kyoto",
        "country": "Japan",
        "region": "Asia",
        "address": "11-2 Arashiyama Genrokuzancho, Nishikyo Ward, Kyoto",
        "latitude": 35.0138,
        "longitude": 135.6725,
        "property_type": "Ryokan",
        "star_rating": 5,
        "review_score": 4.95,
        "review_count": 164,
        "price_per_night": 495,
        "amenities": ["Wi-Fi", "Spa", "Breakfast", "Restaurant", "Concierge"],
        "highlights": ["Private riverboat arrival", "Seasonal kaiseki dining", "Bamboo grove access"],
        "images": [
            "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": False,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Suryagarh Heritage Haveli",
        "tagline": "Sandstone palace courtyard celebrating royal Rajasthani hospitality",
        "description": "A jewel of pink sandstone arches, hand-carved jharokhas, lantern-lit courtyards, and classical folk melodies in the heart of Jaipur's historic district.",
        "city": "Jaipur",
        "country": "India",
        "region": "Asia",
        "address": "Civil Lines, Ajmer Road, Jaipur 302006, India",
        "latitude": 26.9062,
        "longitude": 75.7873,
        "property_type": "Palace",
        "star_rating": 5,
        "review_score": 4.86,
        "review_count": 244,
        "price_per_night": 195,
        "amenities": ["Wi-Fi", "Pool", "Spa", "Breakfast", "Restaurant", "Airport Shuttle", "Parking"],
        "highlights": ["Royal courtyard dining", "Vintage car city tours", "Ayurvedic spa sanctuary"],
        "images": [
            "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1561501900-3701fa6a0864?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": True,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "The Mercer Loft SoHo",
        "tagline": "Cast-iron architectural chic in Lower Manhattan's design hub",
        "description": "High ceilings, oversized sash windows, warm oak floors, and a legendary lobby lounge anchor this discreet boutique favorite just steps from SoHo galleries and West Village cafés.",
        "city": "New York",
        "country": "United States",
        "region": "North America",
        "address": "147 Mercer St, New York, NY 10012",
        "latitude": 40.7248,
        "longitude": -73.9985,
        "property_type": "Boutique",
        "star_rating": 4,
        "review_score": 4.78,
        "review_count": 389,
        "price_per_night": 410,
        "amenities": ["Wi-Fi", "Gym", "Restaurant", "Concierge", "Pet Friendly"],
        "highlights": ["Heart of SoHo shopping", "Loft-style 12ft ceilings", "24-hour dining room"],
        "images": [
            "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": False,
        "free_cancellation": True,
        "breakfast_included": False,
    },
    {
        "name": "Al Maha Palm Marina",
        "tagline": "Private beach club resort with Arabian Gulf skyline views",
        "description": "Contemporary coastal luxury offering private cabanas, an elevated sky infinity pool, desert excursion concierge, and award-winning Mediterranean gastronomy.",
        "city": "Dubai",
        "country": "UAE",
        "region": "Middle East",
        "address": "West Crescent, Palm Jumeirah, Dubai, UAE",
        "latitude": 25.1124,
        "longitude": 55.1390,
        "property_type": "Resort",
        "star_rating": 5,
        "review_score": 4.88,
        "review_count": 512,
        "price_per_night": 360,
        "amenities": ["Wi-Fi", "Pool", "Spa", "Gym", "Breakfast", "Restaurant", "Parking", "Airport Shuttle"],
        "highlights": ["Private sandy beachfront", "Skyline infinity pool", "Sunset yacht charters"],
        "images": [
            "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": True,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Casa Velvet Eixample",
        "tagline": "Modernist terrace hideaway near Gaudí's architectural icons",
        "description": "Sun-drenched Mediterranean interiors meet Catalonian mosaic floors, a rooftop vermouth bar with Sagrada Família views, and breezy courtyard breakfasts.",
        "city": "Barcelona",
        "country": "Spain",
        "region": "Europe",
        "address": "Carrer de Provença 277, Eixample, Barcelona",
        "latitude": 41.3948,
        "longitude": 2.1620,
        "property_type": "Boutique",
        "star_rating": 4,
        "review_score": 4.82,
        "review_count": 214,
        "price_per_night": 240,
        "amenities": ["Wi-Fi", "Pool", "Breakfast", "Restaurant", "Concierge"],
        "highlights": ["Rooftop plunge pool", "Walk to Passeig de Gràcia", "Artisan tapas lounge"],
        "images": [
            "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": False,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Zermatt Matterhorn Chalet",
        "tagline": "Alpine timber suites with ski-in access and outdoor thermal bath",
        "description": "Framed by dramatic glacial peaks, our boutique alpine chalet delivers crackling fireplaces, Swiss wellness saunas, fondue lounges, and panoramic private balconies.",
        "city": "Zermatt",
        "country": "Switzerland",
        "region": "Europe",
        "address": "Bahnhofstrasse 52, 3920 Zermatt, Switzerland",
        "latitude": 46.0207,
        "longitude": 7.7491,
        "property_type": "Resort",
        "star_rating": 5,
        "review_score": 4.93,
        "review_count": 148,
        "price_per_night": 520,
        "amenities": ["Wi-Fi", "Spa", "Pool", "Breakfast", "Restaurant", "Gym"],
        "highlights": ["Matterhorn balcony views", "Heated outdoor thermal pool", "Private ski butler"],
        "images": [
            "https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": False,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Le Marais Courtyard House",
        "tagline": "Intimate designer townhouse near Place des Vosges",
        "description": "A charming value-luxury hideaway with exposed wooden beams, curated French linens, complimentary morning croissants, and peaceful garden suites in central Paris.",
        "city": "Paris",
        "country": "France",
        "region": "Europe",
        "address": "14 Rue des Francs-Bourgeois, 75003 Paris",
        "latitude": 48.8568,
        "longitude": 2.3622,
        "property_type": "Boutique",
        "star_rating": 4,
        "review_score": 4.74,
        "review_count": 261,
        "price_per_night": 215,
        "amenities": ["Wi-Fi", "Breakfast", "Concierge", "Pet Friendly"],
        "highlights": ["Steps from Place des Vosges", "Quiet inner courtyard", "Free express check-in"],
        "images": [
            "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": False,
        "free_cancellation": True,
        "breakfast_included": True,
    },
    {
        "name": "Amber Vista Heritage Resort",
        "tagline": "Serene lakeside suites framing the Aravalli hills",
        "description": "Designed for restful retreats near Amber Fort, featuring calm sandstone terraces, rooftop yoga at sunrise, swimming pools, and authentic local Rajasthani cuisine.",
        "city": "Jaipur",
        "country": "India",
        "region": "Asia",
        "address": "Kukas Road, Near Amber Fort, Jaipur 302028",
        "latitude": 26.9855,
        "longitude": 75.8513,
        "property_type": "Resort",
        "star_rating": 4,
        "review_score": 4.69,
        "review_count": 134,
        "price_per_night": 145,
        "amenities": ["Wi-Fi", "Pool", "Breakfast", "Restaurant", "Parking"],
        "highlights": ["Direct Amber Fort views", "Family garden villas", "Great value luxury"],
        "images": [
            "https://images.unsplash.com/photo-1561501900-3701fa6a0864?auto=format&fit=crop&w=1200&q=80",
            "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80",
        ],
        "featured": False,
        "free_cancellation": True,
        "breakfast_included": True,
    },
]


class Command(BaseCommand):
    help = "Seeds demo users, luxury hotels, rooms, reviews, bookings, and Email/WhatsApp notification logs."

    def handle(self, *args, **options):
        # Demo Admin & Guest users
        admin_user, created = User.objects.get_or_create(
            email="admin@luminastay.com",
            defaults={
                "username": "admin_lumina",
                "first_name": "Sophia",
                "last_name": "Chen",
                "role": "admin",
                "is_staff": True,
                "is_superuser": True,
                "phone": "+1 415 555 0101",
                "whatsapp_opt_in": True,
            },
        )
        if created:
            admin_user.set_password("admin123")
            admin_user.save()

        guest_user, g_created = User.objects.get_or_create(
            email="guest@luminastay.com",
            defaults={
                "username": "guest_lumina",
                "first_name": "Alex",
                "last_name": "Rivera",
                "role": "customer",
                "phone": "+1 415 555 0199",
                "whatsapp_opt_in": True,
                "preferred_currency": "USD",
                "preferred_language": "en",
                "loyalty_points": 1850,
                "loyalty_tier": "Gold",
            },
        )
        if g_created:
            guest_user.set_password("guest123")
            guest_user.save()
        elif guest_user.loyalty_points == 0:
            guest_user.loyalty_points = 1850
            guest_user.recalculate_tier()
            guest_user.save(update_fields=["loyalty_points", "loyalty_tier"])

        host_user, h_user_created = User.objects.get_or_create(
            email="host@luminastay.com",
            defaults={
                "username": "host_lumina",
                "first_name": "Claire",
                "last_name": "Laurent",
                "role": "host",
                "phone": "+33 1 55 55 01 44",
                "whatsapp_opt_in": True,
                "preferred_currency": "EUR",
                "preferred_language": "en",
            },
        )
        if h_user_created:
            host_user.set_password("host123")
            host_user.save()

        created_hotels = []
        for idx, data in enumerate(HOTELS_DATA):
            slug = slugify(f"{data['name']}-{data['city']}")
            hotel, h_created = Hotel.objects.get_or_create(
                slug=slug,
                defaults={
                    **data,
                    "slug": slug,
                    "price_per_night": Decimal(str(data["price_per_night"])),
                    "owner": host_user if idx < 4 else admin_user,
                },
            )
            # Populate owner & nearby attractions if missing
            updated_fields = []
            if not hotel.owner:
                hotel.owner = host_user if idx < 4 else admin_user
                updated_fields.append("owner")
            if not hotel.nearby_attractions:
                hotel.nearby_attractions = [
                    {"name": f"{hotel.city} Historic Center", "type": "Landmark", "distance": "0.6 km", "lat": round(hotel.latitude + 0.005, 5), "lng": round(hotel.longitude + 0.004, 5)},
                    {"name": f"{hotel.city} Express Station", "type": "Transit", "distance": "1.1 km", "lat": round(hotel.latitude - 0.004, 5), "lng": round(hotel.longitude + 0.006, 5)},
                    {"name": f"Artisan Dining Quarter", "type": "Dining", "distance": "0.4 km", "lat": round(hotel.latitude + 0.003, 5), "lng": round(hotel.longitude - 0.005, 5)},
                    {"name": f"{hotel.city} International Airport", "type": "Airport", "distance": "18 km", "lat": round(hotel.latitude - 0.012, 5), "lng": round(hotel.longitude - 0.011, 5)},
                ]
                updated_fields.append("nearby_attractions")
            if updated_fields:
                hotel.save(update_fields=updated_fields)

            created_hotels.append(hotel)
            if not hotel.seasonal_rules.exists() and idx < 4:
                today = date.today()
                SeasonalPriceRule.objects.create(
                    hotel=hotel,
                    label="Peak Season",
                    start_date=today + timedelta(days=30),
                    end_date=today + timedelta(days=90),
                    multiplier=1.20,
                    weekend_surcharge_pct=10.0,
                )

            if not hotel.blog_posts.exists():
                bloggers = [
                    ("Camille Laurent", "Parisian Design & Travel Editor", "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80"),
                    ("Kenji Sato", "Architecture & Ryokan Journalist", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80"),
                    ("Maya Nair", "Slow Travel & Wellness Blogger", "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"),
                    ("Nikos Papadopoulos", "Mediterranean Culinary Writer", "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80"),
                ]
                b_name, b_role, b_avatar = bloggers[idx % len(bloggers)]
                blog_title = f"Inside {hotel.name}: Why It Defines {hotel.city}'s Best Stay"
                blog_slug = slugify(f"{blog_title}-{hotel.id}")
                HotelBlogPost.objects.get_or_create(
                    slug=blog_slug,
                    defaults={
                        "hotel": hotel,
                        "author": guest_user,
                        "title": blog_title,
                        "author_name": b_name,
                        "author_role": b_role,
                        "author_avatar": b_avatar,
                        "cover_image": hotel.images[0] if hotel.images else "",
                        "excerpt": (
                            f"A firsthand diary of mornings, neighborhood gems, and quiet luxury at {hotel.name} "
                            f"in the heart of {hotel.city}, {hotel.country}."
                        ),
                        "content": (
                            f"Stepping into {hotel.name} feels like discovering a secret chapter of {hotel.city}. "
                            f"What immediately stands out is the balance of local heritage and calm contemporary comfort—{hotel.tagline.lower()}.\n\n"
                            f"My favorite ritual began early each morning with coffee overlooking the neighborhood before the city fully stirred. "
                            f"The staff arranged effortless reservations nearby, making it easy to wander between historic corners and modern galleries.\n\n"
                            f"Back at the property, highlights include {', '.join((hotel.amenities or ['Wi-Fi', 'Breakfast'])[:4])}. "
                            f"Whether you are planning a romantic getaway, a solo creative retreat, or a family celebration, "
                            f"{hotel.name} delivers thoughtful hospitality that lingers long after check-out."
                        ),
                        "tags": [hotel.property_type, hotel.city, "Blogger Pick"],
                        "read_time_minutes": 4 + (idx % 3),
                        "likes_count": 28 + idx * 9,
                    },
                )
            if h_created:
                base = Decimal(str(data["price_per_night"]))
                RoomType.objects.create(
                    hotel=hotel,
                    name="Superior King Room",
                    description="Refined guestroom with artisan linens, rainfall shower, and smart climate controls.",
                    price_per_night=base,
                    max_guests=2,
                    bed_type="1 King Bed",
                    size_sqm=36,
                    amenities=["King Bed", "Espresso Machine", "Smart TV", "Rain Shower"],
                    image_url=data["images"][0],
                    inventory_count=6,
                )
                RoomType.objects.create(
                    hotel=hotel,
                    name="Signature Terrace Suite",
                    description="Expansive suite featuring a separate living lounge, private terrace, and soaking tub.",
                    price_per_night=(base * Decimal("1.45")).quantize(Decimal("1")),
                    max_guests=3,
                    bed_type="1 King + Daybed",
                    size_sqm=58,
                    amenities=["Private Terrace", "Soaking Tub", "Lounge Area", "Priority Check-in"],
                    image_url=data["images"][min(1, len(data["images"]) - 1)],
                    inventory_count=4,
                )
                RoomType.objects.create(
                    hotel=hotel,
                    name="Grand Panoramic Penthouse",
                    description="Top-floor sanctuary with sweeping destination views and dedicated butler service.",
                    price_per_night=(base * Decimal("2.15")).quantize(Decimal("1")),
                    max_guests=4,
                    bed_type="2 King Beds",
                    size_sqm=96,
                    amenities=["24/7 Butler", "Panoramic View", "Airport Transfer", "Champagne Welcome"],
                    image_url=data["images"][-1],
                    inventory_count=2,
                )
                Review.objects.create(
                    hotel=hotel,
                    author_name="Elena M.",
                    rating=5,
                    title="Unforgettable hospitality",
                    comment=f"Every detail at {hotel.name} felt effortless—from the serene interior design to the warm concierge recommendations.",
                    travel_type="Couple",
                )
                Review.objects.create(
                    hotel=hotel,
                    author_name="Marcus K.",
                    rating=5 if idx % 2 == 0 else 4,
                    title="Ideal location & calm atmosphere",
                    comment=f"Perfect base for exploring {hotel.city}. Breakfast was outstanding and check-in was instant.",
                    travel_type="Solo" if idx % 3 == 0 else "Family",
                )

        # Seed sample bookings & notification logs if empty
        if Booking.objects.count() == 0 and len(created_hotels) >= 4:
            today = date.today()
            samples = [
                (created_hotels[0], guest_user, "Alex Rivera", "guest@luminastay.com", "+1 415 555 0199", today + timedelta(days=12), 4, "confirmed"),
                (created_hotels[1], None, "Priya Sharma", "priya@example.com", "+91 98200 11223", today + timedelta(days=20), 5, "confirmed"),
                (created_hotels[2], None, "Lucas Meyer", "lucas.meyer@example.de", "+49 170 555 0912", today + timedelta(days=4), 3, "checked_in"),
                (created_hotels[3], None, "Aiko Tanaka", "aiko@example.jp", "+81 90 5555 2048", today - timedelta(days=10), 4, "completed"),
            ]
            for hotel, user, name, email, phone, ci, nights, b_status in samples:
                sub = hotel.price_per_night * nights
                tax = (sub * Decimal("0.12")).quantize(Decimal("0.01"))
                b = Booking.objects.create(
                    user=user,
                    hotel=hotel,
                    room_name="Signature Terrace Suite",
                    guest_name=name,
                    guest_email=email,
                    guest_phone=phone,
                    whatsapp_opt_in=True,
                    check_in=ci,
                    check_out=ci + timedelta(days=nights),
                    nights=nights,
                    guests=2,
                    currency="USD",
                    subtotal_usd=sub,
                    taxes_usd=tax,
                    discount_usd=Decimal("0.00"),
                    total_usd=sub + tax,
                    status=b_status,
                    payment_status="paid",
                    payment_method="card",
                    payment_reference=f"ch_lmn_seed_{hotel.id}",
                )
                dispatch_booking_notifications(b, "booking_confirmed")

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {Hotel.objects.count()} hotels, {Booking.objects.count()} bookings, and {NotificationLog.objects.count()} notifications."
            )
        )
