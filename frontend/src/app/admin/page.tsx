"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Building2,
  CalendarCheck2,
  DollarSign,
  Download,
  History,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/currency";
import { AdminOverview, AuditLog, Booking, Hotel, NotificationLog } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export default function AdminDashboardPage() {
  const { user, authLoading, currency, openAuthModal, showToast } = useApp();
  const [tab, setTab] = useState<"overview" | "bookings" | "hotels" | "notifications" | "audit">("overview");

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [channelFilter, setChannelFilter] = useState<"all" | "email" | "whatsapp">("all");
  const [loading, setLoading] = useState(false);

  // New hotel form
  const [newHotel, setNewHotel] = useState({
    name: "",
    city: "",
    country: "",
    property_type: "Boutique",
    price_per_night: "320",
    tagline: "",
  });

  // Broadcast notification form
  const [broadcast, setBroadcast] = useState({
    channel: "whatsapp" as "whatsapp" | "email",
    recipient: "+1 415 555 0199",
    subject: "Welcome to LuminaStay",
    message: "✨ Your suite is ready for early check-in! Reply anytime if you need airport transfer.",
  });

  const isAdmin = user?.role === "admin";

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [ov, b, h, n, al] = await Promise.all([
        apiFetch<AdminOverview>("/admin/overview/"),
        apiFetch<Booking[]>("/admin/bookings/"),
        apiFetch<Hotel[]>("/admin/hotels/"),
        apiFetch<NotificationLog[]>("/admin/notifications/"),
        apiFetch<AuditLog[]>("/admin/audit-logs/"),
      ]);
      setOverview(ov);
      setBookings(b);
      setHotels(h);
      setNotifications(n);
      setAuditLogs(al);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateBookingStatus = async (id: number, status: string) => {
    try {
      const updated = await apiFetch<Booking>(`/admin/bookings/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      showToast(`Status updated to ${status.replace("_", " ")} · Notifications sent!`);
      loadAll();
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const sendReminder = async (id: number) => {
    try {
      await apiFetch(`/admin/bookings/${id}/remind/`, { method: "POST" });
      showToast("Check-in reminder sent via Email & WhatsApp!");
      loadAll();
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const createHotel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/hotels/", {
        method: "POST",
        body: JSON.stringify({
          ...newHotel,
          price_per_night: Number(newHotel.price_per_night),
        }),
      });
      setNewHotel({ name: "", city: "", country: "", property_type: "Boutique", price_per_night: "320", tagline: "" });
      showToast("Hotel added to inventory!");
      loadAll();
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  const deleteHotel = async (id: number) => {
    try {
      await apiFetch(`/admin/hotels/${id}/`, { method: "DELETE" });
      setHotels((prev) => prev.filter((h) => h.id !== id));
      showToast("Hotel removed.");
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/notifications/", {
        method: "POST",
        body: JSON.stringify(broadcast),
      });
      showToast(`${broadcast.channel === "whatsapp" ? "WhatsApp" : "Email"} notification dispatched!`);
      loadAll();
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">Loading...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-serif-display text-3xl font-bold text-slate-900">Admin Access Required</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with the demo Admin account (<code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">admin@luminastay.com</code> / <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">admin123</code>) to manage reservations, inventory, Email, and WhatsApp notifications.
        </p>
        <button
          onClick={openAuthModal}
          className="mt-6 rounded-full bg-[#0D5C58] px-7 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#094340] cursor-pointer"
        >
          Sign in as Admin
        </button>
      </div>
    );
  }

  const filteredNotifications =
    channelFilter === "all" ? notifications : notifications.filter((n) => n.channel === channelFilter);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0D5C58]">
            LuminaStay Operations
          </span>
          <h1 className="font-serif-display text-3xl font-bold text-slate-900">Admin Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "bookings", label: `Reservations (${bookings.length})`, icon: CalendarCheck2 },
              { id: "hotels", label: `Hotels (${hotels.length})`, icon: Building2 },
              { id: "notifications", label: `Notifications (${notifications.length})`, icon: Bell },
              { id: "audit", label: `Audit (${auditLogs.length})`, icon: History },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === id
                  ? "bg-[#0D5C58] text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {loading && !overview ? (
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70" />
      ) : tab === "overview" && overview ? (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Total Revenue",
                value: formatMoney(overview.kpis.total_revenue_usd, currency),
                sub: "+18.4% vs last month",
                icon: DollarSign,
              },
              {
                label: "Active Reservations",
                value: overview.kpis.active_reservations,
                sub: `${overview.kpis.total_bookings} total bookings`,
                icon: CalendarCheck2,
              },
              {
                label: "Occupancy Rate",
                value: `${overview.kpis.occupancy_rate}%`,
                sub: `${overview.kpis.total_hotels} active properties`,
                icon: TrendingUp,
              },
              {
                label: "Notifications Sent",
                value: overview.kpis.email_notifications + overview.kpis.whatsapp_notifications,
                sub: `${overview.kpis.email_notifications} Email · ${overview.kpis.whatsapp_notifications} WhatsApp`,
                icon: Bell,
              },
            ].map(({ label, value, sub, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{label}</span>
                  <Icon className="h-4 w-4 text-[#0D5C58]" />
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
                <div className="mt-1 text-[11px] text-emerald-700 font-medium">{sub}</div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-semibold text-slate-900 mb-4">Revenue Trend (USD)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.revenue_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#0D5C58"
                      fill="#0D5C58"
                      fillOpacity={0.14}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-semibold text-slate-900 mb-4">Top Destinations by Revenue</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.top_destinations}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="city" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#C89B3C" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      ) : tab === "bookings" ? (
        <div className="space-y-3">
          <div className="flex justify-end">
            <a
              href={`${API_BASE}/admin/bookings/export/`}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#0D5C58] hover:text-[#0D5C58] shadow-xs transition"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV Report
            </a>
          </div>
          <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Hotel</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-[#0D5C58]">{b.reference_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{b.guest_name}</div>
                    <div className="text-[11px] text-slate-500">{b.guest_email}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">{b.hotel_name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {b.check_in} → {b.check_out}
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900">
                    {formatMoney(b.total_usd, currency, true)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={b.status}
                      onChange={(e) => updateBookingStatus(b.id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold outline-none cursor-pointer"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="checked_in">Checked In</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => sendReminder(b.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <MessageCircle className="h-3 w-3" /> Send Reminder
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      ) : tab === "hotels" ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={createHotel}
            className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <h2 className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-[#0D5C58]" /> Add New Property
            </h2>
            <input
              required
              placeholder="Hotel name"
              value={newHotel.name}
              onChange={(e) => setNewHotel({ ...newHotel, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="City"
                value={newHotel.city}
                onChange={(e) => setNewHotel({ ...newHotel, city: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
              <input
                required
                placeholder="Country"
                value={newHotel.country}
                onChange={(e) => setNewHotel({ ...newHotel, country: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newHotel.property_type}
                onChange={(e) => setNewHotel({ ...newHotel, property_type: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              >
                {["Hotel", "Resort", "Boutique", "Villa", "Ryokan", "Palace"].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="number"
                required
                placeholder="Price USD"
                value={newHotel.price_per_night}
                onChange={(e) => setNewHotel({ ...newHotel, price_per_night: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
            </div>
            <input
              placeholder="Short tagline"
              value={newHotel.tagline}
              onChange={(e) => setNewHotel({ ...newHotel, tagline: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-xs font-semibold text-white hover:bg-[#094340] cursor-pointer"
            >
              Publish Hotel
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {hotels.map((h) => (
              <div
                key={h.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={h.images[0]}
                    alt={h.name}
                    className="h-14 w-20 rounded-xl object-cover shrink-0 bg-slate-100"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{h.name}</div>
                    <div className="text-xs text-slate-500">
                      {h.city}, {h.country} · {h.property_type} · {formatMoney(h.price_per_night, currency)}/night
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => deleteHotel(h.id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  title="Delete hotel"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : tab === "audit" ? (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No audit events logged yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{log.actor_email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#0D5C58]/10 text-[#0D5C58] px-2.5 py-0.5 text-[11px] font-semibold">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {log.entity_type}:{log.entity_id}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-slate-500">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Manual Broadcast Sender */}
          <form
            onSubmit={sendBroadcast}
            className="lg:col-span-4 rounded-3xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <h2 className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Send className="h-4 w-4 text-[#0D5C58]" /> Send Email / WhatsApp Update
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBroadcast({ ...broadcast, channel: "whatsapp", recipient: "+1 415 555 0199" })}
                className={`rounded-xl border py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  broadcast.channel === "whatsapp"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setBroadcast({ ...broadcast, channel: "email", recipient: "guest@luminastay.com" })}
                className={`rounded-xl border py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  broadcast.channel === "email"
                    ? "bg-[#0D5C58]/10 border-[#0D5C58] text-[#0D5C58]"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Mail className="h-3.5 w-3.5" /> Email
              </button>
            </div>
            <input
              required
              placeholder={broadcast.channel === "whatsapp" ? "+1 415 555 0199" : "guest@example.com"}
              value={broadcast.recipient}
              onChange={(e) => setBroadcast({ ...broadcast, recipient: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
            />
            {broadcast.channel === "email" && (
              <input
                placeholder="Email subject"
                value={broadcast.subject}
                onChange={(e) => setBroadcast({ ...broadcast, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
            )}
            <textarea
              required
              rows={4}
              value={broadcast.message}
              onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-xs font-semibold text-white hover:bg-[#094340] cursor-pointer"
            >
              Dispatch {broadcast.channel === "whatsapp" ? "WhatsApp" : "Email"}
            </button>
          </form>

          {/* Delivery Feed */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex gap-2">
              {(["all", "whatsapp", "email"] as const).map((ch) => (
                <button
                  key={ch}
                  onClick={() => setChannelFilter(ch)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    channelFilter === ch
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200 text-slate-600"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-4 ${
                    n.channel === "whatsapp"
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-2">
                    <div className="flex items-center gap-2 font-semibold">
                      {n.channel === "whatsapp" ? (
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Mail className="h-4 w-4 text-[#0D5C58]" />
                      )}
                      <span className="uppercase">{n.channel}</span>
                      <span className="text-slate-400">→</span>
                      <span className="text-slate-800">{n.recipient}</span>
                      {n.booking_ref && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-slate-200">
                          {n.booking_ref}
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {n.status}
                    </span>
                  </div>
                  {n.channel === "email" && n.subject && (
                    <div className="text-xs font-bold text-slate-900 mb-1">{n.subject}</div>
                  )}
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
                    {n.message}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
