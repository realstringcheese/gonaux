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

interface PromoTrack {
  id: string;
  user_id: string;
  username: string;
  title: string;
  tag: string | null;
  audio_url: string | null;
  embed_url: string | null;
  created_at: string;
}

export default function MusicPage() {
  const { user, profile, openAuth, openMember } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const [polls, setPolls] = useState<Poll[]>([]);
  const [votes, setVotes] = useState<PollVote[]>([]);
  const [tracks, setTracks] = useState<PromoTrack[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});

  // Poll Creator
  const [showPollForm, setShowPollForm] = useState(false);
  const [albumTitle, setAlbumTitle] = useState("");
  const [artistName, setArtistName] = useState("");
  const [pollEmbed, setPollEmbed] = useState("");
  const [creatingPoll, setCreatingPoll] = useState(false);

  // Track Uploader
  const [showUpload, setShowUpload] = useState(false);
  const [trackTitle, setTrackTitle] = useState("");
  const [trackTag, setTrackTag] = useState("");
  const [trackFile, setTrackFile] = useState<File | null>(null);
  const [trackLink, setTrackLink] = useState("");
  const [ownsRights, setOwnsRights] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadAll = async () => {
    const [{ data: pData }, { data: vData }, { data: tData }] = await Promise.all([
      supabase.from("polls").select("*").order("created_at", { ascending: false }),
      supabase.from("poll_votes").select("poll_id, user_id, score"),
      supabase
        .from("feed_posts")
        .select("*")
        .eq("type", "music")
        .order("created_at", { ascending: false }),
    ]);

    setPolls((pData as Poll[]) || []);
    setVotes((vData as PollVote[]) || []);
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
    if (!user) return openAuth();
    if (!albumTitle.trim() || !artistName.trim()) return;

    setCreatingPoll(true);
    await supabase.from("polls").insert({
      title: albumTitle.trim(),
      artist: artistName.trim(),
      embed_url: pollEmbed.trim() || null,
    });
    setAlbumTitle("");
    setArtistName("");
    setPollEmbed("");
    setShowPollForm(false);
    setCreatingPoll(false);
    loadAll();
  };

  const castVote = async (pollId: string, score: number) => {
    if (!user) return openAuth();
    setVotes((prev) => {
      const filtered = prev.filter((v) => !(v.poll_id === pollId && v.user_id === user.id));
      return [...filtered, { poll_id: pollId, user_id: user.id, score }];
    });
    await supabase
      .from("poll_votes")
      .upsert({ poll_id: pollId, user_id: user.id, score }, { onConflict: "poll_id,user_id" });
  };

  const uploadTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return openAuth();
    setUploadErr("");

    if (!ownsRights) {
      setUploadErr("Please confirm this is your original music/beat.");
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
        tag: trackTag.trim() || "Original",
        audio_url: audioUrl,
        embed_url: trackLink.trim() || null,
      });
      if (insertErr) throw insertErr;

      setTrackTitle("");
      setTrackTag("");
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

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 space-y-10">
      {/* Polls Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f2ede4]/10 pb-4">
          <div>
            <h1 className="font-editorial text-4xl text-[#f2ede4]">Album Polls</h1>
            <p className="text-xs text-[#9e978e] mt-1">
              Listen right here and rate projects 1–10. Also live on the Main Feed.
            </p>
          </div>
          <button
            onClick={() => (user ? setShowPollForm((v) => !v) : openAuth())}
            className="rounded-full bg-[#f2ede4] px-4 py-2 text-xs font-semibold text-[#0b0a0d] hover:bg-white transition"
          >
            {showPollForm ? "Close" : "+ Start Album Poll"}
          </button>
        </div>

        {showPollForm && (
          <form onSubmit={createPoll} className="sleeve-card p-5 space-y-3 max-w-xl">
            <input
              type="text"
              required
              placeholder="Album or song title (e.g. New Slayr Album)"
              value={albumTitle}
              onChange={(e) => setAlbumTitle(e.target.value)}
              className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Artist name"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
            />
            <input
              type="url"
              placeholder="Spotify / SoundCloud / YouTube link (optional, adds built-in player)"
              value={pollEmbed}
              onChange={(e) => setPollEmbed(e.target.value)}
              className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-xs text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingPoll}
              className="rounded-full bg-[#f2ede4] px-5 py-2 text-xs font-semibold text-[#0b0a0d]"
            >
              {creatingPoll ? "Publishing..." : "Publish Poll"}
            </button>
          </form>
        )}

        {polls.length === 0 ? (
          <div className="sleeve-card p-8 text-center text-xs text-[#9e978e]">
            No album polls live yet. Click &ldquo;+ Start Album Poll&rdquo; to launch the first one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {polls.map((poll) => {
              const pVotes = votes.filter((v) => v.poll_id === poll.id);
              const avg =
                pVotes.length > 0
                  ? (pVotes.reduce((s, v) => s + v.score, 0) / pVotes.length).toFixed(1)
                  : "—";
              const myVote = user ? pVotes.find((v) => v.user_id === user.id)?.score : undefined;

              return (
                <div key={poll.id} className="sleeve-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-editorial text-3xl text-[#f2ede4]">{poll.title}</h2>
                      <p className="text-xs text-[#9e978e]">{poll.artist}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-editorial text-3xl text-pink-300">{avg}</span>
                      <p className="text-[11px] text-[#9e978e]">{pVotes.length} vote(s)</p>
                    </div>
                  </div>
                  <MediaEmbed url={poll.embed_url} />
                  <div className="grid grid-cols-5 gap-1.5">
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
            })}
          </div>
        )}
      </section>

      {/* Self-Promo Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#f2ede4]/10 pb-4">
          <div>
            <h2 className="font-editorial text-4xl text-[#f2ede4]">#self-promo Stream</h2>
            <p className="text-xs text-[#9e978e] mt-1">
              Upload your original beats/songs directly or drop a SoundCloud/Spotify link.
            </p>
          </div>
          <button
            onClick={() => (user ? setShowUpload((v) => !v) : openAuth())}
            className="rounded-full border border-[#f2ede4]/25 px-4 py-2 text-xs font-medium text-[#f2ede4] hover:border-sky-300/60 transition"
          >
            {showUpload ? "Close" : "+ Drop Your Music"}
          </button>
        </div>

        {showUpload && (
          <form onSubmit={uploadTrack} className="sleeve-card p-5 space-y-3.5 max-w-xl">
            <input
              type="text"
              required
              placeholder="Track title"
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Genre / BPM tag (e.g. Rage • 148 BPM)"
              value={trackTag}
              onChange={(e) => setTrackTag(e.target.value)}
              className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
            />
            <div className="space-y-1">
              <label className="block text-xs text-[#9e978e]">Upload MP3 / WAV (max 15MB)</label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setTrackFile(e.target.files?.[0] || null)}
                className="text-xs text-[#9e978e]"
              />
            </div>
            <input
              type="url"
              placeholder="Or paste SoundCloud / Spotify / YouTube link"
              value={trackLink}
              onChange={(e) => setTrackLink(e.target.value)}
              className="w-full border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-xs text-[#f2ede4] placeholder-zinc-600 focus:outline-none"
            />
            <label className="flex items-center gap-2 text-xs text-[#9e978e]">
              <input
                type="checkbox"
                checked={ownsRights}
                onChange={(e) => setOwnsRights(e.target.checked)}
              />
              I own the rights to this original track / beat.
            </label>
            {uploadErr && <p className="text-xs text-rose-300">{uploadErr}</p>}
            <button
              type="submit"
              disabled={uploading}
              className="rounded-full bg-[#f2ede4] px-5 py-2 text-xs font-semibold text-[#0b0a0d]"
            >
              {uploading ? "Uploading..." : "Publish Track"}
            </button>
          </form>
        )}

        {tracks.length === 0 ? (
          <div className="sleeve-card p-8 text-center text-xs text-[#9e978e]">
            No fan tracks uploaded yet. Be the first to drop a beat or song.
          </div>
        ) : (
          <div className="space-y-3">
            {tracks.map((tr) => {
              const p = profilesMap[tr.user_id];
              const name = p?.username || tr.username;
              const active = currentTrack?.id === tr.id;
              return (
                <div key={tr.id} className="sleeve-card p-4 space-y-3">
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
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold shrink-0 transition ${
                            active
                              ? "bg-sky-300 text-[#0b0a0d]"
                              : "bg-[#f2ede4] text-[#0b0a0d] hover:bg-white"
                          }`}
                        >
                          {active && isPlaying ? "Pause" : "Play"}
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#f2ede4]">{tr.title}</p>
                        <button
                          onClick={() => openMember(tr.user_id)}
                          className="flex items-center gap-1.5 text-xs text-sky-300 hover:underline mt-0.5"
                        >
                          <Avatar url={p?.avatar_url} name={name} size="sm" />
                          <span>@{name}</span>
                        </button>
                      </div>
                    </div>
                    {tr.tag && (
                      <span className="text-[11px] text-[#9e978e] border border-[#f2ede4]/15 rounded-full px-2.5 py-0.5 shrink-0">
                        {tr.tag}
                      </span>
                    )}
                  </div>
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