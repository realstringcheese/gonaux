"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useAuth } from "../components/AuthContext";

interface RecentMsg {
  id: string;
  username: string;
  content: string;
  channel: string;
}

export default function HomePage() {
  const { user, openAuth } = useAuth();
  const [recentMessages, setRecentMessages] = useState<RecentMsg[]>([]);
  const [pollCount, setPollCount] = useState<number>(0);

  useEffect(() => {
    supabase
      .from("messages")
      .select("id, username, content, channel")
      .order("created_at", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setRecentMessages(data as RecentMsg[]);
      });

    supabase
      .from("polls")
      .select("id", { count: "exact", head: true })
      .then(({ count }) => {
        if (count !== null) setPollCount(count);
      });
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 sm:pt-12 space-y-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl glass-card p-7 sm:p-12">
        <div className="h-[2px] w-full prism-line absolute top-0 left-0 right-0" />
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gradient-to-tr from-cyan-500/25 via-pink-500/20 to-lime-400/20 blur-3xl" />

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full prism-line" />
            <span>The official gonaux community hub</span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight leading-[1.03] text-white">
            Music, local files &amp; live culture{" "}
            <span className="prism-text">all in one place.</span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-2xl">
            Grab WLR v1 &amp; 16*29 Spotify local files, vote on underground album drops,
            stream fan beats right on the site, and hang out in real-time rooms.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/feed"
              className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:scale-[1.02]"
            >
              Open Main Feed →
            </Link>
            <Link
              href="/chat"
              className="rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-medium text-white hover:border-cyan-400/60 transition"
            >
              Jump Into Chat
            </Link>
            {!user && (
              <button
                onClick={openAuth}
                className="rounded-full px-5 py-3 text-sm font-medium text-zinc-300 hover:text-white transition"
              >
                Create @username
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Bento Grid Portals */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Vault Portal */}
        <Link
          href="/vault"
          className="group relative overflow-hidden rounded-2xl glass-card p-6 hover:border-cyan-400/40 transition flex flex-col justify-between gap-6"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-cyan-400/10 border border-cyan-400/20 px-3 py-1 text-xs font-medium text-cyan-300">
                Local Files Vault
              </span>
              <span className="text-zinc-500 group-hover:text-white transition">→</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-4">
              WLR v1 &amp; 16*29
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5">
              Download the archives and follow the interactive guide to load them into Spotify.
            </p>
          </div>
          <div className="flex gap-2 text-xs text-zinc-300">
            <span className="rounded-lg bg-white/5 px-2.5 py-1">Playboi Carti</span>
            <span className="rounded-lg bg-white/5 px-2.5 py-1">Lil Uzi Vert</span>
          </div>
        </Link>

        {/* Music & Polls Portal */}
        <Link
          href="/music"
          className="group relative overflow-hidden rounded-2xl glass-card p-6 hover:border-pink-400/40 transition flex flex-col justify-between gap-6"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-pink-400/10 border border-pink-400/20 px-3 py-1 text-xs font-medium text-pink-300">
                Music &amp; Ratings
              </span>
              <span className="text-zinc-500 group-hover:text-white transition">→</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-4">
              Rate Albums 1–10
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5">
              Listen to embedded projects, vote 1–10 with the community, and stream #self-promo uploads.
            </p>
          </div>
          <div className="text-xs text-zinc-400">
            {pollCount > 0 ? `${pollCount} active community poll(s)` : "Ready for your first live poll"}
          </div>
        </Link>

        {/* Live Chat Preview */}
        <Link
          href="/chat"
          className="group relative overflow-hidden rounded-2xl glass-card p-6 hover:border-lime-400/40 transition flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 border border-emerald-400/20 px-3 py-1 text-xs font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Chat
              </span>
              <span className="text-zinc-500 group-hover:text-white transition">→</span>
            </div>
            <div className="mt-4 space-y-2">
              {recentMessages.length === 0 ? (
                <p className="text-sm text-zinc-400">
                  Rooms are live (#general, #leaks-talk, #self-promo). Jump in and start the chat.
                </p>
              ) : (
                recentMessages.map((m) => (
                  <div key={m.id} className="rounded-lg bg-white/[0.04] px-3 py-2 text-xs">
                    <span className="font-semibold text-cyan-300">@{m.username}</span>{" "}
                    <span className="text-zinc-500">in #{m.channel}:</span>{" "}
                    <span className="text-zinc-300 line-clamp-1">{m.content}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </Link>
      </section>
    </div>
  );
}