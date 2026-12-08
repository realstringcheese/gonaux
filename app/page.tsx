"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UsernameTag } from "../components/AuthContext";

const EQ_BARS = [
  { h: "38%", color: "bg-rose-400", delay: "0ms" },
  { h: "75%", color: "bg-rose-400", delay: "120ms" },
  { h: "52%", color: "bg-purple-400", delay: "240ms" },
  { h: "92%", color: "bg-purple-400", delay: "80ms" },
  { h: "64%", color: "bg-sky-400", delay: "320ms" },
  { h: "85%", color: "bg-sky-400", delay: "180ms" },
  { h: "45%", color: "bg-cyan-300", delay: "400ms" },
  { h: "100%", color: "bg-lime-300", delay: "60ms" },
  { h: "58%", color: "bg-lime-300", delay: "280ms" },
  { h: "78%", color: "bg-sky-400", delay: "150ms" },
  { h: "42%", color: "bg-purple-400", delay: "350ms" },
  { h: "88%", color: "bg-rose-400", delay: "210ms" },
  { h: "50%", color: "bg-rose-400", delay: "90ms" },
  { h: "70%", color: "bg-sky-400", delay: "260ms" },
  { h: "94%", color: "bg-lime-300", delay: "140ms" },
  { h: "48%", color: "bg-purple-400", delay: "310ms" },
];

interface TickerItem {
  text: string;
  link: string;
}

