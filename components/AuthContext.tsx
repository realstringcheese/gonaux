"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

interface AuthContextType {
  user: User | null;
  username: string | null;
  loading: boolean;
  openAuth: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const syncProfile = async (u: User | null) => {
    if (!u) {
      setUsername(null);
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", u.id)
      .maybeSingle();

    if (data?.username) {
      setUsername(data.username);
    } else {
      const fallback =
        (u.user_metadata?.username as string) ||
        u.email?.split("@")[0] ||
        "listener";
      await supabase.from("profiles").upsert({ id: u.id, username: fallback });
      setUsername(fallback);
    }
  };

  useEffect(() => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (mode === "signup") {
        const cleanHandle = handle.trim().toLowerCase().replace(/[^a-z0-9_.]/g, "");
        if (cleanHandle.length < 2) {
          setError("Username must be at least 2 characters.");
          setSubmitting(false);
          return;
        }
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: cleanHandle } },
        });
        if (signUpErr) throw signUpErr;
        if (data.user) {
          await supabase.from("profiles").upsert({ id: data.user.id, username: cleanHandle });
          setUsername(cleanHandle);
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
      }
      setIsOpen(false);
      setEmail("");
      setPassword("");
      setHandle("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{ user, username, loading, openAuth: () => setIsOpen(true), signOut }}
    >
      {children}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl glass-card shadow-2xl">
            <div className="h-[2px] w-full prism-line" />
            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {mode === "signup" ? "Join gonaux" : "Welcome back"}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Chat live, rate albums, and drop tracks.
                  </p>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="h-8 w-8 rounded-full border border-white/10 text-zinc-400 hover:text-white hover:border-white/25 transition"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1 mb-5">
                <button
                  type="button"
                  onClick={() => { setMode("signup"); setError(""); }}
                  className={`rounded-lg py-2 text-xs font-medium transition ${
                    mode === "signup" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("signin"); setError(""); }}
                  className={`rounded-lg py-2 text-xs font-medium transition ${
                    mode === "signin" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === "signup" && (
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">Username</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. cartifan99"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-cyan-400/60 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    placeholder="you@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-pink-400/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-purple-400/60 focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="relative w-full overflow-hidden rounded-xl bg-white py-2.5 text-sm font-semibold text-black transition hover:opacity-90 disabled:opacity-50 mt-2"
                >
                  {submitting
                    ? "Connecting..."
                    : mode === "signup"
                    ? "Enter Community"
                    : "Sign In"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}