"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UsernameTag } from "../../components/AuthContext";

const RESERVED_NAMES = ["gonaux", "admin", "moderator", "official", "staff"];

const PROFILE_THEMES = [
  { id: "obsidian", label: "Obsidian Dark", dot: "bg-zinc-500" },
  { id: "crimson", label: "Crimson Dusk", dot: "bg-rose-500" },
  { id: "frost", label: "Frost Sky", dot: "bg-sky-400" },
  { id: "acid", label: "Acid Lime", dot: "bg-lime-400" },
  { id: "violet", label: "Ultraviolet", dot: "bg-purple-500" },
];

const NAME_COLORS = [
  "#38bdf8",
  "#fb7185",
  "#a3e635",
  "#c084fc",
  "#fbbf24",
  "#f472b6",
  "#f4f4f5",
];

export default function SettingsPage() {
  const { user, profile, loading, siteTheme, toggleSiteTheme, openAuth, refreshProfile, signOut } =
    useAuth();

  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [profileTheme, setProfileTheme] = useState("obsidian");
  const [profileLayout, setProfileLayout] = useState("rounded");
  const [nameColor, setNameColor] = useState("#38bdf8");
  const [showFollows, setShowFollows] = useState(true);

  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingPfp, setUploadingPfp] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.username);
      setEditBio(profile.bio || "");
      setEditArtist(profile.fav_artist || "");
      setProfileTheme(profile.profile_theme || "obsidian");
      setProfileLayout(profile.profile_layout || "rounded");
      setNameColor(profile.name_color || "#38bdf8");
      setShowFollows(profile.show_follows !== false);
    } else if (user) {
      setEditName(`user_${user.id.slice(0, 5)}`);
    }
  }, [profile, user]);

  if (loading) {
    return <div className="py-12 text-center font-mono text-xs text-zinc-400">Loading settings...</div>;
  }

  if (!user) {
    return (
      <div className="surface-card p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Account Settings</h1>
        <p className="text-sm text-zinc-400">
          Sign in or create an account to upload a PFP, banner, and customize your profile.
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

  const uploadImage = async (file: File, bucket: "avatars" | "banners", col: "avatar_url" | "banner_url") => {
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be under 10MB.");
      return;
    }
    bucket === "avatars" ? setUploadingPfp(true) : setUploadingBanner(true);
    setError("");
    setStatus("");

    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path);
      const { error: dbErr } = await supabase.from("profiles").upsert({
        id: user.id,
        username: (editName || profile?.username || `user_${user.id.slice(0, 5)}`).toLowerCase(),
        [col]: urlData.publicUrl,
      });
      if (dbErr) throw dbErr;

      await refreshProfile();
      setStatus(bucket === "avatars" ? "Profile picture updated." : "Banner updated.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      bucket === "avatars" ? setUploadingPfp(false) : setUploadingBanner(false);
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
        profile_theme: profileTheme,
        profile_layout: profileLayout,
        name_color: nameColor,
        show_follows: showFollows,
      };
      if (changingName || !profile?.username_updated_at) {
        payload.username_updated_at = new Date().toISOString();
      }

      const { error: upErr } = await supabase.from("profiles").upsert(payload);
      if (upErr) throw upErr;

      await refreshProfile();
      setStatus("Settings saved!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Account &amp; Customization
          </span>
          <h1 className="text-2xl font-bold text-white mt-0.5">Settings</h1>
        </div>
        <div className="flex items-center gap-2">
          {profile?.username && (
            <Link
              href={`/u/${encodeURIComponent(profile.username)}`}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white hover:border-white/35 transition"
            >
              View My Profile →
            </Link>
          )}
          <button
            onClick={signOut}
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Site Appearance */}
      <div className="surface-card p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-white">Site Appearance</h2>
          <p className="text-xs text-zinc-400">Switch gonaux between Dark mode (default) and Light mode.</p>
        </div>
        <button
          onClick={toggleSiteTheme}
          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition shrink-0"
        >
          {siteTheme === "dark" ? "Switch to Light" : "Switch to Dark"}
        </button>
      </div>

      {/* Profile Visuals & Identity */}
      <div className="surface-card p-6 space-y-6">
        {/* Banner Upload */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-zinc-300">Profile Banner</label>
          <div className="relative h-28 rounded-xl overflow-hidden border border-white/10 bg-[#0b0b0e] flex items-center justify-center">
            {profile?.banner_url ? (
              <img src={profile.banner_url} alt="Banner" className="h-full w-full object-cover" />
            ) : (
              <span className="font-mono text-xs text-zinc-500">No custom banner uploaded</span>
            )}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <label className="cursor-pointer rounded-xl bg-white px-4 py-1.5 text-xs font-bold text-black hover:bg-zinc-200 transition">
              {uploadingBanner ? "Uploading..." : "Upload Banner"}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0], "banners", "banner_url")}
                className="hidden"
              />
            </label>
            {profile?.banner_url && (
              <button
                type="button"
                onClick={async () => {
                  await supabase.from("profiles").update({ banner_url: null }).eq("id", user.id);
                  await refreshProfile();
                }}
                className="rounded-xl border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* PFP Upload */}
        <div className="flex items-center gap-4 border-y border-white/10 py-5">
          <Avatar url={profile?.avatar_url} name={editName || "user"} size="lg" />
          <div className="space-y-1.5">
            <label className="inline-block cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition">
              {uploadingPfp ? "Uploading..." : "Upload PFP"}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0], "avatars", "avatar_url")}
                className="hidden"
              />
            </label>
            <p className="font-mono text-[11px] text-zinc-400">PNG, JPG, WEBP, GIF • Max 10MB</p>
          </div>
        </div>

        <form onSubmit={handleSave} autoComplete="off" className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-300">Username</label>
              <span className="font-mono text-[11px] text-sky-400">
                {daysUntilNameChange > 0 ? `Next change in ${daysUntilNameChange}d` : "7-day cooldown ready"}
              </span>
            </div>
            <input
              type="text"
              autoComplete="off"
              value={editName}
              disabled={daysUntilNameChange > 0}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white disabled:opacity-50 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Current Rotation / Fav Artist</label>
              <input
                type="text"
                maxLength={50}
                placeholder="e.g. Playboi Carti, Slayr"
                value={editArtist}
                onChange={(e) => setEditArtist(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Profile Card Style</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["rounded", "sharp", "glass"] as const).map((ly) => (
                  <button
                    key={ly}
                    type="button"
                    onClick={() => setProfileLayout(ly)}
                    className={`rounded-lg py-2 text-xs capitalize border transition ${
                      profileLayout === ly
                        ? "border-white bg-white text-black font-bold"
                        : "border-white/10 bg-[#0b0b0e] text-zinc-400"
                    }`}
                  >
                    {ly}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-2">Profile Color Theme</label>
            <div className="flex flex-wrap gap-2">
              {PROFILE_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTheme(t.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs border transition ${
                    profileTheme === t.id
                      ? "border-white bg-white/10 text-white font-semibold"
                      : "border-white/10 bg-[#0b0b0e] text-zinc-400"
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${t.dot}`} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-zinc-300">Username Color (Chat &amp; Feed)</label>
              <UsernameTag
                username={editName || "preview"}
                isAdmin={profile?.is_admin}
                nameColor={nameColor}
              />
            </div>
            {profile?.is_admin ? (
              <p className="text-xs text-zinc-400">
                Admin accounts automatically display the pulsing rainbow name effect.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {NAME_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNameColor(hex)}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      nameColor === hex ? "border-white scale-110" : "border-transparent opacity-75"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Bio</label>
            <textarea
              rows={3}
              maxLength={160}
              placeholder="What are you listening to?"
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none resize-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={showFollows}
              onChange={(e) => setShowFollows(e.target.checked)}
            />
            Allow the public to view my followers &amp; following lists
          </label>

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