export default function HomePage() {
  const { user, profile, openAuth } = useAuth();
  const [announcements, setAnnouncements] = useState<TickerItem[]>([]);
  const [latestPoll, setLatestPoll] = useState<{ id: string; title: string } | null>(null);
  const [latestMsg, setLatestMsg] = useState<{ username: string; content: string } | null>(null);

  useEffect(() => {
    supabase
      .from("announcements")
      .select("text, link")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setAnnouncements(data as TickerItem[]);
      });

    supabase
      .from("feed_posts")
      .select("id, title")
      .eq("type", "poll")
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setLatestPoll(data as { id: string; title: string });
      });

    supabase
      .from("messages")
      .select("username, content")
      .eq("channel", "general")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setLatestMsg(data as { username: string; content: string });
      });
  }, []);

  const tickerItems: TickerItem[] = [
    ...announcements,
    ...(announcements.length === 0
      ? [{ text: "WLR v1 & 16*29 Local Files Ready in Music Folders", link: "/vault" }]
      : []),
    latestPoll
      ? { text: `Live Poll: ${latestPoll.title}`, link: `/feed?post=${latestPoll.id}` }
      : { text: "Drop Polls & Creator Music Open", link: "/music" },
    latestMsg
      ? { text: `@${latestMsg.username}: "${latestMsg.content}"`, link: "/chat" }
      : { text: "Community Chat Live Now", link: "/chat" },
  ];

  return (
    <div className="relative space-y-7 py-2">
      {/* Live Admin-Editable Community Ticker */}
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#141418]/90 py-2">
        <div className="animate-ticker whitespace-nowrap font-mono text-[11px] text-zinc-300">
          {[...tickerItems, ...tickerItems].map((item, i) => (
            <Link
              key={i}
              href={item.link || "/feed"}
              className="inline-flex items-center gap-3 mx-5 hover:text-white transition"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              <span>{item.text}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Main Animated Welcome Stage */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121216] px-6 py-12 sm:py-16 text-center">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="animate-drift absolute -top-16 left-1/4 h-64 w-64 rounded-full bg-rose-500/20 blur-[95px]" />
          <div
            className="animate-drift absolute -bottom-16 right-1/4 h-64 w-64 rounded-full bg-sky-400/20 blur-[95px]"
            style={{ animationDelay: "3s" }}
          />
          <div
            className="animate-drift absolute top-1/3 left-1/2 -translate-x-1/2 h-48 w-48 rounded-full bg-lime-300/10 blur-[90px]"
            style={{ animationDelay: "6s" }}
          />
        </div>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-20">
          <svg width="340" height="340" viewBox="0 0 340 340" fill="none" className="animate-spin-slow">
            <circle cx="170" cy="170" r="160" stroke="white" strokeOpacity="0.3" strokeDasharray="6 8" />
            <circle cx="170" cy="170" r="122" stroke="#38bdf8" strokeOpacity="0.4" strokeDasharray="18 10" />
            <circle cx="170" cy="170" r="88" stroke="#fb7185" strokeOpacity="0.45" strokeDasharray="4 6" />
          </svg>
        </div>

        <div className="relative z-10 max-w-lg mx-auto space-y-6">
          <div className="flex items-end justify-center gap-1.5 h-8">
            {EQ_BARS.map((bar, i) => (
              <span
                key={i}
                className={`w-1 rounded-full animate-eq ${bar.color}`}
                style={{ height: bar.h, animationDelay: bar.delay }}
              />
            ))}
          </div>

          {!user ? (
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
                Welcome to gonaux
              </h1>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Local file folders, underground album polls, creator tracks, and live music chat.
              </p>
              <div className="pt-2">
                <button
                  onClick={openAuth}
                  className="rounded-xl bg-white px-7 py-3 text-xs font-bold uppercase tracking-wider text-black hover:scale-[1.03] transition"
                >
                  Sign In / Join
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-center">
                <div className="p-1 rounded-full bg-gradient-to-tr from-rose-500/60 via-sky-400/60 to-lime-300/60">
                  <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="lg" />
                </div>
              </div>
              <div className="flex flex-col items-center gap-2">
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
                  Welcome back,{" "}
                  <UsernameTag
                    username={profile?.username || "member"}
                    isAdmin={profile?.is_admin}
                    nameColor={profile?.name_color}
                    className="font-bold"
                  />
                </h1>
                {profile?.is_admin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/35 px-3 py-1 font-mono text-[10px] text-rose-300 hover:bg-rose-500/30 transition"
                  >
                    ADMIN ACCESS • OPEN MOD PANEL →
                  </Link>
                )}
              </div>
              <p className="text-xs sm:text-sm text-zinc-300">
                {profile?.fav_artist
                  ? `Spinning: ${profile.fav_artist}`
                  : "Jump into the feed, folders, or live room below."}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Clean Visual Portal Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Link
          href="/vault"
          className="group relative overflow-hidden surface-card p-5 hover:-translate-y-0.5 hover:border-rose-400/50 transition"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-rose-500/20 blur-2xl group-hover:bg-rose-500/35 transition" />
          <span className="font-mono text-[10px] uppercase tracking-wider text-rose-400">
            Official + Fan Drives
          </span>
          <h2 className="text-base font-bold text-white mt-1.5">Music Folders</h2>
          <p className="text-xs text-zinc-400 mt-1">WLR v1, 16*29 &amp; Spotify guide</p>
        </Link>

        <Link
          href="/feed"
          className="group relative overflow-hidden surface-card p-5 hover:-translate-y-0.5 hover:border-sky-400/50 transition"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-sky-400/20 blur-2xl group-hover:bg-sky-400/35 transition" />
          <span className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
            Mixed Stream
          </span>
          <h2 className="text-base font-bold text-white mt-1.5">Main Feed</h2>
          <p className="text-xs text-zinc-400 mt-1">Polls, drops &amp; recommendations</p>
        </Link>

        <Link
          href="/chat"
          className="group relative overflow-hidden surface-card p-5 hover:-translate-y-0.5 hover:border-lime-300/50 transition"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-lime-400/15 blur-2xl group-hover:bg-lime-400/30 transition" />
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-lime-300">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-pulse" />
            Live Room
          </span>
          <h2 className="text-base font-bold text-white mt-1.5">Community Chat</h2>
          <p className="text-xs text-zinc-400 mt-1 truncate">
            {latestMsg ? `@${latestMsg.username}: ${latestMsg.content}` : "Hang out & talk music"}
          </p>
        </Link>
      </div>
    </div>
  );
}