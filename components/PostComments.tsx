"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth, Avatar, UsernameTag, UserProfile } from "./AuthContext";
import { useToast } from "./ToastContext";

interface CommentRow {
  id: string;
  post_id: string;
  parent_id: string | null;
  user_id: string;
  username: string;
  content: string;
  created_at: string;
}

interface CommentLikeRow {
  user_id: string;
  comment_id: string;
}

export function PostComments({
  postId,
  commentsEnabled,
  initialCount = 0,
}: {
  postId: string;
  commentsEnabled: boolean;
  initialCount?: number;
}) {
  const { user, profile, openAuth, openMember } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [likes, setLikes] = useState<CommentLikeRow[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, UserProfile>>({});
  const [loading, setLoading] = useState(false);

  const [newText, setNewText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadComments = async () => {
    setLoading(true);
    const { data: cData } = await supabase
      .from("post_comments")
      .select("*")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });

    const list = (cData as CommentRow[]) || [];
    setComments(list);
    setCount(list.length);

    const commentIds = list.map((c) => c.id);
    const userIds = Array.from(new Set(list.map((c) => c.user_id)));

    const [{ data: lData }, { data: pData }] = await Promise.all([
      commentIds.length > 0
        ? supabase.from("comment_likes").select("*").in("comment_id", commentIds)
        : Promise.resolve({ data: [] }),
      userIds.length > 0
        ? supabase.from("profiles").select("*").in("id", userIds)
        : Promise.resolve({ data: [] }),
    ]);

    setLikes((lData as CommentLikeRow[]) || []);
    if (pData) {
      const map: Record<string, UserProfile> = {};
      (pData as UserProfile[]).forEach((p) => { map[p.id] = p; });
      setProfilesMap(map);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (open) loadComments();
  }, [open, postId]);

  const submitComment = async (parentId: string | null) => {
    if (!user) return openAuth();
    if (profile?.is_banned || !commentsEnabled) return;
    const text = (parentId ? replyText : newText).trim();
    if (!text || submitting) return;

    setSubmitting(true);
    const { data, error } = await supabase
      .from("post_comments")
      .insert({
        post_id: postId,
        parent_id: parentId,
        user_id: user.id,
        username: profile?.username || "listener",
        content: text,
      })
      .select()
      .single();

    if (!error && data) {
      setComments((prev) => [...prev, data as CommentRow]);
      setCount((c) => c + 1);
      if (profile) setProfilesMap((prev) => ({ ...prev, [user.id]: profile }));
      if (parentId) {
        setReplyText("");
        setReplyingTo(null);
        showToast("Reply posted");
      } else {
        setNewText("");
        showToast("Comment posted");
      }
    }
    setSubmitting(false);
  };

  const toggleLike = async (commentId: string) => {
    if (!user) return openAuth();
    const already = likes.some((l) => l.comment_id === commentId && l.user_id === user.id);
    if (already) {
      setLikes((prev) => prev.filter((l) => !(l.comment_id === commentId && l.user_id === user.id)));
      await supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", user.id);
    } else {
      setLikes((prev) => [...prev, { comment_id: commentId, user_id: user.id }]);
      await supabase.from("comment_likes").insert({ comment_id: commentId, user_id: user.id });
    }
  };

  const deleteComment = async (id: string) => {
    setComments((prev) => prev.filter((c) => c.id !== id && c.parent_id !== id));
    setCount((c) => Math.max(0, c - 1));
    await supabase.from("post_comments").delete().eq("id", id);
    showToast("Comment deleted");
  };

  if (!commentsEnabled) {
    return <span className="text-xs font-medium text-zinc-500">Comments turned off</span>;
  }

  const getLikeCount = (id: string) => likes.filter((l) => l.comment_id === id).length;

  const topComments = comments
    .filter((c) => !c.parent_id)
    .sort((a, b) => {
      const diff = getLikeCount(b.id) - getLikeCount(a.id);
      if (diff !== 0) return diff;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const getReplies = (parentId: string) =>
    comments
      .filter((c) => c.parent_id === parentId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  return (
    <div className="space-y-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="text-xs font-semibold text-zinc-400 hover:text-white transition"
      >
        {count} {count === 1 ? "Comment" : "Comments"} • {open ? "Hide" : "View & Reply"}
      </button>

      {open && (
        <div className="space-y-3 pt-1">
          {!profile?.is_banned && (
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={400}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Write a comment (use @username to mention)..."
                className="flex-1 rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-white/30 focus:outline-none"
              />
              <button
                onClick={() => submitComment(null)}
                disabled={submitting || !newText.trim()}
                className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200 disabled:opacity-40"
              >
                Post
              </button>
            </div>
          )}

          {loading ? (
            <p className="text-xs text-zinc-500">Loading comments...</p>
          ) : topComments.length === 0 ? (
            <p className="text-xs text-zinc-500">No comments yet. Start the thread.</p>
          ) : (
            <div className="space-y-3">
              {topComments.map((c) => {
                const p = profilesMap[c.user_id];
                const name = p?.username || c.username;
                const cLikes = getLikeCount(c.id);
                const likedByMe = Boolean(user && likes.some((l) => l.comment_id === c.id && l.user_id === user.id));
                const replies = getReplies(c.id);

                return (
                  <div key={c.id} className="rounded-xl bg-[#0b0b0e] border border-white/[0.06] p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button onClick={() => openMember(c.user_id, name)} className="mt-0.5">
                          <Avatar url={p?.avatar_url} name={name} size="sm" />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button onClick={() => openMember(c.user_id, name)}>
                              <UsernameTag username={name} isAdmin={p?.is_admin} nameColor={p?.name_color} className="text-xs font-bold" />
                            </button>
                            <span className="text-[11px] font-medium text-zinc-500">
                              {new Date(c.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          <p className="text-sm text-zinc-200 mt-1 break-words leading-snug">{c.content}</p>
                        </div>
                      </div>

                      {(user?.id === c.user_id || profile?.is_admin) && (
                        <button onClick={() => deleteComment(c.id)} className="text-xs text-zinc-500 hover:text-rose-400">
                          ✕
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-4 pl-10">
                      <button
                        onClick={() => toggleLike(c.id)}
                        className={`text-xs font-semibold transition ${
                          likedByMe ? "text-rose-400" : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {likedByMe ? "♥" : "♡"} {cLikes}
                      </button>
                      {!profile?.is_banned && (
                        <button
                          onClick={() => { setReplyingTo(replyingTo === c.id ? null : c.id); setReplyText(""); }}
                          className="text-xs font-semibold text-zinc-400 hover:text-sky-400"
                        >
                          Reply
                        </button>
                      )}
                    </div>

                    {replyingTo === c.id && (
                      <div className="flex gap-2 pl-10 pt-1">
                        <input
                          type="text"
                          maxLength={350}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={`Reply to @${name}...`}
                          className="flex-1 rounded-lg border border-white/10 bg-[#141418] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <button
                          onClick={() => submitComment(c.id)}
                          disabled={!replyText.trim() || submitting}
                          className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-black"
                        >
                          Send
                        </button>
                      </div>
                    )}

                    {replies.length > 0 && (
                      <div className="ml-8 border-l border-white/10 pl-3.5 space-y-2.5 pt-1">
                        {replies.map((r) => {
                          const rp = profilesMap[r.user_id];
                          const rName = rp?.username || r.username;
                          const rLikes = getLikeCount(r.id);
                          const rLiked = Boolean(
                            user && likes.some((l) => l.comment_id === r.id && l.user_id === user.id)
                          );
                          return (
                            <div key={r.id} className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                <button onClick={() => openMember(r.user_id, rName)} className="mt-0.5">
                                  <Avatar url={rp?.avatar_url} name={rName} size="sm" />
                                </button>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <button onClick={() => openMember(r.user_id, rName)}>
                                      <UsernameTag username={rName} isAdmin={rp?.is_admin} nameColor={rp?.name_color} className="text-xs font-bold" />
                                    </button>
                                    <span className="text-[11px] font-medium text-zinc-500">
                                      {new Date(r.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                  </div>
                                  <p className="text-xs text-zinc-200 break-words mt-0.5 leading-snug">{r.content}</p>
                                  <button
                                    onClick={() => toggleLike(r.id)}
                                    className={`mt-1 text-xs font-semibold ${
                                      rLiked ? "text-rose-400" : "text-zinc-400 hover:text-white"
                                    }`}
                                  >
                                    {rLiked ? "♥" : "♡"} {rLikes}
                                  </button>
                                </div>
                              </div>
                              {(user?.id === r.user_id || profile?.is_admin) && (
                                <button onClick={() => deleteComment(r.id)} className="text-xs text-zinc-500 hover:text-rose-400">
                                  ✕
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}