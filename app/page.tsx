"use client";

import Link from "next/link";
import { FeedStream } from "../components/FeedStream";

export default function HomePage() {
  return (
    <div className="space-y-5">
      {/* Slim Live Alert / News Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#21212a] border border-white/[0.07] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse shrink-0" />
          <span className="text-zinc-200 truncate">
            <strong className="text-white">News:</strong> WLR v1 &amp; 16*29 folders live — fan folders &amp; polls open.
          </span>
        </div>
        <Link href="/vault" className="font-mono text-[11px] text-sky-400 hover:underline shrink-0">
          View Folders →
        </Link>
      </div>

      {/* Unified Centered Hub Header */}
      <div className="surface-card p-6 text-center relative overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-40 w-80 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-white">gonaux hub</h1>
            <p className="text-xs text-zinc-400">
              Official &amp; fan music folders, community polls, creator drops, and live chat.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <Link
              href="/vault"
              className="rounded-xl bg-indigo-500 py-2.5 px-4 text-xs font-semibold text-white hover:bg-indigo-400 transition"
            >
              Music Folders (WLR v1 / 16*29)
            </Link>
            <Link
              href="/music"
              className="rounded-xl bg-[#16161c] border border-white/10 py-2.5 px-4 text-xs font-semibold text-zinc-200 hover:border-indigo-400/50 transition"
            >
              New Drop Polls
            </Link>
            <Link
              href="/chat"
              className="rounded-xl bg-[#16161c] border border-white/10 py-2.5 px-4 text-xs font-semibold text-zinc-200 hover:border-sky-400/50 transition flex items-center justify-center gap-2"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live Community Chat
            </Link>
          </div>
        </div>
      </div>

      {/* Centered Mixed Feed */}
      <FeedStream />
    </div>
  );
}