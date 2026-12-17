"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, Avatar, UsernameTag } from "./AuthContext";
import { usePlayer } from "./MusicPlayer";
import { useToast } from "./ToastContext";
import { Logo } from "./Logo";
import { NotificationBell } from "./NotificationBell";
import { SearchModal } from "./SearchModal";

function TabIcon({ name, active }: { name: string; active: boolean }) {
  const cls = active ? "text-rose-400" : "text-zinc-500";
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: cls,
  };

  if (name === "home") {
    return (
      <svg {...common}>
        <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    );
  }
  if (name === "feed") {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="6" rx="1.5" />
        <rect x="3" y="14" width="18" height="6" rx="1.5" />
      </svg>
    );
  }
  if (name === "vault") {
    return (
      <svg {...common}>
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      </svg>
    );
  }
  if (name === "music") {
    return (
      <svg {...common}>
        <path d="M4 14v-4M8 18V6M12 15V9M16 19V5M20 14v-4" />
      </svg>
    );
  }
  if (name === "promo") {
    return (
      <svg {...common}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  if (name === "chat") {
    return (
      <svg {...common}>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z" />
      </svg>
    );
  }
  if (name === "admin") {
    return (
      <svg {...common}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      </svg>
    );
  }
  if (name === "rules") {
    return (
      <svg {...common}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M16 13H8M16 17H8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.4 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, profile, siteTheme, toggleSiteTheme, openAuth, signOut } = useAuth();
  const { currentTrack } = usePlayer();
  const { showToast } = useToast();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const primaryTabs = [
    { href: "/", label: "Home", icon: "home" },
    { href: "/feed", label: "Main Feed", icon: "feed" },
    { href: "/music", label: "Drops & Polls", icon: "music" },
    { href: "/promo", label: "Fan Music", icon: "promo" },
    { href: "/vault", label: "Music Folders", icon: "vault" },
    { href: "/chat", label: "Community Chat", icon: "chat", live: true },
    { href: "/settings", label: "Settings", icon: "settings" },
    { href: "/rules", label: "Rules & DMCA", icon: "rules" },
    ...(profile?.is_admin ? [{ href: "/admin", label: "Admin Panel", icon: "admin" }] : []),
  ];

  const feedCategories = [
    { href: "/feed?filter=all", label: "All Posts" },
    { href: "/feed?filter=music", label: "All Music" },
    { href: "/feed?filter=poll", label: "Official Polls" },
    { href: "/feed?filter=image", label: "Images" },
    { href: "/feed?filter=discussion", label: "Text & Q&A" },
  ];

  const myProfileUrl = profile?.username ? `/u/${encodeURIComponent(profile.username)}` : "/settings";

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0b0b0e] border-r border-white/[0.07] select-none">
      <div className="p-3.5 space-y-5 overflow-y-auto">
        <div className="flex items-center justify-between px-1.5 pt-1">
          <Link href="/" onClick={() => setMobileMenu(false)} className="flex items-center gap-2.5">
            <Logo size={30} />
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
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                  active
                    ? "bg-white/10 text-white border border-white/15 font-semibold"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-3">
                  <TabIcon name={tab.icon} active={active} />
                  <span>{tab.label}</span>
                </div>
                {tab.live && <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-white/[0.06] pt-4">
          <p className="px-3 text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-1.5">
            Browse Feed
          </p>
          {feedCategories.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileMenu(false)}
              className="block rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 transition"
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
              href={myProfileUrl}
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-90"
            >
              <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <UsernameTag
                    username={profile?.username || "member"}
                    isAdmin={profile?.is_admin}
                    nameColor={profile?.name_color}
                    className="truncate text-xs font-semibold"
                  />
                  {profile?.is_admin && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                      ADMIN
                    </span>
                  )}
                  {profile?.is_mod && !profile?.is_admin && (
                    <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      MOD
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-medium text-zinc-400">View profile</p>
              </div>
            </Link>
            <Link
              href="/settings"
              onClick={() => setMobileMenu(false)}
              aria-label="Account Settings"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
            >
              <TabIcon name="settings" active={pathname === "/settings"} />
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
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#0e0e12]">
      <aside className={`hidden md:block w-[232px] shrink-0 ${currentTrack ? "pb-[72px]" : ""}`}>
        {SidebarContent}
      </aside>

      <div className="flex-1 flex flex-col min-w-0 bg-[#0e0e12] relative">
        <header className="flex items-center justify-between border-b border-white/[0.06] bg-[#09090b]/85 backdrop-blur-md px-4 sm:px-6 h-14 shrink-0 z-30 gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(true)}
              className="md:hidden rounded-lg border border-white/10 bg-[#16161b] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Menu
            </button>

            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#16161b] px-3.5 py-1.5 text-xs font-medium text-zinc-400 hover:border-white/25 hover:text-white transition"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">Search users, music, polls...</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleSiteTheme}
              aria-label="Toggle Dark or Light mode"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#16161b] text-zinc-300 hover:text-white hover:border-white/25 transition"
            >
              {siteTheme === "dark" ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>

            <NotificationBell />

            {user ? (
              <div className="relative" ref={profileMenuRef}>
                <button
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-label="Account menu"
                  className="flex items-center rounded-full border border-white/15 hover:border-white/40 transition p-0.5 bg-[#16161b]"
                >
                  <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="sm" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-white/12 bg-[#141418] shadow-2xl z-50 overflow-hidden">
                    <div className="border-b border-white/[0.08] px-4 py-3 flex items-center gap-3">
                      <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <UsernameTag
                            username={profile?.username || "member"}
                            isAdmin={profile?.is_admin}
                            nameColor={profile?.name_color}
                            className="truncate text-xs font-bold"
                          />
                          {profile?.is_admin && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
                              ADMIN
                            </span>
                          )}
                          {profile?.is_mod && !profile?.is_admin && (
                            <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                              MOD
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-zinc-400">
                          {profile?.fav_artist || "gonaux member"}
                        </p>
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        href={myProfileUrl}
                        onClick={() => setProfileMenuOpen(false)}
                        className="block rounded-xl px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] hover:text-white transition"
                      >
                        View Profile
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="block rounded-xl px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] hover:text-white transition"
                      >
                        Edit Profile &amp; Settings
                      </Link>
                      {profile?.is_admin && (
                        <Link
                          href="/admin"
                          onClick={() => setProfileMenuOpen(false)}
                          className="block rounded-xl px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 transition"
                        >
                          Admin Panel
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-white/[0.08] p-1.5">
                      <button
                        onClick={async () => {
                          await signOut();
                          setProfileMenuOpen(false);
                          showToast("Signed out");
                        }}
                        className="w-full text-left rounded-xl px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={openAuth}
                className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {profile?.is_banned && (
          <div className="bg-rose-500/15 border-b border-rose-500/30 px-4 py-2 text-center text-xs text-rose-200">
            Your account is currently suspended by a moderator. Posting and chat are disabled.
          </div>
        )}

        <main className={`flex-1 overflow-y-auto px-4 sm:px-8 py-6 ${currentTrack ? "pb-28" : "pb-10"}`}>
          <div className="mx-auto max-w-[780px]">{children}</div>
        </main>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/75 backdrop-blur-sm">
          <div className="w-64 h-full">{SidebarContent}</div>
          <div className="flex-1" onClick={() => setMobileMenu(false)} />
        </div>
      )}
    </div>
  );
}