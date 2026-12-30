import { validShirt } from "../../../src/shared/plainShirt.js";
import { depositCents } from "../../../src/shared/nativeOrderStatus.js";
import { getEffectiveModuleAccess, requireEffectiveModuleAccess } from "../../_lib/effectiveAccess.js";
import { createServerSupabaseClient } from "../../_lib/supabaseServer.js";

const ARTWORK_BUCKET = "inquiry-artworks";
const SIGNED_URL_EXPIRES_IN_SECONDS = 300;
const MAX_PROOF_SIZE = 10 * 1024 * 1024;
const PROOF_EXTENSIONS = new Set(["png", "jpg", "jpeg", "pdf"]);
const WRITE_ROLES = new Set(["owner", "admin", "staff"]);
const READ_ROLES = new Set(["owner", "admin", "staff"]);
const ARTWORK_APPROVAL_ROLES = new Set(["owner", "admin"]);
const DESIGN_ARTWORK_ASSETS = new Set(["customer-artwork", "artwork-proof"]);
const DESIGN_ARTWORK_ACTIONS = new Set([
  "prepare_artwork_proof_upload",
  "finalize_artwork_proof_upload",
  "mark_artwork_under_review",
  "mark_artwork_usable",
  "publish_artwork",
]);
const CUSTOMER_ACTION_SELECT = [
  "id",
  "assigned_user_id",
  "contact",
  "status",
  "production_stage",
  "odoo_so",
  "quoted_amount",
  "amount_due",
  "quote_status",
  "quote_approved_at",
  "quote_published_at",
  "quote_change_request",
  "quote_breakdown",
  "quote_notes",
  "quote_valid_until",
  "due_date",
  "quote_sent_at",
  "next_action",
  "updated_at",
  "artwork_status",
  "artwork_url",
  "artwork_approved_at",
  "artwork_revision_request",
  "payment_status",
  "payment_method",
  "payment_type",
  "payment_selected_amount",
  "payment_reference",
  "payment_customer_note",
  "payment_receipt_filename",
  "payment_receipt_content_type",
  "payment_receipt_size",
  "payment_verified_amount",
  "payment_verified_at",
  "payment_verified_by",
  "payment_label",
  "payment_instructions",
  "payment_proof_path",
  "payment_proof_submitted_at",
  "payment_confirmed_at",
  "payment_confirmed_amount",
  "payment_review_note",
  "payment_rejected_at",
].join(",");

