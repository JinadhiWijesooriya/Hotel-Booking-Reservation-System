"use client";

import React from "react";
import Link from "next/link";
import { Check, Heart, MapPin, Star } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { formatMoney } from "@/lib/currency";
import { Hotel } from "@/lib/types";

interface HotelCardProps {
  hotel: Hotel;
  highlighted?: boolean;
  onHover?: (hotelId: number | null) => void;
  compact?: boolean;
  compared?: boolean;
  onToggleCompare?: (hotelId: number) => void;
}

export function HotelCard({
  hotel,
  highlighted,
  onHover,
  compact,
  compared,
  onToggleCompare,
}: HotelCardProps) {
  const { currency, wishlistIds, toggleWishlist, tr } = useApp();
  const isSaved = wishlistIds.includes(hotel.id);

  return (
    <article
      onMouseEnter={() => onHover?.(hotel.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
        highlighted
          ? "border-[#0D5C58] ring-2 ring-[#0D5C58]/20 shadow-lg -translate-y-0.5"
          : "border-slate-200/80 shadow-xs hover:shadow-md hover:border-slate-300"
      }`}
    >
      <div className={`relative overflow-hidden bg-slate-100 ${compact ? "aspect-[16/10]" : "aspect-[4/3]"}`}>
        <Link href={`/hotels/${hotel.id}`}>
          <img
            src={hotel.images?.[0] || "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80"}
            alt={hotel.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-full bg-white/95 backdrop-blur px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-sm">
            {hotel.property_type}
          </span>
          {hotel.featured && (
            <span className="rounded-full bg-[#0D5C58]/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
              Featured
            </span>
          )}
        </div>

        <button
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(hotel.id);
          }}
          aria-label="Save hotel"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 backdrop-blur text-slate-700 shadow-sm hover:scale-110 transition cursor-pointer"
        >
          <Heart className={`h-4 w-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
        </button>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/hotels/${hotel.id}`}
              className="block truncate font-semibold text-slate-900 group-hover:text-[#0D5C58] transition"
            >
              {hotel.name}
            </Link>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0D5C58]" />
              {hotel.city}, {hotel.country}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#F2ECE4] px-2 py-1 text-xs font-bold text-slate-900">
            <Star className="h-3.5 w-3.5 fill-[#C89B3C] text-[#C89B3C]" />
            {hotel.review_score.toFixed(2)}
          </div>
        </div>

        {!compact && (
          <p className="mt-2 line-clamp-2 text-xs text-slate-600 leading-relaxed">
            {hotel.tagline || hotel.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {hotel.free_cancellation && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              <Check className="h-3 w-3" /> {tr("freeCancellation")}
            </span>
          )}
          {hotel.breakfast_included && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              {tr("breakfastIncluded")}
            </span>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3 gap-2">
          <div>
            <span className="text-lg font-bold text-slate-900">
              {formatMoney(hotel.price_per_night, currency)}
            </span>
            <span className="text-xs text-slate-500"> {tr("perNight")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {onToggleCompare && (
              <button
                type="button"
                onClick={() => onToggleCompare(hotel.id)}
                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border transition cursor-pointer ${
                  compared
                    ? "border-[#0D5C58] bg-[#0D5C58] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-[#0D5C58]"
                }`}
              >
                {compared ? "✓ Compare" : "+ Compare"}
              </button>
            )}
            <Link
              href={`/hotels/${hotel.id}`}
              className="rounded-xl bg-[#0D5C58]/10 px-3.5 py-1.5 text-xs font-semibold text-[#0D5C58] hover:bg-[#0D5C58] hover:text-white transition"
            >
              {tr("viewDetails")}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
