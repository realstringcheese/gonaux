"use client";

import Link from "next/link";
import { useAuth, Avatar } from "../components/AuthContext";

export default function HomePage() {
  const { user, profile, openAuth } = useAuth();

  return (
    <div className="relative min-h-[calc(100vh-11rem)] flex flex-col items-center justify-center py-8">
      {/* Subtle Slayr-inspired painterly mist + dark contour geometry */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden flex items-center justify-center">
        <div className="absolute -top-10 left-1/4 h-64 w-64 rounded-full bg-rose-500/15 blur-[110px]" />
        <div className="absolute top-1/3 right-1/4 h-64 w-64 rounded-full bg-sky-400/12 blur-[110px]" />
        <div className="absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-lime-400/[0.08] blur-[110px]" />
      </div>

      <div className="w-full max-w-xl text-center space-y-8">
        {/* Custom Tuff Emblem / Sigil */}
        <div className="flex justify-center">
          <svg width="76" height="76" viewBox="0 0 80 80" fill="none" className="opacity-90">
            <circle cx="40" cy="40" r="34" stroke="white" strokeOpacity="0.1" strokeWidth="1" />
            <circle cx="40" cy="40" r="22" stroke="white" strokeOpacity="0.16" strokeDasharray="3 4" />
            {/* Irregular Starburst Sigil */}
            <path
              d="M40 8L43.2 33.8L68 40L43.2 46.2L40 72L36.8 46.2L12 40L36.8 33.8L40 8Z"
              fill="#141418"
              stroke="white"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <circle cx="40" cy="40" r="3.5" fill="#f43f5e" />
            <circle cx="58" cy="20" r="2" fill="#38bdf8" />
            <circle cx="20" cy="58" r="2" fill="#bef264" />
          </svg>
        </div>

        {/* Dynamic Welcome Centerpiece */}
        {!user ? (
          <div className="space-y-4">
            <span className="inline-block font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-400">
              GONAUX // EST. 2026
            </span>
            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white">
              Welcome to gonaux
            </h1>
            <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
              Unreleased local files, underground drop ratings, fan tracks, and live community chat.
            </p>
            <div className="pt-2">
              <button
                onClick={openAuth}
                className="rounded-xl bg-white px-7 py-3 text-xs font-bold uppercase tracking-wider text-black hover:bg-zinc-200 transition"
              >
                Sign In / Join Community
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-center">
              <Avatar url={profile?.avatar_url} name={profile?.username || "member"} size="lg" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
              Welcome back, @{profile?.username || "member"}
            </h1>
            <p className="text-sm text-zinc-400">
              {profile?.avatar_url
                ? "Pick where you want to jump in."
                : "Tip: Pick your PFP in Settings or check the bell in the top right."}
            </p>
          </div>
        )}

        {/* Minimal Clean Portal Links (Zero Box Clutter) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-white/[0.08]">
          {[
            { href: "/feed", label: "Main Feed", accent: "hover:border-sky-400/50" },
            { href: "/vault", label: "Music Folders", accent: "hover:border-rose-400/50" },
            { href: "/music", label: "Polls & Drops", accent: "hover:border-lime-400/50" },
            { href: "/chat", label: "Live Chat", accent: "hover:border-purple-400/50" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-xl bg-[#141418] border border-white/[0.08] py-3 px-3 text-xs font-medium text-zinc-200 transition ${item.accent} hover:text-white`}
            >
              {item.label} →
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}