export default async function handler(request, response) {
  const inquiryReference = getInquiryReference(request);

  if (!isValidInquiryReference(inquiryReference)) {
    sendJson(response, 400, { ok: false, error: "invalid inquiry reference" });
    return;
  }

  const token = getBearerToken(request);
  if (!token) {
    sendJson(response, 401, { ok: false, error: "admin session required" });
    return;
  }

  try {
    const supabase = createServerSupabaseClient();
    const adminUser = await getAuthorizedAdmin(supabase, token);

    if (!adminUser || !READ_ROLES.has(adminUser.role)) {
      sendJson(response, adminUser ? 403 : 401, {
        ok: false,
        error: adminUser ? "admin access required" : "admin session required",
      });
      return;
    }
    let access = null;

    if (request.method === "GET") {
      access = await resolveCustomerActionAccess(supabase, adminUser, getRequestedAsset(request));
      await handleAssetRequest(request, response, supabase, inquiryReference, access, adminUser);
      return;
    }

    if (request.method !== "PATCH") {
      sendJson(response, 405, { ok: false, error: "method not allowed" });
      return;
    }

    if (!WRITE_ROLES.has(adminUser.role)) {
      sendJson(response, 403, { ok: false, error: "write access required" });
      return;
    }

    const body = await readJsonBody(request);
    const action = cleanText(body.action, 80);
    access = await resolveCustomerActionAccess(supabase, adminUser, action);
    const { data: inquiry, error: lookupError } = await supabase
      .from("ops_inquiries")
      .select(action==="save_placement_costing" ? CUSTOMER_ACTION_SELECT+",message" : CUSTOMER_ACTION_SELECT)
      .eq("id", inquiryReference)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!inquiry) {
      sendJson(response, 404, { ok: false, error: "inquiry not found" });
      return;
    }

    const boundary = enforceTemporaryDesignArtworkBoundary(access, adminUser, action, inquiry);
    if (!boundary.ok) {
      sendJson(response, boundary.status, { ok: false, error: boundary.error });
      return;
    }

    // Internal costing is deliberately never included in the regular inquiry DTO.
    if (action === "read_placement_costing" || action === "save_placement_costing") {
      if (!ARTWORK_APPROVAL_ROLES.has(adminUser.role)) {
        return sendJson(response,403,{ok:false,error:"Owner or admin costing access required."});
      }
      if (action === "read_placement_costing") {
        const {data,error}=await supabase.rpc("read_inquiry_placement_costing_v2",{p_ref:inquiryReference,p_actor:adminUser.user_id});
        if(error) return sendJson(response,error.code==="42501"?403:409,{ok:false,error:"Unable to load the shared costing. Refresh and retry."});
        return sendJson(response,200,{ok:true,inquiry:getSafeInquiry(data.inquiry),specMessage:data.inquiry.message,costing:data.costing});
      }
      const designOnly=/^(Layout|Digitizing) \| [1-9]\d* service \| /.test(body.quoteBreakdown||'');
      const extraCount=String(body.quoteBreakdown||"").split("\n").filter(l=>/^(Layout fee|Digitizing fee|Screen frame fee|Setup fee|Other: [^|]{1,60}) \| 1 service \| /.test(l)).length;
      if (typeof body.expectedRevision !== "string" || !Number.isFinite(Date.parse(body.expectedRevision)) ||
          !Array.isArray(body.costsCents) || !Array.isArray(body.checks) ||
          body.costsCents.length<(designOnly?1:3) || body.costsCents.length>32 || body.checks.length!==(designOnly?0:body.costsCents.length-1-Math.max(1,extraCount)) ||
          body.costsCents.some(v=>!Number.isSafeInteger(v)||v<0||v>9999999) ||
          body.checks.some(v=>typeof v!=="boolean")) {
        return sendJson(response,400,{ok:false,error:"Invalid costing or placement checklist."});
      }
      const changes=buildUpdates("save_quote_draft",body,inquiry,new Date().toISOString(),adminUser);
      if (!changes || changes.error || !(changes.quoted_amount>0) || !changes.quote_breakdown) {
        return sendJson(response,400,{ok:false,error:changes?.error||"Enter valid costing and quote amounts."});
      }
      const shirtQty = Number(changes.quote_breakdown.split('|')[1]?.trim().split(' ')[0]);
      if(body.shirt!=null && !validShirt(body.shirt,inquiry.message,shirtQty,body.costsCents[0]))
        return sendJson(response,400,{ok:false,error:"Check shirt sizes and costs against the inquiry."});
      const {data,error}=await supabase.rpc("save_inquiry_placement_costing_v2",{
        p_shirt:body.shirt??null,
        p_ref:inquiryReference,p_actor:adminUser.user_id,p_revision:body.expectedRevision,
        p_amount:changes.quoted_amount,p_breakdown:changes.quote_breakdown,p_notes:changes.quote_notes,
        p_valid_until:changes.quote_valid_until,p_costs:body.costsCents,p_checks:body.checks
      });
      if(error) return sendJson(response,error.code==="42501"?403:409,{ok:false,error:"Shared draft changed or is invalid. Reload the shared draft before saving."});
      return sendJson(response,200,{ok:true,inquiry:getSafeInquiry(data.inquiry),costing:data.costing});
    }

    if (action === "prepare_artwork_proof_upload") {
      const filename = sanitizeFilename(cleanText(body.filename, 180));
      const fileSize = Number(body.fileSize);
      const contentType = cleanText(body.contentType, 120) || "application/octet-stream";

      if (!filename || !PROOF_EXTENSIONS.has(getExtension(filename))) {
        sendJson(response, 400, { ok: false, error: "upload PNG, JPG, or PDF artwork proof" });
        return;
      }
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_PROOF_SIZE) {
        sendJson(response, 400, { ok: false, error: "artwork proof must be between 1 byte and 10 MB" });
        return;
      }

      const proofPath = `${inquiryReference}/proofs/${crypto.randomUUID()}-${filename}`;
      const { data: signed, error: signedError } = await supabase.storage
        .from(ARTWORK_BUCKET)
        .createSignedUploadUrl(proofPath, { upsert: false });

      if (signedError || !signed?.signedUrl) throw signedError || new Error("Signed upload URL missing.");

      sendJson(response, 200, {
        ok: true,
        upload: {
          signedUrl: signed.signedUrl,
          path: proofPath,
          contentType,
        },
      });
      return;
    }

    const now = new Date().toISOString();
    if (action === "save_quote_draft" && Object.hasOwn(body,"expectedBreakdown")) {
      if (inquiry.quote_published_at || inquiry.quote_sent_at || inquiry.quote_approved_at ||
          !["","pending","draft"].includes(inquiry.quote_status || "") ||
          (inquiry.quote_breakdown || "") !== body.expectedBreakdown ||
          Number(inquiry.quoted_amount || 0) !== body.expectedAmount ||
          (inquiry.quote_notes || "") !== (body.quoteNotes || "") ||
          (inquiry.quote_valid_until || "") !== (body.quoteValidUntil || "")) {
        return sendJson(response,409,{ok:false,error:"Quote changed. Refresh before editing."});
      }
    }
    const updates = buildUpdates(action, body, inquiry, now, adminUser);

    if (updates?.error) {
      sendJson(response, 400, { ok: false, error: updates.error });
      return;
    }

    if (!updates) {
      sendJson(response, 400, { ok: false, error: "invalid customer action update" });
      return;
    }

    const { data: updated, error: updateError } = await supabase
      .from("ops_inquiries")
      .update({ ...updates, updated_at: now })
      .eq("id", inquiryReference)
      .eq("updated_at", inquiry.updated_at)
      .select(CUSTOMER_ACTION_SELECT)
      .single();

    if (updateError?.code === "PGRST116" || updateError?.code === "P0001") {
      return sendJson(response,409,{ok:false,error:"Quote changed or order already created. Refresh before editing."});
    }
    if (updateError) throw updateError;

    sendJson(response, 200, {
      ok: true,
      inquiry: getSafeInquiry(updated),
    });
  } catch (error) {
    if (error?.status) {
      sendJson(response, error.status, { ok: false, error: { code: error.code || "FORBIDDEN", message: error.message } });
      return;
    }
    console.error("Admin customer action failed.", {
      message: error?.message,
      code: error?.code,
      status: error?.status || error?.statusCode,
    });

    const schemaMissing = /quoted_amount|quote_status|quote_published_at|artwork_status|payment_status|payment_review_note|payment_rejected_at|payment_selected_amount|payment_type|payment_method|payment_verified_by|schema cache|could not find/i.test(String(error?.message || ""));
    sendJson(response, schemaMissing ? 503 : 500, {
      ok: false,
      error: schemaMissing
        ? "customer action fields are not ready"
        : "customer action update failed",
    });
  }
}

