"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  fav_artist: string | null;
  username_updated_at: string | null;
  is_admin?: boolean;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  openAuth: () => void;
  openMember: (userId: string) => void;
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
    size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-16 w-16 text-xl" : "h-9 w-9 text-xs";
  const initial = (name || "?").charAt(0).toUpperCase();

  if (url) {
    return (
      <img
        src={url}
        alt={name || "avatar"}
        className={`${dims} shrink-0 rounded-full object-cover border border-white/15`}
      />
    );
  }
  return (
    <div
      className={`${dims} shrink-0 rounded-full bg-gradient-to-br from-amber-500/35 to-violet-500/35 border border-white/15 flex items-center justify-center font-semibold text-zinc-100`}
    >
      {initial}
    </div>
  );
}

function buildFallbackProfile(u: User): UserProfile {
  const raw =
    (u.user_metadata?.username as string) || u.email?.split("@")[0] || "member";
  const clean = raw.toLowerCase().replace(/[^a-z0-9_.]/g, "") || `user_${u.id.slice(0, 5)}`;
  return {
    id: u.id,
    username: clean,
    avatar_url: null,
    bio: "",
    fav_artist: "",
    username_updated_at: null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [authOpen, setAuthOpen] = useState(false);
  const [memberProfile, setMemberProfile] = useState<UserProfile | null>(null);

  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);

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

      const uniqueName = taken ? `${fallback.username}_${u.id.slice(0, 4)}` : fallback.username;

      const { data: created } = await supabase
        .from("profiles")
        .upsert({ id: u.id, username: uniqueName })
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

  const openMember = async (userId: string) => {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (data) setMemberProfile(data as UserProfile);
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
        openAuth: () => {
          setAuthError("");
          setAuthInfo("");
          setAuthOpen(true);
        },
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#24242c] border border-white/10 rounded-[14px] p-6 sm:p-7 shadow-2xl">
            <div className="flex items-start justify-between mb-5">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
                  gonaux studio
                </span>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  {mode === "signup" ? "Join the community" : "Welcome back"}
                </h2>
              </div>
              <button onClick={() => setAuthOpen(false)} className="text-zinc-400 hover:text-white text-sm px-2">
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-[#17171c] p-1 rounded-xl border border-white/5 mb-5">
              <button
                type="button"
                onClick={() => { setMode("signup"); setAuthError(""); setAuthInfo(""); }}
                className={`py-2 text-xs font-semibold rounded-lg transition ${
                  mode === "signup" ? "bg-amber-500 text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => { setMode("signin"); setAuthError(""); setAuthInfo(""); }}
                className={`py-2 text-xs font-semibold rounded-lg transition ${
                  mode === "signin" ? "bg-amber-500 text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Unique @username</label>
                  <input
                    type="text"
                    required
                    placeholder="slayrfan"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#17171c] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Email</label>
                <input
                  type="email"
                  required
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#17171c] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#17171c] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {authError && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {authError}
                </p>
              )}
              {authInfo && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  {authInfo}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-black hover:bg-amber-400 transition disabled:opacity-50"
              >
                {submitting ? "Connecting..." : mode === "signup" ? "Create Account" : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      )}

      {memberProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setMemberProfile(null)}
        >
          <div
            className="w-full max-w-sm bg-[#24242c] border border-white/10 rounded-[14px] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <Avatar url={memberProfile.avatar_url} name={memberProfile.username} size="lg" />
                <div>
                  <h3 className="text-base font-bold text-white">@{memberProfile.username}</h3>
                  {memberProfile.fav_artist && (
                    <span className="inline-block mt-1 rounded-md bg-violet-500/15 border border-violet-500/30 px-2 py-0.5 font-mono text-[10px] text-violet-300">
                      {memberProfile.fav_artist}
                    </span>
                  )}
                </div>
              </div>
              <button onClick={() => setMemberProfile(null)} className="text-xs text-zinc-400 hover:text-white">
                ✕
              </button>
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed border-t border-white/10 pt-3">
              {memberProfile.bio || "No bio yet."}
            </p>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}