"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "./AuthContext";
import { usePlayer, Track } from "./MusicPlayer";
import { useToast, FeedSkeleton } from "./ToastContext";
import { MediaEmbed } from "./MediaEmbed";
import { PostComments } from "./PostComments";
import { PostComposer } from "./PostComposer";

interface AlbumTrack {
  title: string;
  audio_url: string;
}

interface PollOption {
  index: number;
  label: string;
}

interface FeedPost {
  id: string;
  type: "text" | "image" | "poll" | "music" | "question" | "discussion";
  music_kind?: "single" | "album";
  user_id: string;
  username: string;
  title: string;
  body: string | null;
  image_url: string | null;
  audio_url: string | null;
  embed_url: string | null;
  tag: string | null;
  album_tracks?: AlbumTrack[];
  poll_options?: PollOption[];
  comments_enabled?: boolean;
  is_public?: boolean;
  created_at: string;
}

interface FeedPollVote {
  poll_post_id: string;
  user_id: string;
  option_index: number;
}

interface PostLike {
  user_id: string;
  post_id: string;
}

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

function calcNumericAvg(options: PollOption[], votes: FeedPollVote[]): string | null {
  if (options.length === 0 || votes.length === 0) return null;
  if (options.some((o) => isNaN(Number(o.label.trim())))) return null;
  let total = 0;
  let count = 0;
  votes.forEach((v) => {
    const opt = options.find((o) => o.index === v.option_index);
    if (opt) {
      const val = Number(opt.label.trim());
      if (!isNaN(val)) {
        total += val;
        count += 1;
      }
    }
  });
  return count > 0 ? (total / count).toFixed(1) : null;
}

