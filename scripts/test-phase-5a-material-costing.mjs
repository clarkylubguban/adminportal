import assert from "node:assert/strict";
import {
  receiveMaterialStock,
  isMaterialEnvironment,
  previewMaterialReceipt,
  calculateWeightedAverageCost,
  convertPurchaseQuantityToBase,
  normalizeMaterialUnitConfig,
  validateMaterialUnitConfig,
} from "../src/services/adminMaterials.js";

assert.equal(convertPurchaseQuantityToBase(1.25, 1000), 1250);
assert.equal(convertPurchaseQuantityToBase(2.5, 1000), 2500);
assert.throws(() => convertPurchaseQuantityToBase(0.0001, 1000), /represented/);
assert.throws(() => convertPurchaseQuantityToBase(1, 0), /positive whole number/);

assert.equal(convertPurchaseQuantityToBase(1.001, 1000), 1001);
assert.equal(convertPurchaseQuantityToBase(".125", 1000), 125);
assert.throws(() => convertPurchaseQuantityToBase(2147483648, 1), /represented/);
assert.throws(() => convertPurchaseQuantityToBase("0.0000001", 10000000), /six decimal/);
globalThis.window = { TRRY_ADMIN_ENV: { VITE_SUPABASE_URL: "https://fszkypwovpdthqfobxrk.supabase.co.invalid" } };
await assert.rejects(receiveMaterialStock({}), /locked/);
window.TRRY_ADMIN_ENV.VITE_SUPABASE_URL = "https://wcgtwfctpnwgpglywvvx.supabase.co";
window.location = { origin: "https://preview.vercel.app" };
await assert.rejects(receiveMaterialStock({}), /locked/);
window.location.origin = "https://admin.trryapparel.com";
assert.equal(isMaterialEnvironment(), true);
window.TRRY_ADMIN_ENV.VITE_SUPABASE_URL = "https://fszkypwovpdthqfobxrk.supabase.co";
await assert.rejects(receiveMaterialStock({ purchaseQuantity: 1, totalPurchaseCost: "" }), /nonnegative/);

assert.deepEqual(previewMaterialReceipt("5", "1850", 1000), {baseQuantity: 5000, unitCost: 370, baseCost: 0.37});
assert.deepEqual(previewMaterialReceipt("3", "100", 1000), {baseQuantity: 3000, unitCost: 33.333333, baseCost: 0.03333333});
assert.deepEqual(previewMaterialReceipt("1.25", "37.50", 1000), {baseQuantity: 1250, unitCost: 30, baseCost: 0.03});
assert.deepEqual(previewMaterialReceipt("2", "25", 1), {baseQuantity: 2, unitCost: 12.5, baseCost: 12.5});
assert.throws(() => previewMaterialReceipt("0", "100", 1000));
assert.throws(() => previewMaterialReceipt("0.5", "100", 1));
assert.throws(() => previewMaterialReceipt("1", "-1", 1000));

const average = calculateWeightedAverageCost(80, 6800, 40, 3400);
assert.deepEqual(average, {
  quantityOnHandBase: 120,
  inventoryValue: 10200,
  averageCostPerBaseUnit: 85,
});

const mixedPriceAverage = calculateWeightedAverageCost(80, 6400, 40, 4000);
assert.deepEqual(mixedPriceAverage, {
  quantityOnHandBase: 120,
  inventoryValue: 10400,
  averageCostPerBaseUnit: 86.66666667,
});

assert.equal(validateMaterialUnitConfig(normalizeMaterialUnitConfig({
  variantId: "variant-1", baseUnit: "g", purchaseUnit: "kg", unitsPerPurchaseUnit: 1000,
})), "");
assert.match(validateMaterialUnitConfig(normalizeMaterialUnitConfig({
  variantId: "variant-1", baseUnit: "g", purchaseUnit: "kg", unitsPerPurchaseUnit: 0,
})), /positive whole number/);

console.log("Phase 5A material unit and weighted-cost tests passed.");
