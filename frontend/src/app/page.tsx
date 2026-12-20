"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Check,
  Map as MapIcon,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { HotelCard } from "@/components/HotelCard";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { Hotel } from "@/lib/types";

const InteractiveMap = dynamic(() => import("@/components/InteractiveMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[600px] w-full animate-pulse rounded-2xl border border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-400">
      Loading interactive map...
    </div>
  ),
});

const PROPERTY_TYPES = ["All", "Hotel", "Resort", "Boutique", "Villa", "Ryokan", "Palace"];
const AMENITY_OPTIONS = ["Pool", "Spa", "Breakfast", "Airport Shuttle", "Gym", "Restaurant"];
const QUICK_DESTINATIONS = ["Paris", "Tokyo", "Bali", "Santorini", "Jaipur", "Dubai", "Kyoto"];

export default function DiscoverPage() {
  const { currency, showToast, tr } = useApp();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Search, Availability & Filter states
  const [query, setQuery] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [mapBounds, setMapBounds] = useState("");
  const [propertyType, setPropertyType] = useState("All");
  const [maxPrice, setMaxPrice] = useState(600);
  const [minRating, setMinRating] = useState(0);
  const [selectedAmenity, setSelectedAmenity] = useState("");
  const [freeCancelOnly, setFreeCancelOnly] = useState(false);
  const [breakfastOnly, setBreakfastOnly] = useState(false);
  const [sort, setSort] = useState("recommended");
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [hoveredHotelId, setHoveredHotelId] = useState<number | null>(null);

  // Side-by-side comparison state
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const toggleCompare = (hotelId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(hotelId)) return prev.filter((id) => id !== hotelId);
      if (prev.length >= 3) {
        showToast("Compare up to 3 hotels at a time.", "info");
        return prev;
      }
      return [...prev, hotelId];
    });
  };

  const fetchHotels = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (checkIn && checkOut) {
        params.set("check_in", checkIn);
        params.set("check_out", checkOut);
      }
      if (mapBounds) params.set("bounds", mapBounds);
      if (propertyType !== "All") params.set("property_type", propertyType);
      if (maxPrice < 600) params.set("max_price", String(maxPrice));
      if (minRating > 0) params.set("min_rating", String(minRating));
      if (selectedAmenity) params.set("amenity", selectedAmenity);
      if (freeCancelOnly) params.set("free_cancellation", "true");
      if (breakfastOnly) params.set("breakfast_included", "true");
      if (sort) params.set("sort", sort);

      const data = await apiFetch<Hotel[]>(`/hotels/?${params.toString()}`);
      setHotels(data);
    } catch (e) {
      setError(
        `Could not connect to the Django API (${(e as Error).message}). Make sure the backend is running on port 8000.`
      );
    } finally {
      setLoading(false);
    }
  }, [query, checkIn, checkOut, mapBounds, propertyType, maxPrice, minRating, selectedAmenity, freeCancelOnly, breakfastOnly, sort]);

  useEffect(() => {
    const timer = setTimeout(fetchHotels, 180);
    return () => clearTimeout(timer);
  }, [fetchHotels]);

  const resetFilters = () => {
    setQuery("");
    setCheckIn("");
    setCheckOut("");
    setMapBounds("");
    setPropertyType("All");
    setMaxPrice(600);
    setMinRating(0);
    setSelectedAmenity("");
    setFreeCancelOnly(false);
    setBreakfastOnly(false);
    setSort("recommended");
  };

  const comparedHotels = hotels.filter((h) => compareIds.includes(h.id));
  const activeFilterCount =
    (propertyType !== "All" ? 1 : 0) +
    (maxPrice < 600 ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (selectedAmenity ? 1 : 0) +
    (freeCancelOnly ? 1 : 0) +
    (breakfastOnly ? 1 : 0) +
    (mapBounds ? 1 : 0) +
    (checkIn && checkOut ? 1 : 0);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {/* Hero Banner */}
      <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-[#0D5C58] text-white shadow-xl">
        <img
          src="https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1800&q=80"
          alt="Luxury resort"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#093A38]/95 via-[#0D5C58]/80 to-[#093A38]/40" />

        <div className="relative z-10 px-6 py-11 sm:px-12 sm:py-14 max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-3.5 py-1 text-xs font-medium text-teal-50 border border-white/20">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            {tr("heroBadge")}
          </div>

          <h1 className="mt-4 font-serif-display text-4xl sm:text-5xl font-bold leading-tight tracking-tight">
            {tr("heroTitle")}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-teal-50/90 max-w-xl leading-relaxed">
            {tr("heroSubtitle")}
          </p>

          {/* Search Bar with Date-Range Availability */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMapBounds("");
              fetchHotels();
            }}
            className="mt-7 grid grid-cols-1 md:grid-cols-12 items-center gap-2 rounded-2xl bg-white p-2 shadow-2xl"
          >
            <div className="md:col-span-5 flex items-center gap-2 px-3 py-2">
              <Search className="h-4 w-4 text-[#0D5C58] shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr("searchPlaceholder")}
                className="w-full text-sm text-slate-900 placeholder:text-slate-400 outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="md:col-span-2.5 flex items-center border-t md:border-t-0 md:border-l border-slate-200 px-2.5 py-1.5">
              <input
                type="date"
                aria-label="Check-in"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full text-xs text-slate-700 outline-none"
              />
            </div>
            <div className="md:col-span-2.5 flex items-center border-t md:border-t-0 md:border-l border-slate-200 px-2.5 py-1.5">
              <input
                type="date"
                aria-label="Check-out"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full text-xs text-slate-700 outline-none"
              />
            </div>
            <button
              type="submit"
              className="md:col-span-2 rounded-xl bg-[#0D5C58] px-4 py-3 text-xs font-semibold text-white hover:bg-[#094340] transition cursor-pointer"
            >
              {tr("searchBtn")}
            </button>
          </form>

          {/* Quick Destinations */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-teal-100/80">Popular:</span>
            {QUICK_DESTINATIONS.map((city) => (
              <button
                key={city}
                onClick={() => {
                  setQuery(city);
                  setMapBounds("");
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                  query.toLowerCase() === city.toLowerCase()
                    ? "bg-white text-[#0D5C58]"
                    : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                {city}
              </button>
            ))}
            <Link
              href="/planner"
              className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-3.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
            >
              <Sparkles className="h-3.5 w-3.5" /> Ask AI Planner
            </Link>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="mt-7 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {PROPERTY_TYPES.map((type) => (
              <button
                key={type}
                onClick={() => setPropertyType(type)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                  propertyType === type
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                }`}
              >
                {type === "All" ? tr("allTypes") : type}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none cursor-pointer"
            >
              <option value="recommended">{tr("sortRecommended")}</option>
              <option value="price_asc">{tr("sortPriceAsc")}</option>
              <option value="price_desc">{tr("sortPriceDesc")}</option>
              <option value="rating">{tr("sortRating")}</option>
            </select>

            <button
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                showFilters || activeFilterCount > 0
                  ? "border-[#0D5C58] bg-[#0D5C58]/10 text-[#0D5C58]"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {tr("filters")}
              {activeFilterCount > 0 && (
                <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0D5C58] text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setShowMap((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
            >
              <MapIcon className="h-3.5 w-3.5 text-[#0D5C58]" />
              {showMap ? tr("hideMap") : tr("showMap")}
            </button>
          </div>
        </div>

        {/* Expandable Advanced Filters */}
        {showFilters && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Max Price: <span className="text-[#0D5C58]">{formatMoney(maxPrice, currency)}</span>
              </label>
              <input
                type="range"
                min={100}
                max={600}
                step={25}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="mt-2 w-full accent-[#0D5C58]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Minimum Rating</label>
              <div className="mt-2 flex gap-1.5">
                {[0, 4.5, 4.8, 4.9].map((val) => (
                  <button
                    key={val}
                    onClick={() => setMinRating(val)}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      minRating === val
                        ? "bg-[#0D5C58] text-white border-[#0D5C58]"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {val === 0 ? "Any" : <><Star className="h-3 w-3 fill-current" /> {val}+</>}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Amenity</label>
              <select
                value={selectedAmenity}
                onChange={(e) => setSelectedAmenity(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none"
              >
                <option value="">Any amenity</option>
                {AMENITY_OPTIONS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={freeCancelOnly}
                    onChange={(e) => setFreeCancelOnly(e.target.checked)}
                    className="accent-[#0D5C58]"
                  />
                  {tr("freeCancellation")}
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={breakfastOnly}
                    onChange={(e) => setBreakfastOnly(e.target.checked)}
                    className="accent-[#0D5C58]"
                  />
                  {tr("breakfastIncluded")}
                </label>
              </div>
              <button onClick={resetFilters} className="self-start text-xs font-semibold text-[#0D5C58] hover:underline cursor-pointer">
                Reset all filters
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            <strong className="text-slate-900">{hotels.length}</strong> {tr("staysFound")}
            {mapBounds && <span className="ml-2 text-[#0D5C58] font-medium">(filtered by map area)</span>}
          </span>
          {activeFilterCount > 0 && (
            <button onClick={resetFilters} className="font-medium text-[#0D5C58] hover:underline cursor-pointer">
              Clear filters
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <strong>Backend Connection Notice:</strong> {error}
        </div>
      )}

      {/* Results + Interactive Map Split Layout */}
      <section className={`mt-4 grid gap-6 ${showMap ? "lg:grid-cols-12" : "grid-cols-1"}`}>
        <div className={showMap ? "lg:col-span-7" : "col-span-1"}>
          {loading ? (
            <div className={`grid gap-5 ${showMap ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
              ))}
            </div>
          ) : hotels.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="font-serif-display text-xl font-semibold text-slate-800">No stays match your filters</p>
              <p className="mt-1 text-sm text-slate-500">Try clearing a filter or zooming out on the map.</p>
              <button onClick={resetFilters} className="mt-4 rounded-xl bg-[#0D5C58] px-5 py-2 text-xs font-semibold text-white cursor-pointer">
                Show all hotels
              </button>
            </div>
          ) : (
            <div className={`grid gap-5 ${showMap ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
              {hotels.map((hotel) => (
                <HotelCard
                  key={hotel.id}
                  hotel={hotel}
                  highlighted={hoveredHotelId === hotel.id}
                  onHover={setHoveredHotelId}
                  compact={showMap}
                  compared={compareIds.includes(hotel.id)}
                  onToggleCompare={toggleCompare}
                />
              ))}
            </div>
          )}
        </div>

        {showMap && (
          <div className="lg:col-span-5">
            <div className="sticky top-20">
              <InteractiveMap
                hotels={hotels}
                highlightedId={hoveredHotelId}
                onSelectHotel={setHoveredHotelId}
                onBoundsChange={(b) => setMapBounds(b)}
                heightClass="h-[520px] lg:h-[calc(100vh-110px)]"
              />
            </div>
          </div>
        )}
      </section>

      {/* Floating Compare Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[900] flex items-center gap-3 rounded-full bg-slate-900 px-5 py-2.5 text-white shadow-2xl border border-slate-700">
          <Scale className="h-4 w-4 text-amber-300" />
          <span className="text-xs font-semibold">{compareIds.length} selected for comparison</span>
          <button
            onClick={() => setCompareOpen(true)}
            className="rounded-full bg-[#0D5C58] px-3.5 py-1 text-xs font-bold hover:bg-teal-600 cursor-pointer"
          >
            Compare now
          </button>
          <button
            onClick={() => setCompareIds([])}
            className="text-slate-400 hover:text-white cursor-pointer"
            title="Clear compare"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {compareOpen && comparedHotels.length > 0 && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif-display text-2xl font-bold text-slate-900">Side-by-Side Comparison</h2>
              <button onClick={() => setCompareOpen(false)} className="rounded-full p-2 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    <th className="p-3 text-slate-400 uppercase">Feature</th>
                    {comparedHotels.map((h) => (
                      <th key={h.id} className="p-3 min-w-[200px]">
                        <img src={h.images[0]} alt={h.name} className="h-24 w-full rounded-xl object-cover mb-2" />
                        <div className="font-bold text-sm text-slate-900">{h.name}</div>
                        <div className="text-[11px] font-normal text-slate-500">{h.city}, {h.country}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-3 font-semibold text-slate-600">Price / Night</td>
                    {comparedHotels.map((h) => (
                      <td key={h.id} className="p-3 font-bold text-[#0D5C58] text-sm">
                        {formatMoney(h.price_per_night, currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-600">Rating</td>
                    {comparedHotels.map((h) => (
                      <td key={h.id} className="p-3 font-semibold">★ {h.review_score.toFixed(2)} ({h.review_count} reviews)</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-600">Property Type</td>
                    {comparedHotels.map((h) => <td key={h.id} className="p-3">{h.property_type} · {h.star_rating}★</td>)}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-600">Free Cancellation</td>
                    {comparedHotels.map((h) => (
                      <td key={h.id} className="p-3">{h.free_cancellation ? <Check className="h-4 w-4 text-emerald-600" /> : "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-600">Breakfast Included</td>
                    {comparedHotels.map((h) => (
                      <td key={h.id} className="p-3">{h.breakfast_included ? <Check className="h-4 w-4 text-emerald-600" /> : "—"}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-600">Amenities</td>
                    {comparedHotels.map((h) => (
                      <td key={h.id} className="p-3 text-slate-600">{h.amenities.slice(0, 5).join(", ")}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3" />
                    {comparedHotels.map((h) => (
                      <td key={h.id} className="p-3">
                        <Link
                          href={`/hotels/${h.id}`}
                          className="inline-block rounded-xl bg-[#0D5C58] px-4 py-2 text-xs font-semibold text-white"
                        >
                          View &amp; Book
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
