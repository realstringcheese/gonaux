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
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 hidden sm:flex items-center gap-3 rounded-md sleeve-card px-4 py-2 font-mono text-[11px] text-zinc-400 shadow-xl">
        <span className="h-2 w-2 rounded-full bg-cyan-400" />
        <span>AUDIO DECK READY</span>
        <span className="text-zinc-600">//</span>
        <Link href="/music" className="text-white hover:text-cyan-400 transition">
          STREAM OR UPLOAD TRACK →
        </Link>
      </div>
    );
  }

  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-2xl z-30 rounded-lg sleeve-card overflow-hidden shadow-2xl">
      <div
        className="h-1 w-full bg-white/10 cursor-pointer"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          seek(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
        }}
      >
        <div
          className="h-full bg-gradient-to-r from-cyan-400 via-rose-500 to-lime-400 transition-all duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between px-4 py-3 gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`h-9 w-9 rounded-full border border-white/25 bg-gradient-to-tr from-cyan-500/30 via-rose-500/30 to-lime-400/30 flex items-center justify-center shrink-0 ${
              isPlaying ? "vinyl-spin" : ""
            }`}
          >
            <div className="h-2.5 w-2.5 rounded-full bg-black border border-white/40" />
          </div>

          <button
            onClick={togglePlay}
            className="rounded-md bg-white px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase text-black shrink-0 hover:bg-cyan-300 transition"
          >
            {isPlaying ? "PAUSE" : "PLAY"}
          </button>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{currentTrack.title}</p>
            <p className="truncate font-mono text-xs text-zinc-400">@{currentTrack.artist}</p>
          </div>
        </div>

        <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
          {formatTime(progress)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  );
}