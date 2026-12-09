import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "../components/ToastContext";
import { AuthProvider } from "../components/AuthContext";
import { PlayerProvider, PlayerBar } from "../components/MusicPlayer";
import { AppShell } from "../components/AppShell";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "gonaux — Underground Music Community",
  description: "Local files vault, album polls, creator drops, and live studio rooms.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="bg-[#09090b] text-zinc-100 antialiased">
        <ToastProvider>
          <AuthProvider>
            <PlayerProvider>
              <AppShell>{children}</AppShell>
              <PlayerBar />
            </PlayerProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}