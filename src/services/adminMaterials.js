import {
  executeSupabaseSchemaRpcWithAuth,
  getSupabaseConfig,
  isSupabaseReady,
  readSupabaseTableWithAuth,
  writeSupabaseTableWithAuth,
} from "../lib/supabaseClient.js";

export const PHASE_5A_STAGING_PROJECT_REF = "fszkypwovpdthqfobxrk";
export const MATERIAL_PRODUCTS_TABLE = "products";
export const MATERIAL_VARIANTS_TABLE = "product_variants";
export const MATERIAL_UNITS_TABLE = "material_unit_configs";
export const MATERIAL_COST_BALANCES_TABLE = "material_cost_balances";
export const MATERIAL_COST_HISTORY_TABLE = "material_purchase_cost_history";
export const MATERIAL_RECEIVE_RPC_SCHEMA = "trry_api";
export const MATERIAL_RECEIVE_RPC = "receive_material_stock_total";

export async function getMaterialLibrary(authSession) {
  if (!isSupabaseReady()) return { materials: [], locations: [], status: "empty", source: "local", error: null };
  try {
    const token = getAccessToken(authSession);
    const [products, variants, units, balances, costs, history, locations, suppliers, editRows] = await Promise.all([
      readSupabaseTableWithAuth(MATERIAL_PRODUCTS_TABLE, { select: "*", product_type: "eq.MATERIAL_SUPPLY", archived_at: "is.null", order: "name.asc" }, token),
      readSupabaseTableWithAuth(MATERIAL_VARIANTS_TABLE, { select: "*", archived_at: "is.null", order: "created_at.asc" }, token),
      readSupabaseTableWithAuth(MATERIAL_UNITS_TABLE, { select: "*" }, token),
      readSupabaseTableWithAuth("inventory_balances", { select: "*" }, token),
      readSupabaseTableWithAuth(MATERIAL_COST_BALANCES_TABLE, { select: "*" }, token),
      readSupabaseTableWithAuth(MATERIAL_COST_HISTORY_TABLE, { select: "variant_id" }, token),
      readSupabaseTableWithAuth("inventory_locations", { select: "*", active: "eq.true" }, token),
      readSupabaseTableWithAuth("suppliers", { select: "id,name", active: "eq.true", archived_at: "is.null", order: "name.asc" }, token),
      executeSupabaseSchemaRpcWithAuth(MATERIAL_RECEIVE_RPC_SCHEMA,"material_edit_rows",{},token),
    ]);
    const productById = new Map((products ?? []).map(row => [row.id, row]));
    const unitByVariant = new Map((units ?? []).map(row => [row.variant_id, row]));
    const costByVariant = new Map((costs ?? []).map(row => [row.variant_id, row]));
    const historyCountByVariant = new Map();
    for (const row of history ?? []) historyCountByVariant.set(row.variant_id, (historyCountByVariant.get(row.variant_id) ?? 0) + 1);
    const materialVariants = (variants ?? []).filter(row => productById.has(row.product_id));
    const materials = materialVariants.map(variant => {
      const product = productById.get(variant.product_id);
      const unit = unitByVariant.get(variant.id) ?? null;
      const cost = costByVariant.get(variant.id) ?? null;
      const locationBalances = (balances ?? []).filter(b => b.variant_id === variant.id);
      const onHandBase = locationBalances.reduce((sum, b) => sum + Number(b.quantity_on_hand ?? 0), 0);
      return {
        productId: product.id,
        variantId: variant.id,
        name: product.name ?? "",
        code: product.product_code ?? variant.sku ?? "",
        sku: variant.sku ?? "",
        categoryId: product.category_id ?? "",
        baseUnit: unit?.base_unit ?? "",
        purchaseUnit: unit?.purchase_unit ?? "",
        unitsPerPurchaseUnit: unit?.units_per_purchase_unit ?? null,
        onHandBase,
        edit: editRows?.[variant.id] ?? null,
        stockByLocation: Object.fromEntries(locationBalances.map(b=>[b.location_id,b.quantity_on_hand])),
        averageCostPerBaseUnit: cost?.cost_status === "CURRENT" ? Number(cost.average_cost_per_base_unit) : null,
        inventoryValue: cost?.cost_status === "CURRENT" ? Number(cost.inventory_value) : null,
        costStatus: cost?.cost_status ?? (onHandBase > 0 ? "NEEDS_RECONCILIATION" : "NOT_COSTED"),
        hasPurchaseHistory: (historyCountByVariant.get(variant.id) ?? 0) > 0,
        baseUnitLocked: Boolean(cost) || onHandBase > 0 || (historyCountByVariant.get(variant.id) ?? 0) > 0,
        readinessStatus: product.readiness_status,
        purchasable: product.purchasable === true,
        active: product.active !== false && variant.active !== false,
      };
    }).sort((a,b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code));
    return { materials, suppliers: suppliers ?? [], locations: locations ?? [], status: materials.length ? "success" : "empty", source: "supabase", error: null };
  } catch (error) {
    console.error("Unable to load Raw Material Library.", error);
    return { materials: [], locations: [], status: "error", source: "supabase", error };
  }
}

