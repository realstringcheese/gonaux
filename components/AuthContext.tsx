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
  is_banned?: boolean;
}

const RESERVED_NAMES = ["gonaux", "admin", "moderator", "official", "staff"];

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
      className={`${dims} shrink-0 rounded-full bg-zinc-800 border border-white/15 flex items-center justify-center font-semibold text-zinc-100`}
    >
      {initial}
    </div>
  );
}

function buildFallbackProfile(u: User): UserProfile {
  const raw = (u.user_metadata?.username as string) || `user_${u.id.slice(0, 5)}`;
  let clean = raw.toLowerCase().replace(/[^a-z0-9_.]/g, "") || `user_${u.id.slice(0, 5)}`;
  if (RESERVED_NAMES.includes(clean)) clean = `${clean}_${u.id.slice(0, 4)}`;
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
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);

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

  const openAuth = () => {
    setEmail("");
    setPassword("");
    setHandle("");
    setAuthError("");
    setAuthInfo("");
    setAuthOpen(true);
  };

  const openMember = async (userId: string) => {
    const [{ data: p }, { count: fers }, { count: fing }, { data: rel }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", userId),
      supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", userId),
      user
        ? supabase
            .from("follows")
            .select("follower_id")
            .eq("follower_id", user.id)
            .eq("following_id", userId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (p) {
      setMemberProfile(p as UserProfile);
      setFollowersCount(fers || 0);
      setFollowingCount(fing || 0);
      setIsFollowing(Boolean(rel));
    }
  };

  const toggleFollow = async () => {
    if (!user) return openAuth();
    if (!memberProfile || memberProfile.id === user.id) return;

    if (isFollowing) {
      setIsFollowing(false);
      setFollowersCount((c) => Math.max(0, c - 1));
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", memberProfile.id);
    } else {
      setIsFollowing(true);
      setFollowersCount((c) => c + 1);
      await supabase
        .from("follows")
        .insert({ follower_id: user.id, following_id: memberProfile.id });
    }
  };

  const toggleBanMember = async () => {
    if (!profile?.is_admin || !memberProfile || memberProfile.id === user?.id) return;
    const nextBanned = !memberProfile.is_banned;
    await supabase.from("profiles").update({ is_banned: nextBanned }).eq("id", memberProfile.id);
    setMemberProfile({ ...memberProfile, is_banned: nextBanned });
  };

  const toggleModMember = async () => {
    if (!profile?.is_admin || !memberProfile || memberProfile.id === user?.id) return;
    const nextAdmin = !memberProfile.is_admin;
    await supabase.from("profiles").update({ is_admin: nextAdmin }).eq("id", memberProfile.id);
    setMemberProfile({ ...memberProfile, is_admin: nextAdmin });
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
          <div className="w-full max