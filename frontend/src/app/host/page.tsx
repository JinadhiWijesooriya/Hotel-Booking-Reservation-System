"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Calendar,
  DollarSign,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { Booking, Hotel, SeasonalPriceRule } from "@/lib/types";

interface HostDashboardResponse {
  stats: {
    properties: number;
    bookings: number;
    revenue_usd: number;
    seasonal_rules: number;
  };
  hotels: Hotel[];
  bookings: Booking[];
  seasonal_rules: SeasonalPriceRule[];
}

export default function HostPortalPage() {
  const { user, authLoading, currency, openAuthModal, showToast } = useApp();
  const [data, setData] = useState<HostDashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const [ruleForm, setRuleForm] = useState({
    hotel: "",
    label: "Summer Peak",
    start_date: "",
    end_date: "",
    multiplier: "1.25",
    weekend_surcharge_pct: "10",
  });

  const canAccess = user?.role === "host" || user?.role === "admin";

  const loadDashboard = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    try {
      const res = await apiFetch<HostDashboardResponse>("/host/dashboard/");
      setData(res);
      if (res.hotels.length > 0 && !ruleForm.hotel) {
        setRuleForm((prev) => ({ ...prev, hotel: String(res.hotels[0].id) }));
      }
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [canAccess, showToast, ruleForm.hotel]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const createRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/host/seasonal-rules/", {
        method: "POST",
        body: JSON.stringify({
          hotel: Number(ruleForm.hotel),
          label: ruleForm.label,
          start_date: ruleForm.start_date,
          end_date: ruleForm.end_date,
          multiplier: Number(ruleForm.multiplier),
          weekend_surcharge_pct: Number(ruleForm.weekend_surcharge_pct),
        }),
      });
      showToast("Seasonal pricing rule created!");
      loadDashboard();
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  const deleteRule = async (id: number) => {
    try {
      await apiFetch(`/host/seasonal-rules/${id}/`, { method: "DELETE" });
      showToast("Seasonal rule deleted.");
      loadDashboard();
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">Loading...</div>;
  }

  if (!canAccess) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-[#0D5C58]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-serif-display text-3xl font-bold text-slate-900">Host / Partner Portal</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with the demo Host account (<code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">host@luminastay.com</code> / <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">host123</code>) or Admin account to manage properties and dynamic seasonal pricing.
        </p>
        <button
          onClick={openAuthModal}
          className="mt-6 rounded-full bg-[#0D5C58] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#094340] cursor-pointer"
        >
          Sign in as Partner
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#0D5C58]">
          Hotel Partner Portal
        </span>
        <h1 className="font-serif-display text-3xl font-bold text-slate-900">
          Properties &amp; Dynamic Pricing
        </h1>
      </div>

      {loading && !data ? (
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "My Properties", value: data.stats.properties, icon: Building2 },
              { label: "Reservations", value: data.stats.bookings, icon: Calendar },
              { label: "Partner Revenue", value: formatMoney(data.stats.revenue_usd, currency), icon: DollarSign },
              { label: "Pricing Rules", value: data.stats.seasonal_rules, icon: Sparkles },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{label}</span>
                  <Icon className="h-4 w-4 text-[#0D5C58]" />
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Add Seasonal Pricing Rule */}
            <form
              onSubmit={createRule}
              className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
            >
              <h2 className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-[#0D5C58]" /> Add Seasonal Price Rule
              </h2>
              <select
                required
                value={ruleForm.hotel}
                onChange={(e) => setRuleForm({ ...ruleForm, hotel: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              >
                {data.hotels.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
              <input
                required
                placeholder="Season label (e.g., Holiday Peak)"
                value={ruleForm.label}
                onChange={(e) => setRuleForm({ ...ruleForm, label: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-500">Start</label>
                  <input
                    type="date"
                    required
                    value={ruleForm.start_date}
                    onChange={(e) => setRuleForm({ ...ruleForm, start_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500">End</label>
                  <input
                    type="date"
                    required
                    value={ruleForm.end_date}
                    onChange={(e) => setRuleForm({ ...ruleForm, end_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-500">Multiplier (x)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="3"
                    required
                    value={ruleForm.multiplier}
                    onChange={(e) => setRuleForm({ ...ruleForm, multiplier: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500">Weekend +% </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    required
                    value={ruleForm.weekend_surcharge_pct}
                    onChange={(e) => setRuleForm({ ...ruleForm, weekend_surcharge_pct: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-xs font-semibold text-white hover:bg-[#094340] cursor-pointer"
              >
                Save Pricing Rule
              </button>
            </form>

            {/* Active Rules & Partner Properties */}
            <div className="lg:col-span-8 space-y-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900 mb-3">Active Seasonal Pricing Rules</h2>
                {data.seasonal_rules.length === 0 ? (
                  <p className="text-xs text-slate-500">No seasonal pricing rules yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.seasonal_rules.map((r) => (
                      <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#FAF9F7] px-4 py-2.5 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">{r.hotel_name} — {r.label}</div>
                          <div className="text-slate-500">
                            {r.start_date} → {r.end_date} · <strong className="text-[#0D5C58]">{r.multiplier}x</strong>
                            {r.weekend_surcharge_pct > 0 ? ` · +${r.weekend_surcharge_pct}% weekends` : ""}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteRule(r.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900 mb-3">Managed Properties</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {data.hotels.map((h) => (
                    <div key={h.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3">
                      <img src={h.images[0]} alt={h.name} className="h-14 w-16 rounded-xl object-cover bg-slate-100 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">{h.name}</div>
                        <div className="text-xs text-slate-500">
                          {h.city} · {formatMoney(h.price_per_night, currency)}/night · {h.available_rooms} rooms
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
