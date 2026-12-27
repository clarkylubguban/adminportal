import assert from "node:assert/strict";
import {
  quotePurchaseLine,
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

const film = {baseUnit:"mm",purchaseUnit:"m",unitsPerPurchaseUnit:1000,onHandBase:100000,inventoryValue:3000};
assert.deepEqual(quotePurchaseLine(film,"50","36","price"),{total:"1800",price:"36",unit:"m",after:150000,average:32});
assert.deepEqual(quotePurchaseLine({...film,purchaseUnit:"roll",unitsPerPurchaseUnit:100000},"2","31.5","price"),
 {total:"6300",price:"31.5",unit:"m",after:300000,average:31});
assert.equal(quotePurchaseLine(film,"3","100","total").total,"100");
assert.equal(quotePurchaseLine(film,"3","100","total").price,"33.333333");
assert.equal(quotePurchaseLine(film,"0.125","0.08","price").total,"0.01");
assert.equal(quotePurchaseLine(film,"1.001","30","price").total,"30.03");
assert.equal(quotePurchaseLine(film,"5","0","price").total,"0");
assert.throws(()=>quotePurchaseLine(film,"0","10","price"));
assert.throws(()=>quotePurchaseLine(film,"2","-1","price"));
assert.throws(()=>quotePurchaseLine(film,"0.0001","2","price"));
assert.equal(quotePurchaseLine({...film,purchaseUnit:"kg",baseUnit:"g"},"5","374.2","price").total,"1871");
console.log("Inline price, total and weighted-average tests passed.");
