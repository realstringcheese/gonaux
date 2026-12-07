"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "./AuthContext";
import { usePlayer } from "./MusicPlayer";
import { MediaEmbed } from "./MediaEmbed";

interface FeedPost {
  id: string;
  type: "music" | "question" | "discussion";
  user_id: string;
  username: string;
  title: string;
  body: string | null;
  audio_url: string | null;
  embed_url: string | null;
  tag: string | null;
  is_public?: boolean;
  created_at: string;
}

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

interface PostLike {
  user_id: string;
  post_id: string;
}

type StreamItem =
  | { kind: "post"; created_at: string; data: FeedPost }
  | { kind: "poll"; created_at: string; data: Poll };

const WAVE_BARS = [
  28, 45, 72, 54, 88, 62, 40, 95, 78, 52, 66, 90, 48, 70, 84, 58, 36, 76, 92, 64,
  44, 82, 60, 48, 74, 96, 68, 50, 80, 56, 42, 70, 86, 62, 46, 74, 52, 38, 60, 32,
];

function WaveformScrubber({
  progressPct,
  onScrub,
  active,
}: {
  progressPct: number;
  onScrub: (pct: number) => void;
  active: boolean;
}) {
  return (
    <div
      className="flex items-end gap-[3px] h-11 cursor-pointer pt-1"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onScrub(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
      }}
    >
      {WAVE_BARS.map((h, i) => {
        const barPct = ((i + 1) / WAVE_BARS.length) * 100;
        const played = active && barPct <= progressPct;
        return (
          <div
            key={i}
            className={`flex-1 rounded-full transition-colors duration-150 ${
              played ? "bg-rose-400" : "bg-white/15 hover:bg-white/30"
            }`}
            style={{ height: `${h}%` }}
          />
        );
      })}
    </div>
  );
}