async function getAuthorizedAdmin(supabase, token) {
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) return null;

  const adminUser = await readAdminUser(supabase, userData.user.id);
  return normalizeAdminUser(adminUser);
}

async function readAdminUser(supabase, userId) {
  const query = (select) => supabase
    .from("admin_users")
    .select(select)
    .eq("user_id", userId)
    .maybeSingle();

  const { data, error } = await query("id,user_id,role,is_active");
  if (!error) return data;
  if (!isMissingAdminProfileColumn(error)) throw error;

  const fallback = await query("id,user_id,role");
  if (fallback.error) throw fallback.error;
  return fallback.data;
}

function normalizeAdminUser(adminUser) {
  if (!adminUser || adminUser.is_active === false) return null;
  const role = String(adminUser.role || "").trim().toLowerCase();
  return { ...adminUser, role };
}

async function resolveCustomerActionAccess(supabase, adminUser, actionOrAsset) {
  const inquiriesAccess = await getEffectiveModuleAccess(supabase, adminUser, "inquiries");
  if (inquiriesAccess.allowed) return inquiriesAccess;

  if (DESIGN_ARTWORK_ACTIONS.has(actionOrAsset) || DESIGN_ARTWORK_ASSETS.has(actionOrAsset)) {
    const designAccess = await getEffectiveModuleAccess(supabase, adminUser, "design_artwork");
    if (designAccess.allowed) return designAccess;
  }

  return requireEffectiveModuleAccess(supabase, adminUser, "inquiries");
}

