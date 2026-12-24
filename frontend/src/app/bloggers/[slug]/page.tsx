"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Heart,
  MapPin,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { BloggerDetail, HotelBlogPost } from "@/lib/types";

export default function BloggerProfilePage() {
  const params = useParams();
  const slug = String(params.slug);
  const { showToast } = useApp();

  const [blogger, setBlogger] = useState<BloggerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePost, setActivePost] = useState<HotelBlogPost | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<BloggerDetail>(`/bloggers/${slug}/`)
      .then(setBlogger)
      .catch((e) => showToast((e as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [slug, showToast]);

  const handleLike = async (postId: number) => {
    try {
      const res = await apiFetch<{ id: number; likes_count: number }>(`/blogs/${postId}/like/`, {
        method: "POST",
      });
      setBlogger((prev) => {
        if (!prev) return prev;
        const updatedPosts = prev.posts.map((p) =>
          p.id === res.id ? { ...p, likes_count: res.likes_count } : p
        );
        return {
          ...prev,
          posts: updatedPosts,
          total_likes: updatedPosts.reduce((sum, p) => sum + p.likes_count, 0),
        };
      });
      if (activePost?.id === res.id) {
        setActivePost({ ...activePost, likes_count: res.likes_count });
      }
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 space-y-6">
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (!blogger) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif-display text-3xl font-bold text-slate-900">Blogger not found</h1>
        <Link href="/bloggers" className="mt-4 inline-block text-sm font-semibold text-[#0D5C58] hover:underline">
          ← Back to all bloggers
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <Link
        href="/bloggers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0D5C58]"
      >
        <ArrowLeft className="h-4 w-4" /> All bloggers
      </Link>

      {/* Profile Header */}
      <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
        <div className="relative h-44 bg-[#0D5C58]">
          {blogger.cover_image && (
            <img
              src={blogger.cover_image}
              alt={blogger.name}
              className="h-full w-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent" />
        </div>

        <div className="px-6 sm:px-8 pb-8">
          <div className="-mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              {blogger.avatar ? (
                <img
                  src={blogger.avatar}
                  alt={blogger.name}
                  className="h-24 w-24 rounded-2xl object-cover border-4 border-white shadow-lg bg-white"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-[#0D5C58] text-3xl font-bold text-white shadow-lg">
                  {blogger.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="pb-1">
                <h1 className="font-serif-display text-3xl font-bold text-slate-900">{blogger.name}</h1>
                <p className="text-sm font-semibold text-[#0D5C58]">{blogger.role}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="rounded-2xl bg-[#FAF9F7] border border-slate-200 px-4 py-2 text-center">
                <div className="text-lg font-bold text-slate-900 flex items-center justify-center gap-1">
                  <BookOpen className="h-4 w-4 text-[#0D5C58]" /> {blogger.post_count}
                </div>
                <div className="text-[11px] text-slate-500">Stories</div>
              </div>
              <div className="rounded-2xl bg-rose-50 border border-rose-100 px-4 py-2 text-center">
                <div className="text-lg font-bold text-rose-700 flex items-center justify-center gap-1">
                  <Heart className="h-4 w-4" /> {blogger.total_likes}
                </div>
                <div className="text-[11px] text-rose-600">Likes</div>
              </div>
            </div>
          </div>

          <p className="mt-5 max-w-3xl text-sm text-slate-600 leading-relaxed">{blogger.bio}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            {blogger.cities.map((city) => (
              <span
                key={city}
                className="inline-flex items-center gap-1 rounded-full bg-[#0D5C58]/10 px-3 py-1 text-xs font-semibold text-[#0D5C58]"
              >
                <MapPin className="h-3 w-3" /> {city}
              </span>
            ))}
            {blogger.tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Published Stories */}
      <section>
        <h2 className="font-serif-display text-2xl font-bold text-slate-900 mb-4">
          Stories by {blogger.name}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {blogger.posts.map((post) => (
            <article
              key={post.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:shadow-md transition"
            >
              <button
                type="button"
                onClick={() => setActivePost(post)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 cursor-pointer"
              >
                <img
                  src={post.cover_image}
                  alt={post.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0D5C58] shadow-sm">
                  <MapPin className="h-3 w-3" /> {post.hotel_city}
                </span>
              </button>
              <div className="flex flex-1 flex-col p-5">
                <Link
                  href={`/hotels/${post.hotel}`}
                  className="text-[11px] font-semibold text-[#0D5C58] hover:underline"
                >
                  {post.hotel_name}
                </Link>
                <button
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="mt-1 text-left font-serif-display text-lg font-bold text-slate-900 group-hover:text-[#0D5C58] cursor-pointer line-clamp-2"
                >
                  {post.title}
                </button>
                <p className="mt-2 text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {post.excerpt}
                </p>
                <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {post.read_time_minutes} min read
                  </span>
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
      </section>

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
              <div className="space-y-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {activePost.content}
              </div>
              <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                <button
                  onClick={() => handleLike(activePost.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer"
                >
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" /> {activePost.likes_count}
                </button>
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
    </div>
  );
}
