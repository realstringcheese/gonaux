"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../components/ToastContext";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (password.length < 6) {
      setErr("Password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) {
      setErr(error.message);
    } else {
      showToast("Password updated!");
      router.push("/");
    }
  };

  return (
    <div className="mx-auto max-w-md pt-10">
      <form onSubmit={handleUpdate} className="surface-card p-6 space-y-4">
        <h1 className="text-xl font-bold text-white">Set New Password</h1>
        <p className="text-xs text-zinc-400">
          Enter a new password for your gonaux account.
        </p>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password (6+ chars)"
          className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
        />
        {err && <p className="text-xs text-rose-400">{err}</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-white py-2.5 text-xs font-bold text-black hover:bg-zinc-200 transition"
        >
          {saving ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}