function enforceTemporaryDesignArtworkBoundary(access, adminUser, actionOrAsset, inquiry) {
  if (access?.module !== "design_artwork" || adminUser?.role !== "staff") {
    return { ok: true };
  }

  if (!DESIGN_ARTWORK_ACTIONS.has(actionOrAsset) && !DESIGN_ARTWORK_ASSETS.has(actionOrAsset)) {
    return { ok: false, status: 403, error: "Design & Artwork action is restricted." };
  }

  if (String(inquiry?.assigned_user_id || "").toLowerCase() !== String(adminUser?.user_id || "").toLowerCase()) {
    return { ok: false, status: 404, error: "inquiry not found" };
  }

  if (String(inquiry?.artwork_status || "").toLowerCase() === "approved" || inquiry?.artwork_approved_at) {
    return { ok: false, status: 403, error: "Approved artwork is restricted." };
  }

  return { ok: true };
}

function isMissingAdminProfileColumn(error) {
  return /is_active|42703|schema cache|could not find/i.test(String(error?.message || error || ""));
}

export function buildUpdates(action, body, inquiry, now, adminUser = null) {
  if (isProductionActive(inquiry.production_stage)) return null;

  const quoteValues = getQuoteValues(body);
  const proofPath = cleanText(body.proofPath, 500);
  const confirmedAmount = getMoney(body.confirmedAmount);
  const paymentReviewNote = cleanText(body.paymentReviewNote, 1000);
  const dueDate = cleanDate(body.dueDate);

  if (action === "mark_artwork_under_review") {
    if (!["submitted", "under_review", "revision_requested"].includes(String(inquiry.artwork_status || ""))) return null;
    return { artwork_status: "under_review" };
  }

  if (action === "mark_artwork_usable") {
    if (!["submitted", "under_review", "revision_requested"].includes(String(inquiry.artwork_status || ""))) return null;
    return { artwork_status: "submitted", artwork_revision_request: null };
  }

  if (action === "request_new_artwork") {
    return { artwork_status: "missing" };
  }

  if (action === "finalize_artwork_proof_upload") {
    if (!isValidProofPath(proofPath, inquiry.id)) return null;
    return { artwork_url: proofPath, artwork_status: "under_review" };
  }

  if (action === "publish_artwork") {
    if (inquiry.quote_status !== "approved" || !isValidProofPath(String(inquiry.artwork_url || ""), inquiry.id)) return null;
    return { artwork_status: "approval_required", artwork_revision_request: null };
  }

  if (action === "approve_artwork") {
    if (!ARTWORK_APPROVAL_ROLES.has(String(adminUser?.role || "").trim().toLowerCase())) {
      return { error: "owner or admin access required" };
    }
    if (inquiry.quote_status !== "approved" || String(inquiry.artwork_status || "") === "revision_requested") return null;
    return {
      artwork_status: "approved",
      artwork_approved_at: inquiry.artwork_approved_at || now,
      artwork_revision_request: null,
    };
  }

  if (action === "set_due_date") {
    if (!dueDate) return { error: "enter an agreed due date" };
    return { due_date: dueDate };
  }

  if (["save_quote_draft", "revise_quote", "mark_quote_pending", "publish_quote"].includes(action)) {
    const quoteError = getQuoteValidationError(action, body, inquiry);
    if (quoteError) return { error: quoteError };

    const currentQuoteValues = getQuoteValues(body, { allowAmountDueFallback: true });
    if (!currentQuoteValues) return { error: "enter a valid quoted amount" };

    return {
      ...currentQuoteValues,
      quote_status: action === "publish_quote" ? "ready" : "pending",
      quote_published_at: action === "publish_quote" ? now : null,
      quote_sent_at: action === "publish_quote" ? now : inquiry.quote_sent_at,
      status: action === "publish_quote" ? "sent" : inquiry.status,
      next_action: action === "publish_quote" ? "Quote sent - wait for customer response" : inquiry.next_action,
      quote_change_request: action === "publish_quote" ? null : inquiry.quote_change_request,
    };
  }
  if (action === "require_payment") {
    const amountDue = getMoney(body.amountDue);
    const paymentInstructions = cleanText(body.paymentInstructions, 2000);
    const paymentLabel = cleanText(body.paymentLabel, 120);
    if (!paymentInstructions) return { error: "enter payment instructions" };
    if (inquiry.quote_status !== "approved" || inquiry.artwork_status !== "approved" || !Number.isFinite(amountDue) || amountDue <= 0 || ["required", "proof_submitted", "under_review", "confirmed"].includes(String(inquiry.payment_status || ""))) return null;
    return { amount_due: amountDue, payment_label: paymentLabel || null, payment_instructions: paymentInstructions, payment_status: "required", payment_review_note: null, payment_rejected_at: null, updated_at: now };
  }

  if (action === "mark_payment_under_review") {
    if (!inquiry.payment_proof_path || !["proof_submitted", "under_review"].includes(String(inquiry.payment_status || ""))) return null;
    return paymentReviewNote
      ? { payment_status: "under_review", payment_review_note: paymentReviewNote }
      : { payment_status: "under_review" };
  }

  if (action === "request_new_payment_proof") {
    if (
      inquiry.quote_status !== "approved"
      || inquiry.artwork_status !== "approved"
      || !["required", "proof_submitted", "under_review", "correction_required"].includes(String(inquiry.payment_status || ""))
    ) return null;
    if (paymentReviewNote.length < 5) return { error: "receipt request reason required" };
    return { payment_status: "correction_required", payment_review_note: paymentReviewNote, payment_rejected_at: now };
  }

  if (action === "confirm_payment") {
    if (
      inquiry.quote_status !== "approved"
      || inquiry.artwork_status !== "approved"
      || !inquiry.payment_proof_path
      || !["proof_submitted", "under_review"].includes(String(inquiry.payment_status || ""))
      || !Number.isFinite(confirmedAmount)
      || confirmedAmount <= 0
    ) return null;

    const confirmation = getConfirmedPaymentState(inquiry, confirmedAmount);
    if (!confirmation.ok) return { error: confirmation.error };

    return {
      payment_status: confirmation.status,
      payment_confirmed_amount: confirmedAmount,
      payment_confirmed_at: now,
      payment_verified_amount: confirmedAmount,
      payment_verified_at: now,
      payment_verified_by: adminUser?.user_id || null,
      amount_due: confirmation.remainingBalance,
      payment_review_note: null,
      payment_rejected_at: null,
    };
  }

  if (action === "confirm_cash_payment") {
    if (
      inquiry.quote_status !== "approved"
      || inquiry.artwork_status !== "approved"
      || !["pay_at_shop", "payment_pending_at_shop"].includes(String(inquiry.payment_status || ""))
    ) return null;
    const cashAmount = Number.isFinite(confirmedAmount) && confirmedAmount > 0 ? confirmedAmount : Number(inquiry.quoted_amount);
    const confirmation = getConfirmedPaymentState(inquiry, cashAmount);
    if (!confirmation.ok) return { error: confirmation.error };
    return {
      payment_method: inquiry.payment_method || "cash",
      payment_type: confirmation.paymentType,
      payment_status: confirmation.status,
      payment_selected_amount: cashAmount,
      payment_confirmed_amount: cashAmount,
      payment_confirmed_at: now,
      payment_verified_amount: cashAmount,
      payment_verified_at: now,
      payment_verified_by: adminUser?.user_id || null,
      amount_due: confirmation.remainingBalance,
      payment_review_note: null,
      payment_rejected_at: null,
    };
  }

  return null;
}

