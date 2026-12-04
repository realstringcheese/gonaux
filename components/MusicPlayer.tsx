"use client";

import React, { createContext, useContext, useState, useRef } from "react";
import Link from "next/link";

export interface Track {
  id: string;
  title: string;
  artist: string;
  tag?: string;
  audioUrl: string;
}

interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  playTrack: (track: Track) => void;
  togglePlay: () => void;
  seek: (pct: number) => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playTrack = (track: Track) => {
    if (currentTrack?.id === track.id) {
      togglePlay();
      return;
    }
    setCurrentTrack(track);
    setProgress(0);
    setIsPlaying(true);

    if (audioRef.current) {
      audioRef.current.src = track.audioUrl;
      audioRef.current.play().catch(() => setIsPlaying(false));
    }
  };

  const togglePlay = () => {
    if (!currentTrack || !audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const seek = (pct: number) => {
    if (!audioRef.current || !duration) return;
    const next = (pct / 100) * duration;
    audioRef.current.currentTime = next;
    setProgress(next);
  };

  return (
    <PlayerContext.Provider
      value={{ currentTrack, isPlaying, progress, duration, playTrack, togglePlay, seek }}
    >
      {children}
      <audio
        ref={audioRef}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration || 0);
        }}
        onTimeUpdate={() => {
          if (audioRef.current) setProgress(audioRef.current.currentTime || 0);
        }}
        onEnded={() => setIsPlaying(false)}
      />
    </PlayerContext.Provider>
  );
}

function formatTime(sec: number) {
  if (!sec || isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function PlayerBar() {
  const { currentTrack, isPlaying, progress, duration, togglePlay, seek } = usePlayer();
  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  return (
    <footer className="fixed bottom-0 left-0 right-0 z-40 h-[72px] border-t border-white/[0.08] bg-[#09090b]/90 backdrop-blur-xl">
      {currentTrack && (
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-rose-500/10 via-sky-400/10 to-transparent" />
      )}

      {!currentTrack ? (
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-[#141418] border border-white/10 flex items-center justify-center text-rose-400">
              ♪
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-200">Audio Deck Ready</p>
              <p className="font-mono text-[11px] text-zinc-500">Hit play on any track in the feed</p>
            </div>
          </div>
          <Link
            href="/music"
            className="rounded-lg bg-[#141418] border border-white/10 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-white/30 transition"
          >
            Polls &amp; Drops →
          </Link>
        </div>
      ) : (
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0 w-1/3">
            <div className="h-11 w-11 shrink-0 rounded-lg bg-zinc-900 border border-white/15 flex items-center justify-center font-bold text-white text-sm">
              {currentTrack.title.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{currentTrack.title}</p>
              <p className="truncate font-mono text-[11px] text-zinc-400">@{currentTrack.artist}</p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1.5 flex-1 max-w-md">
            <button
              onClick={togglePlay}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black hover:bg-zinc-200 transition text-xs font-bold"
            >
              {isPlaying ? "❚❚" : "▶"}
            </button>
            <div className="flex items-center gap-2 w-full">
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                {formatTime(progress)}
              </span>
              <div
                className="h-1.5 flex-1 rounded-full bg-white/10 cursor-pointer overflow-hidden"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  seek(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
                }}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-400 via-sky-400 to-lime-300 transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          <div className="hidden sm:flex justify-end w-1/3">
            {currentTrack.tag && (
              <span className="rounded-md bg-white/5 border border-white/10 px-2.5 py-1 font-mono text-[10px] text-zinc-300">
                {currentTrack.tag}
              </span>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}