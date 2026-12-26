import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../src/services/adminOverview.js", import.meta.url), "utf8");
const context = {
  isSupabaseReady: () => true,
  getCurrentAdminAuthSession: async () => ({ access_token: "test" }),
  getAdminInventory: async () => ({}),
  getPurchaseOrders: async () => ({}),
};
vm.runInNewContext(source.slice(source.indexOf("const MANILA_TIME_ZONE")).replaceAll("export ", ""), context);
const [today, yesterday] = context.dayKeys(2);
const stamp = day => day + "T00:10:00+08:00";
let failed = false;
let refunds = [160, 160];
context.readSupabaseTableWithAuth = async (table, params) => {
  if (table === "sales") {
    assert.equal(params.archived_at, "is.null");
    return [
      { status:"COMPLETED", total:18409, completed_at:stamp(yesterday) },
      { status:"VOIDED", total:1300, completed_at:stamp(yesterday) },
      { status:"COMPLETED", total:100, created_at:stamp(today) },
    ];
  }
  if (table !== "payment_reversals") return [];
  if (failed) throw Error("refund query failed");
  assert.equal(params.reversal_type, "eq.RETURN");
  assert.equal(params.status, "eq.COMPLETED");
  assert.equal(params["sales.status"], "eq.COMPLETED");
  assert.equal(params["sales.archived_at"], "is.null");
  return refunds.slice(+params.offset, +params.offset + 500).map(amount => ({
    amount, created_at:stamp(today)
  }));
};
const snapshot = await context.getAdminOverviewSnapshot();
assert.equal(snapshot.sales.weekTotal, 18189);
assert.equal(snapshot.sales.rows.at(-2).value, 18409);
assert.equal(snapshot.sales.monthly.at(-1).value, -220);
assert.equal(snapshot.sales.hourly[0].value, -220);
assert.match(snapshot.salesToday.note, /1 transaction/);
refunds = Array(501).fill(1);
assert.equal((await context.getAdminOverviewSnapshot()).sales.weekTotal, 18008);
failed = true;
assert.equal((await context.getAdminOverviewSnapshot()).sales.available, false);
console.log("Overview net sales checks passed");