function isProductionActive(value) {
  return ["printing", "embroidery", "screen_printing", "qc", "ready", "in_production", "qc_finishing", "ready_for_fulfillment", "completed"].includes(String(value || ""));
}

function getQuoteValues(body, options = {}) {
  const quotedAmount = getMoney(body.quotedAmount);
  const amountDueText = String(body.amountDue ?? "").trim();
  const amountDue = amountDueText || !options.allowAmountDueFallback
    ? getMoney(body.amountDue)
    : quotedAmount;
  const quoteBreakdown = cleanText(body.quoteBreakdown, 5000);
  const quoteNotes = cleanText(body.quoteNotes, 2000);
  const quoteValidUntil = cleanDate(body.quoteValidUntil);
  const paymentLabel = cleanText(body.paymentLabel, 120);
  const paymentInstructions = cleanText(body.paymentInstructions, 2000);

  if (!Number.isFinite(quotedAmount) || quotedAmount < 0 || !Number.isFinite(amountDue) || amountDue < 0) return null;

  return {
    quoted_amount: quotedAmount,
    amount_due: amountDue,
    quote_breakdown: quoteBreakdown || null,
    quote_notes: quoteNotes || null,
    quote_valid_until: quoteValidUntil,
    payment_label: paymentLabel || null,
    payment_instructions: paymentInstructions || null,
  };
}

