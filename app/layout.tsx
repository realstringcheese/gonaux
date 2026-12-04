import type { Metadata } from "next";
import { Space_Grotesk, Syne, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../components/AuthContext";
import { PlayerProvider, PlayerBar } from "../components/MusicPlayer";
import { Navbar } from "../components/Navbar";

const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-sans" });
const syne = Syne({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "GONAUX // ARCHIVE & LOUNGE",
  description: "Unreleased local files, album polls, underground drops & live rooms.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${syne.variable} ${jetbrains.variable}`}>
      <body className="bg-[#050507] text-white antialiased min-h-screen flex flex-col relative noise-overlay">
        {/* Airbrush color blooms pulled from Slayr artwork */}
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-36 -left-24 h-[28rem] w-[28rem] rounded-full bg-cyan-500/15 blur-[135px]" />
          <div className="absolute top-1/4 -right-28 h-[30rem] w-[30rem] rounded-full bg-rose-500/15 blur-[145px]" />
          <div className="absolute -bottom-32 left-1/3 h-[24rem] w-[24rem] rounded-full bg-lime-400/10 blur-[130px]" />
        </div>

        <AuthProvider>
          <PlayerProvider>
            <Navbar />
            <main className="flex-1 pb-28">{children}</main>
            <PlayerBar />
          </PlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}