export async function createRawMaterial({ name, unit }, session) {
  assertMaterialProject();
  return executeSupabaseSchemaRpcWithAuth(MATERIAL_RECEIVE_RPC_SCHEMA, "create_raw_material", {
    p_name: name.trim(), p_unit: unit,
  }, getAccessToken(session));
}

export async function saveMaterialUnitConfig(config, authSession) {
  assertMaterialProject();
  const normalized = normalizeMaterialUnitConfig(config);
  const error = validateMaterialUnitConfig(normalized);
  if (error) throw new Error(error);
  return writeSupabaseTableWithAuth(MATERIAL_UNITS_TABLE, {
    method: "POST",
    params: { on_conflict: "variant_id" },
    body: {
      variant_id: normalized.variantId,
      base_unit: normalized.baseUnit,
      purchase_unit: normalized.purchaseUnit,
      units_per_purchase_unit: normalized.unitsPerPurchaseUnit,
      updated_by_user_id: authSession?.user?.id ?? null,
    },
    prefer: "resolution=merge-duplicates,return=representation",
  }, getAccessToken(authSession));
}

export async function receiveMaterialStock(payload, authSession) {
  assertMaterialProject();
  const normalized = normalizeMaterialReceipt(payload);
  const error = validateMaterialReceipt(normalized);
  if (error) throw new Error(error);
  return executeSupabaseSchemaRpcWithAuth(MATERIAL_RECEIVE_RPC_SCHEMA, MATERIAL_RECEIVE_RPC, {
    p_location_id: normalized.locationId,
    p_variant_id: normalized.variantId,
    p_purchase_quantity: normalized.purchaseQuantity,
    p_total_cost: normalized.totalPurchaseCost,
    p_supplier_id: normalized.supplierId || null,
    p_reference: normalized.reference || null,
    p_note: normalized.note || null,
    p_idempotency_key: normalized.idempotencyKey,
  }, getAccessToken(authSession));
}

export async function getMaterialPurchaseCostHistory(variantId, authSession) {
  if (!variantId) return [];
  return readSupabaseTableWithAuth(MATERIAL_COST_HISTORY_TABLE, {
    select: "id,variant_id,supplier_id,purchase_quantity,purchase_unit,base_quantity,base_unit,purchase_unit_cost,total_cost,base_unit_cost,reference,note,received_at",
    variant_id: `eq.${variantId}`,
    order: "received_at.desc",
  }, getAccessToken(authSession));
}

export function normalizeMaterialUnitConfig(config = {}) {
  return {
    variantId: String(config.variantId ?? "").trim(),
    baseUnit: String(config.baseUnit ?? "").trim().toLowerCase(),
    purchaseUnit: String(config.purchaseUnit ?? "").trim().toLowerCase(),
    unitsPerPurchaseUnit: Number(config.unitsPerPurchaseUnit),
  };
}

