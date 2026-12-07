"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UserProfile } from "../../components/AuthContext";
import { usePlayer } from "../../components/MusicPlayer";
import { MediaEmbed } from "../../components/MediaEmbed";

interface Poll {
  id: string;
  title: string;
  artist: string;
  embed_url: string | null;
  created_at: string;
}

interface PollVote {
  poll_id: string;
  user_id: string;
  score: number;
}

interface PollComment {
  id: string;
  poll_id: string;
  username: string;
  content: string;
  created_at: string;
}

interface PromoTrack {
  id: string;
  user_id: string;
  username: string;
  title: string;
  body: string | null;
  tag: string | null;
  audio_url: string | null;
  embed_url: string | null;
  created_at: string;
}

interface PostLike {
  user_id: string;
  post_id: string;
}

export default function MusicPage() {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const [polls, setPolls] = useState<Poll[]>([]);
  const [votes, setVotes] = useState<PollVote[]>([]);
  const [comments, setComments] = useState<PollComment[]>([]);
  const [tracks, setTracks] = useState<PromoTrack[]>([]);
  const [likes, setLikes] = useState<PostLike[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});

  const [showPollForm, setShowPollForm] = useState(false);
  const [albumTitle, setAlbumTitle] = useState("");
  const [artistName, setArtistName] = useState("");
  const [pollEmbed, setPollEmbed] = useState("");
  const [pollErr, setPollErr] = useState("");
  const [creatingPoll, setCreatingPoll] = useState(false);

  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");

  const [showUpload, setShowUpload] = useState(false);
  const [trackTitle, setTrackTitle] = useState("");
  const [trackTag, setTrackTag] = useState("");
  const [linerNote, setLinerNote] = useState("");
  const [trackFile, setTrackFile] = useState<File | null>(null);
  const [trackLink, setTrackLink] = useState("");
  const [ownsRights, setOwnsRights] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadAll = async () => {
    const [{ data: pData }, { data: vData }, { data: cData }, { data: tData }, { data: lData }] =
      await Promise.all([
        supabase.from("polls").select("*").order("created_at", { ascending: false }),
        supabase.from("poll_votes").select("poll_id, user_id, score"),
        supabase.from("poll_comments").select("*").order("created_at", { ascending: true }),
        supabase.from("feed_posts").select("*").eq("type", "music").order("created_at", { ascending: false }),
        supabase.from("post_likes").select("user_id, post_id"),
      ]);

    setPolls((pData as Poll[]) || []);
    setVotes((vData as PollVote[]) || []);
    setComments((cData as PollComment[]) || []);
    setLikes((lData as PostLike[]) || []);
    const list = (tData as PromoTrack[]) || [];
    setTracks(list);

    const ids = Array.from(new Set(list.map((t) => t.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("*").in("id", ids);
      if (profs) {
        const map: Record<string, UserProfile> = {};
        (profs as UserProfile[]).forEach((pr) => { map[pr.id] = pr; });
        setProfilesMap(map);
      }
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile?.is_admin) return;
    setPollErr("");
    setCreatingPoll(true);

    const { error } = await supabase.from("polls").insert({
      title: albumTitle.trim(),
      artist: artistName.trim(),
      embed_url: pollEmbed.trim() || null,
    });

    if (error) {
      setPollErr(error.message);
    } else {
      setAlbumTitle("");
      setArtistName("");
      setPollEmbed("");
      setShowPollForm(false);
      loadAll();
    }
    setCreatingPoll(false);
  };

  const castVote = async (pollId: string, score: number) => {
    if (!user) return openAuth();
    setVotes((prev) => [
      ...prev.filter((v) => !(v.poll_id === pollId && v.user_id === user.id)),
      { poll_id: pollId, user_id: user.id, score },
    ]);
    await supabase
      .from("poll_votes")
      .upsert({ poll_id: pollId, user_id: user.id, score }, { onConflict: "poll_id,user_id" });
  };

  const submitComment = async (pollId: string) => {
    if (!user) return openAuth();
    if (!commentText.trim()) return;
    const { data } = await supabase
      .from("poll_comments")
      .insert({
        poll_id: pollId,
        user_id: user.id,
        username: profile?.username || "listener",
        content: commentText.trim(),
      })
      .select()
      .single();
    if (data) setComments((prev) => [...prev, data as PollComment]);
    setCommentText("");
  };

  const toggleLike = async (postId: string) => {
    if (!user) return openAuth();
    const already = likes.some((l) => l.post_id === postId && l.user_id === user.id);
    if (already) {
      setLikes((prev) => prev.filter((l) => !(l.post_id === postId && l.user_id === user.id)));
      await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", user.id);
    } else {
      setLikes((prev) => [...prev, { post_id: postId, user_id: user.id }]);
      await supabase.from("post_likes").insert({ post_id: postId, user_id: user.id });
    }
  };

  const uploadTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return openAuth();
    setUploadErr("");

    if (!ownsRights) {
      setUploadErr("Please confirm this is your original track or beat.");
      return;
    }
    if (!trackFile && !trackLink.trim()) {
      setUploadErr("Upload an MP3/audio file OR paste a SoundCloud/Spotify/YouTube link.");
      return;
    }
    if (trackFile && trackFile.size > 15 * 1024 * 1024) {
      setUploadErr("Audio file must be under 15MB.");
      return;
    }

    setUploading(true);
    try {
      let audioUrl: string | null = null;
      if (trackFile) {
        const ext = trackFile.name.split(".").pop() || "mp3";
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("audio").upload(path, trackFile);
        if (upErr) throw upErr;
        audioUrl = supabase.storage.from("audio").getPublicUrl(path).data.publicUrl;
      }

      const { error: insertErr } = await supabase.from("feed_posts").insert({
        type: "music",
        user_id: user.id,
        username: profile?.username || "artist",
        title: trackTitle.trim(),
        body: linerNote.trim() || null,
        tag: trackTag.trim() || "Original",
        audio_url: audioUrl,
        embed_url: trackLink.trim() || null,
      });
      if (insertErr) throw insertErr;

      setTrackTitle("");
      setTrackTag("");
      setLinerNote("");
      setTrackFile(null);
      setTrackLink("");
      setOwnsRights(false);
      setShowUpload(false);
      loadAll();
    } catch (err: unknown) {
      setUploadErr(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const deletePoll = async (id: string) => {
    setPolls((prev) => prev.filter((p) => p.id !== id));
    await supabase.from("polls").delete().eq("id", id);
  };
  const deleteComment = async (id: string) => {
    setComments((prev) => prev.filter((c) => c.id !== id));
    await supabase.from("poll_comments").delete().eq("id", id);
  };
  const deleteTrack = async (id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
    await supabase.from("feed_posts").delete().eq("id", id);
  };

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-rose-400">
              Official Community Ratings
            </span>
            <h1 className="text-2xl font-bold text-white mt-0.5">New Drop Polls</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Only mods can create new release polls — vote and discuss below.
            </p>
          </div>

          {profile?.is_admin && (
            <button
              onClick={() => setShowPollForm((v) => !v)}
              className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
            >
              {showPollForm ? "Cancel" : "+ Launch Official Poll"}
            </button>
          )}
        </div>

        {showPollForm && profile?.is_admin && (
          <form onSubmit={createPoll} className="surface-card p-5 space-y-3">
            <input
              type="text"
              required
              placeholder="Album or project title (e.g. New Slayr Album)"
              value={albumTitle}
              onChange={(e) => setAlbumTitle(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Artist name"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
            />
            <input
              type="url"
              placeholder="Spotify / SoundCloud / YouTube link (optional embed)"
              value={pollEmbed}
              onChange={(e) => setPollEmbed(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none"
            />
            {pollErr && <p className="text-xs text-rose-400">{pollErr}</p>}
            <button
              type="submit"
              disabled={creatingPoll}
              className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200"
            >
              {creatingPoll ? "Publishing..." : "Publish Poll"}
            </button>
          </form>
        )}

        {polls.length === 0 ? (
          <div className="surface-card p-8 text-center text-xs text-zinc-400">
            No official release polls live yet.
          </div>
        ) : (
          <div className="space-y-4">
            {polls.map((poll) => {
              const pVotes = votes.filter((v) => v.poll_id === poll.id);
              const myVote = user ? pVotes.find((v) => v.user_id === user.id)?.score : undefined;
              const pComments = comments.filter((c) => c.poll_id === poll.id);

              const buckets = [
                { label: "9–10 // Instant Classic", score: 10, count: pVotes.filter((v) => v.score >= 9).length },
                { label: "7–8 // Heavy Rotation", score: 8, count: pVotes.filter((v) => v.score >= 7 && v.score <= 8).length },
                { label: "5–6 // Cool / Growing", score: 6, count: pVotes.filter((v) => v.score >= 5 && v.score <= 6).length },
                { label: "1–4 // Skip", score: 3, count: pVotes.filter((v) => v.score <= 4).length },
              ];

              return (
                <div key={poll.id} className="surface-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-md bg-rose-500/15 border border-rose-400/30 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                        OFFICIAL POLL
                      </span>
                      <h2 className="text-lg font-bold text-white mt-1.5">{poll.title}</h2>
                      <p className="text-xs text-zinc-400">{poll.artist}</p>
                    </div>
                    <span className="font-mono text-xs text-zinc-400">{pVotes.length} votes</span>
                  </div>

                  <MediaEmbed url={poll.embed_url} />

                  <div className="space-y-2">
                    {buckets.map((b) => {
                      const pct = pVotes.length > 0 ? Math.round((b.count / pVotes.length) * 100) : 0;
                      const picked =
                        myVote !== undefined &&
                        ((b.score === 10 && myVote >= 9) ||
                          (b.score === 8 && myVote >= 7 && myVote <= 8) ||
                          (b.score === 6 && myVote >= 5 && myVote <= 6) ||
                          (b.score === 3 && myVote <= 4));

                      return (
                        <button
                          key={b.label}
                          onClick={() => castVote(poll.id, b.score)}
                          className={`relative w-full h-[42px] rounded-lg overflow-hidden border text-left px-3.5 flex items-center justify-between transition ${
                            picked ? "border-rose-400/70" : "border-white/[0.07] hover:border-white/20"
                          } bg-[#0b0b0e]`}
                        >
                          <div
                            className="absolute inset-y-0 left-0 bg-gradient-to-r from-rose-500/25 via-purple-500/20 to-sky-400/15 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                          <span className="relative z-10 text-xs font-medium text-white">{b.label}</span>
                          <span className="relative z-10 font-mono text-xs text-zinc-300">
                            {pct}% ({b.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-white/[0.07] pt-3">
                    <button
                      onClick={() => setOpenCommentsFor(openCommentsFor === poll.id ? null : poll.id)}
                      className="font-mono text-[11px] text-zinc-400 hover:text-white transition"
                    >
                      💬 {pComments.length} comment(s) — {openCommentsFor === poll.id ? "Hide" : "Discuss"}
                    </button>

                    {openCommentsFor === poll.id && (
                      <div className="mt-3 space-y-2.5">
                        {pComments.map((c) => (
                          <div key={c.id} className="rounded-lg bg-[#0b0b0e] px-3 py-2 text-xs">
                            <span className="font-semibold text-sky-400">@{c.username}</span>{" "}
                            <span className="text-zinc-300">{c.content}</span>
                          </div>
                        ))}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Share your rating thoughts..."
                            className="flex-1 rounded-lg border border-white/10 bg-[#0b0b0e] px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none"
                          />
                          <button
                            onClick={() => submitComment(poll.id)}
                            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black"
                          >
                            Post
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Self-Promo &amp; Creator Drops</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Upload your original MP3s or paste a SoundCloud/Spotify link.
            </p>
          </div>
          <button
            onClick={() => (user ? setShowUpload((v) => !v) : openAuth())}
            className="rounded-xl border border-white/15 bg-[#141418] px-4 py-2 text-xs font-semibold text-white hover:border-white/35 transition"
          >
            {showUpload ? "Cancel" : "+ Drop Your Track"}
          </button>
        </div>

        {showUpload && (
          <form onSubmit={uploadTrack} className="surface-card p-5 space-y-3">
            <input
              type="text"
              required
              placeholder="Track title"
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Genre / BPM (e.g. Dark Trap • 148 BPM)"
              value={trackTag}
              onChange={(e) => setTrackTag(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none"
            />
            <textarea
              rows={2}
              maxLength={240}
              placeholder="Liner note: tell listeners the vibe or backstory..."
              value={linerNote}
              onChange={(e) => setLinerNote(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none resize-none"
            />
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Upload MP3 / WAV (max 15MB)</label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setTrackFile(e.target.files?.[0] || null)}
                className="text-xs text-zinc-400"
              />
            </div>
            <input
              type="url"
              placeholder="Or paste SoundCloud / Spotify / YouTube link"
              value={trackLink}
              onChange={(e) => setTrackLink(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none"
            />
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={ownsRights}
                onChange={(e) => setOwnsRights(e.target.checked)}
              />
              I own the rights to this original track / beat.
            </label>
            {uploadErr && <p className="text-xs text-rose-400">{uploadErr}</p>}
            <button
              type="submit"
              disabled={uploading}
              className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200"
            >
              {uploading ? "Uploading..." : "Publish Track"}
            </button>
          </form>
        )}

        {tracks.length === 0 ? (
          <div className="surface-card p-8 text-center text-xs text-zinc-400">
            No fan tracks uploaded yet. Drop the first track above.
          </div>
        ) : (
          <div className="space-y-3">
            {tracks.map((tr) => {
              const p = profilesMap[tr.user_id];
              const name = p?.username || tr.username;
              const active = currentTrack?.id === tr.id;
              const tLikes = likes.filter((l) => l.post_id === tr.id);
              const likedByMe = Boolean(user && tLikes.some((l) => l.user_id === user.id));

              return (
                <div key={tr.id} className="surface-card p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {tr.audio_url && (
                        <button
                          onClick={() =>
                            playTrack({
                              id: tr.id,
                              title: tr.title,
                              artist: name,
                              tag: tr.tag || undefined,
                              audioUrl: tr.audio_url!,
                            })
                          }
                          className={`rounded-full h-9 w-9 flex items-center justify-center text-xs font-bold shrink-0 transition ${
                            active
                              ? "bg-rose-400 text-black"
                              : "bg-white text-black hover:bg-zinc-200"
                          }`}
                        >
                          {active && isPlaying ? "❚❚" : "▶"}
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{tr.title}</p>
                        <button
                          onClick={() => openMember(tr.user_id)}
                          className="flex items-center gap-1.5 text-xs text-sky-400 hover:underline mt-0.5"
                        >
                          <Avatar url={p?.avatar_url} name={name} size="sm" />
                          <span>@{name}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {tr.tag && (
                        <span className="font-mono text-[10px] text-zinc-400 border border-white/10 rounded-md px-2 py-0.5">
                          {tr.tag}
                        </span>
                      )}
                      <button
                        onClick={() => toggleLike(tr.id)}
                        className={`font-mono text-xs px-2 py-1 rounded ${
                          likedByMe ? "text-rose-400 bg-rose-500/10" : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {likedByMe ? "♥" : "♡"} {tLikes.length}
                      </button>
                    </div>
                  </div>
                  {tr.body && <p className="text-xs text-zinc-300">{tr.body}</p>}
                  <MediaEmbed url={tr.embed_url} />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}