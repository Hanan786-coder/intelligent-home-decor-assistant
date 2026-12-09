import { createClient } from "@supabase/supabase-js";
import type { Db } from "@decor/cloud";

/**
 * Supabase client for clients opening a share link (no account, no session),
 * or null when NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY aren't set.
 * Clients only call the share functions; see supabase/migrations.
 */
let client: Db | null | undefined;

export function getDb(): Db | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}
