"use client";

import { useState } from "react";
import Link from "next/link";
import { usePlayer, Track } from "../components/MusicPlayer";

const PROMO_TRACKS: Track[] = [
  {
    id: "promo-1",
    title: "CHROME_HEART (UNMASTERED)",
    artist: "vamp.kidd",
    tag: "RAGE // 152 BPM",
    duration: 134,
  },
  {
    id: "promo-2",
    title: "NIGHTSHIFT_AT_04",
    artist: "prod. slxy",
    tag: "DARK SYNTH // 138 BPM",
    duration: 162,
  },
  {
    id: "promo-3",
    title: "WLR_TYPE_BEAT_09",
    artist: "syxth",
    tag: "INSTRUMENTAL // 144 BPM",
    duration: 118,
  },
];

export default function HomePage() {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const [rating, setRating] = useState<number | null>(null);
  const [avgScore, setAvgScore] = useState(8.7);
  const [votes, setVotes] = useState(1248);

  const handleVote = (score: number) => {
    if (rating !== null) return;
    setRating(score);
    const newVotes = votes + 1;
    setAvgScore(Number(((avgScore * votes + score) / newVotes).toFixed(1)));
    setVotes(newVotes);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      {/* Top Asymmetric Hero Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 border-x border-b border-zinc-800/80">
        <div className="lg:col-span-7 p-6 sm:p-10 lg:border-r border-zinc-800/80 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 border border-rose-900/60 bg-rose-950/20 px-2.5 py-1 font-mono text-[11px] tracking-wider text-rose-400">
              <span>ARCHIVE_VER 1.0</span>
              <span>//</span>
              <span>SPOTIFY LOCAL FILES READY</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-bold tracking-tighter leading-[0.95] text-white">
              THE UNDERGROUND
              <br />
              MUSIC HUB.
            </h1>
            <p className="max-w-lg text-sm sm:text-base text-zinc-400 leading-relaxed">
              Built for the gonaux community. Grab WLR v1 &amp; 16*29 local file packs, rate
              underground drops, talk leaks in live rooms, and stream fan beats directly on-site.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/vault"
              className="bg-zinc-100 px-5 py-3 font-mono text-xs font-bold tracking-wider text-black transition hover:bg-rose-600 hover:text-white"
            >
              ENTER THE VAULT →
            </Link>
            <Link
              href="/rooms"
              className="border border-zinc-700 bg-zinc-950 px-5 py-3 font-mono text-xs tracking-wider text-zinc-200 transition hover:border-zinc-400"
            >
              OPEN LIVE CHAT
            </Link>
          </div>
        </div>

        {/* Live Poll Card */}
        <div className="lg:col-span-5 p-6 sm:p-8 bg-[#09090b] flex flex-col justify-between gap-6 border-t lg:border-t-0 border-zinc-800/80">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-rose-500">
                ● FEATURED POLL
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-white">
                NEW SLAYR ALBUM
              </h2>
              <p className="font-mono text-xs text-zinc-500">RATE PROJECT 1—10</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold tracking-tighter text-white">{avgScore}</div>
              <div className="font-mono text-[10px] text-zinc-500">{votes} VOTES</div>
            </div>
          </div>

          {/* Embedded Spotify Preview Slot */}
          <div className="border border-zinc-800 bg-black p-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-zinc-900 border border-zinc-800 flex items-center justify-center font-mono text-xs text-zinc-500">
                LP
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-200">SLAYR — PROJECT STREAM</p>
                <p className="font-mono text-[10px] text-zinc-500">SPOTIFY / SOUNDCLOUD EMBED</p>
              </div>
            </div>
            <Link
              href="/polls"
              className="border border-zinc-800 px-2.5 py-1 font-mono text-[10px] text-zinc-300 hover:border-rose-600"
            >
              LISTEN
            </Link>
          </div>

          {/* 1-10 Rating Grid */}
          <div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  onClick={() => handleVote(num)}
                  disabled={rating !== null}
                  className={`py-2 font-mono text-xs border transition ${
                    rating === num
                      ? "border-rose-600 bg-rose-600 text-white font-bold"
                      : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-500 hover:text-white disabled:opacity-50"
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
            <p className="mt-2 font-mono text-[11px] text-zinc-500">
              {rating ? `LOCKED IN: ${rating}/10` : "SELECT SCORE TO VOTE"}
            </p>
          </div>
        </div>
      </section>

      {/* Vault Archive Section */}
      <section className="border-x border-b border-zinc-800/80">
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-4">
          <span className="font-mono text-xs tracking-widest text-zinc-400">
            01 // LOCAL FILES VAULT
          </span>
          <Link href="/vault" className="font-mono text-xs text-rose-500 hover:underline">
            SPOTIFY TUTORIAL + ALL PACKS →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-800/80">
          {[
            {
              code: "ARC-01",
              title: "WHOLE LOTTA RED [V1]",
              meta: "PLAYBOI CARTI // 2018-2019 ERA // 24 TRACKS",
              desc: "Tagged MP3s with embedded cover art ready for Spotify Local Files.",
            },
            {
              code: "ARC-02",
              title: "16*29",
              meta: "CARTI & LIL UZI VERT // 16 TRACKS",
              desc: "Full era compilation formatted cleanly for mobile & desktop sync.",
            },
          ].map((pack) => (
            <div key={pack.code} className="p-6 sm:p-8 hover:bg-zinc-950/60 transition flex flex-col justify-between gap-6">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] text-zinc-500">{pack.code}</span>
                  <h3 className="mt-1 text-2xl font-bold tracking-tight text-white">{pack.title}</h3>
                  <p className="mt-1 font-mono text-xs text-rose-500">{pack.meta}</p>
                </div>
                <div className="h-14 w-14 border border-zinc-800 bg-zinc-900 flex items-center justify-center font-mono text-[10px] text-zinc-500">
                  .ZIP
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 pt-2 border-t border-zinc-900">
                <p className="text-xs text-zinc-400">{pack.desc}</p>
                <Link
                  href="/vault"
                  className="shrink-0 border border-zinc-700 px-3 py-1.5 font-mono text-xs text-zinc-200 hover:border-white"
                >
                  OPEN
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Playable Self-Promo Feed */}
      <section className="border-x border-b border-zinc-800/80">
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-4">
          <span className="font-mono text-xs tracking-widest text-zinc-400">
            02 // FRESH IN #SELF-PROMO (CLICK TO STREAM)
          </span>
          <Link href="/promo" className="font-mono text-xs text-zinc-400 hover:text-white">
            UPLOAD TRACK →
          </Link>
        </div>

        <div className="divide-y divide-zinc-800/80">
          {PROMO_TRACKS.map((track, idx) => {
            const active = currentTrack?.id === track.id;
            return (
              <button
                key={track.id}
                onClick={() => playTrack(track)}
                className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-zinc-900/40 transition group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-xs text-zinc-600 w-5">0{idx + 1}</span>
                  <div
                    className={`h-9 w-9 border flex items-center justify-center shrink-0 transition ${
                      active
                        ? "border-rose-600 bg-rose-600 text-white"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 group-hover:border-zinc-500"
                    }`}
                  >
                    {active && isPlaying ? "II" : "▶"}
                  </div>
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-semibold ${active ? "text-rose-500" : "text-zinc-100"}`}>
                      {track.title}
                    </p>
                    <p className="font-mono text-xs text-zinc-500">{track.artist}</p>
                  </div>
                </div>
                <span className="hidden sm:inline-block font-mono text-[11px] text-zinc-500">
                  {track.tag}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}