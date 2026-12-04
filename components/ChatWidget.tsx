"use client";

import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UserProfile } from "./AuthContext";

interface Message {
  id: string;
  channel: string;
  user_id: string;
  username: string;
  content: string;
  created_at: string;
}

const CHANNELS = [
  { id: "general", label: "general", desc: "Carti, underground drops & live talk" },
  { id: "leaks-talk", label: "leaks-talk", desc: "Snippets, eras & tracklists" },
  { id: "self-promo", label: "self-promo", desc: "Beats, mixes & feedback" },
  { id: "help", label: "help-desk", desc: "Spotify Local Files help" },
];

export function ChatWidget({ compact = false }: { compact?: boolean }) {
  const { user, profile, openAuth, openMember } = useAuth();
  const [channel, setChannel] = useState("general");
  const [messages, setMessages] = useState<Message[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatErr, setChatErr] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadProfilesFor = async (userIds: string[]) => {
    const missing = Array.from(new Set(userIds)).filter((id) => !profilesMap[id]);
    if (missing.length === 0) return;
    const { data } = await supabase.from("profiles").select("*").in("id", missing);
    if (data) {
      setProfilesMap((prev) => {
        const next = { ...prev };
        (data as UserProfile[]).forEach((p) => { next[p.id] = p; });
        return next;
      });
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setChatErr("");

    supabase
      .from("messages")
      .select("*")
      .eq("channel", channel)
      .order("created_at", { ascending: true })
      .limit(80)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setChatErr(error.message);
        const list = (data as Message[]) || [];
        setMessages(list);
        setLoading(false);
        loadProfilesFor(list.map((m) => m.user_id));
      });

    const sub = supabase
      .channel(`room-${channel}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `channel=eq.${channel}` },
        (payload) => {
          const nextMsg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === nextMsg.id) ? prev : [...prev, nextMsg]));
          loadProfilesFor([nextMsg.user_id]);
        }
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        const deletedId = (payload.old as { id?: string })?.id;
        if (deletedId) setMessages((prev) => prev.filter((m) => m.id !== deletedId));
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(sub);
    };
  }, [channel]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setChatErr("");
    if (!user) {
      openAuth();
      return;
    }
    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({
        channel,
        user_id: user.id,
        username: profile?.username || "listener",
        content: text,
      })
      .select()
      .single();

    if (error) {
      setChatErr(error.message);
    } else if (data) {
      setInput("");
      const sent = data as Message;
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      if (profile) {
        setProfilesMap((prev) => ({ ...prev, [user.id]: profile }));
      }
    }
    setSending(false);
  };

  const activeChannel = CHANNELS.find((c) => c.id === channel)!;

  return (
    <div
      className={`flex flex-col rounded-lg sleeve-card overflow-hidden ${
        compact ? "h-full" : "h-[calc(100vh-11rem)] min-h-[520px]"
      }`}
    >
      <div className="border-b border-white/10 p-3 space-y-1.5 bg-black/40">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              onClick={() => setChannel(c.id)}
              className={`shrink-0 rounded px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition ${
                c.id === channel
                  ? "bg-white text-black"
                  : "border border-white/10 text-zinc-400 hover:text-white"
              }`}
            >
              #{c.label}
            </button>
          ))}
        </div>
        {!compact && <p className="font-mono text-[11px] text-zinc-500 px-1">{activeChannel.desc}</p>}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        {loading ? (
          <p className="font-mono text-xs text-zinc-500 text-center py-8">LOADING #{channel}...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 space-y-1">
            <p className="font-display text-lg font-bold uppercase text-white">#{channel} is empty</p>
            <p className="text-xs text-zinc-500">Drop the first message below.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const p = profilesMap[msg.user_id];
            const displayName = p?.username || msg.username;
            const isOwn = user?.id === msg.user_id;
            const time = new Date(msg.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={msg.id}
                className="group flex items-start justify-between gap-2.5 rounded px-2 py-1.5 hover:bg-white/[0.04] transition"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <button type="button" onClick={() => openMember(msg.user_id)} className="mt-0.5">
                    <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <button
                        type="button"
                        onClick={() => openMember(msg.user_id)}
                        className={`text-xs font-bold hover:underline ${
                          isOwn ? "text-lime-300" : "text-cyan-400"
                        }`}
                      >
                        @{displayName}
                      </button>
                      <span className="font-mono text-[10px] text-zinc-600">{time}</span>
                    </div>
                    <p className="text-sm text-zinc-200 break-words leading-snug">{msg.content}</p>
                  </div>
                </div>
                {isOwn && (
                  <button
                    onClick={() => supabase.from("messages").delete().eq("id", msg.id)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-zinc-500 hover:text-rose-400 px-1"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={sendMessage} className="border-t border-white/10 p-3 bg-black/50 space-y-2">
        {chatErr && <p className="text-xs text-rose-400">{chatErr}</p>}
        {user ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message #${channel}...`}
              className="flex-1 rounded-md border border-white/15 bg-black/70 px-3.5 py-2 text-sm text-white placeholder-zinc-600 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-md bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-black hover:bg-cyan-300 transition disabled:opacity-40"
            >
              {sending ? "..." : "SEND"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAuth}
            className="w-full rounded-md border border-white/20 bg-white/5 py-2.5 font-mono text-xs uppercase tracking-wider text-white hover:border-cyan-400 transition"
          >
            SIGN IN TO CHAT IN #{channel}
          </button>
        )}
      </form>
    </div>
  );
}