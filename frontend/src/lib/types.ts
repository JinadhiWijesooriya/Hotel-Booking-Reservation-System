export type LanguageCode = "en" | "es" | "fr" | "de" | "ja" | "hi";
export type CurrencyCode = "USD" | "EUR" | "GBP" | "INR" | "JPY";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "customer" | "host" | "admin";
  phone: string;
  whatsapp_opt_in: boolean;
  preferred_language: LanguageCode;
  preferred_currency: CurrencyCode;
  avatar_url: string;
  loyalty_points: number;
  loyalty_tier: "Silver" | "Gold" | "Platinum";
  date_joined: string;
}

export interface NearbyAttraction {
  name: string;
  type: string;
  distance: string;
  lat: number;
  lng: number;
}

export interface SeasonalPriceRule {
  id: number;
  hotel: number;
  hotel_name?: string;
  label: string;
  start_date: string;
  end_date: string;
  multiplier: number;
  weekend_surcharge_pct: number;
  created_at?: string;
}

export interface AddOnItem {
  id: string;
  label: string;
  price_usd: number;
}

export interface AuditLog {
  id: number;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface RoomType {
  id: number;
  name: string;
  description: string;
  price_per_night: number;
  max_guests: number;
  bed_type: string;
  size_sqm: number;
  amenities: string[];
  image_url: string;
  inventory_count: number;
}

export interface Review {
  id: number;
  hotel: number;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  travel_type: string;
  created_at: string;
}

export interface HotelBlogPost {
  id: number;
  hotel: number;
  hotel_name: string;
  hotel_city: string;
  hotel_country: string;
  title: string;
  slug: string;
  author_name: string;
  author_role: string;
  author_avatar: string;
  cover_image: string;
  excerpt: string;
  content: string;
  tags: string[];
  read_time_minutes: number;
  likes_count: number;
  published_at: string;
}

export interface BloggerSummary {
  slug: string;
  name: string;
  role: string;
  avatar: string;
  bio: string;
  post_count: number;
  total_likes: number;
  cities: string[];
  tags: string[];
  cover_image: string;
  latest_post_title?: string;
}

export interface BloggerDetail extends BloggerSummary {
  posts: HotelBlogPost[];
}

export interface Hotel {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  city: string;
  country: string;
  region: string;
  address: string;
  latitude: number;
  longitude: number;
  property_type: string;
  star_rating: number;
  review_score: number;
  review_count: number;
  price_per_night: number;
  amenities: string[];
  highlights: string[];
  images: string[];
  featured: boolean;
  free_cancellation: boolean;
  breakfast_included: boolean;
  available_rooms: number;
  check_in_time: string;
  check_out_time: string;
  nearby_attractions?: NearbyAttraction[];
  owner_email?: string;
  seasonal_rules?: SeasonalPriceRule[];
  rooms: RoomType[];
  reviews?: Review[];
  blog_posts?: HotelBlogPost[];
}

export interface NotificationLog {
  id: number;
  booking: number | null;
  booking_ref: string;
  hotel_name: string;
  channel: "email" | "whatsapp";
  recipient: string;
  subject: string;
  message: string;
  event_type: string;
  status: "sent" | "simulated" | "failed";
  provider_response: Record<string, unknown>;
  created_at: string;
}

export interface Booking {
  id: number;
  reference_code: string;
  hotel: number;
  hotel_name: string;
  hotel_city: string;
  hotel_country: string;
  hotel_image: string;
  room_type: number | null;
  room_name: string;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  whatsapp_opt_in: boolean;
  special_requests: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  currency: string;
  subtotal_usd: number;
  add_ons?: AddOnItem[];
  add_ons_usd?: number;
  taxes_usd: number;
  discount_usd: number;
  points_redeemed?: number;
  points_earned?: number;
  total_usd: number;
  promo_code: string;
  status: "pending" | "confirmed" | "checked_in" | "completed" | "cancelled";
  payment_status: "pending" | "paid" | "refunded";
  payment_method: string;
  payment_reference: string;
  notifications: NotificationLog[];
  created_at: string;
}

export interface TripDaySlot {
  title: string;
  detail: string;
  tag: string;
  lat?: number;
  lng?: number;
}

export interface TripPlanResponse {
  reply: string;
  title: string;
  destination: string;
  duration_days: number;
  travelers: number;
  style: string;
  budget_tier: string;
  best_time: string;
  currency_tip: string;
  estimated_budget_usd: {
    hotel: number;
    dining: number;
    activities: number;
    total: number;
  };
  days: {
    day: number;
    title: string;
    morning: TripDaySlot;
    afternoon: TripDaySlot;
    evening: TripDaySlot;
  }[];
  recommended_hotels: {
    id: number;
    name: string;
    city: string;
    country: string;
    price_per_night: number;
    review_score: number;
    star_rating: number;
    property_type: string;
    image: string;
    reason: string;
  }[];
  quick_followups: string[];
}

export interface SavedItinerary {
  id: number;
  share_token: string;
  title: string;
  destination: string;
  duration_days: number;
  travelers: number;
  style: string;
  budget_tier: string;
  summary: string;
  days: TripPlanResponse["days"];
  recommended_hotel_ids: number[];
  created_at: string;
}

export interface AdminOverview {
  kpis: {
    total_revenue_usd: number;
    total_bookings: number;
    active_reservations: number;
    avg_booking_value_usd: number;
    occupancy_rate: number;
    total_hotels: number;
    total_customers: number;
    email_notifications: number;
    whatsapp_notifications: number;
  };
  revenue_trend: { month: string; revenue: number; bookings: number }[];
  top_destinations: { city: string; bookings: number; revenue: number }[];
}
