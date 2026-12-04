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

  if (!currentTrack) {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 hidden sm:flex items-center gap-3 rounded-full glass-card px-4 py-2 text-xs text-zinc-400 shadow-lg">
        <span className="h-2 w-2 rounded-full prism-line" />
        <span>Stream ready</span>
        <span className="text-zinc-600">•</span>
        <Link href="/music" className="text-zinc-200 hover:text-cyan-300 transition">
          Drop or play a track →
        </Link>
      </div>
    );
  }

  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-3xl z-30 overflow-hidden rounded-2xl glass-card shadow-2xl">
      <div
        className="h-1 w-full bg-white/10 cursor-pointer"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          seek(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
        }}
      >
        <div className="h-full prism-line transition-all duration-150" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex items-center justify-between px-4 py-3 gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={togglePlay}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-black transition hover:scale-105"
          >
            {isPlaying ? (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
                <rect x="2" y="1" width="3.5" height="12" rx="1" />
                <rect x="8.5" y="1" width="3.5" height="12" rx="1" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
                <polygon points="3,1 13,7 3,13" />
              </svg>
            )}
          </button>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{currentTrack.title}</p>
            <p className="truncate text-xs text-zinc-400">@{currentTrack.artist}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-end gap-1 h-4">
            {[45, 90, 60, 100, 50, 80].map((h, i) => (
              <span
                key={i}
                className={`w-[2.5px] rounded-full transition-all ${
                  isPlaying ? "prism-line animate-pulse" : "bg-zinc-600"
                }`}
                style={{ height: isPlaying ? `${h}%` : "25%", animationDelay: `${i * 110}ms` }}
              />
            ))}
          </div>
          <span className="text-xs text-zinc-400 tabular-nums">
            {formatTime(progress)} / {formatTime(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}