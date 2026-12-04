"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from "react";

export interface Track {
  id: string;
  title: string;
  artist: string;
  tag: string;
  duration: number; // seconds
  audioUrl?: string;
}

interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  progress: number;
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
  const [currentTrack, setCurrentTrack] = useState<Track | null>({
    id: "demo-1",
    title: "NEW_ERA_V1 (ROUGH MIX)",
    artist: "prod. kxzu",
    tag: "SELF-PROMO // 148 BPM",
    duration: 158,
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(24);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isPlaying) return;
    if (currentTrack?.audioUrl && audioRef.current) return;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (!currentTrack) return 0;
        return prev >= currentTrack.duration ? 0 : prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, currentTrack]);

  const playTrack = (track: Track) => {
    if (currentTrack?.id === track.id) {
      togglePlay();
      return;
    }
    setCurrentTrack(track);
    setProgress(0);
    setIsPlaying(true);

    if (audioRef.current) {
      if (track.audioUrl) {
        audioRef.current.src = track.audioUrl;
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
  };

  const togglePlay = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (audioRef.current && currentTrack?.audioUrl) {
        next ? audioRef.current.play().catch(() => {}) : audioRef.current.pause();
      }
      return next;
    });
  };

  const seek = (pct: number) => {
    if (!currentTrack) return;
    const newTime = Math.floor((pct / 100) * currentTrack.duration);
    setProgress(newTime);
    if (audioRef.current && currentTrack.audioUrl) {
      audioRef.current.currentTime = newTime;
    }
  };

  return (
    <PlayerContext.Provider value={{ currentTrack, isPlaying, progress, playTrack, togglePlay, seek }}>
      {children}
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current) setProgress(Math.floor(audioRef.current.currentTime));
        }}
        onEnded={() => setIsPlaying(false)}
      />
    </PlayerContext.Provider>
  );
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function PlayerBar() {
  const { currentTrack, isPlaying, progress, togglePlay, seek } = usePlayer();
  if (!currentTrack) return null;

  const pct = currentTrack.duration > 0 ? (progress / currentTrack.duration) * 100 : 0;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-800 bg-[#070708]/95 backdrop-blur-md">
      {/* Clickable progress bar */}
      <div
        className="h-1 w-full bg-zinc-900 cursor-pointer group"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const clickPct = ((e.clientX - rect.left) / rect.width) * 100;
          seek(Math.max(0, Math.min(100, clickPct)));
        }}
      >
        <div
          className="h-full bg-rose-600 transition-all duration-150 group-hover:bg-rose-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-100 transition hover:border-rose-600 hover:text-rose-500"
          >
            {isPlaying ? (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <rect x="2" y="1" width="3.5" height="12" />
                <rect x="8.5" y="1" width="3.5" height="12" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <polygon points="3,1 13,7 3,13" />
              </svg>
            )}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold tracking-tight text-zinc-100">
                {currentTrack.title}
              </span>
              <span className="hidden sm:inline-block border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {currentTrack.tag}
              </span>
            </div>
            <p className="truncate font-mono text-xs text-zinc-500">{currentTrack.artist}</p>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden md:flex items-center gap-1 h-4">
            {[40, 85, 55, 100, 35, 75, 60, 90, 45].map((h, i) => (
              <span
                key={i}
                className={`w-[2px] transition-all duration-300 ${
                  isPlaying ? "bg-rose-600 animate-pulse" : "bg-zinc-700"
                }`}
                style={{ height: isPlaying ? `${h}%` : "25%", animationDelay: `${i * 90}ms` }}
              />
            ))}
          </div>
          <span className="font-mono text-xs text-zinc-400 tabular-nums">
            {formatTime(progress)} / {formatTime(currentTrack.duration)}
          </span>
        </div>
      </div>
    </div>
  );
}