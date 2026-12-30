import { executeSupabaseRpcWithAuth, readSupabaseTableWithAuth } from "../lib/supabaseClient.js";

// Database schema, RLS policies, and initial admin setup
// must be managed directly in Supabase.
export const ADMIN_USERS_SQL = null;

const allowedRoles = new Set([
  "owner",
  "admin",
  "staff",
]);

export async function getApprovedAdminUser(session) {
  if (!session?.user?.id || !session?.access_token) {
    return null;
  }

  const rows = await readAdminUserRows(session);
  const adminUser = rows[0] ?? null;
  const role = normalizeRole(adminUser?.role);

  if (
    !adminUser ||
    adminUser.is_active === false ||
    !allowedRoles.has(role)
  ) {
    return null;
  }

  return {
    id: adminUser.id,
    userId: adminUser.user_id,
    email:
      adminUser.email ||
      session.user.email ||
      "TRRY Admin",
    displayName: adminUser.display_name || "",
    role,
    isTest: adminUser.is_test === true,
    canCreateCatalogProduct: adminUser.can_create_catalog_product === true,
    posManager: adminUser.posManager,
  };
}

// Collapse simultaneous checks, but never reuse a result across access tokens.
const checking = new Map();
export function adminCapabilities(token) {
  if (!checking.has(token)) {
    const request = executeSupabaseRpcWithAuth("admin_ui_capabilities_v1", {}, token)
      .then(value => value || {})
      .finally(() => checking.delete(token));
    checking.set(token, request);
  }
  return checking.get(token);
}

async function readAdminUserRows(session) {
  const token = session.access_token;
  const [rows, caps] = await Promise.all([
    readSupabaseTableWithAuth("admin_users", {
      select: "id,user_id,email,display_name,role,is_active,is_test",
      user_id: `eq.${session.user.id}`, limit: "1",
    }, token),
    adminCapabilities(token).catch(error => {
      console.warn("Admin capabilities unavailable", error);
      return {};
    }),
  ]);
  return rows.map(row => ({ ...row, can_create_catalog_product: caps.catalogCreate === true, posManager: caps.pos === true && row.is_test !== true }));
}

function normalizeRole(role) {
  return String(role || "").trim().toLowerCase();
}
