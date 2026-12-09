"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "../../components/AuthContext";
import { useToast } from "../../components/ToastContext";

const OFFICIAL_FOLDERS = [
  {
    id: "wlr-v1",
    title: "Whole Lotta Red [V1]",
    artist: "Playboi Carti",
    era: "2018–2019 Sessions",
    notes: "Official gonaux Drive folder — tagged MP3s ready for Spotify Local Files.",
    driveUrl: "https://drive.google.com/drive/u/7/folders/19QlT5sB6Hqc3j28zJdTV6_UmNb4udBLm",
  },
  {
    id: "16-29",
    title: "16*29",
    artist: "Playboi Carti & Lil Uzi Vert",
    era: "Collaborative Sessions",
    notes: "Official gonaux Drive folder — cleanly tagged tracks for mobile & desktop sync.",
    driveUrl: "https://drive.google.com/drive/u/7/folders/13Ou6k2IIFLgvjdnXO7tNwMC02XeYU_yy",
  },
];

const GUIDES = {
  desktop: [
    "Download the folder from above and extract/unzip it somewhere permanent (like Music/Local Files).",
    "Open Spotify Desktop -> click your profile picture -> Settings.",
    "Scroll to Your Library and toggle Show Local Files ON.",
    "Click Add a source and pick your unzipped folder.",
    "Go to Your Library -> Local Files and add the songs into a playlist.",
  ],
  iphone: [
    "Add the songs to a Spotify playlist on PC/Mac first (or drop MP3s into Files app -> On My iPhone -> Spotify).",
    "Connect your iPhone and computer to the exact same Wi-Fi network.",
    "On iPhone Spotify -> Settings -> Local Files -> turn Local audio files ON.",
    "Open the playlist and tap Download so they save offline to your phone.",
  ],
  android: [
    "Download the folder and unzip the MP3s into your phone's Music folder.",
    "Open Spotify -> profile picture -> Settings and privacy.",
    "Scroll to Local Files and toggle Show audio files from this device ON.",
    "Your songs will show up under Your Library -> Local Files.",
  ],
};

interface FanFolder {
  id: string;
  user_id: string;
  username: string;
  title: string;
  artist: string;
  folder_url: string;
  notes: string | null;
  created_at: string;
}

interface FolderUpvote {
  user_id: string;
  folder_id: string;
}

