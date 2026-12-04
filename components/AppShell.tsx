"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, Avatar } from "./AuthContext";
import { Logo } from "./Logo";
import { NotificationBell } from "./NotificationBell";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, profile, openAuth } = useAuth();
  const [mobileMenu, setMobileMenu] = useState(false);

  const primaryTabs = [
    { href: "/", label: "Home", icon: "✦" },
    { href: "/feed", label: "Main Feed", icon: "▤" },
    { href: "/vault", label: "Music Folders", icon: "◈" },
    { href: "/music", label: "Polls & Drops", icon: "♫" },
    { href: "/chat", label: "Community Chat", icon: "●", live: true },
    { href: "/settings", label: "Settings", icon: "⚙" },
  ];

  const feedCategories = [
    { href: "/feed?filter=all", label: "All Posts" },
    { href: "/feed?filter=music", label: "Self-Promo" },
    { href: "/feed?filter=poll", label: "Drop Polls" },
    { href: "/feed?filter=discussion", label: "Music Recs" },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0b0b0e] border-r border-white/[0.07] select-none">
      <div className="p-3.5 space-y-6 overflow-y-auto">
        <div className="flex items-center justify-between px-1.5 pt-1">
          <Link href="/" onClick={() => setMobileMenu(false)} className="flex items-center gap-2.5">
            <Logo size={28} />
            <span className="text-base font-bold tracking-tight text-white">gonaux</span>
          </Link>
          <Link
            href="/feed?compose=1"
            onClick={() => setMobileMenu(false)}
            title="New Post"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-sm font-bold text-black hover:bg-zinc-200 transition"
          >
            +
          </Link>
        </div>

        <nav className="space-y-1">
          {primaryTabs.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                onClick={() => setMobileMenu(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? "bg-white/10 text-white border border-white/15 font-semibold"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`text-xs ${active ? "text-rose-400" : "text-zinc-500"}`}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </div>
                {tab.live && <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-white/[0.06] pt-4">
          <p className="px-3 font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">
            Browse Feed
          </p>
          {feedCategories.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileMenu(false)}
              className="block rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 transition"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-white/[0.07] bg-[#08080a] p-3">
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
                    <span className="rounded bg-rose-500/20 px-1 py-0.5 font-mono text-[9px] text-rose-300">
                      MOD
                    </span>
                  )}
                </div>
                <p className="font-mono text-[10px] text-lime-400">Online</p>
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
            className="w-full rounded-xl bg-white py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
          >
            Sign In / Join
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0e0e12]">
      <aside className="hidden md:block w-[232px] shrink-0 pb-[72px]">{SidebarContent}</aside>

      <div className="flex-1 flex flex-col min-w-0 bg-[#0e0e12] relative">
        {/* Clean Top Utility Bar with Notification Bell */}
        <header className="flex items-center justify-between border-b border-white/[0.06] bg-[#09090b]/80 backdrop-blur-md px-4 sm:px-6 h-14 shrink-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(true)}
              className="md:hidden rounded-lg border border-white/10 bg-[#16161b] px-3 py-1.5 text-xs font-medium text-white"
            >
              ☰ Menu
            </button>
            <span className="hidden sm:inline-block font-mono text-[11px] text-zinc-500 tracking-wider">
              GONAUX // MUSIC ARCHIVE &amp; COMMUNITY
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            {!user && (
              <button
                onClick={openAuth}
                className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 pb-28">
          <div className="mx-auto max-w-[740px]">{children}</div>
        </main>
      </div>

      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/75 backdrop-blur-sm">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div className="flex-1" onClick={() => setMobileMenu(false)} />
        </div>
      )}
    </div>
  );
}