function getQuoteValidationError(action, body, inquiry) {
  const quotedAmountText = String(body.quotedAmount ?? "").trim();
  const amountDueText = String(body.amountDue ?? "").trim();
  const quotedAmount = getMoney(quotedAmountText);
  const amountDue = amountDueText ? getMoney(amountDueText) : quotedAmount;
  const quoteValidUntil = cleanDate(body.quoteValidUntil);

  if (["publish_quote"].includes(action) && (!Number.isFinite(quotedAmount) || quotedAmount <= 0)) {
    return "enter a valid quoted amount";
  }

  if (quotedAmountText && (!Number.isFinite(quotedAmount) || quotedAmount < 0)) {
    return "enter a valid quoted amount";
  }

  if (amountDueText && (!Number.isFinite(amountDue) || amountDue < 0)) {
    return "enter a valid amount due";
  }

  const structuredError = validatePlacementQuoteTotals(body, inquiry, quotedAmount, amountDue);
  if (structuredError) return structuredError;

  if (String(body.quoteValidUntil || "").trim() && !quoteValidUntil) {
    return "enter a valid quote validity date";
  }

  if (quoteValidUntil && isPastDate(quoteValidUntil)) {
    return "quote validity date has expired";
  }


  return "";
}

// Guided costing emits four columns. Keep legacy free-form/three-column quotes
// supported, but do not let a saved itemized quote silently diverge from its total.
function validatePlacementQuoteTotals(body, inquiry, quotedAmount, amountDue) {
  const text = String(body.quoteBreakdown || "").trim();
  const looksItemized = value => /\|\s*PHP\s+[^\r\n|]+\|\s*PHP\s+/i.test(String(value || ""));
  if (!looksItemized(text) && !looksItemized(inquiry.quote_breakdown)) return "";
  const error = "Quotation breakdown and total do not match. Review itemized prices before saving or sending.";
  const amountToCents = value => {
    if (!Number.isFinite(value)) return NaN;
    const cents = Math.round(value * 100);
    return Number.isSafeInteger(cents) && Math.abs(value * 100 - cents) < 0.00001 ? cents : NaN;
  };
  const quotedCents = amountToCents(quotedAmount);
  const dueCents = amountToCents(amountDue);
  let sum = 0;
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([^|]+)\|\s*(\d+)\s+(?:pcs?|service)\s*\|\s*PHP\s+(\d+(?:\.\d{1,2})?)\s*\|\s*PHP\s+(\d+(?:\.\d{1,2})?)\s*$/i);
    if (!match || !match[1].trim()) return error;
    const qty = Number(match[2]);
    const unit = amountToCents(Number(match[3]));
    const lineTotal = amountToCents(Number(match[4]));
    if (!Number.isSafeInteger(qty) || qty <= 0 || !Number.isSafeInteger(unit) ||
        !Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(qty * unit) ||
        lineTotal !== qty * unit) return error;
    sum += lineTotal;
    if (!Number.isSafeInteger(sum)) return error;
  }
  if (text.length > 5000 || !Number.isSafeInteger(quotedCents) || quotedCents !== sum || dueCents !== sum) return error;
  return "";
}

