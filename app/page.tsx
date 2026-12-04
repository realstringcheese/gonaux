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
        <div className="lg:col-span-7 space-y-7">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1 rounded font-mono text-[11px] uppercase tracking-widest text-cyan-300">
              <span>✦</span>
              <span>GONAUX // UNDERGROUND MUSIC COMMUNITY</span>
            </div>

            <h1 className="font-display text-5xl sm:text-7xl font-extrabold uppercase tracking-tight leading-[0.92] text-white">
              UNRELEASED
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-rose-400 to-lime-300">
                ERAS &amp; LIVE
              </span>
              <br />
              CULTURE.
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-zinc-400 leading-relaxed">
              WLR v1 &amp; 16*29 Spotify local files, underground album ratings, fan tracks, and
              real-time rooms. Built for people actually locked into the music.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/feed"
                className="rounded-md bg-white px-6 py-3 text-xs font-extrabold uppercase tracking-widest text-black hover:bg-cyan-300 transition"
              >
                ENTER MAIN FEED →
              </Link>
              <Link
                href="/vault"
                className="rounded-md border border-white/20 bg-white/5 px-6 py-3 font-mono text-xs uppercase tracking-wider text-white hover:border-rose-400 transition"
              >
                LOCAL FILES VAULT
              </Link>
              {!user && (
                <button
                  onClick={openAuth}
                  className="px-3 py-2 font-mono text-xs uppercase text-cyan-400 hover:underline"
                >
                  CLAIM @NAME
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Link
              href="/vault"
              className="group rounded-lg sleeve-card p-5 hover:border-cyan-400/60 transition flex flex-col justify-between gap-6"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
                  [01] LOCAL FILES
                </span>
                <span className="text-zinc-500 group-hover:text-white">→</span>
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                  WLR V1 &amp; 16*29
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Full Drive downloads + Spotify Local Files setup tutorial.
                </p>
              </div>
            </Link>

            <Link
              href="/music"
              className="group rounded-lg sleeve-card p-5 hover:border-rose-400/60 transition flex flex-col justify-between gap-6"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-rose-400">
                  [02] POLLS &amp; STREAM
                </span>
                <span className="text-zinc-500 group-hover:text-white">→</span>
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                  {latestPoll ? latestPoll.title : "RATE DROPS 1–10"}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  {latestPoll
                    ? `${latestPoll.artist} — listen & lock your score.`
                    : "Listen to embedded drops & upload your own tracks."}
                </p>
              </div>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 h-[530px]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
              LIVE LOUNGE
            </span>
            <Link href="/chat" className="font-mono text-xs text-white hover:text-cyan-400">
              FULL SCREEN →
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