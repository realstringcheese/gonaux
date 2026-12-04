import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../components/AuthContext";
import { PlayerProvider, PlayerBar } from "../components/MusicPlayer";
import { Navbar } from "../components/Navbar";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "gonaux — listening lounge & archive",
  description: "A music home for local files, live rooms, album ratings, and underground drops.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${instrumentSerif.variable}`}>
      <body className="bg-[#0b0a0d] text-[#f2ede4] antialiased min-h-screen flex flex-col relative paper-grain">
        {/* Painterly airbrush color washes inspired by Slayr cover */}
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-40 -left-28 h-[30rem] w-[30rem] rounded-full bg-sky-400/10 blur-[140px]" />
          <div className="absolute top-1/3 -right-32 h-[32rem] w-[32rem] rounded-full bg-pink-500/10 blur-[150px]" />
          <div className="absolute -bottom-36 left-1/4 h-[26rem] w-[26rem] rounded-full bg-amber-300/[0.07] blur-[140px]" />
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