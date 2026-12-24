"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Building2,
  Compass,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { CURRENCIES } from "@/lib/currency";
import { LANGUAGES } from "@/lib/i18n";
import { CurrencyCode, LanguageCode } from "@/lib/types";

export function Navbar() {
  const pathname = usePathname();
  const { user, language, currency, setLanguage, setCurrency, openAuthModal, logout, tr } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: tr("discover"), icon: Compass },
    { href: "/blogs", label: "Blogs", icon: BookOpen },
    { href: "/bloggers", label: "Bloggers", icon: Users },
    { href: "/planner", label: tr("aiPlanner"), icon: Sparkles },
    { href: "/account", label: tr("myTrips"), icon: UserIcon },
    { href: "/host", label: "Host Portal", icon: Building2 },
    { href: "/admin", label: tr("admin"), icon: LayoutDashboard },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-[#FAF9F7]/90 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D5C58] text-white shadow-sm transition-transform group-hover:scale-105">
            <Compass className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="font-serif-display text-xl font-bold tracking-tight text-slate-900">
              Lumina<span className="text-[#0D5C58]">Stay</span>
            </span>
          </div>
        </Link>

        {/* Center Nav */}
        <nav className="hidden md:flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 p-1 shadow-xs">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-[#0D5C58] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Language, Currency, Auth */}
        <div className="hidden md:flex items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
            <Globe className="h-3.5 w-3.5 text-[#0D5C58]" />
            <select
              aria-label="Select Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="bg-transparent outline-none cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.flag} {l.code.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
            <select
              aria-label="Select Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="bg-transparent outline-none cursor-pointer"
            >
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCIES[code].symbol} {code}
                </option>
              ))}
            </select>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/account"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white pl-1.5 pr-3 py-1 text-xs font-semibold text-slate-800 hover:border-[#0D5C58]/40 transition"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D5C58]/10 text-[#0D5C58] font-bold">
                  {(user.first_name || user.email).charAt(0).toUpperCase()}
                </span>
                <span>{user.first_name || user.email.split("@")[0]}</span>
              </Link>
              <button
                onClick={logout}
                title={tr("signOut")}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={openAuthModal}
              className="rounded-full bg-[#0D5C58] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#094340] transition cursor-pointer"
            >
              {tr("signIn")}
            </button>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-200/70"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <div className="flex flex-col gap-1">
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Icon className="h-4 w-4 text-[#0D5C58]" />
                {label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.flag} {l.label}
                </option>
              ))}
            </select>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold"
            >
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCIES[code].symbol} {code}
                </option>
              ))}
            </select>
          </div>
          {user ? (
            <button
              onClick={() => {
                logout();
                setMobileOpen(false);
              }}
              className="w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700"
            >
              {tr("signOut")} ({user.email})
            </button>
          ) : (
            <button
              onClick={() => {
                setMobileOpen(false);
                openAuthModal();
              }}
              className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-sm font-semibold text-white"
            >
              {tr("signIn")}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
