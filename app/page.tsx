"use client";

import Link from "next/link";
import { FeedStream } from "../components/FeedStream";

export default function HomePage() {
  return (
    <div className="space-y-6">
      {/* Functional Top Strip: Alerts/News + Unreleased Music Folders CTA */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Alerts & Latest News */}
        <div className="md:col-span-7 surface-card p-5 relative overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="pointer-events-none absolute -top-12 -left-12 h-36 w-36 rounded-full bg-amber-500/15 blur-3xl" />
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-[10px] uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              Alerts &amp; Latest News
            </span>
            <Link href="/chat" className="font-mono text-[10px] text-zinc-400 hover:text-white">
              Open Live Chat →
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-xl bg-[#17171c] border border-white/[0.06] px-3.5 py-2.5">
              <p className="text-xs font-semibold text-white">
                WLR v1 &amp; 16*29 Local Files Ready
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Official Google Drive folders + iPhone/PC Spotify walkthrough live in Folders.
              </p>
            </div>
            <div className="rounded-xl bg-[#17171c] border border-white/[0.06] px-3.5 py-2.5">
              <p className="text-xs font-semibold text-white">
                Community Accounts &amp; Custom PFPs Live
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Claim your unique @name in Settings, upload tracks, and vote on new drops.
              </p>
            </div>
          </div>
        </div>

        {/* Unreleased / Leaked Music Folders Launchpad */}
        <div className="md:col-span-5 surface-card p-5 relative overflow-hidden flex flex-col justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-36 w-36 rounded-full bg-violet-500/20 blur-3xl" />
          <div>
            <span className="inline-block rounded-md bg-violet-500/15 border border-violet-500/30 px-2 py-0.5 font-mono text-[10px] text-violet-300">
              OFFICIAL + FAN FOLDERS
            </span>
            <h2 className="text-lg font-bold text-white mt-2.5">
              Leaked &amp; Unreleased Folders
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Grab the official gonaux packs or browse &amp; share fan-curated local file drives.
            </p>
          </div>

          <Link
            href="/vault"
            className="w-full text-center rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-black hover:bg-amber-400 transition"
          >
            Open Music Folders →
          </Link>
        </div>
      </div>

      {/* Big Mixed Feed Right on Home */}
      <FeedStream />
    </div>
  );
}