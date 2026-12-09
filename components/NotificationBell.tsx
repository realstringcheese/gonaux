"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";

interface Notif {
  id: string;
  type: string;
  title: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationBell() {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);

  useEffect(() => {
    if (!user) {
      setNotifs([]);
      return;
    }

    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (data) setNotifs(data as Notif[]);
      });

    const sub = supabase
      .channel(`notifs-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setNotifs((prev) => [payload.new as Notif, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
    };
  }, [user]);

  const needsPfp = Boolean(user && profile && !profile.avatar_url);
  const unreadCount = notifs.filter((n) => !n.is_read).length + (needsPfp ? 1 : 0);

  const markOneRead = async (n: Notif) => {
    setOpen(false);
    if (!n.is_read) {
      setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      await supabase.from("notifications").update({ is_read: true }).eq("id", n.id);
    }
  };

  const markAllRead = async () => {
    if (!user) return;
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
  };

  const clearAll = async () => {
    if (!user) return;
    setNotifs([]);
    await supabase.from("notifications").delete().eq("user_id", user.id);
  };

  if (!user) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#16161b] text-zinc-300 hover:text-white hover:border-white/25 transition"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/12 bg-[#141418] shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
            <span className="text-xs font-bold text-white">Notifications</span>
            <div className="flex items-center gap-3">
              {notifs.some((n) => !n.is_read) && (
                <button onClick={markAllRead} className="text-xs font-semibold text-sky-400 hover:underline">
                  Mark read
                </button>
              )}
              {notifs.length > 0 && (
                <button onClick={clearAll} className="text-xs font-medium text-zinc-400 hover:text-white">
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
            {needsPfp && (
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="flex items-start gap-2.5 px-4 py-3 bg-rose-500/[0.07] hover:bg-rose-500/15 transition"
              >
                <span className="mt-1.5 h-2 w-2 rounded-full bg-rose-400 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white">Pick your PFP</p>
                  <p className="text-xs text-zinc-400">Add a profile picture &amp; bio in Settings.</p>
                </div>
              </Link>
            )}

            {notifs.length === 0 && !needsPfp ? (
              <p className="px-4 py-8 text-center text-xs text-zinc-500">
                No notifications yet.
              </p>
            ) : (
              notifs.map((n) => (
                <Link
                  key={n.id}
                  href={n.link || "/feed"}
                  onClick={() => markOneRead(n)}
                  className={`flex items-start gap-2.5 px-4 py-3 hover:bg-white/[0.04] transition ${
                    n.is_read ? "opacity-60" : ""
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                      n.is_read ? "bg-zinc-600" : "bg-sky-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-200 leading-snug">{n.title}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      {new Date(n.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}