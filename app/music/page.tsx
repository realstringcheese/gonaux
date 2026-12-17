"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "../../components/AuthContext";
import { usePlayer, Track } from "../../components/MusicPlayer";
import { useToast, FeedSkeleton } from "../../components/ToastContext";
import { MediaEmbed } from "../../components/MediaEmbed";
import { PostComments } from "../../components/PostComments";
import { PostComposer } from "../../components/PostComposer";

interface AlbumTrack {
  title: string;
  audio_url: string;
}

interface PollOption {
  index: number;
  label: string;
}

interface OfficialPost {
  id: string;
  type: "poll" | "music";
  music_kind?: "single" | "album";
  music_category?: string | null;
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

export default function MusicPage() {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { showToast } = useToast();

  const [posts, setPosts] = useState<OfficialPost[]>([]);
  const [pollVotes, setPollVotes] = useState<FeedPollVote[]>([]);
  const [likes, setLikes] = useState<PostLike[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [composerTab, setComposerTab] = useState<"music" | "poll" | null>(null);
  const [loading, setLoading] = useState(true);

  const canCreatePoll = Boolean(profile?.is_admin || profile?.is_mod);
  const canCreateDrop = Boolean(profile?.is_admin);

  const loadAll = async () => {
    setLoading(true);
    const [{ data: pData }, { data: pvData }, { data: lData }, { data: cData }, { data: sData }] =
      await Promise.all([
        supabase
          .from("feed_posts")
          .select("*")
          .eq("is_public", true)
          .or("type.eq.poll,and(type.eq.music,music_category.eq.official)")
          .order("created_at", { ascending: false }),
        supabase.from("feed_poll_votes").select("poll_post_id, user_id, option_index"),
        supabase.from("post_likes").select("user_id, post_id"),
        supabase.from("post_comments").select("post_id"),
        user ? supabase.from("saved_posts").select("post_id").eq("user_id", user.id) : Promise.resolve({ data: [] }),
      ]);

    const list = (pData as OfficialPost[]) || [];
    setPosts(list);
    setPollVotes((pvData as FeedPollVote[]) || []);
    setLikes((lData as PostLike[]) || []);
    setSavedIds(((sData as { post_id: string }[]) || []).map((x) => x.post_id));

    const counts: Record<string, number> = {};
    ((cData as { post_id: string }[]) || []).forEach((c) => {
      counts[c.post_id] = (counts[c.post_id] || 0) + 1;
    });
    setCommentCounts(counts);
    setLoading(false);

    const ids = Array.from(new Set(list.map((p) => p.user_id)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("*").in("id", ids);
      if (profs) {
        const map: Record<string, UserProfile> = {};
        (profs as UserProfile[]).forEach((pr) => {
          map[pr.id] = pr;
        });
        setProfilesMap(map);
      }
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.id]);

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

  const deletePost = async (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    await supabase.from("feed_posts").delete().eq("id", id);
    showToast("Deleted");
  };

  const polls = posts.filter((p) => p.type === "poll");
  const drops = posts.filter((p) => p.type === "music");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-rose-400">
            Official Releases &amp; Staff Polls
          </span>
          <h1 className="text-2xl font-bold text-white mt-0.5">Drops &amp; Polls</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Official album polls and mainstream drops posted by staff. Sharing your own music?{" "}
            <Link href="/promo" className="text-sky-400 hover:underline font-semibold">
              Go to Fan Music →
            </Link>
          </p>
        </div>

        {(canCreatePoll || canCreateDrop) && (
          <div className="flex items-center gap-2">
            {canCreatePoll && (
              <button
                onClick={() => setComposerTab(composerTab === "poll" ? null : "poll")}
                className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition"
              >
                {composerTab === "poll" ? "Cancel" : "+ New Poll"}
              </button>
            )}
            {canCreateDrop && (
              <button
                onClick={() => setComposerTab(composerTab === "music" ? null : "music")}
                className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
              >
                {composerTab === "music" ? "Cancel" : "+ Post Mainstream Drop"}
              </button>
            )}
          </div>
        )}
      </div>

      {composerTab && (
        <PostComposer
          defaultTab={composerTab}
          musicCategory="official"
          allowedTabs={[composerTab]}
          onCreated={() => {
            setComposerTab(null);
            showToast("Published!");
            loadAll();
          }}
          onCancel={() => setComposerTab(null)}
        />
      )}

      {loading ? (
        <FeedSkeleton />
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Official Polls</h2>
            {polls.length === 0 ? (
              <div className="surface-card p-6 text-center text-xs text-zinc-400">
                No official polls live yet.
              </div>
            ) : (
              polls.map((poll) => {
                const options = Array.isArray(poll.poll_options) ? poll.poll_options : [];
                const pVotes = pollVotes.filter((v) => v.poll_post_id === poll.id);
                const myPick = user ? pVotes.find((v) => v.user_id === user.id)?.option_index : undefined;
                const avg = calcNumericAvg(options, pVotes);
                const canDelete = Boolean(profile?.is_admin || user?.id === poll.user_id);

                return (
                  <div key={poll.id} className="surface-card p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        {poll.image_url && (
                          <img
                            src={poll.image_url}
                            alt={poll.title}
                            className="h-16 w-16 rounded-xl object-cover border border-white/10"
                          />
                        )}
                        <div>
                          <h3 className="text-lg font-bold text-white">{poll.title}</h3>
                          {poll.body && <p className="text-xs text-zinc-400 mt-0.5">{poll.body}</p>}
                          <p className="text-xs font-semibold text-zinc-400 mt-1">
                            {pVotes.length} {pVotes.length === 1 ? "vote" : "votes"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {avg && (
                          <div className="rounded-xl bg-[#0b0b0e] border border-white/10 px-3 py-1.5 text-right">
                            <span className="block text-[11px] text-zinc-400">Avg</span>
                            <span className="text-lg font-bold text-white">{avg}</span>
                          </div>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => deletePost(poll.id)}
                            className="text-xs text-zinc-500 hover:text-rose-400 px-1"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {options.map((opt) => {
                        const count = pVotes.filter((v) => v.option_index === opt.index).length;
                        const pct = pVotes.length > 0 ? Math.round((count / pVotes.length) * 100) : 0;
                        return (
                          <button
                            key={opt.index}
                            onClick={() => castPollVote(poll.id, opt.index)}
                            className={`relative w-full h-10 rounded-lg overflow-hidden border text-left px-3.5 flex items-center justify-between transition ${
                              myPick === opt.index ? "border-rose-400/75" : "border-white/[0.07] hover:border-white/20"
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

                    <PostComments
                      postId={poll.id}
                      commentsEnabled={poll.comments_enabled !== false}
                      initialCount={commentCounts[poll.id] || 0}
                    />
                  </div>
                );
              })
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Mainstream Drops</h2>
            {drops.length === 0 ? (
              <div className="surface-card p-6 text-center text-xs text-zinc-400">
                No mainstream drops posted yet.
              </div>
            ) : (
              drops.map((tr) => {
                const p = profilesMap[tr.user_id];
                const name = p?.username || tr.username;
                const albumTracks = Array.isArray(tr.album_tracks) ? tr.album_tracks : [];
                const isAlbum = tr.music_kind === "album" && albumTracks.length > 0;
                const active = currentTrack?.id === tr.id;
                const tLikes = likes.filter((l) => l.post_id === tr.id);
                const likedByMe = Boolean(user && tLikes.some((l) => l.user_id === user.id));
                const isSaved = savedIds.includes(tr.id);
                const canDelete = Boolean(profile?.is_admin || user?.id === tr.user_id);

                const albumQueue: Track[] = albumTracks.map((song, idx) => ({
                  id: `${tr.id}-${idx}`,
                  title: `${song.title} (${tr.title})`,
                  artist: name,
                  tag: tr.tag || "Album",
                  coverUrl: tr.image_url,
                  audioUrl: song.audio_url,
                }));

                return (
                  <div key={tr.id} className="surface-card p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        {tr.image_url ? (
                          <img
                            src={tr.image_url}
                            alt={tr.title}
                            className="h-16 w-16 rounded-xl object-cover border border-white/10 shrink-0"
                          />
                        ) : (
                          <div className="h-16 w-16 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center font-bold text-white shrink-0">
                            {tr.title.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-rose-300">
                            {isAlbum ? "Official Album Drop" : tr.tag || "Official Drop"}
                          </span>
                          <h3 className="text-base font-bold text-white truncate">{tr.title}</h3>
                          <button onClick={() => openMember(tr.user_id, name)} className="flex items-center gap-1.5 mt-0.5">
                            <Avatar url={p?.avatar_url} name={name} size="sm" />
                            <UsernameTag username={name} isAdmin={p?.is_admin} nameColor={p?.name_color} className="text-xs font-bold" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => toggleLike(tr.id)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                            likedByMe ? "text-rose-400 bg-rose-500/10" : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          {likedByMe ? "♥" : "♡"} {tLikes.length}
                        </button>
                        <button
                          onClick={() => toggleSave(tr.id)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                            isSaved ? "text-sky-400 bg-sky-400/10" : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          {isSaved ? "Saved" : "Save"}
                        </button>
                        {canDelete && (
                          <button onClick={() => deletePost(tr.id)} className="text-xs text-zinc-500 hover:text-rose-400 px-1">
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    {tr.body && <p className="text-xs text-zinc-300 leading-relaxed">{tr.body}</p>}

                    {isAlbum ? (
                      <div className="rounded-xl border border-white/[0.06] bg-[#0b0b0e] divide-y divide-white/[0.05]">
                        {albumTracks.map((song, idx) => {
                          const sId = `${tr.id}-${idx}`;
                          const sActive = currentTrack?.id === sId;
                          return (
                            <button
                              key={sId}
                              onClick={() => playTrack(albumQueue[idx], albumQueue, idx)}
                              className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.04]"
                            >
                              <span className={`text-xs font-semibold ${sActive ? "text-rose-400" : "text-white"}`}>
                                {idx + 1}. {song.title}
                              </span>
                              <span className="text-xs font-semibold text-zinc-400">
                                {sActive && isPlaying ? "❚❚ Playing" : "▶ Play"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      tr.audio_url && (
                        <button
                          onClick={() =>
                            playTrack({
                              id: tr.id,
                              title: tr.title,
                              artist: name,
                              tag: tr.tag || undefined,
                              coverUrl: tr.image_url,
                              audioUrl: tr.audio_url!,
                            })
                          }
                          className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
                        >
                          {active && isPlaying ? "❚❚ Pause" : "▶ Play Track"}
                        </button>
                      )
                    )}

                    <MediaEmbed url={tr.embed_url} />
                    <PostComments
                      postId={tr.id}
                      commentsEnabled={tr.comments_enabled !== false}
                      initialCount={commentCounts[tr.id] || 0}
                    />
                  </div>
                );
              })
            )}
          </section>
        </>
      )}
    </div>
  );
}