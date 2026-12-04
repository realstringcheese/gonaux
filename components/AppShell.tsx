"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UserProfile } from "./AuthContext";
import { usePlayer } from "./MusicPlayer";
import { Logo } from "./Logo";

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

  const primaryTabs = [
    { href: "/", label: "Home", desc: "News, folders & feed", icon: "⌂" },
    { href: "/feed", label: "Main Feed", desc: "Everything mixed", icon: "▤" },
    { href: "/vault", label: "Music Folders", desc: "Official & fan packs", icon: "◈" },
    { href: "/music", label: "Polls & Drops", desc: "Rate drops & upload", icon: "♫" },
    { href: "/chat", label: "Community Chat", desc: "Main live room", icon: "●", live: true },
    { href: "/settings", label: "Settings", desc: "PFP, bio & @name", icon: "⚙" },
  ];

  const feedFilters = [
    { href: "/feed?filter=all", label: "# all-posts" },
    { href: "/feed?filter=music", label: "# self-promo" },
    { href: "/feed?filter=poll", label: "# new-drop-polls" },
    { href: "/feed?filter=discussion", label: "# music-recs" },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#141419] border-r border-white/[0.07] select-none">
      <div className="p-3.5 space-y-5 overflow-y-auto">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-1.5 pt-1">
          <Link href="/" onClick={() => setMobileMenu(false)} className="flex items-center gap-2.5">
            <Logo size={28} />
            <div>
              <span className="text-sm font-bold tracking-tight text-white block leading-none">
                gonaux
              </span>
              <span className="font-mono text-[10px] text-zinc-500">music community</span>
            </div>
          </Link>
          <Link
            href="/feed?compose=1"
            onClick={() => setMobileMenu(false)}
            title="Create Post"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-sm font-bold text-black hover:bg-amber-400 transition"
          >
            +
          </Link>
        </div>

        {/* Permanently Expanded Navigation */}
        <nav className="space-y-1">
          <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
            Spaces
          </p>
          {primaryTabs.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                onClick={() => setMobileMenu(false)}
                className={`flex items-center justify-between rounded-xl px-2.5 py-2 transition-all duration-150 ${
                  active
                    ? "bg-[#24242c] text-white border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs ${
                      active
                        ? "bg-amber-500 text-black font-bold"
                        : tab.live
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-[#1d1d23] text-zinc-300"
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold leading-tight">{tab.label}</p>
                    <p className="truncate text-[10px] text-zinc-500">{tab.desc}</p>
                  </div>
                </div>
                {tab.live && <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />}
              </Link>
            );
          })}
        </nav>

        {/* Quick Feed Channels */}
        <div className="space-y-1 border-t border-white/[0.06] pt-4">
          <p className="px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
            Feed Channels
          </p>
          {feedFilters.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileMenu(false)}
              className="block rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 transition"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Bottom User Card */}
      <div className="border-t border-white/[0.07] bg-[#111114] p-2.5">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/settings"
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-90"
            >
              <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs font-semibold text-white">
                    @{profile?.username || "member"}
                  </p>
                  {profile?.is_admin && (
                    <span className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] text-amber-400">
                      MOD
                    </span>
                  )}
                </div>
                <p className="font-mono text-[10px] text-emerald-400">Online</p>
              </div>
            </Link>
            <Link
              href="/settings"
              onClick={() => setMobileMenu(false)}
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
      {/* Permanently Expanded Left Sidebar */}
      <aside className="hidden md:block w-[248px] shrink-0 pb-[72px]">{SidebarContent}</aside>

      {/* Center Scrollable Canvas */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#1d1d23]">
        <div className="flex md:hidden items-center justify-between border-b border-white/[0.07] bg-[#141419] px-4 py-2.5">
          <button
            onClick={() => setMobileMenu(true)}
            className="rounded-lg border border-white/10 bg-[#24242c] px-3 py-1.5 text-xs font-medium text-white"
          >
            ☰ Menu
          </button>
          <Link href="/" className="flex items-center gap-2">
            <Logo size={22} />
            <span className="text-sm font-bold text-white">gonaux</span>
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
          <div className="mx-auto max-w-[740px]">{children}</div>
        </main>
      </div>

      {/* Right Pulse Sidebar */}
      <aside className="hidden xl:flex w-[260px] shrink-0 flex-col gap-5 bg-[#17171c] border-l border-white/[0.07] p-4 pb-24 overflow-y-auto">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2.5">
            Active Polls
          </p>
          {trendingPolls.length === 0 ? (
            <p className="text-xs text-zinc-500">Mod polls appear here.</p>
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
            Weekly Self-Promo
          </p>
          {topTracks.length === 0 ? (
            <p className="text-xs text-zinc-500">Uploaded tracks show here.</p>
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
            Community
          </p>
          <div className="space-y-1.5">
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

      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/70 backdrop-blur-sm">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div className="flex-1" onClick={() => setMobileMenu(false)} />
        </div>
      )}
    </div>
  );
}