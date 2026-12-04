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
  { id: "general", label: "general", desc: "Chill talk, Carti & underground music" },
  { id: "leaks-talk", label: "leaks-talk", desc: "Snippets, eras & tracklist debates" },
  { id: "self-promo", label: "self-promo", desc: "Share your beats & mixes" },
  { id: "help", label: "help-desk", desc: "Spotify Local Files troubleshooting" },
];

export function ChatWidget({ compact = false }: { compact?: boolean }) {
  const { user, profile, openAuth, openMember } = useAuth();
  const [channel, setChannel] = useState("general");
  const [messages, setMessages] = useState<Message[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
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

    supabase
      .from("messages")
      .select("*")
      .eq("channel", channel)
      .order("created_at", { ascending: true })
      .limit(80)
      .then(({ data }) => {
        if (!active) return;
        const list = (data as Message[]) || [];
        setMessages(list);
        setLoading(false);
        loadProfilesFor(list.map((m) => m.user_id));
      });

    const sub = supabase
      .channel(`lounge-${channel}`)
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
      username: profile?.username || "listener",
      content: text,
    });
    setSending(false);
  };

  const activeChannel = CHANNELS.find((c) => c.id === channel)!;

  return (
    <div
      className={`flex flex-col sleeve-card overflow-hidden ${
        compact ? "h-full" : "h-[calc(100vh-11rem)] min-h-[520px]"
      }`}
    >
      <div className="border-b border-[#f2ede4]/10 p-3 space-y-1.5 bg-black/20">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              onClick={() => setChannel(c.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                c.id === channel
                  ? "bg-[#f2ede4] text-[#0b0a0d]"
                  : "border border-[#f2ede4]/15 text-[#9e978e] hover:text-[#f2ede4]"
              }`}
            >
              #{c.label}
            </button>
          ))}
        </div>
        {!compact && <p className="text-xs text-[#9e978e] px-1">{activeChannel.desc}</p>}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {loading ? (
          <p className="text-xs text-[#9e978e] text-center py-8">Tuning into #{channel}...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 space-y-1">
            <p className="font-editorial text-xl text-[#f2ede4]">Quiet in #{channel}</p>
            <p className="text-xs text-[#9e978e]">Start the conversation below.</p>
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
                className="group flex items-start justify-between gap-2.5 hover:bg-[#f2ede4]/[0.03] px-2 py-1.5 transition"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => openMember(msg.user_id)}
                    className="mt-0.5 hover:opacity-80 transition"
                  >
                    <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <button
                        type="button"
                        onClick={() => openMember(msg.user_id)}
                        className={`text-xs font-semibold hover:underline ${
                          isOwn ? "text-amber-200" : "text-sky-300"
                        }`}
                      >
                        @{displayName}
                      </button>
                      <span className="text-[10px] text-[#9e978e]/70">{time}</span>
                    </div>
                    <p className="text-sm text-[#f2ede4]/90 break-words leading-relaxed">
                      {msg.content}
                    </p>
                  </div>
                </div>
                {isOwn && (
                  <button
                    onClick={() => supabase.from("messages").delete().eq("id", msg.id)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-[#9e978e] hover:text-rose-300 px-1"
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

      <form onSubmit={sendMessage} className="border-t border-[#f2ede4]/10 p-3 bg-black/25">
        {user ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Say something in #${channel}...`}
              className="flex-1 border border-[#f2ede4]/15 bg-black/40 px-3.5 py-2 text-sm text-[#f2ede4] placeholder-zinc-600 focus:border-sky-300/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-full bg-[#f2ede4] px-4 py-2 text-xs font-semibold text-[#0b0a0d] hover:bg-white transition disabled:opacity-40"
            >
              Send
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAuth}
            className="w-full rounded-full border border-[#f2ede4]/20 py-2 text-xs font-medium text-[#f2ede4] hover:bg-[#f2ede4]/10 transition"
          >
            Claim a @name to chat in #{channel}
          </button>
        )}
      </form>
    </div>
  );
}