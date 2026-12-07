"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar } from "../../components/AuthContext";

const RESERVED_NAMES = ["gonaux", "admin", "moderator", "official", "staff"];

export default function SettingsPage() {
  const { user, profile, loading, openAuth, refreshProfile, signOut } = useAuth();

  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingPfp, setUploadingPfp] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.username);
      setEditBio(profile.bio || "");
      setEditArtist(profile.fav_artist || "");
    } else if (user) {
      setEditName(`user_${user.id.slice(0, 5)}`);
    }
  }, [profile, user]);

  if (loading) {
    return <div className="py-12 text-center font-mono text-xs text-zinc-400">Loading profile...</div>;
  }

  if (!user) {
    return (
      <div className="surface-card p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Account Settings</h1>
        <p className="text-sm text-zinc-400">
          Sign in or create an account to upload a PFP, set your bio, and customize your profile.
        </p>
        <button
          onClick={openAuth}
          className="rounded-xl bg-white px-6 py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
        >
          Sign In / Join
        </button>
      </div>
    );
  }

  const daysUntilNameChange = (() => {
    if (!profile?.username_updated_at) return 0;
    const elapsed = Date.now() - new Date(profile.username_updated_at).getTime();
    const week = 7 * 24 * 60 * 60 * 1000;
    return elapsed >= week ? 0 : Math.ceil((week - elapsed) / (24 * 60 * 60 * 1000));
  })();

  const handlePfpUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be under 10MB.");
      return;
    }

    setUploadingPfp(true);
    setError("");
    setStatus("");
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error: dbErr } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          username: (editName || profile?.username || `user_${user.id.slice(0, 5)}`).toLowerCase(),
          avatar_url: urlData.publicUrl,
        });
      if (dbErr) throw dbErr;

      await refreshProfile();
      setStatus("Profile picture updated.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingPfp(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");

    try {
      const cleanNew = editName.trim().toLowerCase().replace(/[^a-z0-9_.]/g, "");
      if (cleanNew.length < 2 || cleanNew.length > 20) {
        throw new Error("Username must be 2–20 characters.");
      }

      const currentName = (profile?.username || "").toLowerCase();
      const changingName = currentName !== "" && cleanNew !== currentName;

      if (changingName && RESERVED_NAMES.includes(cleanNew) && !profile?.is_admin) {
        throw new Error(`@${cleanNew} is reserved and cannot be claimed.`);
      }

      if (changingName && daysUntilNameChange > 0) {
        throw new Error(`You can change your username again in ${daysUntilNameChange} day(s).`);
      }

      const { data: taken } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", cleanNew)
        .neq("id", user.id)
        .maybeSingle();

      if (taken) throw new Error(`@${cleanNew} is already taken.`);

      const payload: Record<string, unknown> = {
        id: user.id,
        username: cleanNew,
        bio: editBio.trim().slice(0, 160),
        fav_artist: editArtist.trim().slice(0, 50),
      };
      if (changingName || !profile?.username_updated_at) {
        payload.username_updated_at = new Date().toISOString();
      }

      const { error: upErr } = await supabase.from("profiles").upsert(payload);
      if (upErr) throw upErr;

      await refreshProfile();
      setStatus("Profile saved!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Account &amp; Profile
          </span>
          <h1 className="text-2xl font-bold text-white mt-0.5">Settings</h1>
        </div>
        <button
          onClick={signOut}
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
        >
          Sign Out
        </button>
      </div>

      <div className="surface-card p-6 space-y-6">
        <div className="flex items-center gap-4 border-b border-white/10 pb-5">
          <Avatar url={profile?.avatar_url} name={editName || "user"} size="lg" />
          <div className="space-y-1.5">
            <label className="inline-block cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition">
              {uploadingPfp ? "Uploading..." : "Upload PFP"}
              <input type="file" accept="image/*" onChange={handlePfpUpload} className="hidden" />
            </label>
            <p className="font-mono text-[11px] text-zinc-400">PNG, JPG, WEBP, GIF • Max 10MB</p>
          </div>
        </div>

        <form onSubmit={handleSave} autoComplete="off" className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-300">Username</label>
              <span className="font-mono text-[11px] text-sky-400">
                {daysUntilNameChange > 0
                  ? `Next change in ${daysUntilNameChange}d`
                  : "7-day cooldown ready"}
              </span>
            </div>
            <input
              type="text"
              autoComplete="off"
              value={editName}
              disabled={daysUntilNameChange > 0}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white disabled:opacity-50 focus:border-white/35 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Current Rotation / Favorite Artist
            </label>
            <input
              type="text"
              maxLength={50}
              placeholder="e.g. Playboi Carti, Slayr, WLR v1"
              value={editArtist}
              onChange={(e) => setEditArtist(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Bio</label>
            <textarea
              rows={3}
              maxLength={160}
              placeholder="What are you listening to?"
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none resize-none"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}
          {status && <p className="text-xs text-lime-300">{status}</p>}

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-white px-6 py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}