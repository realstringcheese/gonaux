"use client";

import { useState } from "react";
import Link from "next/link";

const VAULT_PACKS = [
  {
    id: "wlr-v1",
    title: "Whole Lotta Red [V1]",
    artist: "Playboi Carti",
    era: "2018–2019 Sessions",
    notes: "Tagged MP3 pack formatted for Spotify Local Files with cover art.",
    driveUrl: "https://drive.google.com/drive/u/1/folders/19QlT5sB6Hqc3j28zJdTV6_UmNb4udBLm",
  },
  {
    id: "16-29",
    title: "16*29",
    artist: "Playboi Carti & Lil Uzi Vert",
    era: "Collaborative Archive",
    notes: "Cleanly tagged track files ready to import and sync across devices.",
    driveUrl: "https://drive.google.com/drive/u/1/folders/13Ou6k2IIFLgvjdnXO7tNwMC02XeYU_yy", 
  },
];

const GUIDES = {
  desktop: [
    "Download the album folder/ZIP from the Vault above and extract/unzip it to a folder you won’t delete (like Music/Local Files).",
    "Open the Spotify desktop app on PC or Mac -> click your profile picture -> Settings.",
    "Scroll down to Your Library and toggle Show Local Files ON.",
    "Click Add a source and select your unzipped album folder.",
    "Go to Your Library -> Local Files on the left sidebar and add the songs to a new playlist.",
  ],
  iphone: [
    "First, add the tracks to a Spotify playlist on your PC or Mac using the Desktop steps (or drop the MP3s into the Spotify folder inside Apple's Files app -> On My iPhone -> Spotify).",
    "Make sure your iPhone and computer are connected to the exact same Wi-Fi network.",
    "On iPhone Spotify -> Settings -> Local Files -> toggle Local audio files ON.",
    "Open the playlist you made on desktop and hit the Download arrow so the songs save offline to your phone.",
  ],
  android: [
    "Download the album ZIP and extract the MP3 files into your phone's Music folder using your Files app.",
    "Open Spotify -> tap your profile picture -> Settings and privacy.",
    "Scroll to Local Files and toggle Show audio files from this device ON.",
    "Open Your Library -> Local Files — your songs will appear automatically.",
  ],
};

export default function VaultPage() {
  const [platform, setPlatform] = useState<"desktop" | "iphone" | "android">("desktop");

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-8 space-y-10">
      <div className="border-b border-[#f2ede4]/10 pb-5">
        <span className="text-xs text-sky-300 tracking-wide">✦ Archive &amp; Local Files</span>
        <h1 className="font-editorial text-4xl sm:text-5xl text-[#f2ede4] mt-1">The Vault</h1>
        <p className="text-sm text-[#9e978e] mt-1">
          Download the archives and follow the walkthrough below to get them playing inside Spotify.
        </p>
      </div>

      {/* Album Archive Sleeves */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {VAULT_PACKS.map((pack) => (
          <div key={pack.id} className="sleeve-card p-6 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-amber-200/80">
                {pack.era}
              </span>
              <h2 className="font-editorial text-3xl text-[#f2ede4]">{pack.title}</h2>
              <p className="text-xs text-[#9e978e]">{pack.artist}</p>
              <p className="text-sm text-[#f2ede4]/75 pt-2 leading-relaxed">{pack.notes}</p>
            </div>

            {pack.driveUrl ? (
              <a
                href={pack.driveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-[#f2ede4] px-5 py-2.5 text-xs font-semibold text-[#0b0a0d] hover:bg-white transition"
              >
                Open Google Drive →
              </a>
            ) : (
              <span className="inline-flex items-center justify-center rounded-full border border-[#f2ede4]/15 px-5 py-2.5 text-xs text-[#9e978e]">
                Add Drive URL in app/vault/page.tsx
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Interactive Spotify Local Files Tutorial */}
      <section className="sleeve-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#f2ede4]/10 pb-5">
          <div>
            <h2 className="font-editorial text-3xl text-[#f2ede4]">Spotify Local Files Guide</h2>
            <p className="text-xs text-[#9e978e] mt-1">
              Pick your device for step-by-step instructions.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(["desktop", "iphone", "android"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPlatform(p)}
                className={`rounded-full px-3.5 py-1.5 text-xs capitalize transition ${
                  platform === p
                    ? "bg-[#f2ede4] text-[#0b0a0d] font-semibold"
                    : "border border-[#f2ede4]/15 text-[#9e978e] hover:text-[#f2ede4]"
                }`}
              >
                {p === "iphone" ? "iPhone" : p === "desktop" ? "PC / Mac" : "Android"}
              </button>
            ))}
          </div>
        </div>

        <ol className="space-y-4">
          {GUIDES[platform].map((step, i) => (
            <li key={i} className="flex items-start gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#f2ede4]/25 text-xs font-semibold text-[#f2ede4]">
                {i + 1}
              </span>
              <p className="text-sm text-[#f2ede4]/90 leading-relaxed pt-1">{step}</p>
            </li>
          ))}
        </ol>

        <div className="border-t border-[#f2ede4]/10 pt-4 flex items-center justify-between text-xs text-[#9e978e]">
          <span>Stuck on syncing?</span>
          <Link href="/chat" className="text-sky-300 hover:underline">
            Ask in #help-desk →
          </Link>
        </div>
      </section>
    </div>
  );
}