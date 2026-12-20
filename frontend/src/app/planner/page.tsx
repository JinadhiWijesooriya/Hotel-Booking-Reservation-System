"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Bookmark,
  Calendar,
  CalendarPlus,
  MapPin,
  Moon,
  Send,
  Share2,
  Sparkles,
  Star,
  Sun,
  Sunset,
  Wallet,
} from "lucide-react";
import type { RouteStop } from "@/components/InteractiveMap";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { SavedItinerary, TripPlanResponse } from "@/lib/types";

const InteractiveMap = dynamic(() => import("@/components/InteractiveMap"), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full animate-pulse rounded-2xl border border-slate-200 bg-slate-100 flex items-center justify-center text-xs text-slate-400">
      Loading itinerary route map...
    </div>
  ),
});

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

interface ChatMessage {
  role: "assistant" | "user";
  text: string;
}

const STARTER_PROMPTS = [
  "Plan a romantic 5-day luxury honeymoon in Santorini",
  "4-day culinary & culture trip to Tokyo for 2 guests",
  "Wellness retreat in Bali for 5 days with spa villas",
  "Budget-friendly 3-day heritage tour in Jaipur",
  "Classic 4-day boutique escape in Paris",
];

export default function PlannerPage() {
  const { user, currency, openAuthModal, showToast, tr } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Hi! I'm your LuminaStay AI concierge. Describe your dream trip—destination, number of days, travel style, or budget—and I'll generate a day-by-day itinerary with an interactive route map and live hotels you can book right away.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<TripPlanResponse | null>(null);
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Load shared itinerary if ?share=<token> is present
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const share = params.get("share");
    if (!share) return;
    apiFetch<SavedItinerary>(`/itineraries/share/${share}/`)
      .then((it) => {
        setSavedToken(it.share_token);
        setPlan({
          reply: it.summary,
          title: it.title,
          destination: it.destination,
          duration_days: it.duration_days,
          travelers: it.travelers,
          style: it.style,
          budget_tier: it.budget_tier,
          best_time: "Spring & Autumn shoulder seasons",
          currency_tip: "International cards accepted at most hotels and restaurants.",
          estimated_budget_usd: {
            hotel: it.duration_days * 320,
            dining: it.duration_days * it.travelers * 110,
            activities: it.duration_days * it.travelers * 95,
            total: it.duration_days * 320 + it.duration_days * it.travelers * 205,
          },
          days: it.days,
          recommended_hotels: [],
          quick_followups: STARTER_PROMPTS.slice(0, 3),
        });
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: `Loaded shared itinerary: ${it.title}` },
        ]);
      })
      .catch(() => {
        showToast("Shared itinerary link not found.", "error");
      });
  }, [showToast]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setSavedToken(null);
    setLoading(true);
    try {
      const res = await apiFetch<TripPlanResponse>("/ai/plan/", {
        method: "POST",
        body: JSON.stringify({ prompt: trimmed }),
      });
      setPlan(res);
      setMessages((prev) => [...prev, { role: "assistant", text: res.reply.replaceAll("**", "") }]);
    } catch (e) {
      showToast((e as Error).message, "error");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Sorry, I couldn't reach the planner API. Please ensure the Django server is running." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const savePlan = async (): Promise<SavedItinerary | null> => {
    if (!plan) return null;
    if (!user) {
      openAuthModal();
      showToast("Sign in to save, share, or export your AI itinerary.", "info");
      return null;
    }
    setSaving(true);
    try {
      const saved = await apiFetch<SavedItinerary>("/itineraries/", {
        method: "POST",
        body: JSON.stringify({
          title: plan.title,
          destination: plan.destination,
          duration_days: plan.duration_days,
          travelers: plan.travelers,
          style: plan.style,
          budget_tier: plan.budget_tier,
          summary: plan.reply.replaceAll("**", ""),
          days: plan.days,
          recommended_hotel_ids: plan.recommended_hotels.map((h) => h.id),
        }),
      });
      setSavedToken(saved.share_token);
      showToast("Itinerary saved to My Trips!");
      return saved;
    } catch (e) {
      showToast((e as Error).message, "error");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    let token = savedToken;
    if (!token) {
      const saved = await savePlan();
      token = saved?.share_token || null;
    }
    if (!token) return;
    const url = `${window.location.origin}/planner?share=${token}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast("Shareable itinerary link copied to clipboard!");
  };

  const routeStops = useMemo<RouteStop[]>(() => {
    if (!plan) return [];
    const stops: RouteStop[] = [];
    plan.days.forEach((d) => {
      (["morning", "afternoon", "evening"] as const).forEach((slot) => {
        const item = d[slot];
        if (typeof item.lat === "number" && typeof item.lng === "number") {
          stops.push({
            day: d.day,
            label: item.title,
            detail: item.detail,
            lat: item.lat,
            lng: item.lng,
          });
        }
      });
    });
    return stops;
  }, [plan]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
            <Sparkles className="h-3.5 w-3.5" /> Powered by LuminaStay AI
          </span>
          <h1 className="mt-2 font-serif-display text-3xl sm:text-4xl font-bold text-slate-900">
            {tr("aiTitle")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">{tr("aiSubtitle")}</p>
        </div>
        {plan && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={savePlan}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0D5C58] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#094340] cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" />
              {saving ? "Saving..." : savedToken ? "Saved" : tr("saveItinerary")}
            </button>
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" /> Share Link
            </button>
            {savedToken && (
              <a
                href={`${API_BASE}/itineraries/share/${savedToken}/ics/`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0D5C58]/30 bg-teal-50 px-4 py-2 text-xs font-semibold text-[#0D5C58] hover:bg-[#0D5C58] hover:text-white transition"
              >
                <CalendarPlus className="h-3.5 w-3.5" /> Export .ics
              </a>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Conversational Assistant Panel */}
        <section className="lg:col-span-5 flex flex-col rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden h-[660px]">
          <div className="border-b border-slate-100 bg-[#0D5C58] px-5 py-4 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <span className="font-semibold text-sm">LuminaStay Concierge AI</span>
            </div>
            <p className="text-[11px] text-teal-100 mt-0.5">Real-time hotel matching, route map &amp; exports</p>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F7]">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#0D5C58] text-white rounded-br-sm"
                      : "bg-white text-slate-800 border border-slate-200 shadow-xs rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-2.5 text-xs text-slate-500 animate-pulse">
                  Crafting your personalized itinerary &amp; route map...
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 px-4 py-2.5 bg-white flex gap-1.5 overflow-x-auto">
            {(plan?.quick_followups || STARTER_PROMPTS).slice(0, 3).map((p) => (
              <button
                key={p}
                onClick={() => sendPrompt(p)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-[#0D5C58] hover:text-[#0D5C58] cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="border-t border-slate-200 p-3 bg-white flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g., 4-day romantic trip to Paris..."
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D5C58]"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#0D5C58] px-4 py-2.5 text-white hover:bg-[#094340] disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Generated Itinerary + Interactive Route Map */}
        <section className="lg:col-span-7 space-y-6">
          {!plan ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10">
              <h2 className="font-serif-display text-2xl font-bold text-slate-900">
                Try one of these instant trip ideas
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Click any prompt to see a complete itinerary, interactive route map, budget estimate, and matched hotels.
              </p>
              <div className="mt-5 grid sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendPrompt(prompt)}
                    className="text-left rounded-2xl border border-slate-200 bg-[#FAF9F7] p-4 hover:border-[#0D5C58] hover:bg-teal-50/40 transition cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 text-[#0D5C58] mb-2" />
                    <div className="text-sm font-semibold text-slate-800">{prompt}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Trip Summary Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#0D5C58]">
                      {plan.style} · {plan.budget_tier} Tier
                    </div>
                    <h2 className="mt-1 font-serif-display text-2xl font-bold text-slate-900">
                      {plan.title}
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
                      <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#0D5C58]" /> {plan.destination}</span>
                      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-[#0D5C58]" /> {plan.duration_days} days</span>
                      <span>{plan.travelers} traveler(s)</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#F2ECE4] px-4 py-3 text-right">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <Wallet className="h-3.5 w-3.5" /> Est. Trip Total
                    </div>
                    <div className="text-xl font-bold text-slate-900">
                      {formatMoney(plan.estimated_budget_usd.total, currency)}
                    </div>
                  </div>
                </div>
                <div className="mt-4 grid sm:grid-cols-2 gap-3 text-xs bg-[#FAF9F7] rounded-2xl p-3.5 border border-slate-100">
                  <div><strong>Best time:</strong> {plan.best_time}</div>
                  <div><strong>Local tip:</strong> {plan.currency_tip}</div>
                </div>
              </div>

              {/* Interactive Route Map */}
              {routeStops.length > 0 && (
                <div>
                  <h3 className="font-serif-display text-xl font-bold text-slate-900 mb-3">
                    Interactive itinerary route map
                  </h3>
                  <InteractiveMap routeStops={routeStops} heightClass="h-80" />
                </div>
              )}

              {/* Matched Hotels */}
              {plan.recommended_hotels.length > 0 && (
                <div>
                  <h3 className="font-serif-display text-xl font-bold text-slate-900 mb-3">
                    Matched hotels — One-click book
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-4">
                    {plan.recommended_hotels.map((h) => (
                      <Link
                        key={h.id}
                        href={`/hotels/${h.id}`}
                        className="group overflow-hidden rounded-2xl border border-slate-200 bg-white hover:border-[#0D5C58] hover:shadow-md transition"
                      >
                        <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                          <img
                            src={h.image}
                            alt={h.name}
                            className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        </div>
                        <div className="p-3">
                          <div className="font-semibold text-xs text-slate-900 truncate">{h.name}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{h.city}, {h.country}</div>
                          <div className="mt-2 flex items-center justify-between text-xs">
                            <span className="font-bold text-[#0D5C58]">{formatMoney(h.price_per_night, currency)}</span>
                            <span className="flex items-center gap-0.5 text-amber-700 font-semibold">
                              <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {h.review_score}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Day-by-Day Plan */}
              <div className="space-y-4">
                <h3 className="font-serif-display text-xl font-bold text-slate-900">
                  Day-by-day itinerary
                </h3>
                {plan.days.map((day) => (
                  <div key={day.day} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                    <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D5C58] text-[11px] font-bold text-white">
                        {day.day}
                      </span>
                      {day.title}
                    </h4>
                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl bg-amber-50/60 border border-amber-100 p-3">
                        <div className="flex items-center gap-1 font-semibold text-amber-900 mb-1">
                          <Sun className="h-3.5 w-3.5" /> Morning · {day.morning.tag}
                        </div>
                        <div className="font-semibold text-slate-800">{day.morning.title}</div>
                        <p className="text-slate-600 mt-1">{day.morning.detail}</p>
                      </div>
                      <div className="rounded-xl bg-teal-50/60 border border-teal-100 p-3">
                        <div className="flex items-center gap-1 font-semibold text-[#0D5C58] mb-1">
                          <Sunset className="h-3.5 w-3.5" /> Afternoon · {day.afternoon.tag}
                        </div>
                        <div className="font-semibold text-slate-800">{day.afternoon.title}</div>
                        <p className="text-slate-600 mt-1">{day.afternoon.detail}</p>
                      </div>
                      <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-3">
                        <div className="flex items-center gap-1 font-semibold text-slate-800 mb-1">
                          <Moon className="h-3.5 w-3.5" /> Evening · {day.evening.tag}
                        </div>
                        <div className="font-semibold text-slate-800">{day.evening.title}</div>
                        <p className="text-slate-600 mt-1">{day.evening.detail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
