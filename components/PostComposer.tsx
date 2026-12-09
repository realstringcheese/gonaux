"use client";

import React, { useEffect, useState } from "react";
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

interface FanMusicPost {
  id: string;
  type: "music";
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
  comments_enabled?: boolean;
  created_at: string;
}

interface MusicUpvote {
  user_id: string;
  post_id: string;
}

export default function FanMusicPage() {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { showToast } = useToast();

  const [tracks, setTracks] = useState<FanMusicPost[]>([]);
  const [upvotes, setUpvotes] = useState<MusicUpvote[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [sortBy, setSortBy] = useState<"top" | "newest">("top");
  const [showUpload, setShowUpload] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadMusic = async () => {
    setLoading(true);
    const [{ data: tData }, { data: uData }, { data: cData }, { data: sData }] = await Promise.all([
      supabase
        .from("feed_posts")
        .select("*")
        .eq("type", "music")
        .eq("is_public", true)
        .or("music_category.eq.community,music_category.is.null")
        .order("created_at", { ascending: false }),
      supabase.from("music_upvotes").select("user_id, post_id"),
      supabase.from("post_comments").select("post_id"),
      user ? supabase.from("saved_posts").select("post_id").eq("user_id", user.id) : Promise.resolve({ data: [] }),
    ]);

    const list = (tData as FanMusicPost[]) || [];
    setTracks(list);
    setUpvotes((uData as MusicUpvote[]) || []);
    setSavedIds(((sData as { post_id: string }[]) || []).map((x) => x.post_id));

    const counts: Record<string, number> = {};
    ((cData as { post_id: string }[]) || []).forEach((c) => {
      counts[c.post_id] = (counts[c.post_id] || 0) + 1;
    });
    setCommentCounts(counts);
    setLoading(false);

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
    loadMusic();
  }, [user?.id]);

  const toggleUpvote = async (postId: string) => {
    if (!user) return openAuth();
    const already = upvotes.some((u) => u.post_id === postId && u.user_id === user.id);
    if (already) {
      setUpvotes((prev) => prev.filter((u) => !(u.post_id === postId && u.user_id === user.id)));
      await supabase.from("music_upvotes").delete().eq("post_id", postId).eq("user_id", user.id);
    } else {
      setUpvotes((prev) => [...prev, { post_id: postId, user_id: user.id }]);
      await supabase.from("music_upvotes").insert({ post_id: postId, user_id: user.id });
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

  const deleteTrack = async (id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
    await supabase.from("feed_posts").delete().eq("id", id);
    showToast("Deleted");
  };

  const sortedTracks = [...tracks].sort((a, b) => {
    if (sortBy === "top") {
      const aVotes = upvotes.filter((u) => u.post_id === a.id).length;
      const bVotes = upvotes.filter((u) => u.post_id === b.id).length;
      if (bVotes !== aVotes) return bVotes - aVotes;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-sky-400">
            Community &amp; Underground Artists
          </span>
          <h1 className="text-2xl font-bold text-white mt-0.5">Fan Music</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Post your own songs or albums (also appears on the Main Feed) and upvote artists you mess with.
          </p>
        </div>

        {!profile?.is_banned && (
          <button
            onClick={() => (user ? setShowUpload((v) => !v) : openAuth())}
            className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
          >
            {showUpload ? "Cancel" : "+ Upload Your Music"}
          </button>
        )}
      </div>

      {showUpload && (
        <PostComposer
          defaultTab="music"
          musicCategory="community"
          allowedTabs={["music"]}
          onCreated={() => {
            setShowUpload(false);
            showToast("Track published to Fan Music & Feed!");
            loadMusic();
          }}
          onCancel={() => setShowUpload(false)}
        />
      )}

      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-zinc-500">Sort:</span>
        {[
          { id: "top", label: "Top Upvoted" },
          { id: "newest", label: "Newest" },
        ].map((s) => (
          <button
            key={s.id}
            onClick={() => setSortBy(s.id as typeof sortBy)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              sortBy === s.id ? "bg-white text-black" : "bg-[#141418] text-zinc-400 hover:text-white"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <FeedSkeleton />
      ) : sortedTracks.length === 0 ? (
        <div className="surface-card p-10 text-center space-y-2">
          <p className="text-base font-bold text-white">No fan music dropped yet</p>
          <p className="text-xs text-zinc-400">Click &ldquo;+ Upload Your Music&rdquo; to share your song or EP.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedTracks.map((tr) => {
            const p = profilesMap[tr.user_id];
            const name = p?.username || tr.username;
            const albumTracks = Array.isArray(tr.album_tracks) ? tr.album_tracks : [];
            const isAlbum = tr.music_kind === "album" && albumTracks.length > 0;
            const active = currentTrack?.id === tr.id;
            const trVotes = upvotes.filter((u) => u.post_id === tr.id);
            const upvotedByMe = Boolean(user && trVotes.some((u) => u.user_id === user.id));
            const isSaved = savedIds.includes(tr.id);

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
                    <button
                      onClick={() => toggleUpvote(tr.id)}
                      className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition shrink-0 ${
                        upvotedByMe
                          ? "border-sky-400/60 bg-sky-400/15 text-sky-300"
                          : "border-white/10 bg-[#0b0b0e] text-zinc-400 hover:text-white"
                      }`}
                    >
                      <span>▲</span>
                      <span>{trVotes.length}</span>
                    </button>

                    {tr.image_url ? (
                      <img src={tr.image_url} alt={tr.title} className="h-16 w-16 rounded-xl object-cover border border-white/10 shrink-0" />
                    ) : (
                      <div className="h-16 w-16 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center font-bold text-white shrink-0">
                        {tr.title.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-sky-400">
                        {isAlbum ? "Album / EP" : tr.tag || "Single"}
                      </span>
                      <h3 className="text-base font-bold text-white truncate">{tr.title}</h3>
                      <button onClick={() => openMember(tr.user_id, name)} className="flex items-center gap-1.5 mt-0.5">
                        <Avatar url={p?.avatar_url} name={name} size="sm" />
                        <UsernameTag username={name} isAdmin={p?.is_admin} nameColor={p?.name_color} className="text-xs font-bold" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => toggleSave(tr.id)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                        isSaved ? "text-sky-400 bg-sky-400/10" : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {isSaved ? "Saved" : "Save"}
                    </button>
                    {(user?.id === tr.user_id || profile?.is_admin) && (
                      <button onClick={() => deleteTrack(tr.id)} className="text-xs text-zinc-500 hover:text-rose-400 px-1">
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
          })}
        </div>
      )}
    </div>
  );
}