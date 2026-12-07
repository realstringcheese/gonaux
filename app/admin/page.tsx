"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UserProfile } from "../../components/AuthContext";

interface ModPost {
  id: string;
  username: string;
  title: string;
  type: string;
  created_at: string;
}

interface ModPoll {
  id: string;
  title: string;
  artist: string;
}

interface ModFolder {
  id: string;
  title: string;
  username: string;
}

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<ModPost[]>([]);
  const [polls, setPolls] = useState<ModPoll[]>([]);
  const [folders, setFolders] = useState<ModFolder[]>([]);
  const [tab, setTab] = useState<"members" | "posts" | "polls" | "folders">("members");

  const loadModData = async () => {
    const [{ data: m }, { data: p }, { data: pl }, { data: fl }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(60),
      supabase.from("feed_posts").select("id, username, title, type, created_at").order("created_at", { ascending: false }).limit(40),
      supabase.from("polls").select("id, title, artist").order("created_at", { ascending: false }),
      supabase.from("fan_folders").select("id, title, username").order("created_at", { ascending: false }),
    ]);
    if (m) setMembers(m as UserProfile[]);
    if (p) setPosts(p as ModPost[]);
    if (pl) setPolls(pl as ModPoll[]);
    if (fl) setFolders(fl as ModFolder[]);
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
          { id: "members", label: `Members (${members.length})` },
          { id: "posts", label: `Feed Posts (${posts.length})` },
          { id: "polls", label: `Polls (${polls.length})` },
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

      {tab === "members" && (
        <div className="space-y-2.5">
          {members.map((m) => (
            <div key={m.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar url={m.avatar_url} name={m.username} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white truncate">@{m.username}</span>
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
                <p className="text-[11px] text-zinc-400">@{p.username} • {p.type}</p>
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

      {tab === "polls" && (
        <div className="space-y-2.5">
          {polls.map((pl) => (
            <div key={pl.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-white">{pl.title}</p>
                <p className="text-[11px] text-zinc-400">{pl.artist}</p>
              </div>
              <button
                onClick={async () => {
                  await supabase.from("polls").delete().eq("id", pl.id);
                  setPolls((prev) => prev.filter((x) => x.id !== pl.id));
                }}
                className="rounded-lg border border-rose-500/30 px-3 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
              >
                Delete Poll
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
                <p className="text-[11px] text-zinc-400">@{f.username}</p>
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