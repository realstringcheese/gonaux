import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../components/AuthContext";
import { PlayerProvider, PlayerBar } from "../components/MusicPlayer";
import { AppShell } from "../components/AppShell";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "gonaux — Underground Music Community",
  description: "Local files vault, album polls, creator drops, and live studio rooms.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="bg-[#111114] text-zinc-100 antialiased">
        <AuthProvider>
          <PlayerProvider>
            <AppShell>{children}</AppShell>
            <PlayerBar />
          </PlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}