export function validateMaterialUnitConfig(config = {}) {
  if (!config.variantId) return "Choose a material variant.";
  if (!["pcs","g","ml","mm"].includes(config.baseUnit)) return "Base unit must be pcs, g, ml, or mm.";
  if (!config.purchaseUnit) return "Purchase unit is required.";
  if (!Number.isSafeInteger(config.unitsPerPurchaseUnit) || config.unitsPerPurchaseUnit <= 0) return "Conversion must be a positive whole number.";
  return "";
}

export function convertPurchaseQuantityToBase(quantity, unitsPerPurchaseUnit) {
  const purchaseQuantity = Number(quantity);
  const factor = Number(unitsPerPurchaseUnit);
  if (!Number.isFinite(purchaseQuantity) || purchaseQuantity <= 0) throw new Error("Purchase quantity must be greater than zero.");
  if (!Number.isSafeInteger(factor) || factor <= 0) throw new Error("Conversion must be a positive whole number.");
  const base = decimalMicros(quantity) * BigInt(factor);
  if (base % 1000000n || base > 2147483647n * 1000000n) throw new Error("Quantity cannot be represented in the configured base unit.");
  return Number(base / 1000000n);
}

function decimalMicros(value) {
  const match = /^(\d*)(?:\.(\d{0,6})0*)?$/.exec(String(value ?? "").trim());
  if (!match || !(match[1] || match[2])) throw new Error("Enter a nonnegative number with up to six decimal places.");
  return BigInt(match[1] || "0") * 1000000n + BigInt((match[2] || "").padEnd(6, "0"));
}

export function previewMaterialReceipt(quantity, total, factor) {
  const baseQuantity = convertPurchaseQuantityToBase(quantity, factor);
  const amount = decimalMicros(total);
  // Round once for display, matching PostgreSQL history precision.
  function divide(denominator, digits) {
    const scaled = amount * 10n ** BigInt(digits);
    return Number((scaled + denominator / 2n) / denominator) / 10 ** digits;
  }
  return {
    baseQuantity,
    unitCost: divide(decimalMicros(quantity), 6),
    baseCost: divide(BigInt(baseQuantity) * 1000000n, 8),
  };
}

export function calculateWeightedAverageCost(currentBaseQty, currentInventoryValue, receivedBaseQty, receivedTotalCost) {
  const oldQty = Number(currentBaseQty);
  const oldValue = Number(currentInventoryValue);
  const newQty = Number(receivedBaseQty);
  const newValue = Number(receivedTotalCost);
  if (![oldQty, oldValue, newQty, newValue].every(Number.isFinite) || oldQty < 0 || oldValue < 0 || newQty <= 0 || newValue < 0) {
    throw new Error("Invalid quantities or values for weighted-average costing.");
  }
  const quantity = oldQty + newQty;
  const inventoryValue = Number((oldValue + newValue).toFixed(6));
  return { quantityOnHandBase: quantity, inventoryValue, averageCostPerBaseUnit: Number((inventoryValue / quantity).toFixed(8)) };
}

function normalizeMaterialReceipt(payload = {}) {
  decimalMicros(payload.purchaseQuantity);
  decimalMicros(payload.totalPurchaseCost);
  return {
    locationId: String(payload.locationId ?? "").trim(),
    variantId: String(payload.variantId ?? "").trim(),
    purchaseQuantity: Number(payload.purchaseQuantity),
    totalPurchaseCost: String(payload.totalPurchaseCost).trim(),
    supplierId: String(payload.supplierId ?? "").trim(),
    reference: String(payload.reference ?? "").trim(),
    note: String(payload.note ?? "").trim(),
    idempotencyKey: String(payload.idempotencyKey ?? "").trim(),
  };
}

function validateMaterialReceipt(payload) {
  if (!payload.locationId) return "Choose an inventory location.";
  if (!payload.variantId) return "Choose a material.";
  if (!Number.isFinite(payload.purchaseQuantity) || payload.purchaseQuantity <= 0) return "Purchase quantity must be greater than zero.";
  if (!Number.isFinite(Number(payload.totalPurchaseCost)) || payload.totalPurchaseCost < 0) return "Enter a nonnegative total purchase cost.";
  if (payload.idempotencyKey.length < 16) return "A valid receipt idempotency key is required.";
  return "";
}

