"use client";

import React, { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";

interface AlbumTrackDraft {
  title: string;
  file: File | null;
  link: string;
}

export function PostComposer({
  defaultTab = "text",
  musicCategory = "community",
  allowedTabs,
  onCreated,
  onCancel,
}: {
  defaultTab?: "text" | "image" | "poll" | "music";
  musicCategory?: "official" | "community";
  allowedTabs?: ("text" | "image" | "poll" | "music")[];
  onCreated: () => void;
  onCancel?: () => void;
}) {
  const { user, profile, openAuth } = useAuth();
  const [tab, setTab] = useState<"text" | "image" | "poll" | "music">(defaultTab);

  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [textCategory, setTextCategory] = useState<"Opinion" | "Question" | "Discussion">("Discussion");
  const [textTitle, setTextTitle] = useState("");
  const [textBody, setTextBody] = useState("");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState("");
  const [imageBody, setImageBody] = useState("");

  const [pollCoverFile, setPollCoverFile] = useState<File | null>(null);
  const [pollCoverPreview, setPollCoverPreview] = useState<string | null>(null);
  const [pollTitle, setPollTitle] = useState("");
  const [pollSummary, setPollSummary] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["Option 1", "Option 2"]);

  const [musicKind, setMusicKind] = useState<"single" | "album">("single");
  const [musicTitle, setMusicTitle] = useState("");
  const [musicTag, setMusicTag] = useState("");
  const [musicDesc, setMusicDesc] = useState("");
  const [musicCoverFile, setMusicCoverFile] = useState<File | null>(null);
  const [musicCoverPreview, setMusicCoverPreview] = useState<string | null>(null);
  const [singleAudioFile, setSingleAudioFile] = useState<File | null>(null);
  const [singleLink, setSingleLink] = useState("");
  const [albumTracks, setAlbumTracks] = useState<AlbumTrackDraft[]>([
    { title: "", file: null, link: "" },
    { title: "", file: null, link: "" },
  ]);
  const [ownsRights, setOwnsRights] = useState(false);

const isStaff = Boolean(profile?.is_admin || profile?.is_mod);
  const defaultTabList: ("text" | "image" | "poll" | "music")[] = [
    "text",
    "image",
    "music",
    ...(isStaff ? (["poll"] as const) : []),
  ];
  const visibleTabs = (allowedTabs || defaultTabList).filter(
    (t) => t !== "poll" || isStaff
  );
  
  const uploadToBucket = async (file: File, bucket: "media" | "audio") => {
    const ext = file.name.split(".").pop() || "bin";
    const path = `${user!.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file);
    if (error) throw error;
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  };

  const handleImagePick = (
    file: File | null,
    setFile: (f: File | null) => void,
    setPrev: (s: string | null) => void
  ) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErr("Image must be under 10MB.");
      return;
    }
    setFile(file);
    setPrev(URL.createObjectURL(file));
  };

  const setOptionCount = (count: number) => {
    const next = Array.from({ length: count }, (_, i) => pollOptions[i] || `Option ${i + 1}`);
    setPollOptions(next);
  };

  const applyTenRatingPreset = () => {
    setPollOptions(["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return openAuth();
    if (profile?.is_banned) {
      setErr("Your account is suspended.");
      return;
    }

    setErr("");
    setSubmitting(true);

    try {
      const username = profile?.username || "listener";

      if (tab === "text") {
        if (!textTitle.trim()) throw new Error("Add a title or question.");
        const { error } = await supabase.from("feed_posts").insert({
          type: textCategory === "Question" ? "question" : "text",
          user_id: user.id,
          username,
          title: textTitle.trim(),
          body: textBody.trim() || null,
          tag: textCategory,
          comments_enabled: commentsEnabled,
          is_public: isPublic,
        });
        if (error) throw error;
      }

      if (tab === "image") {
        if (!imageFile) throw new Error("Choose an image to upload.");
        if (!imageCaption.trim()) throw new Error("Add a caption.");
        const imageUrl = await uploadToBucket(imageFile, "media");
        const { error } = await supabase.from("feed_posts").insert({
          type: "image",
          user_id: user.id,
          username,
          title: imageCaption.trim(),
          body: imageBody.trim() || null,
          image_url: imageUrl,
          comments_enabled: commentsEnabled,
          is_public: isPublic,
        });
        if (error) throw error;
      }

      if (tab === "poll") {
        if (!profile?.is_admin && !profile?.is_mod) throw new Error("Only admins can create polls here.");
        if (!pollTitle.trim()) throw new Error("Add a poll title.");
        const cleanOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
        if (cleanOptions.length < 2) throw new Error("Add at least 2 poll options.");

        let coverUrl: string | null = null;
        if (pollCoverFile) coverUrl = await uploadToBucket(pollCoverFile, "media");

        const { error } = await supabase.from("feed_posts").insert({
          type: "poll",
          user_id: user.id,
          username,
          title: pollTitle.trim(),
          body: pollSummary.trim() || null,
          image_url: coverUrl,
          poll_options: cleanOptions.map((label, index) => ({ index, label })),
          comments_enabled: commentsEnabled,
          is_public: isPublic,
        });
        if (error) throw error;
      }

      if (tab === "music") {
        if (musicCategory === "official" && !profile?.is_admin) {
          throw new Error("Only admins can post mainstream drops.");
        }
        if (!musicTitle.trim()) throw new Error("Add a song or album title.");
        if (musicCategory === "community" && !ownsRights) {
          throw new Error("Confirm this is your own music or you have permission to upload it.");
        }

        let coverUrl: string | null = null;
        if (musicCoverFile) coverUrl = await uploadToBucket(musicCoverFile, "media");

        if (musicKind === "single") {
          if (!singleAudioFile && !singleLink.trim()) {
            throw new Error("Upload an audio file or paste a Spotify/SoundCloud link.");
          }
          if (singleAudioFile && singleAudioFile.size > 20 * 1024 * 1024) {
            throw new Error("Audio file must be under 20MB.");
          }
          const audioUrl = singleAudioFile ? await uploadToBucket(singleAudioFile, "audio") : null;
          const { error } = await supabase.from("feed_posts").insert({
            type: "music",
            music_kind: "single",
            music_category: musicCategory,
            user_id: user.id,
            username,
            title: musicTitle.trim(),
            body: musicDesc.trim() || null,
            tag: musicTag.trim() || "Single",
            image_url: coverUrl,
            audio_url: audioUrl,
            embed_url: singleLink.trim() || null,
            comments_enabled: commentsEnabled,
            is_public: isPublic,
          });
          if (error) throw error;
        } else {
          const validTracks = albumTracks.filter((t) => t.title.trim() && (t.file || t.link.trim()));
          if (validTracks.length < 2) {
            throw new Error("Albums need at least 2 tracks with titles and audio files/links.");
          }
          const uploadedTracks: { title: string; audio_url: string }[] = [];
          for (const tr of validTracks) {
            if (tr.file && tr.file.size > 20 * 1024 * 1024) {
              throw new Error(`"${tr.title}" exceeds 20MB.`);
            }
            const url = tr.file ? await uploadToBucket(tr.file, "audio") : tr.link.trim();
            uploadedTracks.push({ title: tr.title.trim(), audio_url: url });
          }

          const { error } = await supabase.from("feed_posts").insert({
            type: "music",
            music_kind: "album",
            music_category: musicCategory,
            user_id: user.id,
            username,
            title: musicTitle.trim(),
            body: musicDesc.trim() || null,
            tag: musicTag.trim() || "Album",
            image_url: coverUrl,
            album_tracks: uploadedTracks,
            comments_enabled: commentsEnabled,
            is_public: isPublic,
          });
          if (error) throw error;
        }
      }

      onCreated();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Could not publish post.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="surface-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {visibleTabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => { setTab(t); setErr(""); }}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === t ? "bg-white text-black" : "bg-[#0b0b0e] text-zinc-400 hover:text-white"
              }`}
            >
              {t === "text"
                ? "Text"
                : t === "image"
                ? "Image"
                : t === "poll"
                ? "Official Poll"
                : musicCategory === "official"
                ? "Mainstream Drop"
                : "Your Music"}
            </button>
          ))}
        </div>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-xs font-medium text-zinc-400 hover:text-white">
            Cancel
          </button>
        )}
      </div>

      {tab === "text" && (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {(["Discussion", "Question", "Opinion"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTextCategory(cat)}
                className={`rounded-lg px-3 py-1 text-xs font-medium border transition ${
                  textCategory === cat
                    ? "border-white/40 bg-white/10 text-white font-semibold"
                    : "border-white/10 bg-[#0b0b0e] text-zinc-400"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            type="text"
            maxLength={140}
            value={textTitle}
            onChange={(e) => setTextTitle(e.target.value)}
            placeholder={textCategory === "Question" ? "Ask the community..." : "Headline or hot take..."}
            className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
          />
          <textarea
            rows={3}
            maxLength={1000}
            value={textBody}
            onChange={(e) => setTextBody(e.target.value)}
            placeholder="Write your post..."
            className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none resize-none"
          />
        </div>
      )}

      {tab === "image" && (
        <div className="space-y-3">
          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#0b0b0e] p-4 cursor-pointer hover:border-white/40 transition">
            {imagePreview ? (
              <img src={imagePreview} alt="Preview" className="max-h-56 rounded-lg object-contain" />
            ) : (
              <span className="text-xs text-zinc-400">Click to upload image (PNG, JPG, GIF • Max 10MB)</span>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleImagePick(e.target.files?.[0] || null, setImageFile, setImagePreview)}
              className="hidden"
            />
          </label>
          <input
            type="text"
            maxLength={140}
            value={imageCaption}
            onChange={(e) => setImageCaption(e.target.value)}
            placeholder="Image caption..."
            className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
          />
          <textarea
            rows={2}
            maxLength={600}
            value={imageBody}
            onChange={(e) => setImageBody(e.target.value)}
            placeholder="Optional description..."
            className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none resize-none"
          />
        </div>
      )}

      {tab === "poll" && (profile?.is_admin || profile?.is_mod) && (
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="h-28 w-28 shrink-0 rounded-xl border border-dashed border-white/20 bg-[#0b0b0e] flex items-center justify-center cursor-pointer overflow-hidden text-center p-2">
              {pollCoverPreview ? (
                <img src={pollCoverPreview} alt="Cover" className="h-full w-full object-cover rounded-lg" />
              ) : (
                <span className="text-xs text-zinc-400">+ Album Cover</span>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImagePick(e.target.files?.[0] || null, setPollCoverFile, setPollCoverPreview)}
                className="hidden"
              />
            </label>
            <div className="flex-1 space-y-2">
              <input
                type="text"
                maxLength={120}
                value={pollTitle}
                onChange={(e) => setPollTitle(e.target.value)}
                placeholder="Poll title (e.g. New Slayr Album)"
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none"
              />
              <textarea
                rows={2}
                maxLength={300}
                value={pollSummary}
                onChange={(e) => setPollSummary(e.target.value)}
                placeholder="Summary (e.g. Rate this album 1–10)"
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400">Options:</span>
              <select
                value={pollOptions.length}
                onChange={(e) => setOptionCount(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-[#0b0b0e] px-2.5 py-1 text-xs text-white"
              >
                {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>{n} choices</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={applyTenRatingPreset}
              className="rounded-lg border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-400/20"
            >
              Use 10 → 1 Rating Preset
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pollOptions.map((opt, idx) => (
              <input
                key={idx}
                type="text"
                maxLength={60}
                value={opt}
                onChange={(e) => {
                  const next = [...pollOptions];
                  next[idx] = e.target.value;
                  setPollOptions(next);
                }}
                placeholder={`Choice ${idx + 1}`}
                className="rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-1.5 text-xs text-white focus:outline-none"
              />
            ))}
          </div>
        </div>
      )}

      {tab === "music" && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 bg-[#0b0b0e] p-1 rounded-xl border border-white/[0.06]">
            {(["single", "album"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setMusicKind(k)}
                className={`py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  musicKind === k ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                {k === "single" ? "Individual Song" : "Album / EP"}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <label className="h-28 w-28 shrink-0 rounded-xl border border-dashed border-white/20 bg-[#0b0b0e] flex items-center justify-center cursor-pointer overflow-hidden text-center p-2">
              {musicCoverPreview ? (
                <img src={musicCoverPreview} alt="Cover art" className="h-full w-full object-cover rounded-lg" />
              ) : (
                <span className="text-xs text-zinc-400">+ Cover Art</span>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImagePick(e.target.files?.[0] || null, setMusicCoverFile, setMusicCoverPreview)}
                className="hidden"
              />
            </label>
            <div className="flex-1 space-y-2">
              <input
                type="text"
                maxLength={100}
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder={musicKind === "single" ? "Song title" : "Album / EP title"}
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none"
              />
              <input
                type="text"
                maxLength={50}
                value={musicTag}
                onChange={(e) => setMusicTag(e.target.value)}
                placeholder={musicCategory === "official" ? "Artist / Era" : "Genre / BPM (e.g. Rage • 150 BPM)"}
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none"
              />
              <textarea
                rows={2}
                maxLength={400}
                value={musicDesc}
                onChange={(e) => setMusicDesc(e.target.value)}
                placeholder="Description, credits, or liner notes..."
                className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none resize-none"
              />
            </div>
          </div>

          {musicKind === "single" ? (
            <div className="space-y-2 rounded-xl border border-white/[0.06] bg-[#0b0b0e] p-3">
              <label className="block text-xs text-zinc-300">Upload Audio (MP3 / WAV • Max 20MB)</label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setSingleAudioFile(e.target.files?.[0] || null)}
                className="text-xs text-zinc-400"
              />
              <input
                type="url"
                value={singleLink}
                onChange={(e) => setSingleLink(e.target.value)}
                placeholder="Or paste Spotify / SoundCloud / YouTube link"
                className="w-full rounded-lg border border-white/10 bg-[#141418] px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-[#0b0b0e] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400">Album Tracklist</span>
                <button
                  type="button"
                  onClick={() => setAlbumTracks([...albumTracks, { title: "", file: null, link: "" }])}
                  className="text-xs font-semibold text-sky-400 hover:underline"
                >
                  + Add Track
                </button>
              </div>
              {albumTracks.map((tr, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border-t border-white/[0.05] pt-2">
                  <input
                    type="text"
                    placeholder={`Track ${idx + 1} title`}
                    value={tr.title}
                    onChange={(e) => {
                      const next = [...albumTracks];
                      next[idx].title = e.target.value;
                      setAlbumTracks(next);
                    }}
                    className="sm:col-span-5 rounded-lg border border-white/10 bg-[#141418] px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => {
                      const next = [...albumTracks];
                      next[idx].file = e.target.files?.[0] || null;
                      setAlbumTracks(next);
                    }}
                    className="sm:col-span-6 text-xs text-zinc-400"
                  />
                  {albumTracks.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setAlbumTracks(albumTracks.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 text-xs text-rose-400"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {musicCategory === "community" && (
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input type="checkbox" checked={ownsRights} onChange={(e) => setOwnsRights(e.target.checked)} />
              I confirm this is my own music / beat and I have rights to share it.
            </label>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={commentsEnabled} onChange={(e) => setCommentsEnabled(e.target.checked)} />
            Allow comments
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            Public on Feed
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition disabled:opacity-40"
        >
          {submitting ? "Publishing..." : "Publish Post"}
        </button>
      </div>

      {err && <p className="text-xs text-rose-400">{err}</p>}
    </form>
  );
}