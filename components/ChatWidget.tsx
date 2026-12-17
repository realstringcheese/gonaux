"use client";

import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "./AuthContext";
import { usePlayer } from "./MusicPlayer";
import { useToast } from "./ToastContext";

interface ChatPollOption {
  index: number;
  label: string;
}

interface ChatPollVote {
  message_id: string;
  user_id: string;
  option_index: number;
}

interface Message {
  id: string;
  channel: string;
  user_id: string;
  username: string;
  content: string;
  reply_to_id?: string | null;
  reply_username?: string | null;
  reply_preview?: string | null;
  poll_options?: ChatPollOption[];
  is_pinned?: boolean;
  created_at: string;
}

export function ChatWidget() {
  const { user, profile, openAuth, openMember, refreshProfile } = useAuth();
  const { currentTrack } = usePlayer();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<Message[]>([]);
  const [pollVotes, setPollVotes] = useState<ChatPollVote[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [input, setInput] = useState("");
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [onlineCount, setOnlineCount] = useState(1);
  const [timeoutUntil, setTimeoutUntil] = useState<number | null>(null);
  const [timeoutSecLeft, setTimeoutSecLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState("");

  const [showPollBox, setShowPollBox] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollChoices, setPollChoices] = useState(["", ""]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const presenceKeyRef = useRef(Math.random().toString(36).slice(2, 10));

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
    if (profile?.timeout_until) {
      const ts = new Date(profile.timeout_until).getTime();
      if (ts > Date.now()) setTimeoutUntil(ts);
    }
  }, [profile?.timeout_until]);

  useEffect(() => {
    if (!timeoutUntil) {
      setTimeoutSecLeft(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.ceil((timeoutUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setTimeoutUntil(null);
        setTimeoutSecLeft(0);
        setSendErr("");
      } else {
        setTimeoutSecLeft(diff);
      }
    };
    updateTimer();
    const t = setInterval(updateTimer, 1000);
    return () => clearInterval(t);
  }, [timeoutUntil]);

  useEffect(() => {
    let active = true;

    Promise.all([
      supabase
        .from("messages")
        .select("*")
        .eq("channel", "general")
        .order("created_at", { ascending: true })
        .limit(100),
      supabase.from("chat_poll_votes").select("message_id, user_id, option_index"),
    ]).then(([{ data }, { data: pvData }]) => {
      if (!active) return;
      const list = (data as Message[]) || [];
      setMessages(list);
      setPollVotes((pvData as ChatPollVote[]) || []);
      setLoading(false);
      loadProfilesFor(list.map((m) => m.user_id));
    });

    const channel = supabase.channel("main-community-chat", {
      config: { presence: { key: user?.id || presenceKeyRef.current } },
    });

    channel
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: "channel=eq.general" },
        (payload) => {
          const nextMsg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === nextMsg.id) ? prev : [...prev, nextMsg]));
          loadProfilesFor([nextMsg.user_id]);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: "channel=eq.general" },
        (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        const deletedId = (payload.old as { id?: string })?.id;
        if (deletedId) setMessages((prev) => prev.filter((m) => m.id !== deletedId));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_poll_votes" }, (payload) => {
        const v = payload.new as ChatPollVote;
        if (!v?.message_id) return;
        setPollVotes((prev) => [
          ...prev.filter((x) => !(x.message_id === v.message_id && x.user_id === v.user_id)),
          v,
        ]);
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setOnlineCount(Math.max(1, Object.keys(state).length));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const callSendRpc = async (text: string, pollOpts: ChatPollOption[] = []) => {
    setSendErr("");
    if (!user) {
      openAuth();
      return false;
    }
    if (profile?.is_banned) {
      setSendErr("Your account is suspended from chatting.");
      return false;
    }
    if (timeoutSecLeft > 0) {
      setSendErr(`Timed out for spamming — ${timeoutSecLeft}s left.`);
      return false;
    }
    if (!text.trim() || sending) return false;

    setSending(true);
    const { data, error } = await supabase.rpc("send_chat_message", {
      p_content: text.trim(),
      p_reply_to_id: pollOpts.length === 0 ? replyingTo?.id || null : null,
      p_reply_username:
        pollOpts.length === 0 && replyingTo
          ? profilesMap[replyingTo.user_id]?.username || replyingTo.username
          : null,
      p_reply_preview:
        pollOpts.length === 0 && replyingTo ? replyingTo.content.slice(0, 80) : null,
      p_poll_options: pollOpts,
    });

    setSending(false);

    if (error) {
      setSendErr(error.message);
      return false;
    }

    const res = data as { status: string; error?: string; timeout_until?: string; message?: Message };
    if (res?.status === "timed_out") {
      if (res.timeout_until) setTimeoutUntil(new Date(res.timeout_until).getTime());
      setSendErr(res.error || "Timed out for spamming.");
      refreshProfile();
      return false;
    }
    if (res?.status !== "ok" || !res.message) {
      setSendErr(res?.error || "Could not send message.");
      return false;
    }

    const sent = res.message;
    setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
    if (profile) setProfilesMap((prev) => ({ ...prev, [user.id]: profile }));
    return true;
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callSendRpc(input);
    if (ok) {
      setInput("");
      setReplyingTo(null);
    }
  };

  const sendChatPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanChoices = pollChoices.map((c) => c.trim()).filter(Boolean);
    if (!pollQuestion.trim() || cleanChoices.length < 2) {
      setSendErr("Polls need a question and at least 2 options.");
      return;
    }
    const ok = await callSendRpc(
      pollQuestion.trim(),
      cleanChoices.map((label, index) => ({ index, label }))
    );
    if (ok) {
      setPollQuestion("");
      setPollChoices(["", ""]);
      setShowPollBox(false);
      showToast("Chat poll posted!");
    }
  };

  const castChatPollVote = async (messageId: string, optionIndex: number) => {
    if (!user) return openAuth();
    setPollVotes((prev) => [
      ...prev.filter((v) => !(v.message_id === messageId && v.user_id === user.id)),
      { message_id: messageId, user_id: user.id, option_index: optionIndex },
    ]);
    await supabase
      .from("chat_poll_votes")
      .upsert(
        { message_id: messageId, user_id: user.id, option_index: optionIndex },
        { onConflict: "message_id,user_id" }
      );
  };

  const reportMessage = async (msg: Message) => {
    if (!user) return openAuth();
    await supabase.from("reports").insert({
      reporter_id: user.id,
      reporter_username: profile?.username || "member",
      target_type: "message",
      target_id: msg.id,
      target_summary: `@${msg.username}: ${msg.content.slice(0, 80)}`,
      reason: "Flagged in Community Chat",
    });
    showToast("Reported to moderators");
  };

  const shareNowPlaying = async () => {
    if (!currentTrack) return;
    const ok = await callSendRpc(`♪ Now playing: "${currentTrack.title}" by @${currentTrack.artist}`);
    if (ok) showToast("Shared track to chat");
  };

  const deleteMessage = async (id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    await supabase.from("messages").delete().eq("id", id);
  };

  const canStaffPin = Boolean(profile?.is_admin || profile?.is_mod);

  const togglePin = async (msg: Message) => {
    if (!canStaffPin) return;
    const nextPinned = !msg.is_pinned;
    const { error } = await supabase.rpc("pin_chat_message", {
      p_message_id: msg.id,
      p_pinned: nextPinned,
    });
    if (!error) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_pinned: nextPinned } : { ...m, is_pinned: false }))
      );
      showToast(nextPinned ? "Message pinned" : "Message unpinned");
    }
  };

  const banUser = async (targetId: string) => {
    if (!profile?.is_admin || targetId === user?.id) return;
    await supabase.from("profiles").update({ is_banned: true }).eq("id", targetId);
    setProfilesMap((prev) =>
      prev[targetId] ? { ...prev, [targetId]: { ...prev[targetId], is_banned: true } } : prev
    );
    showToast("User banned");
  };

  const pinnedMsg = messages.find((m) => m.is_pinned);

  return (
    <div className="surface-card flex flex-col h-[calc(100dvh-13rem)] md:h-[calc(100dvh-11rem)] min-h-[340px] overflow-hidden">
      <div className="border-b border-white/[0.08] px-4 py-3 flex items-center justify-between bg-[#0b0b0e]">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-lime-400 animate-pulse" />
          <span className="text-sm font-bold text-white">Live Community Chat</span>
        </div>
        <span className="rounded-full bg-lime-400/10 border border-lime-400/25 px-2.5 py-0.5 text-xs font-semibold text-lime-300">
          {onlineCount} Online
        </span>
      </div>

      {pinnedMsg && (
        <div className="border-b border-white/[0.08] bg-rose-500/[0.08] px-4 py-2 flex items-center justify-between gap-3">
          <div className="min-w-0 text-xs">
            <span className="font-bold text-rose-300 mr-2">Pinned:</span>
            <span className="text-zinc-200 truncate">{pinnedMsg.content}</span>
          </div>
          {canStaffPin && (
            <button onClick={() => togglePin(pinnedMsg)} className="text-xs font-semibold text-rose-300 hover:underline shrink-0">
              Unpin
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {loading ? (
          <p className="text-xs font-medium text-zinc-500 text-center py-8">Connecting to chat...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-12 space-y-1">
            <p className="text-sm font-semibold text-white">Chat is open</p>
            <p className="text-xs text-zinc-500">Say hi, drop a track, or start a chat poll.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const p = profilesMap[msg.user_id];
            const displayName = p?.username || msg.username;
            const isOwn = user?.id === msg.user_id;
            const targetProtected = Boolean(p?.is_admin || p?.is_owner);
            const canDelete =
              isOwn || Boolean(profile?.is_admin) || (Boolean(profile?.is_mod) && !targetProtected);
            const time = new Date(msg.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });

            const pollOpts = Array.isArray(msg.poll_options) ? msg.poll_options : [];
            const msgVotes = pollOpts.length > 0 ? pollVotes.filter((v) => v.message_id === msg.id) : [];
            const myPick = user ? msgVotes.find((v) => v.user_id === user.id)?.option_index : undefined;

            return (
              <div
                key={msg.id}
                className="group flex items-start justify-between gap-2.5 rounded-xl px-2.5 py-2 hover:bg-white/[0.04] transition"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button type="button" onClick={() => openMember(msg.user_id, displayName)} className="mt-0.5">
                    <Avatar url={p?.avatar_url} name={displayName} size="sm" />
                  </button>
                  <div className="min-w-0 flex-1">
                    {msg.reply_username && (
                      <div className="mb-1 rounded-lg border-l-2 border-sky-400/60 bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-400 truncate">
                        Replying to <span className="font-semibold text-sky-300">@{msg.reply_username}</span>:{" "}
                        {msg.reply_preview}
                      </div>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      <button type="button" onClick={() => openMember(msg.user_id, displayName)}>
                        <UsernameTag
                          username={displayName}
                          isAdmin={p?.is_admin}
                          nameColor={p?.name_color}
                          className="text-xs font-bold hover:underline"
                        />
                      </button>
                      {p?.is_admin && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                          ADMIN
                        </span>
                      )}
                      {p?.is_mod && !p?.is_admin && (
                        <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          MOD
                        </span>
                      )}
                      {p?.badge && (
                        <span className="rounded bg-purple-400/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                          {p.badge}
                        </span>
                      )}
                      {p?.is_banned && (
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                          BANNED
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-zinc-500">{time}</span>
                    </div>

                    <p className="text-sm text-zinc-200 break-words leading-snug mt-0.5">{msg.content}</p>

                    {pollOpts.length > 0 && (
                      <div className="mt-2 max-w-sm space-y-1.5 rounded-xl border border-white/[0.08] bg-[#0b0b0e] p-2.5">
                        {pollOpts.map((opt) => {
                          const count = msgVotes.filter((v) => v.option_index === opt.index).length;
                          const pct = msgVotes.length > 0 ? Math.round((count / msgVotes.length) * 100) : 0;
                          return (
                            <button
                              key={opt.index}
                              type="button"
                              onClick={() => castChatPollVote(msg.id, opt.index)}
                              className={`relative w-full h-8 rounded-lg overflow-hidden border text-left px-3 flex items-center justify-between transition ${
                                myPick === opt.index ? "border-sky-400/75" : "border-white/[0.07] hover:border-white/20"
                              } bg-[#141418]`}
                            >
                              <div
                                className="absolute inset-y-0 left-0 bg-sky-400/20 transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                              <span className="relative z-10 text-xs font-semibold text-white">{opt.label}</span>
                              <span className="relative z-10 text-xs font-semibold text-zinc-300 tabular-nums">
                                {pct}% ({count})
                              </span>
                            </button>
                          );
                        })}
                        <p className="text-[11px] text-zinc-500 px-1">{msgVotes.length} vote(s)</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-2 shrink-0 transition">
                  {user && !profile?.is_banned && (
                    <button onClick={() => setReplyingTo(msg)} className="text-xs font-semibold text-zinc-400 hover:text-sky-400">
                      Reply
                    </button>
                  )}
                  {user && !isOwn && (
                    <button onClick={() => reportMessage(msg)} className="text-xs font-medium text-zinc-500 hover:text-rose-300">
                      Report
                    </button>
                  )}
                  {canStaffPin && (
                    <button onClick={() => togglePin(msg)} className="text-xs font-semibold text-zinc-400 hover:text-white">
                      {msg.is_pinned ? "Unpin" : "Pin"}
                    </button>
                  )}
                  {profile?.is_admin && !isOwn && !p?.is_banned && !p?.is_owner && (
                    <button
                      onClick={() => banUser(msg.user_id)}
                      className="rounded border border-rose-500/30 px-2 py-0.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      Ban
                    </button>
                  )}
                  {canDelete && (
                    <button onClick={() => deleteMessage(msg.id)} title="Delete message" className="text-xs text-zinc-500 hover:text-rose-400 px-1">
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

      {showPollBox && user && !profile?.is_banned && (
        <form onSubmit={sendChatPoll} className="border-t border-white/[0.08] bg-[#141418] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-400">New Chat Poll</span>
            <button type="button" onClick={() => setShowPollBox(false)} className="text-xs text-zinc-400 hover:text-white">
              Cancel
            </button>
          </div>
          <input
            type="text"
            maxLength={120}
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Ask a question..."
            className="w-full rounded-lg border border-white/10 bg-[#0b0b0e] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            {pollChoices.map((c, idx) => (
              <input
                key={idx}
                type="text"
                maxLength={50}
                value={c}
                onChange={(e) => {
                  const next = [...pollChoices];
                  next[idx] = e.target.value;
                  setPollChoices(next);
                }}
                placeholder={`Option ${idx + 1}`}
                className="rounded-lg border border-white/10 bg-[#0b0b0e] px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
              />
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            {pollChoices.length < 4 ? (
              <button
                type="button"
                onClick={() => setPollChoices([...pollChoices, ""])}
                className="text-xs font-semibold text-zinc-400 hover:text-white"
              >
                + Add option
              </button>
            ) : <span />}
            <button type="submit" disabled={sending} className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-black">
              Post Poll
            </button>
          </div>
        </form>
      )}

      <form onSubmit={sendMessage} className="border-t border-white/[0.08] p-3 bg-[#0b0b0e] space-y-2">
        {replyingTo && (
          <div className="flex items-center justify-between rounded-lg bg-[#141418] px-3 py-1.5 text-xs text-zinc-300">
            <span className="truncate">
              Replying to <strong>@{replyingTo.username}</strong>: {replyingTo.content}
            </span>
            <button type="button" onClick={() => setReplyingTo(null)} className="text-zinc-400 hover:text-white ml-2">
              ✕
            </button>
          </div>
        )}

        {sendErr && <p className="text-xs text-rose-400">{sendErr}</p>}

        {user ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={500}
              disabled={Boolean(profile?.is_banned) || timeoutSecLeft > 0}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                profile?.is_banned
                  ? "Account suspended"
                  : timeoutSecLeft > 0
                  ? `Timed out for spamming — ${timeoutSecLeft}s left`
                  : "Message the community (@name to mention)..."
              }
              className="flex-1 min-w-[160px] rounded-xl border border-white/10 bg-[#141418] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-white/35 focus:outline-none disabled:opacity-50"
            />
            {!profile?.is_banned && timeoutSecLeft === 0 && (
              <button
                type="button"
                onClick={() => setShowPollBox((v) => !v)}
                className="rounded-xl border border-white/15 bg-[#141418] px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:text-white transition"
              >
                + Poll
              </button>
            )}
            {currentTrack && !profile?.is_banned && timeoutSecLeft === 0 && (
              <button
                type="button"
                onClick={shareNowPlaying}
                disabled={sending}
                className="rounded-xl border border-white/15 bg-[#141418] px-3 py-2.5 text-xs font-semibold text-sky-300 hover:border-sky-400/50 transition"
              >
                ♪ Share Playing
              </button>
            )}
            <button
              type="submit"
              disabled={!input.trim() || sending || Boolean(profile?.is_banned) || timeoutSecLeft > 0}
              className="rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition disabled:opacity-40"
            >
              {timeoutSecLeft > 0 ? `${timeoutSecLeft}s` : sending ? "..." : "Send"}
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