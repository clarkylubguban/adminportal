import assert from "node:assert/strict";
import {
  calculateWeightedAverageCost,
  convertPurchaseQuantityToBase,
  normalizeMaterialUnitConfig,
  validateMaterialUnitConfig,
} from "../src/services/adminMaterials.js";

assert.equal(convertPurchaseQuantityToBase(1.25, 1000), 1250);
assert.equal(convertPurchaseQuantityToBase(2.5, 1000), 2500);
assert.throws(() => convertPurchaseQuantityToBase(0.0001, 1000), /represented/);
assert.throws(() => convertPurchaseQuantityToBase(1, 0), /positive whole number/);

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
