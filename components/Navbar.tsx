"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, Avatar } from "./AuthContext";
import { ChatWidget } from "./ChatWidget";

const NAV_LINKS = [
  { href: "/", label: "HOME" },
  { href: "/feed", label: "FEED" },
  { href: "/music", label: "MUSIC" },
  { href: "/vault", label: "VAULT" },
  { href: "/chat", label: "CHAT" },
  { href: "/settings", label: "SETTINGS" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, profile, openAuth } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050507]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="group-hover:rotate-45 transition-transform duration-300">
              <path
                d="M12 1L14.3 9.7L23 12L14.3 14.3L12 23L9.7 14.3L1 12L9.7 9.7L12 1Z"
                fill="#ffffff"
              />
            </svg>
            <span className="font-display text-xl font-extrabold tracking-tighter uppercase text-white">
              GONAUX
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`font-mono text-xs tracking-wider transition ${
                    active ? "text-white font-bold underline underline-offset-8 decoration-cyan-400" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:border-cyan-400 transition"
            >
              <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
              <span>LIVE CHAT</span>
            </button>

            {user ? (
              <Link
                href="/settings"
                className="flex items-center gap-2 rounded-md border border-white/15 bg-white/5 pl-1.5 pr-3 py-1 hover:border-white/40 transition"
              >
                <Avatar url={profile?.avatar_url} name={profile?.username || "user"} size="sm" />
                <span className="hidden sm:inline font-mono text-xs text-white">
                  @{profile?.username || "profile"}
                </span>
              </Link>
            ) : (
              <button
                onClick={openAuth}
                className="rounded-md bg-white px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-black hover:bg-cyan-300 transition"
              >
                SIGN IN
              </button>
            )}
          </div>
        </div>

        <div className="flex md:hidden items-center gap-4 overflow-x-auto px-4 pb-2.5 border-t border-white/5 pt-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`shrink-0 font-mono text-[11px] tracking-wider ${
                pathname === link.href ? "text-cyan-400 font-bold" : "text-zinc-500"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="h-full w-full max-w-md border-l border-white/15 bg-[#050507] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-extrabold uppercase text-white">LIVE ROOMS</span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="rounded-md border border-white/15 px-3 py-1 font-mono text-xs text-zinc-400 hover:text-white"
              >
                CLOSE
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