"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CurrencyCode, LanguageCode, User } from "@/lib/types";
import { t as translate } from "@/lib/i18n";

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "error" | "info";
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  language: LanguageCode;
  currency: CurrencyCode;
  wishlistIds: number[];
  authModalOpen: boolean;
  setLanguage: (lang: LanguageCode) => void;
  setCurrency: (cur: CurrencyCode) => void;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  loginSuccess: (access: string, user: User) => void;
  logout: () => void;
  toggleWishlist: (hotelId: number) => Promise<void>;
  refreshUser: () => Promise<void>;
  showToast: (text: string, tone?: ToastMessage["tone"]) => void;
  tr: (key: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [language, setLangState] = useState<LanguageCode>("en");
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, tone: ToastMessage["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const loadWishlist = useCallback(async () => {
    try {
      const items = await apiFetch<{ hotel: { id: number } }[]>("/wishlist/");
      setWishlistIds(items.map((i) => i.hotel.id));
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("luminastay_token") : null;
    if (!token) {
      setUser(null);
      setWishlistIds([]);
      setAuthLoading(false);
      return;
    }
    try {
      const me = await apiFetch<User>("/auth/me/");
      setUser(me);
      if (me.preferred_language) setLangState(me.preferred_language);
      if (me.preferred_currency) setCurrencyState(me.preferred_currency);
      await loadWishlist();
    } catch {
      localStorage.removeItem("luminastay_token");
      setUser(null);
      setWishlistIds([]);
    } finally {
      setAuthLoading(false);
    }
  }, [loadWishlist]);

  useEffect(() => {
    const savedLang = localStorage.getItem("luminastay_lang") as LanguageCode | null;
    const savedCur = localStorage.getItem("luminastay_cur") as CurrencyCode | null;
    if (savedLang) setLangState(savedLang);
    if (savedCur) setCurrencyState(savedCur);
    refreshUser();
  }, [refreshUser]);

  const setLanguage = (lang: LanguageCode) => {
    setLangState(lang);
    localStorage.setItem("luminastay_lang", lang);
    if (user) {
      apiFetch("/auth/me/", { method: "PATCH", body: JSON.stringify({ preferred_language: lang }) }).catch(() => {});
    }
  };

  const setCurrency = (cur: CurrencyCode) => {
    setCurrencyState(cur);
    localStorage.setItem("luminastay_cur", cur);
    if (user) {
      apiFetch("/auth/me/", { method: "PATCH", body: JSON.stringify({ preferred_currency: cur }) }).catch(() => {});
    }
  };

  const loginSuccess = (access: string, loggedUser: User) => {
    localStorage.setItem("luminastay_token", access);
    setUser(loggedUser);
    setAuthModalOpen(false);
    loadWishlist();
    showToast(`Welcome, ${loggedUser.first_name || loggedUser.email}!`);
  };

  const logout = () => {
    localStorage.removeItem("luminastay_token");
    setUser(null);
    setWishlistIds([]);
    showToast("Signed out successfully.", "info");
  };

  const toggleWishlist = async (hotelId: number) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast("Sign in to save hotels to your wishlist.", "info");
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>("/wishlist/", {
        method: "POST",
        body: JSON.stringify({ hotel_id: hotelId }),
      });
      setWishlistIds((prev) =>
        res.saved ? Array.from(new Set([...prev, hotelId])) : prev.filter((id) => id !== hotelId)
      );
      showToast(res.saved ? "Saved to your wishlist." : "Removed from wishlist.", "info");
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const tr = useCallback((key: string) => translate(language, key), [language]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        language,
        currency,
        wishlistIds,
        authModalOpen,
        setLanguage,
        setCurrency,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        loginSuccess,
        logout,
        toggleWishlist,
        refreshUser,
        showToast,
        tr,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-[1200] flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-xl border backdrop-blur-md transition-all ${
              toast.tone === "error"
                ? "bg-red-600/95 text-white border-red-500"
                : toast.tone === "info"
                ? "bg-slate-900/95 text-white border-slate-700"
                : "bg-[#0D5C58]/95 text-white border-teal-700"
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
