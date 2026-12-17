"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "../../components/AuthContext";
import { useToast } from "../../components/ToastContext";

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

interface ReportRow {
  id: string;
  reporter_username: string;
  target_type: string;
  target_id: string;
  target_summary: string | null;
  reason: string;
  is_priority?: boolean;
  created_at: string;
}

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<ModPost[]>([]);
  const [folders, setFolders] = useState<ModFolder[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [tab, setTab] = useState<"reports" | "ticker" | "members" | "posts" | "folders">("reports");

  const [tickerText, setTickerText] = useState("");
  const [tickerLink, setTickerLink] = useState("/feed");
  const [addingTicker, setAddingTicker] = useState(false);

  const loadModData = async () => {
    const [{ data: m }, { data: p }, { data: fl }, { data: ann }, { data: rep }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(60),
      supabase
        .from("feed_posts")
        .select("id, username, title, type, is_public, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("fan_folders").select("id, title, artist, username").order("created_at", { ascending: false }),
      supabase.from("announcements").select("*").order("created_at", { ascending: false }),
      supabase
        .from("reports")
        .select("*")
        .order("is_priority", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);
    if (m) setMembers(m as UserProfile[]);
    if (p) setPosts(p as ModPost[]);
    if (fl) setFolders(fl as ModFolder[]);
    if (ann) setAnnouncements(ann as Announcement[]);
    if (rep) setReports(rep as ReportRow[]);
  };

  useEffect(() => {
    if (profile?.is_admin) loadModData();
  }, [profile]);

  if (loading) {
    return <div className="py-12 text-center text-xs text-zinc-500">Checking access...</div>;
  }

  if (!user || !profile?.is_admin) {
    return (
      <div className="surface-card p-8 text-center space-y-2">
        <h1 className="text-xl font-bold text-white">Restricted Area</h1>
        <p className="text-xs text-zinc-400">Only admins can access moderation controls.</p>
      </div>
    );
  }

  const resolveReport = async (r: ReportRow, deleteTarget: boolean) => {
    if (deleteTarget) {
      if (r.target_type === "message") await supabase.from("messages").delete().eq("id", r.target_id);
      if (r.target_type === "post") await supabase.from("feed_posts").delete().eq("id", r.target_id);
      if (r.target_type === "folder") await supabase.from("fan_folders").delete().eq("id", r.target_id);
    }
    await supabase.from("reports").delete().eq("id", r.id);
    setReports((prev) => prev.filter((x) => x.id !== r.id));
    showToast(deleteTarget ? "Content deleted & report resolved" : "Report dismissed");
  };

  const clearTimeoutFor = async (m: UserProfile) => {
    await supabase.from("profiles").update({ timeout_until: null, timeout_strikes: 0 }).eq("id", m.id);
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, timeout_until: null } : x)));
    showToast(`Cleared timeout for @${m.username}`);
  };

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
    showToast("Ticker alert added");
  };

  const deleteAnnouncement = async (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    await supabase.from("announcements").delete().eq("id", id);
  };

  const toggleBan = async (m: UserProfile) => {
    if (m.id === user.id || m.is_owner) return;
    await supabase.from("profiles").update({ is_banned: !m.is_banned }).eq("id", m.id);
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_banned: !m.is_banned } : x)));
    showToast(m.is_banned ? "User unbanned" : "User banned");
  };

  const toggleMod = async (m: UserProfile) => {
    if (m.id === user.id || m.is_owner) return;
    const next = !m.is_mod;
    await supabase.from("profiles").update({ is_mod: next }).eq("id", m.id);
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_mod: next } : x)));
    showToast(next ? `@${m.username} promoted to Mod` : `Removed Mod from @${m.username}`);
  };

  const toggleAdmin = async (m: UserProfile) => {
    if (!profile.is_owner || m.id === user.id || m.is_owner) return;
    const next = !m.is_admin;
    await supabase.from("profiles").update({ is_admin: next }).eq("id", m.id);
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_admin: next } : x)));
    showToast(next ? `@${m.username} promoted to Admin` : `Removed Admin from @${m.username}`);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-rose-400">
            Moderation &amp; Controls
          </span>
          <h1 className="text-2xl font-bold text-white mt-0.5">Admin Panel</h1>
        </div>
        <button
          onClick={loadModData}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
        >
          Refresh
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto">
        {[
          { id: "reports", label: `Reports (${reports.length})` },
          { id: "ticker", label: `Home Ticker (${announcements.length})` },
          { id: "members", label: `Members (${members.length})` },
          { id: "posts", label: `All Posts (${posts.length})` },
          { id: "folders", label: `Fan Folders (${folders.length})` },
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

      {tab === "reports" && (
        <div className="space-y-2.5">
          {reports.length === 0 ? (
            <div className="surface-card p-8 text-center text-xs text-zinc-400">
              No pending reports. Everything looks clean!
            </div>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className={`surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  r.is_priority ? "border-sky-400/35" : ""
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {r.is_priority && (
                      <span className="rounded bg-sky-400/20 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                        MOD FLAG
                      </span>
                    )}
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300 uppercase">
                      {r.target_type}
                    </span>
                    <span className="text-xs text-zinc-400">Reported by @{r.reporter_username}</span>
                  </div>
                  <p className="text-sm font-semibold text-white truncate">{r.target_summary || r.target_id}</p>
                  <p className="text-xs text-zinc-400">{r.reason}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => resolveReport(r, false)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() => resolveReport(r, true)}
                    className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    Delete Content
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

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
                <option value="/music">Link to: Drops &amp; Polls</option>
                <option value="/promo">Link to: Fan Music</option>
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
            {announcements.map((a) => (
              <div key={a.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{a.text}</p>
                  <p className="text-xs text-sky-400">{a.link || "/feed"}</p>
                </div>
                <button
                  onClick={() => deleteAnnouncement(a.id)}
                  className="rounded-lg border border-rose-500/30 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "members" && (
        <div className="space-y-2.5">
          {members.map((m) => {
            const isTimedOut = Boolean(m.timeout_until && new Date(m.timeout_until).getTime() > Date.now());
            return (
              <div key={m.id} className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar url={m.avatar_url} name={m.username} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <UsernameTag username={m.username} isAdmin={m.is_admin} nameColor={m.name_color} />
                      {m.is_admin && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                          ADMIN
                        </span>
                      )}
                      {m.is_mod && !m.is_admin && (
                        <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          MOD
                        </span>
                      )}
                      {isTimedOut && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          TIMED OUT
                        </span>
                      )}
                      {m.is_banned && (
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                          BANNED
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 truncate">{m.bio || "No bio"}</p>
                  </div>
                </div>

                {m.id !== user.id && !m.is_owner && (
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {isTimedOut && (
                      <button
                        onClick={() => clearTimeoutFor(m)}
                        className="rounded-lg border border-amber-400/35 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-400/15"
                      >
                        Un-timeout
                      </button>
                    )}
                    <button
                      onClick={() => toggleBan(m)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold border ${
                        m.is_banned
                          ? "border-lime-400/30 text-lime-300"
                          : "border-rose-500/30 text-rose-300 hover:bg-rose-500/15"
                      }`}
                    >
                      {m.is_banned ? "Unban" : "Ban"}
                    </button>
                    {!m.is_admin && (
                      <button
                        onClick={() => toggleMod(m)}
                        className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                          m.is_mod
                            ? "border-white/20 text-zinc-300"
                            : "border-sky-400/30 text-sky-300 hover:bg-sky-400/15"
                        }`}
                      >
                        {m.is_mod ? "Remove Mod" : "Make Mod"}
                      </button>
                    )}
                    {profile.is_owner && (
                      <button
                        onClick={() => toggleAdmin(m)}
                        className="rounded-lg border border-purple-400/30 px-3 py-1 text-xs font-semibold text-purple-300 hover:bg-purple-400/15"
                      >
                        {m.is_admin ? "Demote Admin" : "Make Admin"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "posts" && (
        <div className="space-y-2.5">
          {posts.map((p) => (
            <div key={p.id} className="surface-card p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{p.title}</p>
                <p className="text-xs text-zinc-400">
                  @{p.username} • {p.type} {p.is_public === false ? "• Private" : ""}
                </p>
              </div>
              <button
                onClick={async () => {
                  await supabase.from("feed_posts").delete().eq("id", p.id);
                  setPosts((prev) => prev.filter((x) => x.id !== p.id));
                }}
                className="rounded-lg border border-rose-500/30 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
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
                <p className="text-xs text-zinc-400">@{f.username} • {f.artist}</p>
              </div>
              <button
                onClick={async () => {
                  await supabase.from("fan_folders").delete().eq("id", f.id);
                  setFolders((prev) => prev.filter((x) => x.id !== f.id));
                }}
                className="rounded-lg border border-rose-500/30 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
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