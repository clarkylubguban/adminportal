import { createClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "./supabaseServer.js";

const callerClients = new WeakSet();

export function isTaskCallerClient(client) {
  return callerClients.has(client);
}

export function createTaskAuthClient(token, callerClient) {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return createServerSupabaseClient();
  return callerClient || createTaskCallerClient(token);
}

export function createTaskCallerClient(token) {
  const supabaseUrl = normalizeUrl(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "");
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
  if (!supabaseUrl || !anonKey) throw new Error("Supabase caller env is missing.");

  const client = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  callerClients.add(client);
  return client;
}

function normalizeUrl(value) {
  return String(value || "").trim().replace(/\/$/, "");
}
