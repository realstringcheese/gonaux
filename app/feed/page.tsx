"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UserProfile } from "../../components/AuthContext";
import { usePlayer } from "../../components/MusicPlayer";
import { MediaEmbed } from "../../components/MediaEmbed";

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

type StreamItem =
  | { kind: "post"; created_at: string; data: FeedPost }
  | { kind: "poll"; created_at: string; data: Poll };

export default function FeedPage() {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const [filter, setFilter] = useState<"all" | "poll" | "music" | "question" | "discussion">("all");
  const [items, setItems] = useState<StreamItem[]>([]);
  const [votes, setVotes] = useState<PollVote[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [loading, setLoading] = useState(true);

  // Composer state
  const [showComposer, setShowComposer] = useState(false);
  const [postType, setPostType] = useState<"discussion" | "question">("discussion");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [embedUrl, setEmbedUrl] = useState("");
  const [posting, setPosting] = useState(false);

  const loadFeed = async () => {
    setLoading(true);
    const [{ data: postsData }, { data: pollsData }, { data: votesData }] = await Promise.all([
      supabase.from("feed_posts").select("*").order("created_at", { ascending: false }).limit(40),
      supabase.from("polls").select("*").order("created_at", { ascending: false }).limit(20),
      supabase.from("poll_votes").select("poll_id, user_id, score"),
    ]);

    const merged: StreamItem[] = [
      ...((postsData as FeedPost[]) || []).map((p) => ({
        kind: "post" as const,
        created_at: p.created_at,
        data: p,
      })),
      ...((pollsData as Poll[]) || []).map((pl) => ({
        kind: "poll" as const,
        created_at: pl.created_at,
        data: pl,
      })),
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setItems(merged);
    setVotes((votesData as PollVote[]) || []);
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

  useEffect(() => {
    loadFeed();
  }, []);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuth();
      return;
    }
    if (!title.trim() || posting) return;

    setPosting(true);
    await supabase.from("feed_posts").insert({
      type: postType,
      user_id: user.id,
      username: profile?.username || "listener",
      title: title.trim(),
      body: body.trim() || null,
      embed_url: embedUrl.trim() || null,
    });
    setTitle("");
    setBody("");
    setEmbedUrl("");
    setShowComposer(false);
    setPosting(false);
    loadFeed();
  };

  const castVote = async (pollId: string, score: number) => {
    if (!user) {
      openAuth();
      return;
    }
    setVotes((prev) => {
      const filtered = prev.filter((v) => !(v.poll_id === pollId && v.user_id === user.id));
      return [...filtered, { poll_id: pollId, user_id: user.id, score }];
    });
    await supabase
      .from("poll_votes")
      .upsert({ poll_id: pollId, user_id: user.id, score }, { onConflict: "poll_id,user_id" });
  };

  const filteredItems = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "poll") return item.kind === "poll";
    return item.kind === "post" && item.data.type === filter;
  });

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 space-y-6">
      {/* Header + Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#f2ede4]/10 pb-5">
        <div>
          <h1 className="font-editorial text-4xl text-[#f2ede4]">Main Feed</h1>
          <p className="text-xs text-[#9e978e] mt-1">
            Polls, fan tracks, questions &amp; snippet links mixed into one stream.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => (user ? setShowComposer((v) => !v) : openAuth())}
            className="rounded-full bg-[#f2ede4] px-4 py-2 text-xs font-semibold text-[#0b0a0d] hover:bg-white transition"
          >
            {showComposer ? "Close" : "+ New Post"}
          </button>
          <Link
            href="/music"
            className="rounded-full border border-[#f2ede4]/20 px-4 py-2 text-xs text-[#f2ede4] hover:border-pink-300/60 transition"
          >
            + Upload Track / Poll
          </Link>
        </div>
      </div>

      {/* Inline Post Composer */}
      {showComposer && (
        <form onSubmit={handleCreatePost} className="sleeve-card p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            {(["discussion", "question"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPostType(t)}
                className={`rounded-full px-3 py-1 text-xs capitalize transition ${
                  postType === t ? "bg-[#f2ede4] text-[#0b0a0d] font-semibold" : "text-[#9e978e] border border-[#f2ede4]/15"
                }`}
              >
                {t === "question" ? "Ask Question" : "Share Talk / Snippet Link"}
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              postType === "question"
                ? "e.g. How do I sync local files on iPhone?"
                : "Headline or track/snippet title..."
            }
            className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2.5 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none focus:border-sky-300/50"
          />
          <textarea
            rows={2}
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Thoughts, context, or details (optional)..."
            className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none resize-none"
          />
          <input
            type="url"
            value={embedUrl}
            onChange={(e) => setEmbedUrl(e.target.value)}
            placeholder="Optional Spotify, SoundCloud, or YouTube link (auto-embeds player)"
            className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-xs text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={posting}
              className="rounded-full bg-[#f2ede4] px-5 py-2 text-xs font-semibold text-[#0b0a0d]"
            >
              {posting ? "Posting..." : "Publish to Feed"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: "all", label: "Everything" },
          { id: "poll", label: "Album Polls" },
          { id: "music", label: "Fan Tracks" },
          { id: "question", label: "Questions" },
          { id: "discussion", label: "Talk & Snippets" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id as typeof filter)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition ${
              filter === f.id
                ? "bg-[#f2ede4] text-[#0b0a0d] font-semibold"
                : "border border-[#f2ede4]/15 text-[#9e978e] hover:text-[#f2ede4]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Stream */}
      {loading ? (
        <p className="text-xs text-[#9e978e] py-12 text-center">Loading feed...</p>
      ) : filteredItems.length === 0 ? (
        <div className="sleeve-card p-10 text-center space-y-2">
          <p className="font-editorial text-2xl text-[#f2ede4]">Nothing here yet.</p>
          <p className="text-xs text-[#9e978e]">
            Create the first post, drop a track, or start an album poll in Music &amp; Polls.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            if (item.kind === "poll") {
              const poll = item.data;
              const pVotes = votes.filter((v) => v.poll_id === poll.id);
              const avg =
                pVotes.length > 0
                  ? (pVotes.reduce((s, v) => s + v.score, 0) / pVotes.length).toFixed(1)
                  : "—";
              const myVote = user ? pVotes.find((v) => v.user_id === user.id)?.score : undefined;

              return (
                <div key={`poll-${poll.id}`} className="sleeve-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-[11px] uppercase tracking-widest text-pink-300">
                        ✦ Album Poll
                      </span>
                      <h2 className="font-editorial text-3xl text-[#f2ede4] mt-1">{poll.title}</h2>
                      <p className="text-xs text-[#9e978e]">{poll.artist}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-editorial text-4xl text-[#f2ede4]">{avg}</div>
                      <p className="text-[11px] text-[#9e978e]">{pVotes.length} vote(s)</p>
                    </div>
                  </div>

                  <MediaEmbed url={poll.embed_url} />

                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <button
                        key={num}
                        onClick={() => castVote(poll.id, num)}
                        className={`py-2 text-xs border transition ${
                          myVote === num
                            ? "border-[#f2ede4] bg-[#f2ede4] text-[#0b0a0d] font-bold"
                            : "border-[#f2ede4]/15 text-[#9e978e] hover:border-[#f2ede4]/50 hover:text-[#f2ede4]"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              );
            }

            const post = item.data;
            const p = profilesMap[post.user_id];
            const displayName = p?.username || post.username;
            const activeTrack = currentTrack?.id === post.id;

            return (
              <div key={`post-${post.id}`} className="sleeve-card p-5 sm:p-6 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    onClick={() => openMember(post.user_id)}
                    className="flex items-center gap-2.5 text-left hover:opacity-85"
                  >
                    <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                    <div>
                      <span className="text-xs font-semibold text-sky-300">@{displayName}</span>
                      <span className="text-[11px] text-[#9e978e] ml-2">
                        {new Date(post.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </button>

                  <span className="rounded-full border border-[#f2ede4]/15 px-2.5 py-0.5 text-[11px] text-[#9e978e] capitalize">
                    {post.type === "music" ? post.tag || "Self-Promo" : post.type}
                  </span>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-[#f2ede4]">{post.title}</h3>
                  {post.body && (
                    <p className="text-sm text-[#9e978e] mt-1 leading-relaxed whitespace-pre-line">
                      {post.body}
                    </p>
                  )}
                </div>

                {post.audio_url && (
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
                    className={`flex items-center gap-3 w-full border px-4 py-3 text-left transition ${
                      activeTrack
                        ? "border-sky-300/60 bg-sky-300/10"
                        : "border-[#f2ede4]/15 bg-black/30 hover:border-[#f2ede4]/40"
                    }`}
                  >
                    <span className="rounded-full bg-[#f2ede4] px-3 py-1 text-xs font-semibold text-[#0b0a0d]">
                      {activeTrack && isPlaying ? "Pause" : "Play"}
                    </span>
                    <span className="text-xs text-[#f2ede4] truncate">
                      Stream track in bottom deck
                    </span>
                  </button>
                )}

                <MediaEmbed url={post.embed_url} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}