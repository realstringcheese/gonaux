"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useAuth } from "../components/AuthContext";
import { ChatWidget } from "../components/ChatWidget";

interface LatestPoll {
  id: string;
  title: string;
  artist: string;
}

export default function HomePage() {
  const { user, openAuth } = useAuth();
  const [latestPoll, setLatestPoll] = useState<LatestPoll | null>(null);

  useEffect(() => {
    supabase
      .from("polls")
      .select("id, title, artist")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setLatestPoll(data as LatestPoll);
      });
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 sm:pt-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Editorial Column */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 text-xs text-amber-200/90 tracking-wide">
              <span>✦</span>
              <span>gonaux listening room &amp; archive</span>
            </div>

            <h1 className="font-editorial text-5xl sm:text-7xl leading-[0.95] text-[#f2ede4]">
              A home for <span className="italic text-sky-300">unreleased</span> eras, album
              debates &amp; late-night music talk.
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-[#9e978e] leading-relaxed">
              Grab WLR v1 &amp; 16*29 Spotify local files, rate new drops with the community,
              share your own beats, and hang out with fans who actually care about music.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/feed"
                className="rounded-full bg-[#f2ede4] px-6 py-3 text-xs font-semibold tracking-wide text-[#0b0a0d] hover:bg-white transition"
              >
                Explore Main Feed →
              </Link>
              <Link
                href="/vault"
                className="rounded-full border border-[#f2ede4]/25 px-6 py-3 text-xs font-medium text-[#f2ede4] hover:border-pink-300/60 transition"
              >
                Open Local Files Vault
              </Link>
              {!user && (
                <button
                  onClick={openAuth}
                  className="px-3 py-2 text-xs text-sky-300 hover:underline"
                >
                  Claim your @name
                </button>
              )}
            </div>
          </div>

          {/* Vinyl Sleeve Style Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Link
              href="/vault"
              className="group sleeve-card p-5 hover:border-sky-300/40 transition flex flex-col justify-between gap-6"
            >
              <div className="flex items-start justify-between">
                <span className="text-[11px] uppercase tracking-widest text-sky-300">
                  Archive // Local Files
                </span>
                <span className="text-[#9e978e] group-hover:text-[#f2ede4]">→</span>
              </div>
              <div>
                <h2 className="font-editorial text-3xl text-[#f2ede4]">WLR v1 &amp; 16*29</h2>
                <p className="text-xs text-[#9e978e] mt-1">
                  Download packs + step-by-step Spotify Local Files setup.
                </p>
              </div>
            </Link>

            <Link
              href="/music"
              className="group sleeve-card p-5 hover:border-pink-300/40 transition flex flex-col justify-between gap-6"
            >
              <div className="flex items-start justify-between">
                <span className="text-[11px] uppercase tracking-widest text-pink-300">
                  Community Polls
                </span>
                <span className="text-[#9e978e] group-hover:text-[#f2ede4]">→</span>
              </div>
              <div>
                <h2 className="font-editorial text-3xl text-[#f2ede4]">
                  {latestPoll ? latestPoll.title : "Rate Projects 1–10"}
                </h2>
                <p className="text-xs text-[#9e978e] mt-1">
                  {latestPoll
                    ? `By ${latestPoll.artist} — cast your score & listen.`
                    : "Listen to embedded drops & upload your own tracks."}
                </p>
              </div>
            </Link>
          </div>
        </div>

        {/* Right Column: Live Community Room right on Home */}
        <div className="lg:col-span-5 h-[520px]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs text-[#9e978e] flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-lime-300 animate-pulse" />
              Live Community Lounge
            </span>
            <Link href="/chat" className="text-xs text-[#f2ede4] hover:underline">
              Full screen →
            </Link>
          </div>
          <div className="h-[calc(100%-28px)]">
            <ChatWidget compact />
          </div>
        </div>
      </div>
    </div>
  );
}