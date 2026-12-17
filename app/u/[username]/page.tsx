"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "../../../components/AuthContext";
import { usePlayer, Track } from "../../../components/MusicPlayer";
import { useToast } from "../../../components/ToastContext";
import { MediaEmbed } from "../../../components/MediaEmbed";
import { PostComments } from "../../../components/PostComments";
import { PostComposer } from "../../../components/PostComposer";

interface AlbumTrack {
  title: string;
  audio_url: string;
}

interface PollOption {
  index: number;
  label: string;
}

interface ProfilePost {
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

interface FanFolder {
  id: string;
  title: string;
  artist: string;
  folder_url: string;
  notes: string | null;
}

const THEME_STYLES: Record<string, { banner: string; border: string; glow: string }> = {
  obsidian: { banner: "from-zinc-800 via-[#141418] to-[#09090b]", border: "border-white/10", glow: "bg-white/5" },
  crimson: { banner: "from-rose-900/80 via-[#1a0d12] to-[#09090b]", border: "border-rose-500/30", glow: "bg-rose-500/15" },
  frost: { banner: "from-sky-900/80 via-[#0d1822] to-[#09090b]", border: "border-sky-400/30", glow: "bg-sky-400/15" },
  acid: { banner: "from-lime-900/70 via-[#111a0d] to-[#09090b]", border: "border-lime-400/30", glow: "bg-lime-400/15" },
  violet: { banner: "from-purple-900/80 via-[#160e24] to-[#09090b]", border: "border-purple-400/30", glow: "bg-purple-500/15" },
};

export default function UserProfilePage() {
  const params = useParams();
  const rawParam = Array.isArray(params?.username) ? params.username[0] : params?.username;
  const handle = decodeURIComponent(rawParam || "").toLowerCase();

  const { user, profile: viewerProfile, openAuth, refreshProfile } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { showToast } = useToast();

  const [target, setTarget] = useState<UserProfile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [savedPosts, setSavedPosts] = useState<ProfilePost[]>([]);
  const [pollVotes, setPollVotes] = useState<FeedPollVote[]>([]);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [totalLikesReceived, setTotalLikesReceived] = useState(0);
  const [folders, setFolders] = useState<FanFolder[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [copiedProfile, setCopiedProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<"all" | "music" | "posts" | "folders" | "saved">("all");
  const [followModal, setFollowModal] = useState<"followers" | "following" | null>(null);
  const [followUsers, setFollowUsers] = useState<UserProfile[]>([]);
  const [showCompose, setShowCompose] = useState(false);

  const loadProfileData = async () => {
    setLoading(true);
    const { data: prof } = await supabase
      .from("profiles")
      .select("*")
      .ilike("username", handle)
      .maybeSingle();

    if (!prof) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    const p = prof as UserProfile;
    setTarget(p);

    const [{ data: postsData }, { data: foldersData }, { count: fers }, { count: fing }, { data: rel }] =
      await Promise.all([
        supabase.from("feed_posts").select("*").eq("user_id", p.id).order("created_at", { ascending: false }),
        supabase.from("fan_folders").select("*").eq("user_id", p.id).order("created_at", { ascending: false }),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", p.id),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", p.id),
        user
          ? supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", p.id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

    const postList = (postsData as ProfilePost[]) || [];
    setPosts(postList);
    setFolders((foldersData as FanFolder[]) || []);
    setFollowersCount(fers || 0);
    setFollowingCount(fing || 0);
    setIsFollowing(Boolean(rel));

    const postIds = postList.map((x) => x.id);
    if (postIds.length > 0) {
      const [{ data: pvData }, { data: cData }, { count: likeCount }] = await Promise.all([
        supabase.from("feed_poll_votes").select("poll_post_id, user_id, option_index").in("poll_post_id", postIds),
        supabase.from("post_comments").select("post_id").in("post_id", postIds),
        supabase.from("post_likes").select("*", { count: "exact", head: true }).in("post_id", postIds),
      ]);
      setPollVotes((pvData as FeedPollVote[]) || []);
      setTotalLikesReceived(likeCount || 0);
      const counts: Record<string, number> = {};
      ((cData as { post_id: string }[]) || []).forEach((c) => {
        counts[c.post_id] = (counts[c.post_id] || 0) + 1;
      });
      setCommentCounts(counts);
    }

    if (user?.id === p.id) {
      const { data: savedRows } = await supabase
        .from("saved_posts")
        .select("post_id")
        .eq("user_id", p.id)
        .order("created_at", { ascending: false });
      const sIds = ((savedRows as { post_id: string }[]) || []).map((r) => r.post_id);
      if (sIds.length > 0) {
        const { data: spData } = await supabase.from("feed_posts").select("*").in("id", sIds);
        setSavedPosts((spData as ProfilePost[]) || []);
      } else {
        setSavedPosts([]);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    if (handle) loadProfileData();
  }, [handle, user?.id]);

  if (loading) {
    return <div className="py-16 text-center text-xs font-medium text-zinc-400">Loading profile...</div>;
  }

  if (notFound || !target) {
    return (
      <div className="surface-card p-10 text-center space-y-3">
        <h1 className="text-xl font-bold text-white">User not found</h1>
        <p className="text-xs text-zinc-400">No account exists for @{handle}.</p>
        <Link href="/feed" className="inline-block text-xs font-semibold text-sky-400 hover:underline">
          Back to Feed →
        </Link>
      </div>
    );
  }

  const isOwner = user?.id === target.id;
  const isMod = Boolean(viewerProfile?.is_admin || viewerProfile?.is_mod);
  const theme = THEME_STYLES[target.profile_theme || "obsidian"] || THEME_STYLES.obsidian;
  const cardRadius =
    target.profile_layout === "sharp"
      ? "rounded-none"
      : target.profile_layout === "glass"
      ? "rounded-2xl backdrop-blur-xl bg-white/[0.03]"
      : "rounded-2xl";

  const toggleFollow = async () => {
    if (!user) return openAuth();
    if (isOwner) return;
    if (isFollowing) {
      setIsFollowing(false);
      setFollowersCount((c) => Math.max(0, c - 1));
      await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", target.id);
    } else {
      setIsFollowing(true);
      setFollowersCount((c) => c + 1);
      await supabase.from("follows").insert({ follower_id: user.id, following_id: target.id });
      showToast(`Following @${target.username}`);
    }
  };

  const openFollowList = async (kind: "followers" | "following") => {
    setFollowModal(kind);
    if (target.show_follows === false && !isOwner && !isMod) {
      setFollowUsers([]);
      return;
    }

    const col = kind === "followers" ? "follower_id" : "following_id";
    const filterCol = kind === "followers" ? "following_id" : "follower_id";
    const { data: rows } = await supabase.from("follows").select(col).eq(filterCol, target.id);
    const ids = (rows || []).map((r: Record<string, string>) => r[col]);
    if (ids.length === 0) {
      setFollowUsers([]);
      return;
    }
    const { data: profs } = await supabase.from("profiles").select("*").in("id", ids);
    setFollowUsers((profs as UserProfile[]) || []);
  };

  const togglePrivacySetting = async () => {
    if (!isOwner) return;
    const nextVal = target.show_follows === false;
    setTarget({ ...target, show_follows: nextVal });
    await supabase.from("profiles").update({ show_follows: nextVal }).eq("id", target.id);
    showToast(`Follow lists set to ${nextVal ? "Public" : "Private"}`);
  };

  const togglePinPost = async (postId: string) => {
    if (!isOwner) return;
    const nextPin = target.pinned_post_id === postId ? null : postId;
    setTarget({ ...target, pinned_post_id: nextPin });
    await supabase.from("profiles").update({ pinned_post_id: nextPin }).eq("id", target.id);
    await refreshProfile();
    showToast(nextPin ? "Pinned to top of profile" : "Unpinned");
  };

  const togglePostVisibility = async (post: ProfilePost) => {
    if (!isOwner) return;
    const nextPub = post.is_public === false;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, is_public: nextPub } : p)));
    await supabase.from("feed_posts").update({ is_public: nextPub }).eq("id", post.id);
    showToast(nextPub ? "Post is now Public" : "Post is now Private");
  };

  const deletePost = async (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    await supabase.from("feed_posts").delete().eq("id", postId);
    showToast("Post deleted");
  };

  const deleteFolder = async (folderId: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    await supabase.from("fan_folders").delete().eq("id", folderId);
    showToast("Folder deleted");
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

  const rawVisible = (tab === "saved" ? savedPosts : posts).filter((p) => {
    if (tab === "saved") return true;
    if (p.is_public === false && !isOwner && !isMod) return false;
    if (tab === "music") return p.type === "music";
    if (tab === "posts") return p.type !== "music";
    return true;
  });

  const visiblePosts =
    tab === "all" && target.pinned_post_id
      ? [...rawVisible].sort((a, b) =>
          a.id === target.pinned_post_id ? -1 : b.id === target.pinned_post_id ? 1 : 0
        )
      : rawVisible;

  const memberSince = target.created_at
    ? new Date(target.created_at).toLocaleDateString([], { month: "short", year: "numeric" })
    : "2026";

  return (
    <div className="space-y-6">
      <div className={`overflow-hidden border ${theme.border} bg-[#141418] ${cardRadius} relative`}>
        <div className={`pointer-events-none absolute -top-20 right-0 h-56 w-56 rounded-full ${theme.glow} blur-3xl`} />

        <div className={`relative h-36 sm:h-48 w-full bg-gradient-to-br ${theme.banner}`}>
          {target.banner_url && (
            <img src={target.banner_url} alt="Profile banner" className="h-full w-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#141418] via-black/25 to-transparent" />
        </div>

        <div className="relative px-6 pb-6 -mt-10 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="rounded-full p-1 bg-[#141418]">
                <Avatar url={target.avatar_url} name={target.username} size="lg" />
              </div>
              <div className="pb-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <UsernameTag
                    username={target.username}
                    isAdmin={target.is_admin}
                    nameColor={target.name_color}
                    className="text-xl sm:text-2xl font-bold"
                  />
                  {target.is_admin && (
                    <span className="rounded bg-rose-500/20 border border-rose-400/30 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                      ADMIN
                    </span>
                  )}
                  {target.is_mod && !target.is_admin && (
                    <span className="rounded bg-sky-400/20 border border-sky-400/30 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                      MOD
                    </span>
                  )}
                  {target.badge && (
                    <span className="rounded bg-purple-400/15 border border-purple-400/30 px-2 py-0.5 text-[11px] font-bold text-purple-300">
                      {target.badge}
                    </span>
                  )}
                  {target.is_banned && (
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-bold text-rose-400">
                      BANNED
                    </span>
                  )}
                </div>
                {target.fav_artist && (
                  <p className="text-xs font-medium text-zinc-400 mt-0.5">Spinning: {target.fav_artist}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwner ? (
                <>
                  <Link
                    href="/settings"
                    className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
                  >
                    Customize Profile
                  </Link>
                  <button
                    onClick={() => setShowCompose((v) => !v)}
                    className="rounded-xl border border-white/15 bg-[#0b0b0e] px-4 py-2 text-xs font-semibold text-white hover:border-white/35 transition"
                  >
                    {showCompose ? "Close" : "+ New Post"}
                  </button>
                </>
              ) : (
                <button
                  onClick={toggleFollow}
                  className={`rounded-xl px-5 py-2 text-xs font-bold transition ${
                    isFollowing
                      ? "border border-white/15 bg-white/5 text-white hover:border-rose-400/50"
                      : "bg-white text-black hover:bg-zinc-200"
                  }`}
                >
                  {isFollowing ? "Following" : "Follow"}
                </button>
              )}

              <button
                onClick={() => {
                  navigator.clipboard?.writeText(`${window.location.origin}/u/${target.username}`).catch(() => {});
                  setCopiedProfile(true);
                  showToast("Profile link copied!");
                  setTimeout(() => setCopiedProfile(false), 2000);
                }}
                className="rounded-xl border border-white/15 bg-[#0b0b0e] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:text-white transition"
              >
                {copiedProfile ? "✓ Copied" : "↗ Share"}
              </button>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">{target.bio || "No bio yet."}</p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
              <button onClick={() => openFollowList("followers")} className="hover:underline">
                <strong className="text-white">{followersCount}</strong> followers
              </button>
              <button onClick={() => openFollowList("following")} className="hover:underline">
                <strong className="text-white">{followingCount}</strong> following
              </button>
              <span>
                <strong className="text-white">{totalLikesReceived}</strong> likes
              </span>
              <span className="text-zinc-500">Joined {memberSince}</span>
            </div>

            {isOwner && (
              <button
                onClick={togglePrivacySetting}
                className="text-xs font-semibold text-sky-400 hover:underline"
              >
                Follow Lists: {target.show_follows === false ? "Private" : "Public"}
              </button>
            )}
          </div>
        </div>
      </div>

      {isOwner && showCompose && (
        <PostComposer
          onCreated={() => {
            setShowCompose(false);
            showToast("Published!");
            loadProfileData();
          }}
          onCancel={() => setShowCompose(false)}
        />
      )}

      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 overflow-x-auto">
        {[
          { id: "all", label: `All (${posts.filter((p) => p.is_public !== false || isOwner || isMod).length})` },
          { id: "music", label: "Music" },
          { id: "posts", label: "Posts" },
          { id: "folders", label: `Folders (${folders.length})` },
          ...(isOwner ? [{ id: "saved", label: `Saved (${savedPosts.length})` }] : []),
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === t.id ? "bg-white text-black" : "bg-[#141418] text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab !== "folders" ? (
        visiblePosts.length === 0 ? (
          <div className={`border ${theme.border} bg-[#141418] ${cardRadius} p-8 text-center text-xs text-zinc-400`}>
            {tab === "saved" ? "You haven't saved anything to your crate yet." : `No public ${tab === "music" ? "music" : "posts"} here yet.`}
          </div>
        ) : (
          <div className="space-y-3">
            {visiblePosts.map((p) => {
              const albumTracks = Array.isArray(p.album_tracks) ? p.album_tracks : [];
              const isAlbum = p.type === "music" && p.music_kind === "album" && albumTracks.length > 0;
              const pollOpts = Array.isArray(p.poll_options) ? p.poll_options : [];
              const pVotes = pollVotes.filter((v) => v.poll_post_id === p.id);
              const myPick = user ? pVotes.find((v) => v.user_id === user.id)?.option_index : undefined;
              const active = currentTrack?.id === p.id;
              const isPinned = target.pinned_post_id === p.id && tab !== "saved";

              const albumQueue: Track[] = albumTracks.map((song, idx) => ({
                id: `${p.id}-${idx}`,
                title: `${song.title} (${p.title})`,
                artist: p.username,
                tag: p.tag || "Album",
                coverUrl: p.image_url,
                audioUrl: song.audio_url,
              }));

              return (
                <div key={p.id} className={`border ${theme.border} bg-[#141418] ${cardRadius} p-5 space-y-3.5`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {isPinned && (
                          <span className="rounded bg-amber-400/15 border border-amber-400/30 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                            Pinned
                          </span>
                        )}
                        <span className="rounded bg-white/5 border border-white/10 px-2.5 py-0.5 text-xs font-semibold text-zinc-300 capitalize">
                          {isAlbum ? "Album" : p.type === "music" ? p.tag || "Single" : p.type}
                        </span>
                        {p.is_public === false && (
                          <span className="rounded bg-rose-500/15 border border-rose-400/30 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                            Private
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-white mt-1.5">{p.title}</h3>
                    </div>

                    {tab !== "saved" && (isOwner || isMod) && (
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {isOwner && (
                          <>
                            <button
                              onClick={() => togglePinPost(p.id)}
                              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-white/30"
                            >
                              {isPinned ? "Unpin" : "Pin"}
                            </button>
                            <button
                              onClick={() => togglePostVisibility(p)}
                              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-white/30"
                            >
                              {p.is_public === false ? "Make Public" : "Make Private"}
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => deletePost(p.id)}
                          className="rounded-lg border border-rose-500/30 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/15"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>

                  {p.image_url && (
                    <img
                      src={p.image_url}
                      alt={p.title}
                      className={`rounded-xl border border-white/10 object-cover ${
                        p.type === "image" ? "w-full max-h-[420px]" : "h-24 w-24"
                      }`}
                    />
                  )}

                  {p.body && <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{p.body}</p>}

                  {p.type === "poll" && pollOpts.length > 0 && (
                    <div className="space-y-1.5">
                      {pollOpts.map((opt) => {
                        const count = pVotes.filter((v) => v.option_index === opt.index).length;
                        const pct = pVotes.length > 0 ? Math.round((count / pVotes.length) * 100) : 0;
                        return (
                          <button
                            key={opt.index}
                            onClick={() => castPollVote(p.id, opt.index)}
                            className={`relative w-full h-9 rounded-lg overflow-hidden border text-left px-3 flex items-center justify-between ${
                              myPick === opt.index ? "border-rose-400/75" : "border-white/[0.07]"
                            } bg-[#0b0b0e]`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-gradient-to-r from-rose-500/25 to-sky-400/15"
                              style={{ width: `${pct}%` }}
                            />
                            <span className="relative z-10 text-xs font-semibold text-white">{opt.label}</span>
                            <span className="relative z-10 font-mono text-[11px] text-zinc-300">
                              {pct}% ({count})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {isAlbum ? (
                    <div className="rounded-xl border border-white/[0.06] bg-[#0b0b0e] divide-y divide-white/[0.05]">
                      {albumTracks.map((song, idx) => {
                        const sId = `${p.id}-${idx}`;
                        const sActive = currentTrack?.id === sId;
                        return (
                          <button
                            key={sId}
                            onClick={() => playTrack(albumQueue[idx], albumQueue, idx)}
                            className="w-full px-3.5 py-2 flex items-center justify-between text-left hover:bg-white/[0.04]"
                          >
                            <span className={`text-xs font-semibold ${sActive ? "text-rose-400" : "text-white"}`}>
                              {idx + 1}. {song.title}
                            </span>
                            <span className="text-xs font-semibold text-zinc-400">
                              {sActive && isPlaying ? "❚❚" : "▶"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    p.audio_url && (
                      <button
                        onClick={() =>
                          playTrack({
                            id: p.id,
                            title: p.title,
                            artist: target.username,
                            tag: p.tag || undefined,
                            coverUrl: p.image_url,
                            audioUrl: p.audio_url!,
                          })
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
                      >
                        <span>{active && isPlaying ? "❚❚ Pause" : "▶ Play Track"}</span>
                      </button>
                    )
                  )}

                  <MediaEmbed url={p.embed_url} />

                  <div className="border-t border-white/[0.06] pt-2">
                    <PostComments
                      postId={p.id}
                      commentsEnabled={p.comments_enabled !== false}
                      initialCount={commentCounts[p.id] || 0}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : folders.length === 0 ? (
        <div className={`border ${theme.border} bg-[#141418] ${cardRadius} p-8 text-center text-xs text-zinc-400`}>
          No shared folders yet.
        </div>
      ) : (
        <div className="space-y-3">
          {folders.map((f) => (
            <div key={f.id} className={`border ${theme.border} bg-[#141418] ${cardRadius} p-4 flex items-center justify-between gap-3`}>
              <div>
                <h3 className="text-sm font-bold text-white">{f.title}</h3>
                <p className="text-xs text-zinc-400">{f.artist}</p>
              </div>
              <div className="flex items-center gap-2">
                {(isOwner || isMod) && (
                  <button
                    onClick={() => deleteFolder(f.id)}
                    className="rounded-lg border border-rose-500/30 px-2.5 py-1.5 font-mono text-[10px] text-rose-300"
                  >
                    Delete
                  </button>
                )}
                <a
                  href={f.folder_url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-black"
                >
                  Open →
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {followModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setFollowModal(null)}
        >
          <div
            className="w-full max-w-sm bg-[#141418] border border-white/12 rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-bold text-white capitalize">{followModal}</h3>
              <button onClick={() => setFollowModal(null)} className="text-xs text-zinc-400 hover:text-white">
                ✕
              </button>
            </div>

            {target.show_follows === false && !isOwner && !isMod ? (
              <p className="text-xs text-zinc-400 py-4 text-center">
                This user&apos;s {followModal} list is private.
              </p>
            ) : followUsers.length === 0 ? (
              <p className="text-xs text-zinc-400 py-4 text-center">Nobody here yet.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2">
                {followUsers.map((u) => (
                  <Link
                    key={u.id}
                    href={`/u/${encodeURIComponent(u.username)}`}
                    onClick={() => setFollowModal(null)}
                    className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/5 transition"
                  >
                    <Avatar url={u.avatar_url} name={u.username} size="sm" />
                    <UsernameTag username={u.username} isAdmin={u.is_admin} nameColor={u.name_color} className="text-xs font-bold" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}