"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Heart,
  MapPin,
  PenSquare,
  Search,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { BloggerSummary } from "@/lib/types";

export default function BloggersPage() {
  const { showToast } = useApp();
  const [bloggers, setBloggers] = useState<BloggerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadBloggers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : "";
      const data = await apiFetch<BloggerSummary[]>(`/bloggers/${qs}`);
      setBloggers(data);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const timer = setTimeout(loadBloggers, 150);
    return () => clearTimeout(timer);
  }, [loadBloggers]);

  const totalStories = bloggers.reduce((sum, b) => sum + b.post_count, 0);
  const totalLikes = bloggers.reduce((sum, b) => sum + b.total_likes, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="rounded-[2rem] bg-gradient-to-br from-[#0D5C58] to-[#083A37] p-8 sm:p-10 text-white shadow-xl flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-semibold text-teal-50 border border-white/20">
            <Users className="h-3.5 w-3.5 text-amber-300" /> LuminaStay Editorial Contributors
          </span>
          <h1 className="mt-3 font-serif-display text-3xl sm:text-4xl font-bold leading-tight">
            Meet Our Travel Bloggers
          </h1>
          <p className="mt-2 text-sm text-teal-50/90 leading-relaxed">
            Design editors, architecture critics, culinary journalists, and slow-travel writers sharing firsthand stories from every hotel in our collection.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-4 py-2.5 text-center">
            <div className="text-xl font-bold">{bloggers.length}</div>
            <div className="text-[11px] text-teal-100">Bloggers</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-4 py-2.5 text-center">
            <div className="text-xl font-bold">{totalStories}</div>
            <div className="text-[11px] text-teal-100">Stories</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-4 py-2.5 text-center">
            <div className="text-xl font-bold">{totalLikes}</div>
            <div className="text-[11px] text-teal-100">Likes</div>
          </div>
        </div>
      </div>

      {/* Search & CTA */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bloggers by name, specialty, or city..."
            className="w-full text-sm outline-none"
          />
        </div>
        <Link
          href="/blogs"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0D5C58] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#094340] transition"
        >
          <PenSquare className="h-4 w-4" /> Write a Story
        </Link>
      </div>

      {/* Bloggers Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />
          ))}
        </div>
      ) : bloggers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="font-serif-display text-xl font-semibold text-slate-800">No bloggers match your search</p>
          <p className="mt-1 text-sm text-slate-500">Try a different name or city.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {bloggers.map((b) => (
            <Link
              key={b.slug}
              href={`/bloggers/${b.slug}`}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs hover:shadow-lg hover:border-[#0D5C58]/40 transition"
            >
              {/* Cover Banner */}
              <div className="relative h-32 bg-slate-100 overflow-hidden">
                {b.cover_image && (
                  <img
                    src={b.cover_image}
                    alt={b.name}
                    className="h-full w-full object-cover opacity-85 group-hover:scale-105 transition duration-500"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 to-transparent" />
              </div>

              {/* Avatar & Content */}
              <div className="px-6 pb-6 flex-1 flex flex-col">
                <div className="-mt-10 mb-3 flex items-end justify-between">
                  {b.avatar ? (
                    <img
                      src={b.avatar}
                      alt={b.name}
                      className="h-20 w-20 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-[#0D5C58] text-2xl font-bold text-white shadow-md">
                      {b.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 mb-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
                      <BookOpen className="h-3 w-3 text-[#0D5C58]" /> {b.post_count}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">
                      <Heart className="h-3 w-3" /> {b.total_likes}
                    </span>
                  </div>
                </div>

                <h2 className="font-serif-display text-xl font-bold text-slate-900 group-hover:text-[#0D5C58] transition">
                  {b.name}
                </h2>
                <p className="text-xs font-semibold text-[#0D5C58] mt-0.5">{b.role}</p>
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {b.bio}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {b.cities.slice(0, 4).map((city) => (
                    <span
                      key={city}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FAF9F7] border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600"
                    >
                      <MapPin className="h-2.5 w-2.5 text-[#0D5C58]" /> {city}
                    </span>
                  ))}
                </div>

                <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0D5C58]">
                  <span>View profile &amp; stories</span>
                  <span className="group-hover:translate-x-1 transition">→</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
