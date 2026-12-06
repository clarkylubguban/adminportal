import { createClient } from "@supabase/supabase-js";
import { getAuthorizedAdmin, getBearerToken, readJsonBody, sendJson } from "./adminAccess.js";

export default async function handleStaffCatalogDraft(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return sendJson(response, 405, { error: "POST required." });
  }
  try {
    const url = process.env.SUPABASE_URL;
    const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const actor = await getAuthorizedAdmin(db, getBearerToken(request));
    if (!actor) return sendJson(response, 401, { error: "Admin session required." });
    const { id, product, variants, images } = await readJsonBody(request);
    const { data, error } = await db.rpc("create_staff_catalog_draft", {
      p_actor: actor.id, p_id: id, p_product: product, p_variants: variants, p_images: images,
      p_image_base: new URL("/storage/v1/object/public/catalog-images/", url).href,
    });
    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      return sendJson(response, status, { error: error.message });
    }
    return sendJson(response, 200, { id: data });
  } catch (error) {
    console.error("Could not create catalog draft.", { message: error.message });
    return sendJson(response, 500, { error: "Could not save catalog draft." });
  }
}
