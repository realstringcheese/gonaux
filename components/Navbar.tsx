"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, Avatar } from "./AuthContext";
import { ChatWidget } from "./ChatWidget";

const NAV_LINKS = [
  { href: "/", label: "Lounge" },
  { href: "/feed", label: "Feed" },
  { href: "/music", label: "Music & Polls" },
  { href: "/vault", label: "Vault" },
  { href: "/chat", label: "Chat" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, profile, openAuth, openEditor } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#f2ede4]/10 bg-[#0b0a0d]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="group-hover:rotate-45 transition-transform duration-500">
              <path
                d="M12 1L14.2 9.8L23 12L14.2 14.2L12 23L9.8 14.2L1 12L9.8 9.8L12 1Z"
                fill="#f2ede4"
              />
            </svg>
            <span className="font-editorial text-2xl tracking-tight text-[#f2ede4]">gonaux</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-xs tracking-wide transition pb-0.5 ${
                    active
                      ? "text-[#f2ede4] border-b border-[#f2ede4] font-semibold"
                      : "text-[#9e978e] hover:text-[#f2ede4]"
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
              className="flex items-center gap-2 rounded-full border border-[#f2ede4]/20 px-3.5 py-1.5 text-xs text-[#f2ede4] hover:border-sky-300/60 transition"
            >
              <span className="h-2 w-2 rounded-full bg-lime-300 animate-pulse" />
              <span>Rooms</span>
            </button>

            {user && profile ? (
              <button
                onClick={openEditor}
                className="flex items-center gap-2 rounded-full border border-[#f2ede4]/15 bg-[#f2ede4]/5 pl-1 pr-3 py-1 hover:border-[#f2ede4]/35 transition"
              >
                <Avatar url={profile.avatar_url} name={profile.username} size="sm" />
                <span className="hidden sm:inline text-xs font-medium text-[#f2ede4]">
                  @{profile.username}
                </span>
              </button>
            ) : (
              <button
                onClick={openAuth}
                className="rounded-full bg-[#f2ede4] px-4 py-1.5 text-xs font-semibold text-[#0b0a0d] hover:bg-white transition"
              >
                Join
              </button>
            )}
          </div>
        </div>

        <div className="flex md:hidden items-center gap-4 overflow-x-auto px-4 pb-2.5 border-t border-[#f2ede4]/5 pt-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`shrink-0 text-xs ${
                pathname === link.href ? "text-[#f2ede4] font-semibold underline" : "text-[#9e978e]"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
          <div className="h-full w-full max-w-md border-l border-[#f2ede4]/15 bg-[#0b0a0d] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-editorial text-xl text-[#f2ede4]">Live Rooms</span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="rounded-full border border-[#f2ede4]/20 px-3 py-1 text-xs text-[#9e978e] hover:text-[#f2ede4]"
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