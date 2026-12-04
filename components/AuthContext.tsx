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
    size === "sm" ? "h-7 w-7 text-[11px]" : size === "lg" ? "h-16 w-16 text-xl" : "h-9 w-9 text-xs";
  const initial = (name || "?").charAt(0).toUpperCase();

  if (url) {
    return (
      <img
        src={url}
        alt={name || "avatar"}
        className={`${dims} shrink-0 rounded-full object-cover border border-white/25`}
      />
    );
  }
  return (
    <div
      className={`${dims} shrink-0 rounded-full bg-gradient-to-br from-cyan-500/40 via-rose-500/40 to-lime-400/30 border border-white/20 flex items-center justify-center font-bold text-white`}
    >
      {initial}
    </div>
  );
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
    const { data } = await supabase.from("profiles").select("*").eq("id", u.id).maybeSingle();
    if (data) {
      setProfile(data as UserProfile);
    } else {
      const base =
        ((u.user_metadata?.username as string) || u.email?.split("@")[0] || "listener")
          .toLowerCase()
          .replace(/[^a-z0-9_.]/g, "") || `user_${u.id.slice(0, 5)}`;

      const { data: taken } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", base)
        .maybeSingle();

      const uniqueName = taken ? `${base}_${u.id.slice(0, 4)}` : base;
      const { data: created } = await supabase
        .from("profiles")
        .upsert({ id: u.id, username: uniqueName, username_updated_at: new Date().toISOString() })
        .select()
        .single();
      if (created) setProfile(created as UserProfile);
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
      setAuthError(
        "Database keys aren't active in this Vercel build yet. Verify NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel and click Redeploy."
      );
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

        if (existing) {
          throw new Error(`@${clean} is already taken. Pick another name.`);
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: clean } },
        });
        if (error) throw error;

        if (!data.session) {
          setAuthInfo(
            "Account created! Supabase is waiting on Email Confirmation—turn OFF 'Confirm email' in Supabase -> Auth -> Email (or check your inbox), then Sign In."
          );
          setSubmitting(false);
          return;
        }

        if (data.user) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            username: clean,
            username_updated_at: new Date().toISOString(),
          });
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-lg sleeve-card p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between mb-6">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-cyan-400">
                  GONAUX // ACCESS
                </span>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-white mt-1">
                  {mode === "signup" ? "CLAIM YOUR NAME" : "SIGN IN"}
                </h2>
              </div>
              <button
                onClick={() => setAuthOpen(false)}
                className="text-xs text-zinc-400 hover:text-white px-2 py-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-black/50 p-1 rounded-md border border-white/10 mb-5">
              <button
                type="button"
                onClick={() => { setMode("signup"); setAuthError(""); setAuthInfo(""); }}
                className={`py-2 text-xs font-bold uppercase tracking-wider rounded transition ${
                  mode === "signup" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => { setMode("signin"); setAuthError(""); setAuthInfo(""); }}
                className={`py-2 text-xs font-bold uppercase tracking-wider rounded transition ${
                  mode === "signin" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <div>
                  <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">
                    Unique @username
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="slayrfan"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full rounded-md border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-lime-300 focus:outline-none"
                />
              </div>

              {authError && (
                <p className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {authError}
                </p>
              )}
              {authInfo && (
                <p className="rounded-md border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-xs text-cyan-200">
                  {authInfo}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-white py-3 text-xs font-extrabold uppercase tracking-widest text-black hover:bg-cyan-300 transition disabled:opacity-50"
              >
                {submitting ? "CONNECTING..." : mode === "signup" ? "JOIN COMMUNITY" : "ENTER"}
              </button>
            </form>
          </div>
        </div>
      )}

      {memberProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setMemberProfile(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg sleeve-card p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <Avatar url={memberProfile.avatar_url} name={memberProfile.username} size="lg" />
                <div>
                  <h3 className="font-display text-lg font-bold text-white">@{memberProfile.username}</h3>
                  {memberProfile.fav_artist && (
                    <p className="font-mono text-xs text-cyan-400 mt-0.5">
                      ROTATION: {memberProfile.fav_artist}
                    </p>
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