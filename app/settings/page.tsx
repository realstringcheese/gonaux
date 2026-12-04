"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar } from "../../components/AuthContext";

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
    }
  }, [profile]);

  if (loading) {
    return <div className="mx-auto max-w-2xl px-4 pt-12 text-xs text-zinc-400">Loading settings...</div>;
  }

  if (!user || !profile) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-14">
        <div className="rounded-lg sleeve-card p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-extrabold uppercase text-white">Account Settings</h1>
          <p className="text-sm text-zinc-400">
            Sign in or create a @username to customize your PFP, bio, and rotation.
          </p>
          <button
            onClick={openAuth}
            className="rounded-md bg-white px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-black hover:bg-cyan-300 transition"
          >
            Sign In / Join
          </button>
        </div>
      </div>
    );
  }

  const daysUntilNameChange = (() => {
    if (!profile.username_updated_at) return 0;
    const elapsed = Date.now() - new Date(profile.username_updated_at).getTime();
    const week = 7 * 24 * 60 * 60 * 1000;
    return elapsed >= week ? 0 : Math.ceil((week - elapsed) / (24 * 60 * 60 * 1000));
  })();

  const handlePfpUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError("Image must be under 3MB.");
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
        .update({ avatar_url: urlData.publicUrl })
        .eq("id", user.id);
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
      const changingName = cleanNew !== profile.username.toLowerCase();

      if (changingName) {
        if (cleanNew.length < 2 || cleanNew.length > 20) {
          throw new Error("Username must be 2–20 characters.");
        }
        if (daysUntilNameChange > 0) {
          throw new Error(`Username locked for ${daysUntilNameChange} more day(s).`);
        }
        const { data: taken } = await supabase
          .from("profiles")
          .select("id")
          .ilike("username", cleanNew)
          .neq("id", user.id)
          .maybeSingle();

        if (taken) throw new Error(`@${cleanNew} is already taken.`);
      }

      const updates: Record<string, unknown> = {
        bio: editBio.trim().slice(0, 160),
        fav_artist: editArtist.trim().slice(0, 50),
      };
      if (changingName) {
        updates.username = cleanNew;
        updates.username_updated_at = new Date().toISOString();
      }

      const { error: upErr } = await supabase.from("profiles").update(updates).eq("id", user.id);
      if (upErr) throw upErr;

      await refreshProfile();
      setStatus("Profile saved.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 pt-8 space-y-6">
      <div className="border-b border-white/10 pb-4 flex items-end justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
            ACCOUNT // PROFILE
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white mt-1">
            SETTINGS
          </h1>
        </div>
        <button
          onClick={signOut}
          className="rounded-md border border-rose-500/40 px-3.5 py-1.5 font-mono text-xs text-rose-300 hover:bg-rose-500/10"
        >
          SIGN OUT
        </button>
      </div>

      <div className="rounded-lg sleeve-card p-6 space-y-6">
        <div className="flex items-center gap-4 border-b border-white/10 pb-5">
          <Avatar url={profile.avatar_url} name={profile.username} size="lg" />
          <div className="space-y-1.5">
            <label className="inline-block cursor-pointer rounded-md bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-cyan-300 transition">
              {uploadingPfp ? "Uploading..." : "Upload PFP"}
              <input type="file" accept="image/*" onChange={handlePfpUpload} className="hidden" />
            </label>
            <p className="font-mono text-[11px] text-zinc-500">PNG, JPG, or GIF • Max 3MB</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-mono text-[11px] uppercase text-zinc-400">Unique @username</label>
              <span className="font-mono text-[11px] text-amber-300">
                {daysUntilNameChange > 0
                  ? `NEXT CHANGE IN ${daysUntilNameChange}D`
                  : "7-DAY COOLDOWN READY"}
              </span>
            </div>
            <input
              type="text"
              value={editName}
              disabled={daysUntilNameChange > 0}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white disabled:opacity-50 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">
              Current Rotation / Fav Artist
            </label>
            <input
              type="text"
              maxLength={50}
              placeholder="e.g. Playboi Carti, Slayr, WLR v1"
              value={editArtist}
              onChange={(e) => setEditArtist(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-rose-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-zinc-400 mb-1">Bio</label>
            <textarea
              rows={3}
              maxLength={160}
              placeholder="What are you listening to?"
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none resize-none"
            />
          </div>

          {error && <p className="text-xs text-rose-300">{error}</p>}
          {status && <p className="text-xs text-lime-300">{status}</p>}

          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-white px-6 py-2.5 text-xs font-extrabold uppercase tracking-widest text-black hover:bg-cyan-300 transition"
          >
            {saving ? "SAVING..." : "SAVE PROFILE"}
          </button>
        </form>
      </div>
    </div>
  );
}