export function FeedStream({
  initialFilter = "all",
  initialCompose = false,
  highlightPostId = null,
}: {
  initialFilter?: "all" | "poll" | "music" | "image" | "question" | "discussion";
  initialCompose?: boolean;
  highlightPostId?: string | null;
}) {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, progress, duration, playTrack, seek } = usePlayer();
  const { showToast } = useToast();

  const [filter, setFilter] = useState(initialFilter);
  const [sortBy, setSortBy] = useState<"newest" | "top" | "following">("newest");
  const [showComposer, setShowComposer] = useState(initialCompose);

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [pollVotes, setPollVotes] = useState<FeedPollVote[]>([]);
  const [likes, setLikes] = useState<PostLike[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const loadFeed = async () => {
    setLoading(true);
    const [
      { data: pData },
      { data: pvData },
      { data: lData },
      { data: cData },
      { data: sData },
      { data: fData },
    ] = await Promise.all([
      supabase.from("feed_posts").select("*").eq("is_public", true).order("created_at", { ascending: false }).limit(60),
      supabase.from("feed_poll_votes").select("poll_post_id, user_id, option_index"),
      supabase.from("post_likes").select("user_id, post_id"),
      supabase.from("post_comments").select("post_id"),
      user ? supabase.from("saved_posts").select("post_id").eq("user_id", user.id) : Promise.resolve({ data: [] }),
      user ? supabase.from("follows").select("following_id").eq("follower_id", user.id) : Promise.resolve({ data: [] }),
    ]);

    let list = (pData as FeedPost[]) || [];
    if (highlightPostId && !list.some((p) => p.id === highlightPostId)) {
      const { data: targetPost } = await supabase
        .from("feed_posts")
        .select("*")
        .eq("id", highlightPostId)
        .eq("is_public", true)
        .maybeSingle();
      if (targetPost) list = [targetPost as FeedPost, ...list];
    }

    setPosts(list);
    setPollVotes((pvData as FeedPollVote[]) || []);
    setLikes((lData as PostLike[]) || []);
    setSavedIds(((sData as { post_id: string }[]) || []).map((x) => x.post_id));
    setFollowingIds(((fData as { following_id: string }[]) || []).map((x) => x.following_id));

    const counts: Record<string, number> = {};
    ((cData as { post_id: string }[]) || []).forEach((c) => {
      counts[c.post_id] = (counts[c.post_id] || 0) + 1;
    });
    setCommentCounts(counts);
    setLoading(false);

    const userIds = Array.from(new Set(list.map((p) => p.user_id)));
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("*").in("id", userIds);
      if (profs) {
        const map: Record<string, UserProfile> = {};
        (profs as UserProfile[]).forEach((pr) => { map[pr.id] = pr; });
        setProfilesMap(map);
      }
    }
  };

  useEffect(() => {
    loadFeed();
  }, [highlightPostId, user?.id]);

  useEffect(() => {
    if (!loading && highlightPostId) {
      const el = document.getElementById(`post-${highlightPostId}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, highlightPostId]);

  const sharePost = (postId: string) => {
    navigator.clipboard?.writeText(`${window.location.origin}/feed?post=${postId}`).catch(() => {});
    showToast("Post link copied!");
  };

  const reportPost = async (post: FeedPost) => {
    if (!user) return openAuth();
    await supabase.from("reports").insert({
      reporter_id: user.id,
      reporter_username: profile?.username || "member",
      target_type: "post",
      target_id: post.id,
      target_summary: `@${post.username}: ${post.title}`,
      reason: "Flagged from Main Feed",
    });
    showToast("Post reported to moderators");
  };

  const reportPost = async (post: FeedPost) => {
    if (!user) return openAuth();
    await supabase.from("reports").insert({
      reporter_id: user.id,
      reporter_username: profile?.username || "member",
      target_type: "post",
      target_id: post.id,
      target_summary: `@${post.username}: ${post.title}`,
      reason: "Flagged from Main Feed",
    });
    showToast("Post reported to moderators");
  };

  const deletePost = async (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    await supabase.from("feed_posts").delete().eq("id", postId);
    showToast("Post deleted");
  };

  const saveEdit = async (postId: string) => {
    if (!editTitle.trim()) return;
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, title: editTitle.trim(), body: editBody.trim() || null } : p))
    );
    setEditingId(null);
    await supabase
      .from("feed_posts")
      .update({ title: editTitle.trim(), body: editBody.trim() || null })
      .eq("id", postId);
    showToast("Post updated");
  };

  const toggleSave = async (postId: string) => {
    if (!user) return openAuth();
    const isSaved = savedIds.includes(postId);
    if (isSaved) {
      setSavedIds((prev) => prev.filter((id) => id !== postId));
      await supabase.from("saved_posts").delete().eq("post_id", postId).eq("user_id", user.id);
      showToast("Removed from crate");
    } else {
      setSavedIds((prev) => [...prev, postId]);
      await supabase.from("saved_posts").insert({ post_id: postId, user_id: user.id });
      showToast("Saved to your crate!");
    }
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

  const castPollVote = async (postId: string, optionIndex: number) => {
    if (!user) return openAuth();
    setPollVotes((prev) => [
      ...prev.filter((v) => !(v.poll_post_id === postId && v.user_id === user.id)),
      { poll_post_id: postId, user_id: user.id, option_index: optionIndex },
    ]);
    await supabase
      .from("feed_poll_votes")
      .upsert(
        { poll_post_id: postId, user_id: user.id, option_index: optionIndex },
        { onConflict: "poll_post_id,user_id" }
      );
    showToast("Vote locked!");
  };

  const filteredPosts = posts
    .filter((p) => {
      if (sortBy === "following" && !followingIds.includes(p.user_id)) return false;
      if (filter === "all") return true;
      if (filter === "discussion") return p.type === "text" || p.type === "discussion" || p.type === "question";
      return p.type === filter;
    })
    .sort((a, b) => {
      if (sortBy === "top") {
        const aLikes = likes.filter((l) => l.post_id === a.id).length;
        const bLikes = likes.filter((l) => l.post_id === b.id).length;
        if (bLikes !== aLikes) return bLikes - aLikes;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return (
    <div className="space-y-4">
      {/* Filters & Sort Bar */}
      <div className="surface-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { id: "all", label: "All Posts" },
              { id: "music", label: "Music" },
              { id: "poll", label: "Polls" },
              { id: "image", label: "Images" },
              { id: "discussion", label: "Text & Q&A" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id as typeof filter)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === f.id ? "bg-white text-black" : "bg-[#0b0b0e] text-zinc-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {!profile?.is_banned && (
            <button
              onClick={() => (user ? setShowComposer((v) => !v) : openAuth())}
              className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
            >
              {showComposer ? "Close" : "+ Create Post"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-white/[0.06] pt-2.5">
          <span className="text-xs font-medium text-zinc-500">Sort:</span>
          {[
            { id: "newest", label: "Newest" },
            { id: "top", label: "Most Liked" },
            { id: "following", label: "Following" },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => {
                if (s.id === "following" && !user) return openAuth();
                setSortBy(s.id as typeof sortBy);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                sortBy === s.id ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {showComposer && (
        <PostComposer
          onCreated={() => {
            setShowComposer(false);
            showToast("Published!");
            loadFeed();
          }}
          onCancel={() => setShowComposer(false)}
        />
      )}

      {loading ? (
        <FeedSkeleton />
      ) : filteredPosts.length === 0 ? (
        <div className="surface-card p-10 text-center space-y-2">
          <p className="text-base font-bold text-white">Nothing here yet</p>
          <p className="text-xs text-zinc-400">
            {sortBy === "following"
              ? "Follow members to see their drops here."
              : "Hit \"+ Create Post\" to share music, images, or text."}
          </p>
        </div>
      ) : (
        filteredPosts.map((post) => {
          const p = profilesMap[post.user_id];
          const displayName = p?.username || post.username;
          const postLikes = likes.filter((l) => l.post_id === post.id);
          const likedByMe = Boolean(user && postLikes.some((l) => l.user_id === user.id));
          const isSaved = savedIds.includes(post.id);
          const isOwner = user?.id === post.user_id;
          const canDelete = isOwner || Boolean(profile?.is_admin);
          const highlightCls = highlightPostId === post.id ? "ring-2 ring-sky-400/70" : "";

          const Header = (badge: string, badgeStyle: string) => (
            <div className="flex items-center justify-between gap-2">
              <button onClick={() => openMember(post.user_id, displayName)} className="flex items-center gap-2 text-left">
                <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                <UsernameTag username={displayName} isAdmin={p?.is_admin} nameColor={p?.name_color} className="text-xs font-bold" />
                {p?.is_admin && (
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                    ADMIN
                  </span>
                )}
              </button>
              <div className="flex items-center gap-2">
                <span className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}>
                  {badge}
                </span>
                {isOwner && editingId !== post.id && (
                  <button
                    onClick={() => {
                      setEditingId(post.id);
                      setEditTitle(post.title);
                      setEditBody(post.body || "");
                    }}
                    className="text-xs font-medium text-zinc-400 hover:text-white"
                  >
                    Edit
                  </button>
                )}
                {canDelete && (
                  <button onClick={() => deletePost(post.id)} className="text-xs text-zinc-500 hover:text-rose-400">
                    ✕
                  </button>
                )}
              </div>
            </div>
          );

          const EditBox = editingId === post.id && (
            <div className="space-y-2 rounded-xl border border-white/15 bg-[#0b0b0e] p-3">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#141418] px-3 py-1.5 text-sm text-white"
              />
              <textarea
                rows={2}
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#141418] px-3 py-1.5 text-xs text-white resize-none"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setEditingId(null)} className="text-xs text-zinc-400 px-2">Cancel</button>
                <button onClick={() => saveEdit(post.id)} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-black">
                  Save
                </button>
              </div>
            </div>
          );

          const Footer = (
            <div className="space-y-2.5 pt-2.5 border-t border-white/[0.06]">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleLike(post.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      likedByMe ? "text-rose-400 bg-rose-500/10" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <span>{likedByMe ? "♥" : "♡"}</span>
                    <span>{postLikes.length}</span>
                  </button>
                  <button
                    onClick={() => toggleSave(post.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      isSaved ? "text-sky-400 bg-sky-400/10" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {isSaved ? "Saved" : "Save"}
                  </button>
                  <button
                    onClick={() => sharePost(post.id)}
                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-400 hover:text-white transition"
                  >
                    Share
                  </button>
                  {!isOwner && (
                    <button
                      onClick={() => reportPost(post)}
                      className="rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-500 hover:text-rose-300 transition"
                    >
                      Report
                    </button>
                  )}
                  {!isOwner && (
                    <button
                      onClick={() => reportPost(post)}
                      className="rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-500 hover:text-rose-300 transition"
                    >
                      Report
                    </button>
                  )}
                </div>
                <span className="text-xs font-medium text-zinc-500">
                  {new Date(post.created_at).toLocaleDateString()}
                </span>
              </div>
              <PostComments
                postId={post.id}
                commentsEnabled={post.comments_enabled !== false}
                initialCount={commentCounts[post.id] || 0}
              />
            </div>
          );

          if (post.type === "poll") {
            const options = Array.isArray(post.poll_options) ? post.poll_options : [];
            const pVotes = pollVotes.filter((v) => v.poll_post_id === post.id);
            const myPick = user ? pVotes.find((v) => v.user_id === user.id)?.option_index : undefined;
            const avg = calcNumericAvg(options, pVotes);

            return (
              <div key={post.id} id={`post-${post.id}`} className={`surface-card p-5 space-y-4 ${highlightCls}`}>
                {Header("Poll", "bg-rose-500/15 border-rose-400/30 text-rose-300")}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {post.image_url && (
                      <img
                        src={post.image_url}
                        alt={post.title}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover border border-white/10"
                      />
                    )}
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-white">{post.title}</h2>
                      {post.body && <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{post.body}</p>}
                      <p className="text-xs font-semibold text-zinc-400 mt-1.5">
                        {pVotes.length} {pVotes.length === 1 ? "vote" : "votes"}
                      </p>
                    </div>
                  </div>
                  {avg && (
                    <div className="text-right shrink-0 rounded-xl bg-[#0b0b0e] border border-white/10 px-3 py-2">
                      <span className="block text-[11px] font-medium text-zinc-400">Avg</span>
                      <span className="text-xl font-bold text-white">{avg}</span>
                    </div>
                  )}
                </div>

                {EditBox}

                <div className="space-y-1.5">
                  {options.map((opt) => {
                    const count = pVotes.filter((v) => v.option_index === opt.index).length;
                    const pct = pVotes.length > 0 ? Math.round((count / pVotes.length) * 100) : 0;
                    const picked = myPick === opt.index;
                    return (
                      <button
                        key={opt.index}
                        onClick={() => castPollVote(post.id, opt.index)}
                        className={`relative w-full h-10 rounded-lg overflow-hidden border text-left px-3.5 flex items-center justify-between transition ${
                          picked ? "border-rose-400/75" : "border-white/[0.07] hover:border-white/20"
                        } bg-[#0b0b0e]`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-rose-500/25 via-purple-500/20 to-sky-400/15 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                        <span className="relative z-10 text-xs font-semibold text-white">{opt.label}</span>
                        <span className="relative z-10 text-xs font-semibold text-zinc-300 tabular-nums">
                          {pct}% ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
                {Footer}
              </div>
            );
          }

          if (post.type === "image") {
            return (
              <div key={post.id} id={`post-${post.id}`} className={`surface-card p-5 space-y-3.5 ${highlightCls}`}>
                {Header("Image", "bg-purple-500/15 border-purple-400/30 text-purple-300")}
                {post.image_url && (
                  <img
                    src={post.image_url}
                    alt={post.title}
                    className="w-full max-h-[460px] rounded-xl object-cover border border-white/10"
                  />
                )}
                {EditBox || (
                  <div>
                    <h3 className="text-base font-bold text-white">{post.title}</h3>
                    {post.body && <p className="text-sm text-zinc-300 mt-1">{post.body}</p>}
                  </div>
                )}
                {Footer}
              </div>
            );
          }

          if (post.type === "music") {
            const albumTracks = Array.isArray(post.album_tracks) ? post.album_tracks : [];
            const isAlbum = post.music_kind === "album" && albumTracks.length > 0;
            const singleActive = currentTrack?.id === post.id;
            const trackPct = singleActive && duration > 0 ? (progress / duration) * 100 : 0;

            const albumQueue: Track[] = albumTracks.map((t, idx) => ({
              id: `${post.id}-${idx}`,
              title: `${t.title} (${post.title})`,
              artist: displayName,
              tag: post.tag || "Album",
              coverUrl: post.image_url,
              audioUrl: t.audio_url,
            }));

            return (
              <div key={post.id} id={`post-${post.id}`} className={`surface-card p-5 space-y-3.5 ${highlightCls}`}>
                {Header(isAlbum ? "Album / EP" : post.tag || "Single", "bg-sky-400/10 border-sky-400/25 text-sky-300")}

                <div className="flex items-start gap-4">
                  {post.image_url ? (
                    <img
                      src={post.image_url}
                      alt={post.title}
                      className="h-[84px] w-[84px] shrink-0 rounded-xl object-cover border border-white/10"
                    />
                  ) : (
                    <div className="h-[84px] w-[84px] shrink-0 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-2xl font-bold text-white">
                      {post.title.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    {EditBox || (
                      <>
                        <h3 className="text-base font-bold text-white truncate">{post.title}</h3>
                        {post.tag && <p className="text-xs font-medium text-zinc-400 mt-0.5">{post.tag}</p>}
                        {post.body && <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">{post.body}</p>}
                      </>
                    )}
                  </div>
                </div>

                {isAlbum ? (
                  <div className="rounded-xl border border-white/[0.06] bg-[#0b0b0e] divide-y divide-white/[0.05]">
                    {albumTracks.map((tr, idx) => {
                      const trId = `${post.id}-${idx}`;
                      const trActive = currentTrack?.id === trId;
                      return (
                        <button
                          key={trId}
                          onClick={() => playTrack(albumQueue[idx], albumQueue, idx)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.04] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-xs font-semibold text-zinc-500 w-4">{idx + 1}</span>
                            <span className={`text-xs font-semibold truncate ${trActive ? "text-rose-400" : "text-white"}`}>
                              {tr.title}
                            </span>
                          </div>
                          <span className="text-xs font-semibold text-zinc-400">
                            {trActive && isPlaying ? "❚❚ Playing" : "▶ Play"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  post.audio_url && (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() =>
                          playTrack({
                            id: post.id,
                            title: post.title,
                            artist: displayName,
                            tag: post.tag || undefined,
                            coverUrl: post.image_url,
                            audioUrl: post.audio_url!,
                          })
                        }
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black font-bold hover:bg-zinc-200 transition text-xs"
                      >
                        {singleActive && isPlaying ? "❚❚" : "▶"}
                      </button>
                      <div className="flex-1">
                        <WaveformScrubber
                          active={singleActive}
                          progressPct={trackPct}
                          onScrub={(pct) => {
                            if (!singleActive) {
                              playTrack({
                                id: post.id,
                                title: post.title,
                                artist: displayName,
                                coverUrl: post.image_url,
                                audioUrl: post.audio_url!,
                              });
                            } else {
                              seek(pct);
                            }
                          }}
                        />
                      </div>
                    </div>
                  )
                )}

                <MediaEmbed url={post.embed_url} />
                {Footer}
              </div>
            );
          }

          return (
            <div key={post.id} id={`post-${post.id}`} className={`surface-card p-5 space-y-3 ${highlightCls}`}>
              {Header(
                post.type === "question" ? "Question" : post.tag || "Post",
                "bg-lime-400/10 border-lime-400/25 text-lime-300"
              )}
              {EditBox || (
                <>
                  <h3 className="text-base font-bold text-white">{post.title}</h3>
                  {post.body && <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{post.body}</p>}
                </>
              )}
              <MediaEmbed url={post.embed_url} />
              {Footer}
            </div>
          );
        })
      )}
    </div>
  );
}