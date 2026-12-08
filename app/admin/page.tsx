"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "../../components/AuthContext";

interface ModPost {
  id: string;
  username: string;
  title: string;
  type: string;
  is_public?: boolean;
  created_at: string;
}

interface ModFolder {
  id: string;
  title: string;
  artist: string;
  username: string;
}

interface Announcement {
  id: string;
  text: string;
  link: string | null;
  created_at: string;
}

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<ModPost[]>([]);
  const [folders, setFolders] = useState<ModFolder[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [tab, setTab] = useState<"ticker" | "members" | "posts" | "folders">("ticker");

  const [tickerText, setTickerText] = useState("");
  const [tickerLink, setTickerLink] = useState("/feed");
  const [addingTicker, setAddingTicker] = useState(false);

  const loadModData = async () => {
    const [{ data: m }, { data: p }, { data: fl }, { data: ann }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(60),
      supabase
        .from("feed_posts")
        .select("id, username, title, type, is_public, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("fan_folders").select("id, title, artist, username").order("created_at", { ascending: false }),
      supabase.from("announcements").select("*").order("created_at", { ascending: false }),
    ]);
    if (m) setMembers(m as UserProfile[]);
    if (p) setPosts(p as ModPost[]);
    if (fl) setFolders(fl as ModFolder[]);
    if (ann) setAnnouncements(ann as Announcement[]);
  };

  useEffect(() => {
    if (profile?.is_admin) loadModData();
  }, [profile]);

  if (loading) {
    return <div className="py-12 text-center font-mono text-xs text-zinc-500">Checking access...</div>;
  }

  if (!user || !profile?.is_admin) {
    return (
      <div className="surface-card p-8 text-center space-y-2">
        <h1 className="text-xl font-bold text-white">Restricted Area</h1>
        <p className="text-xs text-zinc-400">Only admins can access moderation controls.</p>
      </div>
    );
  }

  const addAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tickerText.trim() || addingTicker) return;
    setAddingTicker(true);
    const { data } = await supabase
      .from("announcements")
      .insert({ text: tickerText.trim(), link: tickerLink.trim() || "/feed" })
      .select()
      .single();
    if (data) setAnnouncements((prev) => [data as Announcement, ...prev]);
    setTickerText("");
    setAddingTicker(false);
  };

  const deleteAnnouncement = async (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    await supabase.from("announcements").delete().eq("id", id);
  };

  const toggleBan = async (m: UserProfile) => {
    if (m.id === user.id) return;
    await supabase.from("profiles").update({ is_banned: !m.is_banned }).eq("id", m.id);
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_banned: !m.is_banned } : x)));
  };

  const toggleAdmin = async (m: UserProfile) => {
    if (m.id === user.id) return;
    await supabase.from("profiles").update({ is_admin: !m.is_admin }).eq("id", m.id);
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_admin: !m.is_admin } : x)));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 flex items-end justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-rose-400">
            Moderation &amp; Controls
          </span>
          <h1 className="text-2xl font-bold text-white mt-0.5">Admin Panel</h1>
        </div>
        <button
          onClick={loadModData}
          className="rounded-lg border border-white/10 px-3 py-1.5 font-mono text-[11px] text-zinc-300 hover:text-white"
        >
          Refresh
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto">
        {[
          { id: "ticker", label: `Home Ticker (${announcements.length})` },
          { id: "members", label: `Members (${members.length})` },
          { id: "posts", label: `All Posts (${posts.length})` },
          { id: "folders", label: `Fan Folders (${folders.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              tab === t.id ? "bg-white text-black font-semibold" : "bg-[#141418] text-zinc-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "ticker" && (
        <div className="space-y-4">
          <form onSubmit={addAnnouncement} className="surface-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">Add Live Home Ticker Alert</h2>
            <input
              type="text"
              required
              maxLength={120}
              value={tickerText}
              onChange={(e) => setTickerText(e.target.value)}
              placeholder="e.g. New Slayr poll live — rate it 1-10"
              className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={tickerLink}
                onChange={(e) => setTickerLink(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-2 text-xs text-white"
              >
                <option value="/feed">Link to: Main Feed</option>
                <option value="/music">Link to: Polls &amp; Music</option>
                <option value="/vault">Link to: Music Folders</option>
                <option value="/chat">Link to: Community Chat</option>
              </select>
              <button
                type="submit"
                disabled={addingTicker}
                className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200 transition"
              >
                {addingTicker ? "Adding..." : "Add to Home Ticker"}
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {announcements.length === 0 ? (
              <div className="surface-card p-6 text-center text-xs text-zinc-400">
                No custom ticker alerts yet. Default alerts show until you add some here.
              </div>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{a.text}</p>
                    <p className="font-mono text-[10px] text-sky-400">{a.link || "/feed"}</p>
                  </div>
                  <button
                    onClick={() => deleteAnnouncement(a.id)}
                    className="rounded-lg border border-rose-500/30 px-3 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "members" && (
        <div className="space-y-2.5">
          {members.map((m) => (
            <div key={m.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar url={m.avatar_url} name={m.username} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <UsernameTag username={m.username} isAdmin={m.is_admin} nameColor={m.name_color} />
                    {m.is_admin && (
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[9px] text-rose-300">
                        ADMIN
                      </span>
                    )}
                    {m.is_banned && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] text-rose-400">
                        BANNED
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 truncate">{m.bio || "No bio"}</p>
                </div>
              </div>

              {m.id !== user.id && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => toggleBan(m)}
                    className={`rounded-lg px-3 py-1 text-[11px] font-semibold border ${
                      m.is_banned
                        ? "border-lime-400/30 text-lime-300"
                        : "border-rose-500/30 text-rose-300 hover:bg-rose-500/15"
                    }`}
                  >
                    {m.is_banned ? "Unban" : "Ban"}
                  </button>
                  <button
                    onClick={() => toggleAdmin(m)}
                    className="rounded-lg border border-sky-400/30 px-3 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-400/15"
                  >
                    {m.is_admin ? "Demote" : "Make Admin"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "posts" && (
        <div className="space-y-2.5">
          {posts.map((p) => (
            <div key={p.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{p.title}</p>
                <p className="text-[11px] text-zinc-400">
                  @{p.username} • {p.type} {p.is_public === false ? "• PRIVATE" : ""}
                </p>
              </div>
              <button
                onClick={async () => {
                  await supabase.from("feed_posts").delete().eq("id", p.id);
                  setPosts((prev) => prev.filter((x) => x.id !== p.id));
                }}
                className="rounded-lg border border-rose-500/30 px-3 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "folders" && (
        <div className="space-y-2.5">
          {folders.map((f) => (
            <div key={f.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-white">{f.title}</p>
                <p className="text-[11px] text-zinc-400">@{f.username} • {f.artist}</p>
              </div>
              <button
                onClick={async () => {
                  await supabase.from("fan_folders").delete().eq("id", f.id);
                  setFolders((prev) => prev.filter((x) => x.id !== f.id));
                }}
                className="rounded-lg border border-rose-500/30 px-3 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}