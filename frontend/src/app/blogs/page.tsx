"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  Heart,
  MapPin,
  PenSquare,
  Search,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { Hotel, HotelBlogPost } from "@/lib/types";

export default function BlogsPage() {
  const { user, showToast } = useApp();
  const [posts, setPosts] = useState<HotelBlogPost[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedHotelFilter, setSelectedHotelFilter] = useState("");
  const [activePost, setActivePost] = useState<HotelBlogPost | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);

  const [form, setForm] = useState({
    hotel: "",
    title: "",
    author_name: "",
    author_role: "Travel Blogger",
    tags: "",
    excerpt: "",
    content: "",
  });

  useEffect(() => {
    if (user && !form.author_name) {
      setForm((prev) => ({
        ...prev,
        author_name: `${user.first_name} ${user.last_name}`.trim() || user.email.split("@")[0],
      }));
    }
  }, [user, form.author_name]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (selectedHotelFilter) params.set("hotel", selectedHotelFilter);

      const [blogData, hotelData] = await Promise.all([
        apiFetch<HotelBlogPost[]>(`/blogs/?${params.toString()}`),
        apiFetch<Hotel[]>("/hotels/"),
      ]);
      setPosts(blogData);
      setHotels(hotelData);
      if (hotelData.length > 0 && !form.hotel) {
        setForm((prev) => ({ ...prev, hotel: String(hotelData[0].id) }));
      }
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [search, selectedHotelFilter, showToast, form.hotel]);

  useEffect(() => {
    const timer = setTimeout(loadData, 160);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleLike = async (postId: number) => {
    try {
      const res = await apiFetch<{ id: number; likes_count: number }>(`/blogs/${postId}/like/`, {
        method: "POST",
      });
      setPosts((prev) => prev.map((p) => (p.id === res.id ? { ...p, likes_count: res.likes_count } : p)));
      if (activePost?.id === res.id) {
        setActivePost({ ...activePost, likes_count: res.likes_count });
      }
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<HotelBlogPost>("/blogs/", {
        method: "POST",
        body: JSON.stringify({
          hotel: Number(form.hotel),
          title: form.title,
          author_name: form.author_name,
          author_role: form.author_role,
          tags: form.tags,
          excerpt: form.excerpt,
          content: form.content,
        }),
      });
      setPosts((prev) => [created, ...prev]);
      setComposeOpen(false);
      setForm((prev) => ({ ...prev, title: "", tags: "", excerpt: "", content: "" }));
      showToast("Your hotel blog story has been published!");
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0D5C58]/10 px-3 py-1 text-xs font-semibold text-[#0D5C58]">
            <BookOpen className="h-3.5 w-3.5" /> LuminaStay Travel Journal
          </span>
          <h1 className="mt-2 font-serif-display text-3xl sm:text-4xl font-bold text-slate-900">
            Stories &amp; Guides by Hotel Bloggers
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Read firsthand reviews, design notes, and neighborhood diaries written about every hotel in our collection—or publish your own stay story.
          </p>
        </div>
        <button
          onClick={() => setComposeOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#0D5C58] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#094340] cursor-pointer self-start md:self-auto"
        >
          <PenSquare className="h-4 w-4" /> Write a Hotel Story
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by hotel, city, blogger, or topic..."
            className="w-full text-sm outline-none"
          />
        </div>
        <select
          value={selectedHotelFilter}
          onChange={(e) => setSelectedHotelFilter(e.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 outline-none cursor-pointer"
        >
          <option value="">All hotels ({posts.length})</option>
          {hotels.map((h) => (
            <option key={h.id} value={h.id}>{h.name} — {h.city}</option>
          ))}
        </select>
      </div>

      {/* Stories Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="font-serif-display text-xl font-semibold text-slate-800">No stories found</p>
          <p className="mt-1 text-sm text-slate-500">Be the first blogger to write about this stay!</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <article
              key={post.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:shadow-md hover:border-slate-300 transition"
            >
              <button
                type="button"
                onClick={() => setActivePost(post)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 text-left cursor-pointer"
              >
                <img
                  src={post.cover_image || "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80"}
                  alt={post.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur px-2.5 py-1 text-[11px] font-semibold text-[#0D5C58] shadow-sm">
                  <MapPin className="h-3 w-3" /> {post.hotel_city}
                </span>
              </button>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(post.tags || []).slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#FAF9F7] border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="text-left font-serif-display text-lg font-bold text-slate-900 group-hover:text-[#0D5C58] transition cursor-pointer line-clamp-2"
                >
                  {post.title}
                </button>
                <p className="mt-2 text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {post.excerpt}
                </p>

                <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {post.author_avatar ? (
                      <img src={post.author_avatar} alt={post.author_name} className="h-8 w-8 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0D5C58]/10 text-xs font-bold text-[#0D5C58]">
                        {post.author_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/bloggers/${post.author_name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`}
                        className="block text-xs font-semibold text-slate-900 hover:text-[#0D5C58] hover:underline truncate"
                      >
                        {post.author_name}
                      </Link>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Clock className="h-3 w-3" /> {post.read_time_minutes} min read
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleLike(post.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                  >
                    <Heart className="h-3.5 w-3.5" /> {post.likes_count}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Article Reader Modal */}
      {activePost && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <button
              onClick={() => setActivePost(null)}
              className="sticky top-4 float-right mr-4 z-10 rounded-full bg-white/95 p-2 shadow-md hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={activePost.cover_image}
              alt={activePost.title}
              className="h-64 w-full object-cover bg-slate-100"
            />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0D5C58]">
                <Link href={`/hotels/${activePost.hotel}`} className="hover:underline">
                  {activePost.hotel_name} · {activePost.hotel_city}, {activePost.hotel_country}
                </Link>
                <span>·</span>
                <span className="text-slate-500">{activePost.read_time_minutes} min read</span>
              </div>
              <h2 className="font-serif-display text-3xl font-bold text-slate-900">
                {activePost.title}
              </h2>
              <div className="flex items-center justify-between border-y border-slate-100 py-3">
                <div className="flex items-center gap-3">
                  {activePost.author_avatar ? (
                    <img src={activePost.author_avatar} alt={activePost.author_name} className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D5C58] text-white font-bold">
                      {activePost.author_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{activePost.author_name}</div>
                    <div className="text-xs text-slate-500">{activePost.author_role}</div>
                  </div>
                </div>
                <button
                  onClick={() => handleLike(activePost.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer"
                >
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" /> {activePost.likes_count}
                </button>
              </div>
              <div className="space-y-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {activePost.content}
              </div>
              <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                <div className="flex flex-wrap gap-1.5">
                  {(activePost.tags || []).map((t) => (
                    <span key={t} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                      #{t}
                    </span>
                  ))}
                </div>
                <Link
                  href={`/hotels/${activePost.hotel}`}
                  className="rounded-xl bg-[#0D5C58] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#094340]"
                >
                  View &amp; Book {activePost.hotel_name}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compose New Blogger Story Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePublish}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-2xl font-bold text-slate-900">Write a Hotel Blog Story</h2>
              <button type="button" onClick={() => setComposeOpen(false)} className="rounded-full p-2 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Select Hotel</label>
              <select
                required
                value={form.hotel}
                onChange={(e) => setForm({ ...form, hotel: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              >
                {hotels.map((h) => (
                  <option key={h.id} value={h.id}>{h.name} — {h.city}, {h.country}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Article Headline</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., A Weekend of Quiet Luxury at..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Blogger Name</label>
                <input
                  required
                  value={form.author_name}
                  onChange={(e) => setForm({ ...form, author_name: e.target.value })}
                  placeholder="Your name"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Role / Bio</label>
                <input
                  value={form.author_role}
                  onChange={(e) => setForm({ ...form, author_role: e.target.value })}
                  placeholder="Travel Blogger"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Tags (comma separated)</label>
              <input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="Boutique, Design, Culinary"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Full Story</label>
              <textarea
                required
                rows={6}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Share your stay experience, favorite rooms, morning views, and local neighborhood tips..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0D5C58] py-2.5 text-sm font-semibold text-white hover:bg-[#094340] cursor-pointer"
            >
              Publish Story
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
