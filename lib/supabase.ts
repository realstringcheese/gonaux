import { createClient } from "@supabase/supabase-js";

const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^["']|["']$/g, "");
const rawKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim().replace(/^["']|["']$/g, "");

export const isSupabaseConfigured =
  rawUrl.startsWith("https://") && !rawUrl.includes("placeholder") && rawKey.length > 10;

const supabaseUrl = rawUrl.startsWith("http") ? rawUrl : "https://placeholder.supabase.co";
const supabaseAnonKey = rawKey.length > 0 ? rawKey : "placeholder";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);