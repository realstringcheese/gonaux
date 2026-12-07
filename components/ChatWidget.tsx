"use client";

import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "./AuthContext";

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
  const [sendErr, setSendErr] = useState("");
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
      .then(({ data }) => {
        if (!active) return;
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
    setSendErr("");
    if (!user) return openAuth();
    if (profile?.is_banned) {
      setSendErr("Your account is suspended from chatting.");
      return;
    }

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
      setSendErr("Could not send message right now.");
    } else if (data) {
      setInput("");
      const sent = data as Message;
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      if (profile) setProfilesMap((prev) => ({ ...prev, [user.id]: profile }));
    }
    setSending(false);
  };

  const deleteMessage = async (id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    await supabase.from("messages").delete().eq("id", id);
  };

  const banUser = async (targetId: string) => {
    if (!profile?.is_admin || targetId === user?.id) return;
    await supabase.from("profiles").update({ is_banned: true }).eq("id", targetId);
    setProfilesMap((prev) =>
      prev[targetId] ? { ...prev, [targetId]: { ...prev[targetId], is_banned: true } } : prev
    );
  };

  return (
    <div className="surface-card flex flex-col h-[calc(100vh-11rem)] min-h-[500px] overflow-hidden">
      <div className="border-b border-white/[0.08] px-4 py-3 flex items-center justify-between bg-[#0b0b0e]">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
          <span className="text-sm font-bold text-white">Live Community Chat</span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          {profile?.is_admin ? "Admin Mod Mode" : "Real-time"}
        </span>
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
            const canDelete = isOwn || Boolean(profile?.is_admin);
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
                  <button type="button" onClick={() => openMember(msg.user_id, displayName)} className="mt-0.5">
                    <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button type="button" onClick={() => openMember(msg.user_id, displayName)}>
                        <UsernameTag
                          username={displayName}
                          isAdmin={p?.is_admin}
                          nameColor={p?.name_color}
                          className="text-xs font-semibold hover:underline"
                        />
                      </button>
                      {p?.is_admin && (
                        <span className="rounded bg-rose-500/20 px-1 py-0.5 font-mono text-[9px] text-rose-300">
                          ADMIN
                        </span>
                      )}
                      {p?.is_banned && (
                        <span className="rounded bg-zinc-800 px-1 py-0.5 font-mono text-[9px] text-rose-400">
                          BANNED
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-zinc-500">{time}</span>
                    </div>
                    <p className="text-sm text-zinc-200 break-words leading-snug">{msg.content}</p>
                  </div>
                </div>

                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 shrink-0 transition">
                  {profile?.is_admin && !isOwn && !p?.is_banned && (
                    <button
                      onClick={() => banUser(msg.user_id)}
                      className="rounded border border-rose-500/30 px-1.5 py-0.5 font-mono text-[10px] text-rose-300 hover:bg-rose-500/20"
                    >
                      Ban
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => deleteMessage(msg.id)}
                      title="Delete message"
                      className="text-xs text-zinc-500 hover:text-rose-400 px-1"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={sendMessage} className="border-t border-white/[0.08] p-3 bg-[#0b0b0e] space-y-2">
        {sendErr && <p className="text-xs text-rose-400">{sendErr}</p>}
        {user ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={500}
              disabled={Boolean(profile?.is_banned)}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={profile?.is_banned ? "Account suspended" : "Message the community..."}
              className="flex-1 rounded-xl border border-white/10 bg-[#141418] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white/35 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending || Boolean(profile?.is_banned)}
              className="rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition disabled:opacity-40"
            >
              {sending ? "..." : "Send"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAuth}
            className="w-full rounded-xl bg-white py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
          >
            Sign in to join the live chat
          </button>
        )}
      </form>
    </div>
  );
}