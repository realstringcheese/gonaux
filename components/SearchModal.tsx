"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { Avatar, UsernameTag, UserProfile } from "./AuthContext";

interface PostHit {
  id: string;
  title: string;
  type: string;
  username: string;
}

interface FolderHit {
  id: string;
  title: string;
  artist: string;
}

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<PostHit[]>([]);
  const [folders, setFolders] = useState<FolderHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setUsers([]);
      setPosts([]);
      setFolders([]);
      return;
    }

    const safeQ = query.replace(/[,()%]/g, "").trim();
    if (safeQ.length < 2) {
      setUsers([]);
      setPosts([]);
      setFolders([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      const [{ data: u }, { data: p }, { data: f }] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .or(`username.ilike.%${safeQ}%,fav_artist.ilike.%${safeQ}%`)
          .limit(6),
        supabase
          .from("feed_posts")
          .select("id, title, type, username")
          .eq("is_public", true)
          .or(`title.ilike.%${safeQ}%,tag.ilike.%${safeQ}%`)
          .limit(6),
        supabase
          .from("fan_folders")
          .select("id, title, artist")
          .or(`title.ilike.%${safeQ}%,artist.ilike.%${safeQ}%`)
          .limit(4),
      ]);

      setUsers((u as UserProfile[]) || []);
      setPosts((p as PostHit[]) || []);
      setFolders((f as FolderHit[]) || []);
      setSearching(false);
    }, 220);

    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm p-4 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#141418] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @users, songs, polls, or folders..."
            className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <button onClick={onClose} className="font-mono text-[10px] text-zinc-400 hover:text-white">
            ESC
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {query.trim().length < 2 ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              Type at least 2 characters to search gonaux.
            </p>
          ) : searching ? (
            <p className="py-6 text-center font-mono text-xs text-zinc-500">Searching...</p>
          ) : users.length === 0 && posts.length === 0 && folders.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No matches found.</p>
          ) : (
            <>
              {users.length > 0 && (
                <div className="space-y-1">
                  <p className="px-2 font-mono text-[10px] uppercase text-zinc-500">Members</p>
                  {users.map((u) => (
                    <Link
                      key={u.id}
                      href={`/u/${encodeURIComponent(u.username)}`}
                      onClick={onClose}
                      className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-white/5 transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar url={u.avatar_url} name={u.username} size="sm" />
                        <UsernameTag username={u.username} isAdmin={u.is_admin} nameColor={u.name_color} />
                      </div>
                      {u.fav_artist && <span className="text-[11px] text-zinc-500">{u.fav_artist}</span>}
                    </Link>
                  ))}
                </div>
              )}

              {posts.length > 0 && (
                <div className="space-y-1">
                  <p className="px-2 font-mono text-[10px] uppercase text-zinc-500">Posts, Polls &amp; Music</p>
                  {posts.map((p) => (
                    <Link
                      key={p.id}
                      href={`/feed?post=${p.id}`}
                      onClick={onClose}
                      className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-white/5 transition"
                    >
                      <span className="truncate text-xs font-medium text-white">{p.title}</span>
                      <span className="font-mono text-[10px] text-zinc-400 uppercase shrink-0 ml-2">
                        {p.type}
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {folders.length > 0 && (
                <div className="space-y-1">
                  <p className="px-2 font-mono text-[10px] uppercase text-zinc-500">Folders</p>
                  {folders.map((f) => (
                    <Link
                      key={f.id}
                      href="/vault"
                      onClick={onClose}
                      className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-white/5 transition"
                    >
                      <span className="truncate text-xs font-medium text-white">{f.title}</span>
                      <span className="text-[11px] text-zinc-400 shrink-0 ml-2">{f.artist}</span>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}