"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BedDouble,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Heart,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  ShieldCheck,
  Star,
  Tag,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { AddOnItem, Booking, Hotel, RoomType } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const InteractiveMap = dynamic(() => import("@/components/InteractiveMap"), {
  ssr: false,
  loading: () => <div className="h-72 rounded-2xl bg-slate-100 animate-pulse" />,
});

function addDaysIso(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().split("T")[0];
}

export default function HotelDetailPage() {
  const params = useParams();
  const id = String(params.id);
  const { user, currency, wishlistIds, toggleWishlist, showToast, tr } = useApp();

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<RoomType | null>(null);

  // Booking checkout state
  const [checkIn, setCheckIn] = useState(addDaysIso(7));
  const [checkOut, setCheckOut] = useState(addDaysIso(10));
  const [guests, setGuests] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; percent: number } | null>(null);
  const [addOnsCatalog, setAddOnsCatalog] = useState<AddOnItem[]>([]);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi" | "apple_pay">("card");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  // Review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (user) {
      setGuestName(`${user.first_name} ${user.last_name}`.trim() || user.email.split("@")[0]);
      setGuestEmail(user.email);
      setGuestPhone(user.phone || "");
      setWhatsappOptIn(user.whatsapp_opt_in);
    }
  }, [user]);

  useEffect(() => {
    apiFetch<AddOnItem[]>("/addons/").then(setAddOnsCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiFetch<Hotel>(`/hotels/${id}/`)
      .then((data) => {
        setHotel(data);
        if (data.rooms?.length) setSelectedRoom(data.rooms[0]);
      })
      .catch((e) => showToast((e as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  const nights = useMemo(() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [checkIn, checkOut]);

  const nightlyRate = selectedRoom ? selectedRoom.price_per_night : hotel?.price_per_night || 0;
  const subtotal = nightlyRate * nights;
  const addOnsTotal = addOnsCatalog
    .filter((a) => selectedAddOns.includes(a.id))
    .reduce((sum, a) => sum + a.price_usd, 0);
  const promoDiscount = appliedPromo ? subtotal * (appliedPromo.percent / 100) : 0;
  const availablePts = user?.loyalty_points || 0;
  const pointsToUse = redeemPoints ? Math.min(availablePts, Math.floor((subtotal + addOnsTotal - promoDiscount) * 5)) : 0;
  const pointsDiscount = pointsToUse * 0.1;
  const discount = promoDiscount + pointsDiscount;
  const taxes = Math.max(0, subtotal + addOnsTotal - discount) * 0.12;
  const total = Math.max(0, subtotal + addOnsTotal - discount) + taxes;

  const applyPromo = async () => {
    if (!hotel || !promoCode.trim()) return;
    try {
      const q = await apiFetch<{ promo_applied: string; discount_percent: number }>("/bookings/quote/", {
        method: "POST",
        body: JSON.stringify({
          hotel_id: hotel.id,
          room_type_id: selectedRoom?.id,
          nights,
          promo_code: promoCode,
        }),
      });
      if (q.promo_applied) {
        setAppliedPromo({ code: q.promo_applied, percent: q.discount_percent });
        showToast(`Promo ${q.promo_applied} applied (${q.discount_percent}% off)!`);
      } else {
        setAppliedPromo(null);
        showToast("Invalid code. Try WELCOME10, LUMINA15, or SUMMER20.", "error");
      }
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotel) return;
    setSubmitting(true);
    try {
      const booking = await apiFetch<Booking>("/bookings/", {
        method: "POST",
        body: JSON.stringify({
          hotel_id: hotel.id,
          room_type_id: selectedRoom?.id,
          check_in: checkIn,
          check_out: checkOut,
          guests,
          guest_name: guestName,
          guest_email: guestEmail,
          guest_phone: guestPhone,
          whatsapp_opt_in: whatsappOptIn,
          promo_code: appliedPromo?.code || "",
          add_on_ids: selectedAddOns,
          redeem_points: pointsToUse,
          payment_method: paymentMethod,
          currency,
        }),
      });
      setConfirmedBooking(booking);
      showToast(`Confirmed! Ref: ${booking.reference_code}`);
    } catch (err) {
      showToast((err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotel || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      const rev = await apiFetch<NonNullable<Hotel["reviews"]>[number]>(`/hotels/${hotel.id}/reviews/`, {
        method: "POST",
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      setHotel((prev) =>
        prev ? { ...prev, reviews: [rev, ...(prev.reviews || [])], review_count: prev.review_count + 1 } : prev
      );
      setReviewTitle("");
      setReviewComment("");
      showToast("Thank you for sharing your review!");
    } catch (err) {
      showToast((err as Error).message, "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 space-y-6">
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-64 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (!hotel) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif-display text-3xl font-bold">Hotel not found</h1>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-[#0D5C58] hover:underline">
          ← Back to discovery
        </Link>
      </div>
    );
  }

  const isSaved = wishlistIds.includes(hotel.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0D5C58]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to all stays
        </Link>
        <button
          onClick={() => toggleWishlist(hotel.id)}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300 cursor-pointer"
        >
          <Heart className={`h-4 w-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
          {isSaved ? "Saved" : "Save"}
        </button>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0D5C58]">
            <span>{hotel.property_type}</span>
            <span>·</span>
            <span>{"★".repeat(hotel.star_rating)}</span>
          </div>
          <h1 className="mt-1 font-serif-display text-3xl sm:text-4xl font-bold text-slate-900">
            {hotel.name}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
            <MapPin className="h-4 w-4 text-[#0D5C58]" /> {hotel.address}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-[#F2ECE4] px-4 py-2.5">
          <Star className="h-5 w-5 fill-[#C89B3C] text-[#C89B3C]" />
          <div>
            <div className="text-sm font-bold text-slate-900">{hotel.review_score.toFixed(2)} / 5.0</div>
            <div className="text-[11px] text-slate-600">{hotel.review_count} verified reviews</div>
          </div>
        </div>
      </div>

      {/* Photo Gallery */}
      <div className="mt-5 grid grid-cols-1 md:grid-cols-4 gap-3 overflow-hidden rounded-3xl">
        <div className="md:col-span-2 aspect-[16/11] bg-slate-100">
          <img src={hotel.images[0]} alt={hotel.name} className="h-full w-full object-cover" />
        </div>
        <div className="hidden md:grid md:col-span-2 grid-cols-2 gap-3">
          {(hotel.images.slice(1).length > 0 ? hotel.images.slice(1) : [hotel.images[0], hotel.images[0]]).map(
            (img, idx) => (
              <div key={idx} className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <img src={img} alt={`${hotel.name} ${idx + 2}`} className="h-full w-full object-cover" />
              </div>
            )
          )}
        </div>
      </div>

      {/* Main Content + Booking Sidebar */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-8">
          {/* Overview */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <h2 className="font-serif-display text-2xl font-bold text-slate-900">About this stay</h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">{hotel.description}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {hotel.amenities.map((a) => (
                <span
                  key={a}
                  className="rounded-full bg-[#FAF9F7] border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  {a}
                </span>
              ))}
            </div>
            <div className="mt-5 pt-5 border-t border-slate-100 flex flex-wrap gap-6 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#0D5C58]" /> Check-in: <strong>{hotel.check_in_time}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#0D5C58]" /> Check-out: <strong>{hotel.check_out_time}</strong>
              </span>
            </div>
          </section>

          {/* Room Selection */}
          <section>
            <h2 className="font-serif-display text-2xl font-bold text-slate-900 mb-4">Choose your suite</h2>
            <div className="space-y-3">
              {hotel.rooms.map((room) => {
                const active = selectedRoom?.id === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoom(room)}
                    className={`w-full text-left rounded-2xl border p-4 transition flex flex-col sm:flex-row gap-4 cursor-pointer ${
                      active
                        ? "border-[#0D5C58] bg-teal-50/40 ring-2 ring-[#0D5C58]/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    {room.image_url && (
                      <img
                        src={room.image_url}
                        alt={room.name}
                        className="h-24 w-full sm:w-32 rounded-xl object-cover shrink-0"
                      />
                    )}
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-slate-900">{room.name}</h3>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-slate-900">
                            {formatMoney(room.price_per_night, currency)}
                          </div>
                          <div className="text-[11px] text-slate-500">{tr("perNight")}</div>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{room.description}</p>
                      <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-medium text-slate-500">
                        <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" /> {room.bed_type}</span>
                        <span className="flex items-center gap-1"><Maximize2 className="h-3.5 w-3.5" /> {room.size_sqm} m²</span>
                        <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Up to {room.max_guests} guests</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Interactive Location Map + Nearby Attractions */}
          <section>
            <h2 className="font-serif-display text-2xl font-bold text-slate-900 mb-3">Location &amp; Nearby</h2>
            <InteractiveMap
              hotels={[hotel]}
              attractions={hotel.nearby_attractions || []}
              singleHotel
              heightClass="h-80"
            />
            {hotel.nearby_attractions && hotel.nearby_attractions.length > 0 && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {hotel.nearby_attractions.map((a) => (
                  <div key={a.name} className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-[#C89B3C]">{a.type} · {a.distance}</div>
                    <div className="mt-0.5 font-semibold text-slate-800">{a.name}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Featured Blogger Stories about this Hotel */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-serif-display text-2xl font-bold text-slate-900">Blogger Stories</h2>
                <p className="text-xs text-slate-500">Travel writers &amp; editors on staying at {hotel.name}</p>
              </div>
              <Link
                href="/blogs"
                className="rounded-full border border-[#0D5C58]/30 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-[#0D5C58] hover:bg-[#0D5C58] hover:text-white transition"
              >
                All stories / Write
              </Link>
            </div>
            {(hotel.blog_posts || []).length === 0 ? (
              <p className="text-xs text-slate-500">No blogger stories yet for this hotel. Visit the Blogs page to write the first one!</p>
            ) : (
              <div className="space-y-4">
                {(hotel.blog_posts || []).map((post) => (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-slate-100 bg-[#FAF9F7] p-4 flex flex-col sm:flex-row gap-4"
                  >
                    {post.cover_image && (
                      <img
                        src={post.cover_image}
                        alt={post.title}
                        className="h-28 w-full sm:w-36 rounded-xl object-cover shrink-0 bg-slate-200"
                      />
                    )}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#0D5C58]">
                          <Link
                            href={`/bloggers/${post.author_name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`}
                            className="hover:underline"
                          >
                            {post.author_name}
                          </Link>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 font-normal">{post.author_role}</span>
                        </div>
                        <h3 className="mt-1 font-serif-display text-lg font-bold text-slate-900">
                          {post.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {post.excerpt}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                        <span>{post.read_time_minutes} min read · ♥ {post.likes_count}</span>
                        <Link href="/blogs" className="font-semibold text-[#0D5C58] hover:underline">
                          Read full story →
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Guest Reviews */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
            <h2 className="font-serif-display text-2xl font-bold text-slate-900">Guest reviews</h2>
            <div className="mt-4 space-y-4">
              {(hotel.reviews || []).map((rev) => (
                <div key={rev.id} className="rounded-2xl bg-[#FAF9F7] p-4 border border-slate-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">{rev.author_name}</span>
                      <span className="ml-2 text-xs text-slate-500">· {rev.travel_type}</span>
                    </div>
                    <span className="text-xs font-bold text-amber-700">★ {rev.rating}.0</span>
                  </div>
                  {rev.title && <div className="mt-1.5 text-sm font-semibold text-slate-800">{rev.title}</div>}
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>

            <form onSubmit={submitReview} className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Leave a review</h3>
              <div className="flex items-center gap-2">
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>{r} Stars</option>
                  ))}
                </select>
                <input
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Headline (optional)"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none"
                />
              </div>
              <textarea
                required
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share what you loved about your stay..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                {submittingReview ? "Posting..." : "Post review"}
              </button>
            </form>
          </section>
        </div>

        {/* Sticky Booking & Payment Checkout Card */}
        <aside className="lg:col-span-5">
          <div className="sticky top-20 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            {confirmedBooking ? (
              <div className="text-center py-4 space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="font-serif-display text-2xl font-bold text-slate-900">Booking Confirmed!</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Reference: <strong className="text-slate-900">{confirmedBooking.reference_code}</strong>
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FAF9F7] border border-slate-200 p-4 text-left text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Room</span>
                    <span className="font-semibold text-slate-900">{confirmedBooking.room_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Dates</span>
                    <span className="font-semibold text-slate-900">
                      {confirmedBooking.check_in} → {confirmedBooking.check_out}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Paid</span>
                    <span className="font-bold text-[#0D5C58]">
                      {formatMoney(confirmedBooking.total_usd, currency, true)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment Ref</span>
                    <span className="font-mono text-[11px]">{confirmedBooking.payment_reference}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-left text-xs text-emerald-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Mail className="h-3.5 w-3.5" /> Confirmation email sent to {confirmedBooking.guest_email}
                  </div>
                  {confirmedBooking.whatsapp_opt_in && confirmedBooking.guest_phone && (
                    <div className="flex items-center gap-1.5 font-semibold">
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp update dispatched to {confirmedBooking.guest_phone}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <a
                    href={`${API_BASE}/bookings/${confirmedBooking.id}/invoice/`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" /> Invoice / PDF
                  </a>
                  <Link
                    href="/account"
                    className="flex-1 inline-flex items-center justify-center rounded-xl bg-[#0D5C58] py-2.5 text-xs font-semibold text-white"
                  >
                    View My Trips
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-2xl font-bold text-slate-900">
                      {formatMoney(nightlyRate, currency)}
                    </span>
                    <span className="text-xs text-slate-500"> {tr("perNight")}</span>
                  </div>
                  <span className="text-xs font-medium text-[#0D5C58]">
                    {selectedRoom?.name || "Standard"}
                  </span>
                </div>

                {/* Dates & Guests */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">{tr("checkIn")}</label>
                    <input
                      type="date"
                      required
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0D5C58]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">{tr("checkOut")}</label>
                    <input
                      type="date"
                      required
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0D5C58]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600">{tr("guests")}</label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n} Guest{n > 1 ? "s" : ""}</option>
                    ))}
                  </select>
                </div>

                {/* Guest Details */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <input
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0D5C58]"
                  />
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="Email for booking confirmation"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0D5C58]"
                  />
                  <input
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="WhatsApp phone (+1 415 555 0199)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0D5C58]"
                  />
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={whatsappOptIn}
                      onChange={(e) => setWhatsappOptIn(e.target.checked)}
                      className="accent-[#0D5C58]"
                    />
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> Send instant WhatsApp updates
                  </label>
                </div>

                {/* Optional Add-ons */}
                {addOnsCatalog.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600">Enhance your stay</div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {addOnsCatalog.map((item) => {
                        const checked = selectedAddOns.includes(item.id);
                        return (
                          <label
                            key={item.id}
                            className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] cursor-pointer ${
                              checked ? "border-[#0D5C58] bg-teal-50/50" : "border-slate-200"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedAddOns((prev) =>
                                    checked ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                                  )
                                }
                                className="accent-[#0D5C58]"
                              />
                              <span className="font-medium text-slate-700">{item.label}</span>
                            </span>
                            <span className="font-semibold text-slate-900">
                              +{formatMoney(item.price_usd, currency)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Loyalty Points Redemption */}
                {user && availablePts >= 100 && (
                  <label className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] cursor-pointer">
                    <span className="flex items-center gap-2 text-amber-900 font-semibold">
                      <input
                        type="checkbox"
                        checked={redeemPoints}
                        onChange={(e) => setRedeemPoints(e.target.checked)}
                        className="accent-amber-600"
                      />
                      <Award className="h-3.5 w-3.5" />
                      Redeem {availablePts.toLocaleString()} pts ({user.loyalty_tier})
                    </span>
                    <span className="font-bold text-emerald-700">
                      Up to −{formatMoney(Math.min(availablePts * 0.1, (subtotal + addOnsTotal) * 0.5), currency)}
                    </span>
                  </label>
                )}

                {/* Promo Code */}
                <div className="flex gap-2">
                  <div className="flex flex-1 items-center rounded-xl border border-slate-200 px-3 py-1.5">
                    <Tag className="h-3.5 w-3.5 text-slate-400 mr-1.5" />
                    <input
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promo (WELCOME10)"
                      className="w-full text-xs outline-none uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyPromo}
                    className="rounded-xl border border-[#0D5C58] px-3 py-1.5 text-xs font-semibold text-[#0D5C58] hover:bg-teal-50 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>

                {/* Payment Method */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "card", label: "Card" },
                      { id: "upi", label: "UPI" },
                      { id: "apple_pay", label: "Apple Pay" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                        paymentMethod === m.id
                          ? "border-[#0D5C58] bg-[#0D5C58]/10 text-[#0D5C58]"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" /> {m.label}
                    </button>
                  ))}
                </div>

                {/* Price Breakdown */}
                <div className="rounded-2xl bg-[#FAF9F7] p-3.5 text-xs space-y-1.5 border border-slate-100">
                  <div className="flex justify-between text-slate-600">
                    <span>{formatMoney(nightlyRate, currency)} × {nights} night{nights > 1 ? "s" : ""}</span>
                    <span>{formatMoney(subtotal, currency, true)}</span>
                  </div>
                  {addOnsTotal > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Add-on experiences</span>
                      <span>+{formatMoney(addOnsTotal, currency, true)}</span>
                    </div>
                  )}
                  {appliedPromo && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Promo ({appliedPromo.code} −{appliedPromo.percent}%)</span>
                      <span>−{formatMoney(promoDiscount, currency, true)}</span>
                    </div>
                  )}
                  {pointsDiscount > 0 && (
                    <div className="flex justify-between text-amber-800 font-medium">
                      <span>Loyalty Points ({pointsToUse} pts)</span>
                      <span>−{formatMoney(pointsDiscount, currency, true)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Taxes &amp; service fees (12%)</span>
                    <span>{formatMoney(taxes, currency, true)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                    <span>Total ({currency})</span>
                    <span>{formatMoney(total, currency, true)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#0D5C58] py-3 text-sm font-semibold text-white shadow-md hover:bg-[#094340] disabled:opacity-60 cursor-pointer transition"
                >
                  {submitting ? "Processing secure payment..." : `${tr("bookNow")} · ${formatMoney(total, currency, true)}`}
                </button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0D5C58]" />
                  Stripe-ready encrypted checkout · Instant confirmation
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
