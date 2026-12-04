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

export function ChatWidget() {
  const { user, profile, openAuth, openMember } = useAuth();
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

    supabase
      .from("messages")
      .select("*")
      .eq("channel", "general")
      .order("created_at", { ascending: true })
      .limit(100)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setChatErr(error.message);
        const list = (data as Message[]) || [];
        setMessages(list);
        setLoading(false);
        loadProfilesFor(list.map((m) => m.user_id));
      });

    const sub = supabase
      .channel("main-community-chat")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: "channel=eq.general" },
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
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setChatErr("");
    if (!user) return openAuth();

    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({
        channel: "general",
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
      if (profile) setProfilesMap((prev) => ({ ...prev, [user.id]: profile }));
    }
    setSending(false);
  };

  return (
    <div className="surface-card flex flex-col h-[calc(100vh-11rem)] min-h-[500px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="border-b border-white/[0.07] px-4 py-3 flex items-center justify-between bg-[#16161c]">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-sm font-bold text-white">Live Community Chat</span>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">Real-time room</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {loading ? (
          <p className="font-mono text-xs text-zinc-500 text-center py-8">Connecting to chat...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-12 space-y-1">
            <p className="text-sm font-semibold text-white">Chat is open</p>
            <p className="text-xs text-zinc-500">Say hi or drop what you&apos;re listening to.</p>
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
                className="group flex items-start justify-between gap-2.5 rounded-xl px-2.5 py-1.5 hover:bg-white/[0.04] transition"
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
                        className={`text-xs font-semibold hover:underline ${
                          isOwn ? "text-sky-300" : "text-indigo-300"
                        }`}
                      >
                        @{displayName}
                      </button>
                      <span className="font-mono text-[10px] text-zinc-500">{time}</span>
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

      <form onSubmit={sendMessage} className="border-t border-white/[0.07] p-3 bg-[#16161c] space-y-2">
        {chatErr && <p className="text-xs text-rose-400">{chatErr}</p>}
        {user ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Message the community..."
              className="flex-1 rounded-xl border border-white/10 bg-[#21212a] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-400 transition disabled:opacity-40"
            >
              {sending ? "..." : "Send"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAuth}
            className="w-full rounded-xl bg-indigo-500 py-2.5 text-xs font-semibold text-white hover:bg-indigo-400 transition"
          >
            Sign in to join the live chat
          </button>
        )}
      </form>
    </div>
  );
}