export function FeedStream({
  initialFilter = "all",
  initialCompose = false,
}: {
  initialFilter?: "all" | "poll" | "music" | "question" | "discussion";
  initialCompose?: boolean;
}) {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, progress, duration, playTrack, seek } = usePlayer();

  const [filter, setFilter] = useState(initialFilter);
  const [showSamples, setShowSamples] = useState(true);
  const [items, setItems] = useState<StreamItem[]>([]);
  const [votes, setVotes] = useState<PollVote[]>([]);
  const [comments, setComments] = useState<PollComment[]>([]);
  const [likes, setLikes] = useState<PostLike[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [loading, setLoading] = useState(true);

  const [samplePollPick, setSamplePollPick] = useState<number | null>(null);
  const [sampleWavePlaying, setSampleWavePlaying] = useState(false);
  const [sampleWavePct, setSampleWavePct] = useState(34);
  const [sampleLiked, setSampleLiked] = useState(false);
  const [savedSampleRec, setSavedSampleRec] = useState(false);

  const [showComposer, setShowComposer] = useState(initialCompose);
  const [postType, setPostType] = useState<"discussion" | "question">("discussion");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [embedUrl, setEmbedUrl] = useState("");
  const [tag, setTag] = useState("");
  const [posting, setPosting] = useState(false);

  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");

  useEffect(() => { setFilter(initialFilter); }, [initialFilter]);

  useEffect(() => {
    if (!sampleWavePlaying) return;
    const t = setInterval(() => setSampleWavePct((p) => (p >= 100 ? 0 : p + 2)), 350);
    return () => clearInterval(t);
  }, [sampleWavePlaying]);

  const loadFeed = async () => {
    setLoading(true);
    const [
      { data: postsData },
      { data: pollsData },
      { data: votesData },
      { data: commData },
      { data: likesData },
    ] = await Promise.all([
      supabase.from("feed_posts").select("*").eq("is_public", true).order("created_at", { ascending: false }).limit(40),
      supabase.from("polls").select("*").order("created_at", { ascending: false }).limit(20),
      supabase.from("poll_votes").select("poll_id, user_id, score"),
      supabase.from("poll_comments").select("*").order("created_at", { ascending: true }).limit(100),
      supabase.from("post_likes").select("user_id, post_id"),
    ]);

    const merged: StreamItem[] = [
      ...((postsData as FeedPost[]) || []).map((p) => ({ kind: "post" as const, created_at: p.created_at, data: p })),
      ...((pollsData as Poll[]) || []).map((pl) => ({ kind: "poll" as const, created_at: pl.created_at, data: pl })),
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setItems(merged);
    setVotes((votesData as PollVote[]) || []);
    setComments((commData as PollComment[]) || []);
    setLikes((likesData as PostLike[]) || []);
    setLoading(false);

    const userIds = Array.from(new Set(((postsData as FeedPost[]) || []).map((p) => p.user_id)));
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("*").in("id", userIds);
      if (profs) {
        const map: Record<string, UserProfile> = {};
        (profs as UserProfile[]).forEach((pr) => { map[pr.id] = pr; });
        setProfilesMap(map);
      }
    }
  };

  useEffect(() => { loadFeed(); }, []);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return openAuth();
    if (profile?.is_banned || !title.trim() || posting) return;

    setPosting(true);
    await supabase.from("feed_posts").insert({
      type: postType,
      user_id: user.id,
      username: profile?.username || "listener",
      title: title.trim(),
      body: body.trim() || null,
      embed_url: embedUrl.trim() || null,
      tag: tag.trim() || null,
      is_public: true,
    });
    setTitle("");
    setBody("");
    setEmbedUrl("");
    setTag("");
    setShowComposer(false);
    setPosting(false);
    loadFeed();
  };

  const deletePost = async (postId: string) => {
    setItems((prev) => prev.filter((i) => !(i.kind === "post" && i.data.id === postId)));
    await supabase.from("feed_posts").delete().eq("id", postId);
  };

  const deletePoll = async (pollId: string) => {
    setItems((prev) => prev.filter((i) => !(i.kind === "poll" && i.data.id === pollId)));
    await supabase.from("polls").delete().eq("id", pollId);
  };

  const deleteComment = async (commentId: string) => {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    await supabase.from("poll_comments").delete().eq("id", commentId);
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

  const castVote = async (pollId: string, score: number) => {
    if (!user) return openAuth();
    setVotes((prev) => [
      ...prev.filter((v) => !(v.poll_id === pollId && v.user_id === user.id)),
      { poll_id: pollId, user_id: user.id, score },
    ]);
    await supabase.from("poll_votes").upsert({ poll_id: pollId, user_id: user.id, score }, { onConflict: "poll_id,user_id" });
  };

  const submitPollComment = async (pollId: string) => {
    if (!user) return openAuth();
    if (profile?.is_banned || !commentText.trim()) return;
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

  const filteredItems = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "poll") return item.kind === "poll";
    return item.kind === "post" && item.data.type === filter;
  });

  const sampleTiers = [
    { label: "9–10 // Instant Classic", count: 142 + (samplePollPick === 0 ? 1 : 0) },
    { label: "7–8 // Heavy Rotation", count: 98 + (samplePollPick === 1 ? 1 : 0) },
    { label: "5–6 // Cool / Growing", count: 31 + (samplePollPick === 2 ? 1 : 0) },
    { label: "1–4 // Skip", count: 14 + (samplePollPick === 3 ? 1 : 0) },
  ];
  const sampleTotal = sampleTiers.reduce((s, t) => s + t.count, 0);

  return (
    <div className="space-y-4">
      <div className="surface-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { id: "all", label: "All Posts" },
              { id: "music", label: "Self-Promo" },
              { id: "poll", label: "Drop Polls" },
              { id: "discussion", label: "Music Recs" },
              { id: "question", label: "Questions" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id as typeof filter)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  filter === f.id ? "bg-white text-black font-semibold" : "bg-[#0b0b0e] text-zinc-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSamples((s) => !s)}
              className="rounded-lg border border-white/10 px-2.5 py-1.5 font-mono text-[10px] text-zinc-400 hover:text-white transition"
            >
              {showSamples ? "Hide Samples" : "Show Samples"}
            </button>
            {!profile?.is_banned && (
              <button
                onClick={() => (user ? setShowComposer((v) => !v) : openAuth())}
                className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
              >
                {showComposer ? "Cancel" : "+ Create Post"}
              </button>
            )}
          </div>
        </div>

        {showComposer && (
          <form onSubmit={handleCreatePost} className="border-t border-white/10 pt-3 space-y-3">
            <div className="flex items-center gap-2">
              {(["discussion", "question"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPostType(t)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    postType === t ? "bg-white text-black font-semibold" : "bg-[#0b0b0e] text-zinc-400"
                  }`}
                >
                  {t === "discussion" ? "Music Rec / Crate Pick" : "Ask Community"}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={postType === "question" ? "Ask about local files, eras, or production..." : "Track or album recommendation..."}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none"
            />
            <textarea
              rows={2}
              maxLength={500}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="For fans of... / your pitch or context"
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none resize-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="url"
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                placeholder="Spotify / SoundCloud / YouTube link"
                className="rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none"
              />
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Vibe tag (e.g. Dark Trap)"
                className="rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={posting} className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200">
                {posting ? "Posting..." : "Post to Feed"}
              </button>
            </div>
          </form>
        )}
      </div>

      {!loading &&
        filteredItems.map((item) => {
          if (item.kind === "poll") {
            const poll = item.data;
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
              <div key={`poll-${poll.id}`} className="surface-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-14 shrink-0 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center font-bold text-white text-lg">
                      {poll.title.charAt(0)}
                    </div>
                    <div>
                      <span className="inline-block rounded-md bg-rose-500/15 border border-rose-400/30 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                        ALBUM POLL
                      </span>
                      <h2 className="text-lg font-bold text-white mt-1">{poll.title}</h2>
                      <p className="text-xs text-zinc-400">{poll.artist}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-xs text-zinc-400">{pVotes.length} votes</p>
                    {profile?.is_admin && (
                      <button
                        onClick={() => deletePoll(poll.id)}
                        className="rounded border border-rose-500/30 px-2 py-0.5 font-mono text-[10px] text-rose-300 hover:bg-rose-500/20"
                      >
                        Delete
                      </button>
                    )}
                  </div>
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
                    {pComments.length} comment(s) — {openCommentsFor === poll.id ? "Hide" : "Discuss"}
                  </button>

                  {openCommentsFor === poll.id && (
                    <div className="mt-3 space-y-2.5">
                      {pComments.map((c) => (
                        <div key={c.id} className="rounded-lg bg-[#0b0b0e] px-3 py-2 text-xs flex items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-sky-400">@{c.username}</span>{" "}
                            <span className="text-zinc-300">{c.content}</span>
                          </div>
                          {profile?.is_admin && (
                            <button onClick={() => deleteComment(c.id)} className="text-zinc-500 hover:text-rose-400">
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                      {!profile?.is_banned && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Add your take on this drop..."
                            className="flex-1 rounded-lg border border-white/10 bg-[#0b0b0e] px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none"
                          />
                          <button
                            onClick={() => submitPollComment(poll.id)}
                            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black"
                          >
                            Post
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          const post = item.data;
          const p = profilesMap[post.user_id];
          const displayName = p?.username || post.username;
          const active = currentTrack?.id === post.id;
          const trackPct = active && duration > 0 ? (progress / duration) * 100 : 0;

          const postLikes = likes.filter((l) => l.post_id === post.id);
          const likedByMe = Boolean(user && postLikes.some((l) => l.user_id === user.id));
          const canDeletePost = user?.id === post.user_id || Boolean(profile?.is_admin);

          if (post.type === "music") {
            return (
              <div key={`post-${post.id}`} className="surface-card p-5 space-y-3.5">
                <div className="flex items-start gap-4">
                  <div className="h-[84px] w-[84px] shrink-0 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-2xl font-bold text-white">
                    {post.title.charAt(0).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-sky-400/10 border border-sky-400/25 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                        SELF-PROMO
                      </span>
                      <div className="flex items-center gap-2">
                        {post.tag && <span className="font-mono text-[11px] text-zinc-400">{post.tag}</span>}
                        {canDeletePost && (
                          <button onClick={() => deletePost(post.id)} className="text-xs text-zinc-500 hover:text-rose-400">
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-white truncate mt-1.5">{post.title}</h3>
                    <button
                      onClick={() => openMember(post.user_id, displayName)}
                      className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white mt-0.5"
                    >
                      <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                      <UsernameTag
                        username={displayName}
                        isAdmin={p?.is_admin}
                        nameColor={p?.name_color}
                        className="text-xs font-semibold hover:underline"
                      />
                      {p?.is_admin && (
                        <span className="rounded bg-rose-500/20 px-1 py-0.5 font-mono text-[9px] text-rose-300">
                          ADMIN
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {post.body && (
                  <p className="text-xs text-zinc-300 bg-[#0b0b0e] rounded-xl p-3 border border-white/[0.06]">
                    {post.body}
                  </p>
                )}

                {post.audio_url && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        playTrack({
                          id: post.id,
                          title: post.title,
                          artist: displayName,
                          tag: post.tag || undefined,
                          audioUrl: post.audio_url!,
                        })
                      }
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black font-bold hover:bg-zinc-200 transition text-xs"
                    >
                      {active && isPlaying ? "❚❚" : "▶"}
                    </button>
                    <div className="flex-1">
                      <WaveformScrubber
                        active={active}
                        progressPct={trackPct}
                        onScrub={(pct) => {
                          if (!active) {
                            playTrack({ id: post.id, title: post.title, artist: displayName, audioUrl: post.audio_url! });
                          } else {
                            seek(pct);
                          }
                        }}
                      />
                    </div>
                  </div>
                )}

                <MediaEmbed url={post.embed_url} />

                <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                  <button
                    onClick={() => toggleLike(post.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs transition ${
                      likedByMe ? "text-rose-400 bg-rose-500/10" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <span>{likedByMe ? "♥" : "♡"}</span>
                    <span>{postLikes.length}</span>
                  </button>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {new Date(post.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div key={`post-${post.id}`} className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <button onClick={() => openMember(post.user_id, displayName)} className="flex items-center gap-2 text-left">
                  <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                  <UsernameTag
                    username={displayName}
                    isAdmin={p?.is_admin}
                    nameColor={p?.name_color}
                    className="text-xs font-semibold hover:underline"
                  />
                  {p?.is_admin && (
                    <span className="rounded bg-rose-500/20 px-1 py-0.5 font-mono text-[9px] text-rose-300">
                      ADMIN
                    </span>
                  )}
                </button>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-lime-400/10 border border-lime-400/25 px-2 py-0.5 font-mono text-[10px] text-lime-300 uppercase">
                    {post.type === "question" ? "Question" : post.tag || "Recommendation"}
                  </span>
                  {canDeletePost && (
                    <button onClick={() => deletePost(post.id)} className="text-xs text-zinc-500 hover:text-rose-400">
                      ✕
                    </button>
                  )}
                </div>
              </div>
              <h3 className="text-base font-bold text-white">{post.title}</h3>
              {post.body && <p className="text-sm text-zinc-300 leading-relaxed">{post.body}</p>}
              <MediaEmbed url={post.embed_url} />

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <button
                  onClick={() => toggleLike(post.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs transition ${
                    likedByMe ? "text-rose-400 bg-rose-500/10" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <span>{likedByMe ? "♥" : "♡"}</span>
                  <span>{postLikes.length}</span>
                </button>
                <span className="font-mono text-[10px] text-zinc-500">
                  {new Date(post.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          );
        })}

      {showSamples && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pt-1">
            <span className="h-[1px] flex-1 bg-white/[0.07]" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Preview Layout Cards (Sample Style)
            </span>
            <span className="h-[1px] flex-1 bg-white/[0.07]" />
          </div>

          {(filter === "all" || filter === "poll") && (
            <div className="surface-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 shrink-0 rounded-xl bg-zinc-900 border border-white/15 flex items-center justify-center font-bold text-white">
                    SL
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-rose-500/15 border border-rose-400/30 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                        NEW RELEASE POLL
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">SAMPLE</span>
                    </div>
                    <h3 className="text-lg font-bold text-white mt-1">New Slayr Project</h3>
                    <p className="text-xs text-zinc-400">Mod-posted poll • Tap a bar to test</p>
                  </div>
                </div>
                <span className="font-mono text-xs text-zinc-400">{sampleTotal} votes</span>
              </div>

              <div className="space-y-2">
                {sampleTiers.map((tier, idx) => {
                  const pct = Math.round((tier.count / sampleTotal) * 100);
                  const active = samplePollPick === idx;
                  return (
                    <button
                      key={tier.label}
                      onClick={() => setSamplePollPick(idx)}
                      className={`relative w-full h-[42px] rounded-lg overflow-hidden border text-left px-3.5 flex items-center justify-between transition ${
                        active ? "border-rose-400/70" : "border-white/[0.07] hover:border-white/20"
                      } bg-[#0b0b0e]`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-rose-500/25 via-purple-500/20 to-sky-400/15 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="relative z-10 text-xs font-medium text-white">{tier.label}</span>
                      <span className="relative z-10 font-mono text-xs text-zinc-300">
                        {pct}% ({tier.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(filter === "all" || filter === "music") && (
            <div className="surface-card p-5 space-y-3.5">
              <div className="flex items-start gap-4">
                <div className="h-[84px] w-[84px] shrink-0 rounded-xl bg-zinc-900 border border-white/15 flex items-center justify-center font-mono text-xs text-white">
                  WAV
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-sky-400/10 border border-sky-400/25 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                        SELF-PROMO
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">SAMPLE</span>
                    </div>
                    <div className="flex gap-1.5 font-mono text-[10px] text-zinc-400">
                      <span className="rounded bg-[#0b0b0e] px-2 py-0.5">148 BPM</span>
                      <span className="rounded bg-[#0b0b0e] px-2 py-0.5">DARK SYNTH</span>
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-white mt-1.5">3AM Studio Rough Mix (Demo)</h3>
                  <p className="text-xs text-zinc-400">@community_producer</p>
                </div>
              </div>

              <p className="text-xs text-zinc-300 bg-[#0b0b0e] rounded-xl p-3 border border-white/[0.06]">
                &ldquo;Liner note: layered an analog lead over distorted 808s—let me know if the mix hits.&rdquo;
              </p>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSampleWavePlaying((p) => !p)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black font-bold hover:bg-zinc-200 transition text-xs"
                >
                  {sampleWavePlaying ? "❚❚" : "▶"}
                </button>
                <div className="flex-1">
                  <WaveformScrubber active={true} progressPct={sampleWavePct} onScrub={(pct) => setSampleWavePct(pct)} />
                </div>
                <button
                  onClick={() => setSampleLiked((v) => !v)}
                  className={`font-mono text-xs px-2 py-1 rounded ${sampleLiked ? "text-rose-400" : "text-zinc-400 hover:text-white"}`}
                >
                  {sampleLiked ? "♥ 19" : "♡ 18"}
                </button>
              </div>
            </div>
          )}

          {(filter === "all" || filter === "discussion") && (
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-lime-400/10 border border-lime-400/25 px-2 py-0.5 font-mono text-[10px] text-lime-300">
                    RECOMMENDATION
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">SAMPLE CRATE PICK</span>
                </div>
                <button
                  onClick={() => setSavedSampleRec((v) => !v)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium border transition ${
                    savedSampleRec ? "border-white bg-white text-black" : "border-white/10 bg-[#0b0b0e] text-zinc-300 hover:border-white/25"
                  }`}
                >
                  {savedSampleRec ? "✓ Queued" : "+ Save / Queue"}
                </button>
              </div>
              <div>
                <h3 className="text-base font-bold text-white">WLR v1 Era Deep Cuts You Missed</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  For fans of: 2019 Playboi Carti, Pi&apos;erre Bourne synths, and 16*29 sessions.
                </p>
              </div>
              <Link href="/vault" className="inline-block text-xs font-semibold text-sky-400 hover:underline">
                Open in Music Folders →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}