export function isMaterialEnvironment() {
  const { url } = getSupabaseConfig();
  return url === `https://${PHASE_5A_STAGING_PROJECT_REF}.supabase.co` ||
    (url === "https://wcgtwfctpnwgpglywvvx.supabase.co" && window.location?.origin === "https://admin.trryapparel.com");
}

function assertMaterialProject() {
  if (!isMaterialEnvironment()) {
    throw new Error("Material writes are locked outside the live Admin portal and staging.");
  }
}

function getAccessToken(authSession) {
  const token = typeof authSession === "string" ? authSession : authSession?.access_token;
  if (!token) throw new Error("Supabase auth session is required for Raw Materials.");
  return token;
}

export function materialWorkflow(d,session) {
  assertMaterialProject();
  return executeSupabaseSchemaRpcWithAuth(MATERIAL_RECEIVE_RPC_SCHEMA,"material_workflow",{d},getAccessToken(session));
}

// Prices for film are quoted per meter even if the invoice quantity is in rolls.
export function purchaseBasis(item) {
  return item.baseUnit === "mm"
    ? { unit: "m", factor: 1000 }
    : { unit: item.purchaseUnit === "l" ? "L" : item.purchaseUnit, factor: Number(item.unitsPerPurchaseUnit) };
}

function formatMicros(value) {
  return (value / 1000000n).toString() + ("." + (value % 1000000n).toString().padStart(6, "0")).replace(/\.?0+$/, "");
}

export function quotePurchaseLine(item, quantity, amount, mode) {
  const received = convertPurchaseQuantityToBase(quantity, item.unitsPerPurchaseUnit);
  const { unit, factor } = purchaseBasis(item);
  const input = decimalMicros(amount);
  const divide = (a,b) => (a + b / 2n) / b;
  const total = mode === "total" ? input : divide(input * BigInt(received), BigInt(factor));
  if (input > 0n && total === 0n) throw new Error("Purchase total is too small.");
  const price = mode === "total" ? divide(input * BigInt(factor), BigInt(received)) : input;
  const after = item.onHandBase + received;
  if (after > 2147483647) throw new Error("Quantity exceeds the stock limit.");
  const value = decimalMicros(item.inventoryValue ?? 0) + total;
  if (value >= 1000000000000000000n) throw new Error("Stock value exceeds the supported limit.");
  return {
    total: formatMicros(total), price: formatMicros(price), unit, after,
    average: Number(divide(value * BigInt(factor) * 100n, BigInt(after))) / 1e8,
  };
}

export function correctMaterialRow(d, session) {
  assertMaterialProject();
  return executeSupabaseSchemaRpcWithAuth(MATERIAL_RECEIVE_RPC_SCHEMA, "correct_material_row", {d}, getAccessToken(session));
}

export function materialCorrectionHistory(variant, session) {
  return executeSupabaseSchemaRpcWithAuth(MATERIAL_RECEIVE_RPC_SCHEMA, "material_correction_history", {p_variant:variant}, getAccessToken(session));
}

export function previewCorrection(row, edit) {
  const current = Number(row.balances[edit.location]);
  if (!Number.isInteger(current) || !row.qty) throw new Error("Refresh the inventory first.");
  const quantity = /^0+(?:\.0*)?$/.test(edit.qty) ? 0 : convertPurchaseQuantityToBase(edit.qty,row.factor);
  const after = row.qty + quantity - current;
  if (after > 2147483647) throw new Error("Stock limit exceeded.");
  const price = row.price == null ? null : Number(decimalMicros(edit.price)) / 1e6;
  let value = row.value;
  if (price !== row.price) {
    if (!row.retained || edit.location !== row.location) throw new Error("Select the latest receipt location to change its price.");
    const total = Math.round(price * row.received / row.factor * 1e6) / 1e6;
    value += (total - row.total) * row.retained;
  }
  value = Math.round(value * after / row.qty * 1e6) / 1e6;
  if (value < 0 || !Number.isFinite(value)) throw new Error("Check the price and quantity.");
  return {quantity,price,value,after,average:after ? Number((value*row.factor/after).toFixed(8)) : null,
    changed:quantity!==current || price!==row.price};
}