export default function VaultPage() {
  const { user, profile, openAuth, openMember } = useAuth();
  const { showToast } = useToast();
  const [platform, setPlatform] = useState<"desktop" | "iphone" | "android">("desktop");

  const [fanFolders, setFanFolders] = useState<FanFolder[]>([]);
  const [upvotes, setUpvotes] = useState<FolderUpvote[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [folderUrl, setFolderUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [formErr, setFormErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadFolders = async () => {
    const [{ data }, { data: uvData }] = await Promise.all([
      supabase.from("fan_folders").select("*").order("created_at", { ascending: false }).limit(40),
      supabase.from("folder_upvotes").select("user_id, folder_id"),
    ]);

    const list = (data as FanFolder[]) || [];
    setFanFolders(list);
    setUpvotes((uvData as FolderUpvote[]) || []);

    const ids = Array.from(new Set(list.map((f) => f.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("*").in("id", ids);
      if (profs) {
        const map: Record<string, UserProfile> = {};
        (profs as UserProfile[]).forEach((p) => { map[p.id] = p; });
        setProfilesMap(map);
      }
    }
  };

  useEffect(() => {
    loadFolders();
  }, []);

  const handleSubmitFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return openAuth();
    if (profile?.is_banned) {
      setFormErr("Your account is suspended.");
      return;
    }
    setFormErr("");

    const cleanUrl = folderUrl.trim();
    if (!cleanUrl.startsWith("https://") && !cleanUrl.startsWith("http://")) {
      setFormErr("Folder link must start with https:// or http://");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("fan_folders").insert({
      user_id: user.id,
      username: profile?.username || "member",
      title: title.trim(),
      artist: artist.trim(),
      folder_url: cleanUrl,
      notes: notes.trim() || null,
    });

    if (error) {
      setFormErr(error.message);
    } else {
      setTitle("");
      setArtist("");
      setFolderUrl("");
      setNotes("");
      setShowForm(false);
      showToast("Folder shared!");
      loadFolders();
    }
    setSubmitting(false);
  };

  const toggleUpvote = async (folderId: string) => {
    if (!user) return openAuth();
    const already = upvotes.some((u) => u.folder_id === folderId && u.user_id === user.id);
    if (already) {
      setUpvotes((prev) => prev.filter((u) => !(u.folder_id === folderId && u.user_id === user.id)));
      await supabase.from("folder_upvotes").delete().eq("folder_id", folderId).eq("user_id", user.id);
    } else {
      setUpvotes((prev) => [...prev, { folder_id: folderId, user_id: user.id }]);
      await supabase.from("folder_upvotes").insert({ folder_id: folderId, user_id: user.id });
    }
  };

  const deleteFolder = async (id: string) => {
    setFanFolders((prev) => prev.filter((f) => f.id !== id));
    await supabase.from("fan_folders").delete().eq("id", id);
    showToast("Folder deleted");
  };

  const sortedFanFolders = [...fanFolders].sort((a, b) => {
    const aVotes = upvotes.filter((u) => u.folder_id === a.id).length;
    const bVotes = upvotes.filter((u) => u.folder_id === b.id).length;
    if (bVotes !== aVotes) return bVotes - aVotes;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-sky-400">
          Leaked &amp; Unreleased Archives
        </span>
        <h1 className="text-2xl font-bold text-white mt-0.5">Music Folders</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Official gonaux local-files packs plus community-shared folders sorted by upvotes.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
          Official Gonaux Folders
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {OFFICIAL_FOLDERS.map((pack) => (
            <div key={pack.id} className="surface-card p-5 flex flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <span className="inline-block rounded-md bg-rose-500/15 border border-rose-400/30 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                  Official • {pack.era}
                </span>
                <h3 className="text-lg font-bold text-white pt-1">{pack.title}</h3>
                <p className="text-xs font-medium text-zinc-400">{pack.artist}</p>
                <p className="text-xs text-zinc-300 pt-1 leading-relaxed">{pack.notes}</p>
              </div>

              {pack.driveUrl ? (
                <a
                  href={pack.driveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-center rounded-xl bg-white py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
                >
                  Open Drive Folder →
                </a>
              ) : (
                <span className="text-center rounded-xl border border-white/10 bg-[#0b0b0e] py-2.5 text-xs font-medium text-zinc-400">
                  Add Drive URL in app/vault/page.tsx
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Community Fan Folders
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Upvote the cleanest packs or share links to your own local files folders.
            </p>
          </div>
          {!profile?.is_banned && (
            <button
              onClick={() => (user ? setShowForm((v) => !v) : openAuth())}
              className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition shrink-0"
            >
              {showForm ? "Cancel" : "+ Share Folder Link"}
            </button>
          )}
        </div>

        {showForm && (
          <form onSubmit={handleSubmitFolder} className="surface-card p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={80}
                placeholder="Folder name (e.g. Carti V2 Sessions)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none"
              />
              <input
                type="text"
                required
                maxLength={60}
                placeholder="Artist(s)"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none"
              />
            </div>
            <input
              type="url"
              required
              placeholder="Folder link (https://drive.google.com/...)"
              value={folderUrl}
              onChange={(e) => setFolderUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
            />
            <input
              type="text"
              maxLength={140}
              placeholder="Notes (track count, tagged/untagged, quality...)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
            />
            {formErr && <p className="text-xs text-rose-400">{formErr}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200"
            >
              {submitting ? "Posting..." : "Post Folder"}
            </button>
          </form>
        )}

        {sortedFanFolders.length === 0 ? (
          <div className="surface-card p-6 text-center text-xs text-zinc-400">
            No fan folders shared yet. Click &ldquo;+ Share Folder Link&rdquo; to post the first one.
          </div>
        ) : (
          <div className="space-y-3">
            {sortedFanFolders.map((f) => {
              const p = profilesMap[f.user_id];
              const name = p?.username || f.username;
              const fVotes = upvotes.filter((u) => u.folder_id === f.id);
              const upvotedByMe = Boolean(user && fVotes.some((u) => u.user_id === user.id));

              return (
                <div
                  key={f.id}
                  className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      onClick={() => toggleUpvote(f.id)}
                      className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition shrink-0 ${
                        upvotedByMe
                          ? "border-lime-400/50 bg-lime-400/15 text-lime-300"
                          : "border-white/10 bg-[#0b0b0e] text-zinc-400 hover:text-white"
                      }`}
                    >
                      <span>▲</span>
                      <span>{fVotes.length}</span>
                    </button>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-lime-400/10 border border-lime-400/25 px-2 py-0.5 text-xs font-semibold text-lime-300">
                          Fan Folder
                        </span>
                        <span className="text-xs font-medium text-zinc-400 truncate">{f.artist}</span>
                      </div>
                      <h3 className="text-sm font-bold text-white truncate">{f.title}</h3>
                      {f.notes && <p className="text-xs text-zinc-400">{f.notes}</p>}
                      <button
                        onClick={() => openMember(f.user_id, name)}
                        className="flex items-center gap-1.5 pt-1"
                      >
                        <Avatar url={p?.avatar_url} name={name} size="sm" />
                        <UsernameTag username={name} isAdmin={p?.is_admin} nameColor={p?.name_color} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {profile?.is_admin && (
                      <button
                        onClick={() => deleteFolder(f.id)}
                        className="rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                      >
                        Delete
                      </button>
                    )}
                    <a
                      href={f.folder_url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-white/10 bg-[#0b0b0e] px-4 py-2 text-xs font-semibold text-white hover:border-white/30 transition text-center"
                    >
                      Open Folder →
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Spotify Local Files Guide</h2>
            <p className="text-xs text-zinc-400">Select your device for quick setup steps.</p>
          </div>
          <div className="flex gap-1.5">
            {(["desktop", "iphone", "android"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPlatform(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  platform === p ? "bg-white text-black" : "bg-[#0b0b0e] text-zinc-400 hover:text-white"
                }`}
              >
                {p === "iphone" ? "iPhone" : p === "desktop" ? "PC / Mac" : "Android"}
              </button>
            ))}
          </div>
        </div>

        <ol className="space-y-3">
          {GUIDES[platform].map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white">
                {i + 1}
              </span>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed pt-0.5">{step}</p>
            </li>
          ))}
        </ol>

        <div className="border-t border-white/[0.08] pt-3 flex items-center justify-between text-xs text-zinc-400">
          <span>Need help syncing?</span>
          <Link href="/chat" className="font-semibold text-sky-400 hover:underline">
            Ask in Community Chat →
          </Link>
        </div>
      </section>
    </div>
  );
}