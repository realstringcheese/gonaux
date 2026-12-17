"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  fav_artist: string | null;
  username_updated_at: string | null;
  profile_theme?: string | null;
  profile_layout?: string | null;
  name_color?: string | null;
  show_follows?: boolean | null;
  pinned_post_id?: string | null;
  badge?: string | null;
  timeout_until?: string | null;
  timeout_strikes?: number;
  is_mod?: boolean;
  is_admin?: boolean;
  is_owner?: boolean;
  is_banned?: boolean;
  created_at?: string;
}

const RESERVED_NAMES = ["gonaux", "admin", "moderator", "official", "staff"];

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  siteTheme: "dark" | "light";
  toggleSiteTheme: () => void;
  openAuth: () => void;
  openMember: (userId: string, knownUsername?: string) => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function Avatar({
  url,
  name,
  size = "md",
}: {
  url?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-20 w-20 text-2xl" : "h-9 w-9 text-xs";
  const initial = (name || "?").charAt(0).toUpperCase();

  if (url) {
    return (
      <img
        src={url}
        alt={name || "avatar"}
        className={`${dims} shrink-0 rounded-full object-cover border border-white/20`}
      />
    );
  }
  return (
    <div
      className={`${dims} shrink-0 rounded-full bg-zinc-800 border border-white/20 flex items-center justify-center font-semibold text-zinc-100`}
    >
      {initial}
    </div>
  );
}

export function UsernameTag({
  username,
  isAdmin,
  nameColor,
  className = "text-xs font-semibold",
}: {
  username: string;
  isAdmin?: boolean;
  nameColor?: string | null;
  className?: string;
}) {
  return (
    <span
      className={`${className} ${isAdmin ? "rainbow-admin font-bold" : ""}`}
      style={!isAdmin ? { color: nameColor || "#38bdf8" } : undefined}
    >
      @{username}
    </span>
  );
}

function buildFallbackProfile(u: User): UserProfile {
  const raw =
    (u.user_metadata?.username as string) ||
    (u.user_metadata?.preferred_username as string) ||
    (u.user_metadata?.full_name as string) ||
    `user_${u.id.slice(0, 5)}`;
  let clean = raw.toLowerCase().replace(/[^a-z0-9_.]/g, "") || `user_${u.id.slice(0, 5)}`;
  if (RESERVED_NAMES.includes(clean)) clean = `${clean}_${u.id.slice(0, 4)}`;
  return {
    id: u.id,
    username: clean.slice(0, 20),
    avatar_url: (u.user_metadata?.avatar_url as string) || (u.user_metadata?.picture as string) || null,
    banner_url: null,
    bio: "",
    fav_artist: "",
    username_updated_at: null,
    profile_theme: "obsidian",
    profile_layout: "rounded",
    name_color: "#38bdf8",
    show_follows: true,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [siteTheme, setSiteTheme] = useState<"dark" | "light">("dark");

  const [authOpen, setAuthOpen] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("gonaux-theme");
    if (saved === "light") {
      setSiteTheme("light");
      document.documentElement.classList.add("theme-light");
    }
  }, []);

  const toggleSiteTheme = () => {
    setSiteTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("gonaux-theme", next);
      document.documentElement.classList.toggle("theme-light", next === "light");
      return next;
    });
  };

  const syncProfile = async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    const fallback = buildFallbackProfile(u);
    try {
      const { data } = await supabase.from("profiles").select("*").eq("id", u.id).maybeSingle();
      if (data) {
        setProfile(data as UserProfile);
        return;
      }
      const { data: taken } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", fallback.username)
        .maybeSingle();

      const uniqueName = taken ? `${fallback.username}_${u.id.slice(0, 4)}`.slice(0, 20) : fallback.username;
      const { data: created } = await supabase
        .from("profiles")
        .upsert({ id: u.id, username: uniqueName, avatar_url: fallback.avatar_url })
        .select()
        .maybeSingle();

      setProfile((created as UserProfile) || { ...fallback, username: uniqueName });
    } catch {
      setProfile(fallback);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      syncProfile(u).finally(() => setLoading(false));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      syncProfile(u);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const openAuth = () => {
    setEmail("");
    setPassword("");
    setHandle("");
    setAuthError("");
    setAuthInfo("");
    setAuthOpen(true);
  };

  const openMember = async (userId: string, knownUsername?: string) => {
    if (knownUsername) {
      router.push(`/u/${encodeURIComponent(knownUsername)}`);
      return;
    }
    const { data } = await supabase.from("profiles").select("username").eq("id", userId).maybeSingle();
    if (data?.username) {
      router.push(`/u/${encodeURIComponent(data.username)}`);
    }
  };

  const signInWithOAuth = async (provider: "google" | "discord") => {
    setAuthError("");
    if (!isSupabaseConfigured) {
      setAuthError("Supabase keys aren't active in this build.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) setAuthError(error.message);
  };

  const sendPasswordReset = async () => {
    setAuthError("");
    setAuthInfo("");
    if (!email.trim()) {
      setAuthError("Enter your email above first, then click Forgot Password.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) setAuthError(error.message);
    else setAuthInfo("Password reset link sent to your email!");
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthInfo("");
    if (!isSupabaseConfigured) {
      setAuthError("Supabase keys aren't active in this build. Check Vercel env vars & Redeploy.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signup") {
        const clean = handle.trim().toLowerCase().replace(/[^a-z0-9_.]/g, "");
        if (clean.length < 2 || clean.length > 20) {
          throw new Error("Username must be 2–20 letters, numbers, dots, or underscores.");
        }
        if (RESERVED_NAMES.includes(clean)) {
          throw new Error(`@${clean} is reserved and cannot be claimed.`);
        }
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .ilike("username", clean)
          .maybeSingle();
        if (existing) throw new Error(`@${clean} is already taken.`);

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: clean } },
        });
        if (error) throw error;
        if (!data.session) {
          setAuthInfo("Account created! Turn OFF 'Confirm email' in Supabase -> Auth -> Email, then Sign In.");
          setSubmitting(false);
          return;
        }
        if (data.user) {
          await supabase.from("profiles").upsert({ id: data.user.id, username: clean });
          setUser(data.user);
          await syncProfile(data.user);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data.user) {
          setUser(data.user);
          await syncProfile(data.user);
        }
      }
      setAuthOpen(false);
      setEmail("");
      setPassword("");
      setHandle("");
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        siteTheme,
        toggleSiteTheme,
        openAuth,
        openMember,
        signOut: async () => {
          await supabase.auth.signOut();
          setUser(null);
          setProfile(null);
        },
        refreshProfile: () => syncProfile(user),
      }}
    >
      {children}

      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#141418] border border-white/12 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-rose-400">
                  gonaux access
                </span>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  {mode === "signup" ? "Join the community" : "Welcome back"}
                </h2>
              </div>
              <button onClick={() => setAuthOpen(false)} className="text-zinc-400 hover:text-white text-sm px-2">
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => signInWithOAuth("google")}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#0b0b0e] py-2.5 text-xs font-semibold text-white hover:border-white/30 transition"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
                </svg>
                Google
              </button>
              <button
                type="button"
                onClick={() => signInWithOAuth("discord")}
                className="flex items-center justify-center gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/15 py-2.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.64 12.64 0 0 0-.62-1.25.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.67 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.12c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.12c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
                </svg>
                Discord
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="h-[1px] flex-1 bg-white/10" />
              <span className="text-xs font-medium text-zinc-500">or with email</span>
              <span className="h-[1px] flex-1 bg-white/10" />
            </div>

            <div className="grid grid-cols-2 gap-1 bg-[#0b0b0e] p-1 rounded-xl border border-white/[0.06]">
              <button
                type="button"
                onClick={() => { setMode("signup"); setAuthError(""); setAuthInfo(""); setHandle(""); }}
                className={`py-2 text-xs font-semibold rounded-lg transition ${
                  mode === "signup" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => { setMode("signin"); setAuthError(""); setAuthInfo(""); }}
                className={`py-2 text-xs font-semibold rounded-lg transition ${
                  mode === "signin" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} autoComplete="off" className="space-y-3">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Unique username</label>
                  <input
                    type="text"
                    name="gonaux-handle-new"
                    autoComplete="off"
                    required
                    placeholder="username"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Email</label>
                <input
                  type="email"
                  name="gonaux-email-field"
                  autoComplete="off"
                  required
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Password</label>
                <input
                  type="password"
                  name="gonaux-password-field"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>

              {mode === "signin" && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={sendPasswordReset}
                    className="text-xs font-medium text-sky-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {authError && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {authError}
                </p>
              )}
              {authInfo && (
                <p className="rounded-lg border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-xs text-sky-200">
                  {authInfo}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-white py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition disabled:opacity-50"
              >
                {submitting ? "Connecting..." : mode === "signup" ? "Create Account" : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}