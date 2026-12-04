"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthContext";
import { ChatWidget } from "./ChatWidget";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/feed", label: "Feed" },
  { href: "/music", label: "Music & Polls" },
  { href: "/vault", label: "Vault" },
  { href: "/chat", label: "Chat" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, username, openAuth, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#070709]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 gap-3">
          {/* Brand + Star Flare */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              className="transition-transform duration-500 group-hover:rotate-45"
            >
              <defs>
                <linearGradient id="starGrad" x1="0" y1="0" x2="24" y2="24">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="50%" stopColor="#ec4899" />
                  <stop offset="100%" stopColor="#a3e635" />
                </linearGradient>
              </defs>
              <path
                d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z"
                fill="url(#starGrad)"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              gonaux
            </span>
          </Link>

          {/* Center Nav */}
          <nav className="hidden md:flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    active ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-cyan-400/50 transition"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live Chat</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-block rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-cyan-300">
                  @{username || "user"}
                </span>
                <button
                  onClick={signOut}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-400 hover:text-white transition"
                >
                  Out
                </button>
              </div>
            ) : (
              <button
                onClick={openAuth}
                className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:opacity-90 transition"
              >
                Join
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto px-4 pb-2.5">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-medium ${
                  active ? "bg-white text-black" : "bg-white/5 text-zinc-400"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Slide-Over Live Chat Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="relative h-full w-full max-w-md border-l border-white/10 bg-[#09090d] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-display text-sm font-bold text-white">Live Rooms</span>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-zinc-400 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <ChatWidget compact />
            </div>
          </div>
        </div>
      )}
    </>
  );
}