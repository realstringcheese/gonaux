"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UserProfile } from "./AuthContext";
import { usePlayer } from "./MusicPlayer";

interface PulsePoll {
  id: string;
  title: string;
  artist: string;
}

interface PulseTrack {
  id: string;
  title: string;
  username: string;
  audio_url: string;
  tag: string | null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, profile, openAuth, openMember } = useAuth();
  const { playTrack } = usePlayer();
  const [mobileMenu, setMobileMenu] = useState(false);

  const [trendingPolls, setTrendingPolls] = useState<PulsePoll[]>([]);
  const [topTracks, setTopTracks] = useState<PulseTrack[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);

  useEffect(() => {
    supabase
      .from("polls")
      .select("id, title, artist")
      .order("created_at", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setTrendingPolls(data as PulsePoll[]);
      });

    supabase
      .from("feed_posts")
      .select("id, title, username, audio_url, tag")
      .eq("type", "music")
      .not("audio_url", "is", null)
      .order("created_at", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setTopTracks(data as PulseTrack[]);
      });

    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data) setMembers(data as UserProfile[]);
      });
  }, []);

  const spaces = [
    { href: "/", label: "Home Feed", icon: "✦" },
    { href: "/feed", label: "All Feed", icon: "▤" },
    { href: "/music", label: "Music & Polls", icon: "♫" },
    { href: "/vault", label: "Local Files Vault", icon: "◈" },
    { href: "/chat", label: "Live Chat", icon: "⌘" },
    { href: "/settings", label: "Settings", icon: "⚙" },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#17171c] border-r border-white/[0.07]">
      <div className="p-3.5 space-y-5 overflow-y-auto">
        <div className="flex items-center justify-between px-2 pt-1">
          <span className="text-sm font-bold tracking-tight text-white">gonaux</span>
          <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
            STUDIO
          </span>
        </div>

        <div className="space-y-1">
          <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
            Community Feed
          </p>
          {[
            { href: "/feed", label: "# general-feed" },
            { href: "/feed?filter=poll", label: "# album-discussions" },
            { href: "/feed?filter=discussion", label: "# music-recs" },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileMenu(false)}
              className={`block rounded-lg px-2.5 py-1.5 text-xs transition ${
                pathname === item.href
                  ? "bg-white/10 text-white font-medium"
                  : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
            Creator Corner
          </p>
          {[
            { href: "/feed?filter=music", label: "# self-promo" },
            { href: "/music", label: "# fresh-drops" },
            { href: "/feed?filter=question", label: "# feedback-booth" },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileMenu(false)}
              className="block rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200 transition"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
            Live &amp; Archive
          </p>
          <Link
            href="/chat"
            onClick={() => setMobileMenu(false)}
            className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
              pathname === "/chat"
                ? "bg-white/10 text-white font-medium"
                : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
            }`}
          >
            <span># live-chat</span>
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          </Link>
          <Link
            href="/vault"
            onClick={() => setMobileMenu(false)}
            className={`block rounded-lg px-2.5 py-1.5 text-xs transition ${
              pathname === "/vault"
                ? "bg-white/10 text-white font-medium"
                : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
            }`}
          >
            # local-files-vault
          </Link>
        </div>
      </div>

      {/* Discord-Style Bottom User Strip */}
      <div className="border-t border-white/[0.07] bg-[#111114]/90 p-2.5">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/settings"
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-90"
            >
              <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  @{profile?.username || "member"}
                </p>
                <p className="font-mono text-[10px] text-emerald-400">Online</p>
              </div>
            </Link>
            <Link
              href="/settings"
              onClick={() => setMobileMenu(false)}
              title="Settings"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition text-sm"
            >
              ⚙
            </Link>
          </div>
        ) : (
          <button
            onClick={openAuth}
            className="w-full rounded-xl bg-amber-500 py-2 text-xs font-bold text-black hover:bg-amber-400 transition"
          >
            Sign In / Join
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#1d1d23]">
      {/* Left 68px Community Rail */}
      <aside className="hidden md:flex w-[68px] shrink-0 flex-col items-center justify-between bg-[#111114] border-r border-white/[0.07] py-3 pb-[84px]">
        <div className="flex flex-col items-center gap-2.5">
          {spaces.map((s) => {
            const active = pathname === s.href;
            return (
              <Link
                key={s.href}
                href={s.href}
                title={s.label}
                className={`flex h-[44px] w-[44px] items-center justify-center text-base transition-all duration-200 ${
                  active
                    ? "rounded-full bg-amber-500 text-black font-bold shadow-lg shadow-amber-500/20"
                    : "rounded-[14px] bg-[#24242c] text-zinc-300 hover:rounded-full hover:bg-amber-500/20 hover:text-amber-300"
                }`}
              >
                {s.icon}
              </Link>
            );
          })}
          <div className="my-1 h-[1px] w-7 bg-white/10" />
          <Link
            href="/feed?compose=1"
            title="Create Post"
            className="flex h-[44px] w-[44px] items-center justify-center rounded-[14px] bg-amber-500 text-xl font-bold text-black hover:rounded-full hover:bg-amber-400 transition-all duration-200"
          >
            +
          </Link>
        </div>
      </aside>

      {/* Left 230px Channel Sidebar */}
      <aside className="hidden md:block w-[230px] shrink-0 pb-[72px]">{SidebarContent}</aside>

      {/* Center Scrollable Feed Canvas */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#1d1d23]">
        {/* Mobile Header */}
        <div className="flex md:hidden items-center justify-between border-b border-white/[0.07] bg-[#17171c] px-4 py-3">
          <button
            onClick={() => setMobileMenu(true)}
            className="rounded-lg border border-white/10 bg-[#24242c] px-3 py-1.5 text-xs font-medium text-white"
          >
            ☰ Rooms
          </button>
          <Link href="/" className="text-sm font-bold text-white">
            gonaux
          </Link>
          {user ? (
            <Link href="/settings">
              <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="sm" />
            </Link>
          ) : (
            <button onClick={openAuth} className="text-xs font-semibold text-amber-400">
              Sign In
            </button>
          )}
        </div>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 pb-28">
          <div className="mx-auto max-w-[720px]">{children}</div>
        </main>
      </div>

      {/* Right 260px Community Pulse Sidebar */}
      <aside className="hidden xl:flex w-[260px] shrink-0 flex-col gap-5 bg-[#17171c] border-l border-white/[0.07] p-4 pb-24 overflow-y-auto">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2.5">
            Trending Polls
          </p>
          {trendingPolls.length === 0 ? (
            <p className="text-xs text-zinc-500">No polls yet.</p>
          ) : (
            <div className="space-y-2">
              {trendingPolls.map((p) => (
                <Link
                  key={p.id}
                  href="/music"
                  className="block rounded-xl bg-[#24242c] border border-white/[0.07] p-2.5 hover:border-amber-500/40 transition"
                >
                  <p className="truncate text-xs font-semibold text-white">{p.title}</p>
                  <p className="truncate text-[11px] text-zinc-400">{p.artist}</p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2.5">
            Fresh Self-Promo
          </p>
          {topTracks.length === 0 ? (
            <p className="text-xs text-zinc-500">No uploaded tracks yet.</p>
          ) : (
            <div className="space-y-2">
              {topTracks.map((t) => (
                <button
                  key={t.id}
                  onClick={() =>
                    playTrack({
                      id: t.id,
                      title: t.title,
                      artist: t.username,
                      tag: t.tag || undefined,
                      audioUrl: t.audio_url,
                    })
                  }
                  className="w-full text-left flex items-center gap-2.5 rounded-xl bg-[#24242c] border border-white/[0.07] p-2.5 hover:border-amber-500/40 transition"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-[10px] text-amber-400">
                    ▶
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{t.title}</p>
                    <p className="truncate font-mono text-[10px] text-zinc-400">@{t.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2.5">
            Members
          </p>
          <div className="space-y-2">
            {members.map((m) => (
              <button
                key={m.id}
                onClick={() => openMember(m.id)}
                className="w-full flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-white/[0.05] transition text-left"
              >
                <Avatar url={m.avatar_url} name={m.username} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-200">@{m.username}</p>
                  {m.fav_artist && (
                    <p className="truncate text-[10px] text-zinc-500">{m.fav_artist}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/70 backdrop-blur-sm">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div className="flex-1" onClick={() => setMobileMenu(false)} />
        </div>
      )}
    </div>
  );
}