import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { PlayerProvider, PlayerBar } from "../components/MusicPlayer";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "GONAUX // UNDERGROUND MUSIC ARCHIVE",
  description: "Local files vault, album ratings, live rooms, and underground drops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[#050505] text-zinc-100 antialiased bg-grain min-h-screen flex flex-col">
        <PlayerProvider>
          <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#050505]/90 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
              <div className="flex items-center gap-6">
                <Link href="/" className="flex items-center gap-2.5">
                  <span className="h-2 w-2 bg-rose-600 animate-pulse" />
                  <span className="font-mono text-sm font-bold tracking-[0.2em] text-white">
                    GONAUX
                  </span>
                </Link>
                <nav className="hidden md:flex items-center gap-6 font-mono text-xs text-zinc-400">
                  <Link href="/vault" className="hover:text-white transition">
                    01_VAULT
                  </Link>
                  <Link href="/polls" className="hover:text-white transition">
                    02_POLLS
                  </Link>
                  <Link href="/rooms" className="hover:text-white transition">
                    03_ROOMS
                  </Link>
                  <Link href="/promo" className="hover:text-white transition">
                    04_PROMO
                  </Link>
                </nav>
              </div>

              <div className="flex items-center gap-3">
                <span className="hidden sm:inline-flex items-center gap-1.5 border border-zinc-800 px-2.5 py-1 font-mono text-[11px] text-zinc-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  142 ONLINE
                </span>
                <button className="border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-rose-600 hover:text-white">
                  SIGN IN
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 pb-24">{children}</main>
          <PlayerBar />
        </PlayerProvider>
      </body>
    </html>
  );
}