import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../components/AuthContext";
import { PlayerProvider, PlayerBar } from "../components/MusicPlayer";
import { Navbar } from "../components/Navbar";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "gonaux — Music Community & Local Files Hub",
  description: "Album polls, live community rooms, local files vault, and underground music drops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${spaceGrotesk.variable}`}>
      <body className="bg-[#070709] text-zinc-100 antialiased min-h-screen flex flex-col relative">
        {/* Ambient Prismatic Background Glows */}
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="aura-float absolute -top-32 -left-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-[130px]" />
          <div className="aura-float absolute top-1/4 -right-24 h-[28rem] w-[28rem] rounded-full bg-fuchsia-500/15 blur-[140px]" />
          <div className="aura-float absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-lime-400/10 blur-[130px]" />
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