function isPastDate(dateText) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(`${dateText}T00:00:00`);
  return !Number.isFinite(date.getTime()) || date < today;
}
async function handleAssetRequest(request, response, supabase, inquiryReference, access, adminUser) {
  const asset = getRequestedAsset(request);
  const { data: inquiry, error } = await supabase
    .from("ops_inquiries")
    .select("id,assigned_user_id,artwork_status,artwork_url,payment_proof_path")
    .eq("id", inquiryReference)
    .maybeSingle();

  if (error) throw error;
  if (!inquiry) {
    sendJson(response, 404, { ok: false, error: "inquiry not found" });
    return;
  }

  const boundary = enforceTemporaryDesignArtworkBoundary(access, adminUser, asset, inquiry);
  if (!boundary.ok) {
    sendJson(response, boundary.status, { ok: false, error: boundary.error });
    return;
  }

  let path = "";
  let uploadedAt = "";
  if (asset === "artwork-proof") {
    path = String(inquiry.artwork_url || "");
  } else if (asset === "payment-proof") {
    path = String(inquiry.payment_proof_path || "");
  } else if (asset === "customer-artwork") {
    const customerArtwork = await findCustomerArtworkPath(supabase, inquiry);
    path = customerArtwork.path;
    uploadedAt = customerArtwork.uploadedAt;
  } else {
    sendJson(response, 400, { ok: false, error: "invalid asset request" });
    return;
  }

  if (!path) {
    sendJson(response, 404, { ok: false, error: "file not available" });
    return;
  }

  if (/^https:\/\//i.test(path)) {
    sendJson(response, 200, { ok: true, signedUrl: path, uploadedAt });
    return;
  }

  const { data: signed, error: signedError } = await supabase.storage
    .from(ARTWORK_BUCKET)
    .createSignedUrl(path, SIGNED_URL_EXPIRES_IN_SECONDS);

  if (signedError || !signed?.signedUrl) throw signedError || new Error("Signed URL missing.");
  sendJson(response, 200, { ok: true, signedUrl: signed.signedUrl, uploadedAt });
}

function getRequestedAsset(request) {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  return String(url.searchParams.get("asset") || "");
}

async function findCustomerArtworkPath(supabase, inquiry) {
  const currentPath = String(inquiry.artwork_url || "");
  if (/^https:\/\//i.test(currentPath) && !currentPath.includes("/proofs/")) {
    return { path: currentPath, uploadedAt: "" };
  }

  const { data: files, error } = await supabase.storage
    .from(ARTWORK_BUCKET)
    .list(inquiry.id, { limit: 100 });

  if (error) throw error;

  const availableFiles = (Array.isArray(files) ? files : [])
    .filter((file) => file?.id && file?.name)
    .sort((a, b) => getFileTime(b) - getFileTime(a));
  const currentName = currentPath ? currentPath.split("/").pop() : "";
  const selected = availableFiles.find((file) => file.name === currentName) || availableFiles[0];

  return selected
    ? {
        path: currentPath && !currentPath.includes("/proofs/") ? currentPath : `${inquiry.id}/${selected.name}`,
        uploadedAt: selected.updated_at || selected.created_at || selected.last_accessed_at || "",
      }
    : { path: "", uploadedAt: "" };
}

function getSafeInquiry(row) {
  return {
    id: row.id,
    quotedAmount: numberOrNull(row.quoted_amount),
    amountDue: numberOrNull(row.amount_due),
    quoteStatus: cleanText(row.quote_status, 80),
    quoteApprovedAt: cleanText(row.quote_approved_at, 80),
    quotePublishedAt: cleanText(row.quote_published_at, 80),
    quoteChangeRequest: cleanText(row.quote_change_request, 1000),
    quoteBreakdown: cleanText(row.quote_breakdown, 5000),
    quoteNotes: cleanText(row.quote_notes, 2000),
    quoteValidUntil: cleanText(row.quote_valid_until, 40),
    dueDate: cleanText(row.due_date, 40),
    quoteSentAt: cleanText(row.quote_sent_at, 80),
    status: cleanText(row.status, 80),
    next: cleanText(row.next_action, 500),
    updatedAt: cleanText(row.updated_at, 80),
    artworkStatus: cleanText(row.artwork_status, 80),
    artworkApprovedAt: cleanText(row.artwork_approved_at, 80),
    artworkRevisionRequest: cleanText(row.artwork_revision_request, 1000),
    paymentStatus: cleanText(row.payment_status, 80),
    paymentMethod: cleanText(row.payment_method, 80),
    paymentType: cleanText(row.payment_type, 80),
    paymentSelectedAmount: numberOrNull(row.payment_selected_amount),
    paymentReference: cleanText(row.payment_reference, 120),
    paymentCustomerNote: cleanText(row.payment_customer_note, 1000),
    paymentReceiptFilename: cleanText(row.payment_receipt_filename, 180),
    paymentReceiptContentType: cleanText(row.payment_receipt_content_type, 120),
    paymentReceiptSize: numberOrNull(row.payment_receipt_size),
    paymentVerifiedAmount: numberOrNull(row.payment_verified_amount),
    paymentVerifiedAt: cleanText(row.payment_verified_at, 80),
    paymentVerifiedBy: cleanText(row.payment_verified_by, 80),
    paymentLabel: cleanText(row.payment_label, 120),
    paymentInstructions: cleanText(row.payment_instructions, 2000),
    paymentProofSubmittedAt: cleanText(row.payment_proof_submitted_at, 80),
    paymentConfirmedAt: cleanText(row.payment_confirmed_at, 80),
    paymentConfirmedAmount: numberOrNull(row.payment_confirmed_amount),
    paymentReviewNote: cleanText(row.payment_review_note, 1000),
    paymentRejectedAt: cleanText(row.payment_rejected_at, 80),
  };
}

