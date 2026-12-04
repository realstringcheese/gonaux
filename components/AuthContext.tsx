"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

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
  openEditor: () => void;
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
        className={`${dims} shrink-0 rounded-full object-cover border border-[#f2ede4]/20`}
      />
    );
  }
  return (
    <div
      className={`${dims} shrink-0 rounded-full bg-gradient-to-br from-sky-400/30 via-pink-400/30 to-amber-300/30 border border-[#f2ede4]/20 flex items-center justify-center font-semibold text-[#f2ede4]`}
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
  const [editorOpen, setEditorOpen] = useState(false);
  const [memberProfile, setMemberProfile] = useState<UserProfile | null>(null);

  // Auth form state
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Editor state
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [editMsg, setEditMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingPfp, setUploadingPfp] = useState(false);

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

  const openEditor = () => {
    if (!profile) {
      setAuthOpen(true);
      return;
    }
    setEditName(profile.username);
    setEditBio(profile.bio || "");
    setEditArtist(profile.fav_artist || "");
    setEditMsg("");
    setEditorOpen(true);
  };

  const openMember = async (userId: string) => {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (data) setMemberProfile(data as UserProfile);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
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
        if (data.user) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            username: clean,
            username_updated_at: new Date().toISOString(),
          });
          await syncProfile(data.user);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
      setAuthOpen(false);
      setEmail("");
      setPassword("");
      setHandle("");
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePfpUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 3 * 1024 * 1024) {
      setEditMsg("Image must be under 3MB.");
      return;
    }

    setUploadingPfp(true);
    setEditMsg("");
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      await supabase.from("profiles").update({ avatar_url: urlData.publicUrl }).eq("id", user.id);
      await syncProfile(user);
      setEditMsg("Avatar updated.");
    } catch (err: unknown) {
      setEditMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingPfp(false);
    }
  };

  const daysUntilNameChange = (() => {
    if (!profile?.username_updated_at) return 0;
    const elapsed = Date.now() - new Date(profile.username_updated_at).getTime();
    const week = 7 * 24 * 60 * 60 * 1000;
    return elapsed >= week ? 0 : Math.ceil((week - elapsed) / (24 * 60 * 60 * 1000));
  })();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setSaving(true);
    setEditMsg("");

    try {
      const cleanNew = editName.trim().toLowerCase().replace(/[^a-z0-9_.]/g, "");
      const changingName = cleanNew !== profile.username.toLowerCase();

      if (changingName) {
        if (cleanNew.length < 2 || cleanNew.length > 20) {
          throw new Error("Username must be 2–20 characters.");
        }
        if (daysUntilNameChange > 0) {
          throw new Error(`You can change your username again in ${daysUntilNameChange} day(s).`);
        }
        const { data: taken } = await supabase
          .from("profiles")
          .select("id")
          .ilike("username", cleanNew)
          .neq("id", user.id)
          .maybeSingle();

        if (taken) {
          throw new Error(`@${cleanNew} is already taken.`);
        }
      }

      const updates: Record<string, unknown> = {
        bio: editBio.trim().slice(0, 160),
        fav_artist: editArtist.trim().slice(0, 50),
      };
      if (changingName) {
        updates.username = cleanNew;
        updates.username_updated_at = new Date().toISOString();
      }

      const { error } = await supabase.from("profiles").update(updates).eq("id", user.id);
      if (error) throw error;

      await syncProfile(user);
      setEditMsg("Profile saved.");
    } catch (err: unknown) {
      setEditMsg(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        openAuth: () => setAuthOpen(true),
        openEditor,
        openMember,
        signOut: async () => {
          await supabase.auth.signOut();
          setEditorOpen(false);
        },
        refreshProfile: () => syncProfile(user),
      }}
    >
      {children}

      {/* Sign Up / Sign In Modal */}
      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md sleeve-card p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="font-editorial text-3xl text-[#f2ede4]">
                  {mode === "signup" ? "Pull up a chair." : "Welcome back."}
                </h2>
                <p className="text-xs text-[#9e978e] mt-1">
                  Claim a unique @name to chat, vote &amp; share music.
                </p>
              </div>
              <button
                onClick={() => setAuthOpen(false)}
                className="text-xs text-[#9e978e] hover:text-[#f2ede4] px-2 py-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 border-b border-[#f2ede4]/10 pb-4 mb-5">
              <button
                type="button"
                onClick={() => { setMode("signup"); setAuthError(""); }}
                className={`py-2 text-xs font-medium rounded-full transition ${
                  mode === "signup" ? "bg-[#f2ede4] text-[#0b0a0d]" : "text-[#9e978e] hover:text-white"
                }`}
              >
                New Member
              </button>
              <button
                type="button"
                onClick={() => { setMode("signin"); setAuthError(""); }}
                className={`py-2 text-xs font-medium rounded-full transition ${
                  mode === "signin" ? "bg-[#f2ede4] text-[#0b0a0d]" : "text-[#9e978e] hover:text-white"
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs text-[#9e978e] mb-1">Unique @username</label>
                  <input
                    type="text"
                    required
                    placeholder="slayrfan"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2.5 text-sm text-[#f2ede4] placeholder-zinc-600 focus:border-sky-300/60 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-[#9e978e] mb-1">Email</label>
                <input
                  type="email"
                  required
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2.5 text-sm text-[#f2ede4] placeholder-zinc-600 focus:border-pink-300/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9e978e] mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2.5 text-sm text-[#f2ede4] placeholder-zinc-600 focus:border-amber-200/60 focus:outline-none"
                />
              </div>

              {authError && (
                <p className="border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#f2ede4] py-3 text-xs font-semibold tracking-wide text-[#0b0a0d] hover:bg-white transition disabled:opacity-50"
              >
                {submitting ? "Connecting..." : mode === "signup" ? "Create Account" : "Enter Lounge"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Account / Profile Editor Modal */}
      {editorOpen && profile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md sleeve-card p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-editorial text-3xl text-[#f2ede4]">Your Profile</h2>
                <p className="text-xs text-[#9e978e]">Customize how the community sees you.</p>
              </div>
              <button onClick={() => setEditorOpen(false)} className="text-xs text-[#9e978e] hover:text-white">
                ✕
              </button>
            </div>

            <div className="flex items-center gap-4 border-y border-[#f2ede4]/10 py-4">
              <Avatar url={profile.avatar_url} name={profile.username} size="lg" />
              <div className="space-y-1.5">
                <label className="inline-block cursor-pointer rounded-full border border-[#f2ede4]/25 px-3.5 py-1.5 text-xs font-medium text-[#f2ede4] hover:bg-[#f2ede4]/10 transition">
                  {uploadingPfp ? "Uploading..." : "Change PFP"}
                  <input type="file" accept="image/*" onChange={handlePfpUpload} className="hidden" />
                </label>
                <p className="text-[11px] text-[#9e978e]">JPG/PNG/GIF up to 3MB</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-[#9e978e]">Username</label>
                  <span className="text-[11px] text-amber-200/80">
                    {daysUntilNameChange > 0
                      ? `Locked for ${daysUntilNameChange}d`
                      : "Editable (7-day cooldown)"}
                  </span>
                </div>
                <input
                  type="text"
                  value={editName}
                  disabled={daysUntilNameChange > 0}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border border-[#f2ede4]/15 bg-black/40 px-3 py-2 text-sm text-[#f2ede4] disabled:opacity-50 focus:border-sky-300/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9e978e] mb-1">Current Rotation / Fav Artist</label>
                <input
                  type="text"
                  maxLength={50}
                  placeholder="e.g. WLR v1, Slayr, OsamaSon"
                  value={editArtist}
                  onChange={(e) => setEditArtist(e.target.value)}
                  className="w-full border border-[#f2ede4]/15 bg-black/40 px-3 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:border-pink-300/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9e978e] mb-1">Bio</label>
                <textarea
                  rows={2}
                  maxLength={160}
                  placeholder="Tell people what you listen to..."
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full border border-[#f2ede4]/15 bg-black/40 px-3 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none resize-none"
                />
              </div>

              {editMsg && <p className="text-xs text-sky-300">{editMsg}</p>}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => supabase.auth.signOut().then(() => setEditorOpen(false))}
                  className="text-xs text-rose-300 hover:underline"
                >
                  Sign out
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#f2ede4] px-5 py-2 text-xs font-semibold text-[#0b0a0d] hover:bg-white transition"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clickable Member Card Modal */}
      {memberProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setMemberProfile(null)}
        >
          <div
            className="w-full max-w-sm sleeve-card p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <Avatar url={memberProfile.avatar_url} name={memberProfile.username} size="lg" />
                <div>
                  <h3 className="text-base font-bold text-[#f2ede4]">@{memberProfile.username}</h3>
                  {memberProfile.fav_artist && (
                    <p className="text-xs text-sky-300 mt-0.5">Spinning: {memberProfile.fav_artist}</p>
                  )}
                </div>
              </div>
              <button onClick={() => setMemberProfile(null)} className="text-xs text-[#9e978e] hover:text-white">
                ✕
              </button>
            </div>
            <p className="text-sm text-[#f2ede4]/80 leading-relaxed border-t border-[#f2ede4]/10 pt-3">
              {memberProfile.bio || "No bio yet — just here for the music."}
            </p>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}