"use client";

import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";

interface Message {
  id: string;
  channel: string;
  user_id: string;
  username: string;
  content: string;
  created_at: string;
}

const CHANNELS = [
  { id: "general", label: "general", desc: "Music, underground drops & everything else" },
  { id: "leaks-talk", label: "leaks-talk", desc: "Snippets, eras & local files talk" },
  { id: "self-promo", label: "self-promo", desc: "Beats, mixes & feedback" },
  { id: "help", label: "help-desk", desc: "Spotify Local Files troubleshooting" },
];

export function ChatWidget({ compact = false }: { compact?: boolean }) {
  const { user, username, openAuth } = useAuth();
  const [channel, setChannel] = useState("general");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    supabase
      .from("messages")
      .select("*")
      .eq("channel", channel)
      .order("created_at", { ascending: true })
      .limit(80)
      .then(({ data }) => {
        if (active) {
          setMessages((data as Message[]) || []);
          setLoading(false);
        }
      });

    const sub = supabase
      .channel(`room-${channel}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `channel=eq.${channel}` },
        (payload) => {
          const nextMsg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === nextMsg.id) ? prev : [...prev, nextMsg]));
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (payload) => {
          const deletedId = (payload.old as { id?: string })?.id;
          if (deletedId) setMessages((prev) => prev.filter((m) => m.id !== deletedId));
        }
      )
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
    if (!user) {
      openAuth();
      return;
    }
    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    setInput("");
    await supabase.from("messages").insert({
      channel,
      user_id: user.id,
      username: username || "listener",
      content: text,
    });
    setSending(false);
  };

  const deleteMessage = async (id: string) => {
    await supabase.from("messages").delete().eq("id", id);
  };

  const activeChannel = CHANNELS.find((c) => c.id === channel)!;

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl glass-card ${
        compact ? "h-full" : "h-[calc(100vh-11rem)] min-h-[520px]"
      }`}
    >
      {/* Channel Tabs */}
      <div className="border-b border-white/10 p-3 flex flex-col gap-2 bg-black/25">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CHANNELS.map((c) => {
            const active = c.id === channel;
            return (
              <button
                key={c.id}
                onClick={() => setChannel(c.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-white text-black shadow"
                    : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                # {c.label}
              </button>
            );
          })}
        </div>
        {!compact && <p className="text-xs text-zinc-400 px-1">{activeChannel.desc}</p>}
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <p className="text-xs text-zinc-500 text-center py-8">Connecting to #{channel}...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <p className="text-sm font-medium text-zinc-300">#{channel} is quiet right now</p>
            <p className="text-xs text-zinc-500">Be the first one to say something.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = user?.id === msg.user_id;
            const time = new Date(msg.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <div key={msg.id} className="group flex items-start justify-between gap-2 rounded-xl px-2.5 py-1.5 hover:bg-white/[0.03] transition">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-xs font-semibold ${isOwn ? "prism-text" : "text-cyan-300"}`}>
                      @{msg.username}
                    </span>
                    <span className="text-[10px] text-zinc-600">{time}</span>
                  </div>
                  <p className="text-sm text-zinc-200 break-words leading-relaxed mt-0.5">
                    {msg.content}
                  </p>
                </div>
                {isOwn && (
                  <button
                    onClick={() => deleteMessage(msg.id)}
                    title="Delete"
                    className="opacity-0 group-hover:opacity-100 text-xs text-zinc-500 hover:text-rose-400 transition px-1"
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

      {/* Input */}
      <form onSubmit={sendMessage} className="border-t border-white/10 p-3 bg-black/30">
        {user ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message #${channel}...`}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-cyan-400/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-black transition hover:opacity-90 disabled:opacity-40"
            >
              Send
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAuth}
            className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
          >
            Sign in with a @username to chat in #{channel}
          </button>
        )}
      </form>
    </div>
  );
}