"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Calendar,
  CalendarPlus,
  Edit3,
  FileText,
  Heart,
  Mail,
  MessageCircle,
  Share2,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { HotelCard } from "@/components/HotelCard";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { Booking, Hotel, SavedItinerary } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export default function AccountPage() {
  const { user, authLoading, currency, openAuthModal, showToast } = useApp();
  const [tab, setTab] = useState<"bookings" | "wishlist" | "itineraries">("bookings");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [wishlist, setWishlist] = useState<Hotel[]>([]);
  const [itineraries, setItineraries] = useState<SavedItinerary[]>([]);
  const [loading, setLoading] = useState(false);

  // Modify booking modal state
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [editGuests, setEditGuests] = useState(2);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [b, w, it] = await Promise.all([
        apiFetch<Booking[]>("/bookings/"),
        apiFetch<{ hotel: Hotel }[]>("/wishlist/"),
        apiFetch<SavedItinerary[]>("/itineraries/"),
      ]);
      setBookings(b);
      setWishlist(w.map((x) => x.hotel));
      setItineraries(it);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cancelBooking = async (bookingId: number) => {
    try {
      const updated = await apiFetch<Booking>(`/bookings/${bookingId}/cancel/`, {
        method: "POST",
      });
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      showToast("Booking cancelled. Email & WhatsApp refund notice sent.");
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const openModify = (b: Booking) => {
    setEditingBooking(b);
    setEditCheckIn(b.check_in);
    setEditCheckOut(b.check_out);
    setEditGuests(b.guests);
  };

  const saveModify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    try {
      const updated = await apiFetch<Booking>(`/bookings/${editingBooking.id}/modify/`, {
        method: "PATCH",
        body: JSON.stringify({
          check_in: editCheckIn,
          check_out: editCheckOut,
          guests: editGuests,
        }),
      });
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setEditingBooking(null);
      showToast("Booking updated! Email & WhatsApp confirmation sent.");
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  const copyShareLink = (token: string) => {
    const url = `${window.location.origin}/planner?share=${token}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast("Itinerary share link copied!");
  };

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-500">Loading account...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0D5C58]/10 text-[#0D5C58]">
          <UserIcon className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-serif-display text-3xl font-bold text-slate-900">Your Travel Account</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to manage bookings, redeem loyalty points, download PDF receipts, and revisit AI itineraries.
        </p>
        <button
          onClick={openAuthModal}
          className="mt-6 rounded-full bg-[#0D5C58] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#094340] cursor-pointer"
        >
          Sign in / Create account
        </button>
      </div>
    );
  }

  const pts = user.loyalty_points || 0;
  const nextGoal = user.loyalty_tier === "Platinum" ? 10000 : user.loyalty_tier === "Gold" ? 5000 : 1500;
  const progressPct = Math.min(100, Math.round((pts / nextGoal) * 100));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Profile & Loyalty Rewards Header */}
      <div className="grid md:grid-cols-12 gap-4">
        <div className="md:col-span-7 rounded-3xl bg-white border border-slate-200 p-6 flex items-center gap-4 shadow-xs">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0D5C58] text-white text-xl font-bold">
            {(user.first_name || user.email).charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="font-serif-display text-2xl font-bold text-slate-900 truncate">
              {user.first_name} {user.last_name}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {user.email} · {user.phone || "No WhatsApp number"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                {user.role}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <MessageCircle className="h-3 w-3" /> WhatsApp {user.whatsapp_opt_in ? "Active" : "Off"}
              </span>
            </div>
          </div>
        </div>

        <div className="md:col-span-5 rounded-3xl bg-gradient-to-br from-[#0D5C58] to-[#083B38] text-white p-6 shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 uppercase tracking-wider">
              <Award className="h-4 w-4" /> LuminaRewards · {user.loyalty_tier || "Silver"}
            </div>
            <span className="text-xl font-bold">{pts.toLocaleString()} pts</span>
          </div>
          <div className="mt-4">
            <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
              <div className="h-full bg-amber-300 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-teal-100">
              <span>Worth {formatMoney(pts * 0.1, currency)} off</span>
              <span>Goal: {nextGoal.toLocaleString()} pts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: "bookings", label: `My Bookings (${bookings.length})`, icon: Calendar },
            { id: "wishlist", label: `Saved Hotels (${wishlist.length})`, icon: Heart },
            { id: "itineraries", label: `AI Itineraries (${itineraries.length})`, icon: Sparkles },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === id
                ? "bg-[#0D5C58] text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div>
        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
        ) : tab === "bookings" ? (
          bookings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-sm text-slate-600">You haven&apos;t booked any stays yet.</p>
              <Link href="/" className="mt-3 inline-block text-sm font-semibold text-[#0D5C58] hover:underline">
                Explore curated hotels →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col md:flex-row gap-5 shadow-xs"
                >
                  {b.hotel_image && (
                    <img src={b.hotel_image} alt={b.hotel_name} className="h-32 w-full md:w-44 rounded-xl object-cover shrink-0" />
                  )}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono font-semibold text-[#0D5C58]">{b.reference_code}</div>
                          <h3 className="font-semibold text-lg text-slate-900">{b.hotel_name}</h3>
                          <p className="text-xs text-slate-500">
                            {b.hotel_city}, {b.hotel_country} · {b.room_name}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                            b.status === "cancelled"
                              ? "bg-red-100 text-red-700"
                              : b.status === "checked_in"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {b.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                        <span><strong>Dates:</strong> {b.check_in} → {b.check_out} ({b.nights} nights)</span>
                        <span><strong>Guests:</strong> {b.guests}</span>
                        <span><strong>Total:</strong> {formatMoney(b.total_usd, currency, true)}</span>
                        {(b.points_earned || 0) > 0 && (
                          <span className="text-amber-800 font-semibold">+{b.points_earned} pts earned</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> Email sent</span>
                        {b.whatsapp_opt_in && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp active
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`${API_BASE}/bookings/${b.id}/invoice/`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-3.5 w-3.5" /> Invoice / PDF
                        </a>
                        {b.status !== "cancelled" && b.status !== "completed" && (
                          <>
                            <button
                              onClick={() => openModify(b)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#0D5C58]/40 px-3 py-1 text-xs font-semibold text-[#0D5C58] hover:bg-teal-50 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Modify
                            </button>
                            <button
                              onClick={() => cancelBooking(b.id)}
                              className="rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "wishlist" ? (
          wishlist.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
              No saved hotels yet. Tap the heart icon on any hotel to bookmark it.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {wishlist.map((h) => <HotelCard key={h.id} hotel={h} />)}
            </div>
          )
        ) : itineraries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm text-slate-600">No saved AI itineraries yet.</p>
            <Link href="/planner" className="mt-3 inline-block text-sm font-semibold text-[#0D5C58] hover:underline">
              Launch AI Trip Planner →
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {itineraries.map((it) => (
              <div key={it.id} className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#0D5C58]">
                    {it.style} · {it.budget_tier} · {it.duration_days} days
                  </div>
                  <h3 className="mt-1 font-serif-display text-lg font-bold text-slate-900">{it.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-600">{it.summary}</p>
                </div>
                <div className="flex gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => copyShareLink(it.share_token)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share Link
                  </button>
                  <a
                    href={`${API_BASE}/itineraries/share/${it.share_token}/ics/`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0D5C58]/10 px-3 py-1.5 text-xs font-semibold text-[#0D5C58] hover:bg-[#0D5C58] hover:text-white transition"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" /> Export .ics
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modify Booking Modal */}
      {editingBooking && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4">
          <form onSubmit={saveModify} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-xl font-bold text-slate-900">Modify Reservation</h3>
              <button type="button" onClick={() => setEditingBooking(null)} className="rounded-full p-1.5 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {editingBooking.reference_code} · {editingBooking.hotel_name}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Check-in</label>
                <input
                  type="date"
                  required
                  value={editCheckIn}
                  onChange={(e) => setEditCheckIn(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Check-out</label>
                <input
                  type="date"
                  required
                  value={editCheckOut}
                  onChange={(e) => setEditCheckOut(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Guests</label>
              <select
                value={editGuests}
                onChange={(e) => setEditGuests(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n} Guest{n > 1 ? "s" : ""}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-sm font-semibold text-white cursor-pointer">
              Save Changes &amp; Notify Guest
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
