"use client";

import React, { useState } from "react";
import { Lock, Mail, MessageCircle, Phone, User as UserIcon, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { User } from "@/lib/types";

export function AuthModal() {
  const { authModalOpen, closeAuthModal, loginSuccess, language, currency, tr } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!authModalOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload =
        mode === "login"
          ? { email, password }
          : {
              email,
              password,
              first_name: firstName,
              last_name: lastName,
              phone,
              whatsapp_opt_in: whatsappOptIn,
              preferred_language: language,
              preferred_currency: currency,
            };
      const endpoint = mode === "login" ? "/auth/login/" : "/auth/register/";
      const res = await apiFetch<{ access: string; user: User }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      loginSuccess(res.access, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: "guest" | "host" | "admin") => {
    setMode("login");
    setError("");
    if (role === "admin") {
      setEmail("admin@luminastay.com");
      setPassword("admin123");
    } else if (role === "host") {
      setEmail("host@luminastay.com");
      setPassword("host123");
    } else {
      setEmail("guest@luminastay.com");
      setPassword("guest123");
    }
  };

  const socialSignIn = async (provider: "google" | "apple") => {
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ access: string; user: User }>("/auth/social/", {
        method: "POST",
        body: JSON.stringify({ provider }),
      });
      loginSuccess(res.access, res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl border border-slate-100">
        <button
          onClick={closeAuthModal}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-serif-display text-2xl font-bold text-slate-900">
          {mode === "login" ? tr("welcomeBack") : tr("createAccount")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "login"
            ? "Access your bookings, wishlists, and AI itineraries."
            : "Join LuminaStay for instant checkout & WhatsApp trip updates."}
        </p>

        {/* Quick demo hints */}
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => fillDemo("guest")}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-[11px] font-medium text-slate-700 hover:border-[#0D5C58]/50 hover:bg-teal-50/40 cursor-pointer transition"
          >
            Demo Guest
          </button>
          <button
            type="button"
            onClick={() => fillDemo("host")}
            className="rounded-xl border border-teal-200 bg-teal-50/60 px-2 py-2 text-[11px] font-medium text-teal-900 hover:bg-teal-100/70 cursor-pointer transition"
          >
            Demo Host
          </button>
          <button
            type="button"
            onClick={() => fillDemo("admin")}
            className="rounded-xl border border-amber-200 bg-amber-50/60 px-2 py-2 text-[11px] font-medium text-amber-900 hover:bg-amber-100/70 cursor-pointer transition"
          >
            Demo Admin
          </button>
        </div>

        {/* Social OAuth Quick Sign-in */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => socialSignIn("google")}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition"
          >
            Continue with Google
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => socialSignIn("apple")}
            className="rounded-xl border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer transition"
          >
            Continue with Apple
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3.5">
          {mode === "register" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600">First name</label>
                <div className="mt-1 flex items-center rounded-xl border border-slate-200 px-3 py-2">
                  <UserIcon className="h-4 w-4 text-slate-400 mr-2" />
                  <input
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Alex"
                    className="w-full text-sm outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Last name</label>
                <input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Rivera"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-slate-600">Email</label>
            <div className="mt-1 flex items-center rounded-xl border border-slate-200 px-3 py-2 focus-within:border-[#0D5C58]">
              <Mail className="h-4 w-4 text-slate-400 mr-2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600">Password</label>
            <div className="mt-1 flex items-center rounded-xl border border-slate-200 px-3 py-2 focus-within:border-[#0D5C58]">
              <Lock className="h-4 w-4 text-slate-400 mr-2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-sm outline-none"
              />
            </div>
          </div>

          {mode === "register" && (
            <>
              <div>
                <label className="text-xs font-medium text-slate-600">Phone (for WhatsApp updates)</label>
                <div className="mt-1 flex items-center rounded-xl border border-slate-200 px-3 py-2">
                  <Phone className="h-4 w-4 text-slate-400 mr-2" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 415 555 0199"
                    className="w-full text-sm outline-none"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="accent-[#0D5C58]"
                />
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                Receive instant WhatsApp booking confirmations &amp; reminders
              </label>
            </>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#094340] disabled:opacity-60 cursor-pointer transition"
          >
            {loading ? "Please wait..." : mode === "login" ? tr("signIn") : tr("createAccount")}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-500">
          {mode === "login" ? (
            <>
              New to LuminaStay?{" "}
              <button
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className="font-semibold text-[#0D5C58] hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className="font-semibold text-[#0D5C58] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