async function readJsonBody(request) {
  if (request.body && typeof request.body === "object" && !Buffer.isBuffer(request.body)) return request.body;

  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  if (!chunks.length) return {};

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

function getInquiryReference(request) {
  const queryId = Array.isArray(request.query?.id) ? request.query.id[0] : request.query?.id;
  if (queryId) return String(queryId).trim().toUpperCase();

  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  const match = url.pathname.match(/^\/api\/inquiries\/([^/]+)\/customer-actions\/?$/);
  return match ? decodeURIComponent(match[1]).trim().toUpperCase() : "";
}

function getBearerToken(request) {
  const authorization = request.headers.authorization || request.headers.Authorization || "";
  const match = String(authorization).match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function isValidInquiryReference(value) {
  return /^[A-Z0-9][A-Z0-9_-]{2,79}$/.test(value);
}

function getMoney(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.trim().replace(/,/g, "");
    if (normalized && Number.isFinite(Number(normalized))) return Number(normalized);
  }
  return NaN;
}

export function getConfirmedPaymentState(inquiry, amount) {
  const total = Number(inquiry.quoted_amount);
  if (!Number.isFinite(total) || total <= 0) return { ok: false, error: "valid quote total required" };
  const roundedAmount = roundMoney(amount);
  const fullAmount = roundMoney(total);
  const downAmount = depositCents(total) / 100;
  const paymentType = String(inquiry.payment_type || "").trim().toLowerCase();
  const selectedAmount = Number(inquiry.payment_selected_amount);
  const hasSelectedAmount = Number.isFinite(selectedAmount) && selectedAmount > 0;

  if (amountsMatch(roundedAmount, fullAmount)) {
    return { ok: true, status: "paid", paymentType: "full", remainingBalance: 0 };
  }
  if (amountsMatch(roundedAmount, downAmount)) {
    if (paymentType && !["down_payment", "shop"].includes(paymentType)) {
      return { ok: false, error: "confirmed amount must match the selected payment type" };
    }
    if (hasSelectedAmount && !amountsMatch(selectedAmount, downAmount)) {
      return { ok: false, error: "confirmed amount must match the selected payment amount" };
    }
    return {
      ok: true,
      status: "down_payment_confirmed",
      paymentType: "down_payment",
      remainingBalance: roundMoney(fullAmount - downAmount),
    };
  }
  return { ok: false, error: "confirmed amount must match the 70% down payment or full quote total" };
}

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function amountsMatch(left, right) {
  return Math.abs(roundMoney(left) - roundMoney(right)) <= 0.009;
}
function numberOrNull(value) {
  const number = getMoney(value);
  return Number.isFinite(number) ? number : null;
}

function cleanDate(value) {
  const text = cleanText(value, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(text + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : null;
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function sanitizeFilename(filename) {
  const normalized = filename.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  return normalized.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "") || "artwork-proof";
}

function getExtension(filename) {
  const match = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : "";
}

function isValidProofPath(path, inquiryReference) {
  return path.startsWith(`${inquiryReference}/proofs/`) && PROOF_EXTENSIONS.has(getExtension(path));
}

function getFileTime(file) {
  return Date.parse(file.updated_at || file.created_at || file.last_accessed_at || "") || 0;
}

function sendJson(response, statusCode, payload) {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
}
