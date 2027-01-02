import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../src/services/adminOverview.js", import.meta.url), "utf8");
const context = {
  isSupabaseReady: () => true,
  getCurrentAdminAuthSession: async () => ({ access_token: "test" }),
  getAdminInventory: async () => ({}),
  getPurchaseOrders: async () => ({}),
  adminCapabilities: async () => ({pos:true}),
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

// Synthetic grouped imports and a correction on a live POS day.
failed = false;
refunds = [15];
context.executeSupabaseRpcWithAuth = async (name, args, token) => {
  assert.equal(token, "test");
  if (name === "pos_retail_history_v1") return [
    {d:yesterday, qty:3, amount:75}, {d:today, qty:1, amount:12},
    {d:"2001-01-01", amount:1000},
  ];
  assert.equal(name,"sales_reconciliation_v2");
  assert.equal(args.p_end,today);
  return context.dayKeys(30).map(d=>({d,amount:d===today?45:0,deposits:d===today?10:0}));
};
const combined = await context.getAdminOverviewSnapshot();
const weekly = combined.sales.periods["7D"];
assert.equal(weekly.net, 18409 + 100 - 15 + 75 + 12);
assert.equal(weekly.total, weekly.net + 45);
assert.equal(weekly.deposits, 10);
assert.equal(combined.sales.hourly[0].value, 85);
assert.match(combined.salesToday.note, /1 transaction/);
assert.equal(combined.sales.monthly.at(-1).value, 97);
assert.equal(combined.sales.rows.at(-2).value, 18484);
await assert.rejects(context.getOverviewMonth("2026-13"));
context.executeSupabaseRpcWithAuth = async () => { throw Error("Access denied"); };
const fallback = await context.getAdminOverviewSnapshot();
assert.equal(fallback.sales.periods["7D"].total, null);
assert.equal(fallback.sales.periods["7D"].historyOK, false);
assert.equal(fallback.sales.weekTotal, 18494);
console.log("Grouped history, deposits and access fallback passed");
const receipt=(id,total,cost)=>({id,total,status:"COMPLETED",sale_lines:[{quantity:2,line_total:total,product_name_snapshot:"Synthetic",product_variants:{unit_cost:cost}}]});
const receipts=[receipt(1,500,100),receipt(2,200,0)];
const refund=(i,amount)=>({sale_id:i+1,amount,sale_returns:{sale_return_lines:[{line_refund_total:amount,sale_lines:receipts[i].sale_lines[0]}]}});
const profit=context.posProfit([...receipts,{status:"VOIDED",total:500}],[refund(0,100),refund(1,10)]);
assert.equal(profit.net,400);
assert.equal(profit.cost,200);
assert.equal(profit.margin,50);
assert.equal(profit.omitted,190);
assert.equal(profit.excluded,1);
assert.equal(context.posProfit([receipt(1,50,30)],[]).gross,-10);
assert.equal(context.posProfit([],[]).margin,null);
assert.throws(()=>context.posProfit([],[{amount:2}]));
console.log("POS cost coverage, refund allocation and losses passed");
const variant=(name,cost)=>({products:{name},unit_cost:cost,product_id:name});
const imported=(item,qty,total)=>({item,qty,total});
const combinedRetail=context.retailProfit(profit,[
  imported("BOXTEE 490",2,980),imported("TRRY 350",1,350),
  imported("TRRY 438",1,438),imported("Unknown",1,10),imported("Ambiguous",1,20)
],[variant("TRRY - 490",250),variant("TRRY - 350",175),variant("TRRY - 438",230),
  variant("Ambiguous",5),variant("Ambiguous",8),variant("Ambiguous",8)]);
assert.equal(combinedRetail.total,2388);
assert.equal(combinedRetail.net,2168);
assert.equal(combinedRetail.cost,1105);
assert.equal(combinedRetail.gross,1063);
assert.equal(combinedRetail.omitted,220);
assert.equal(context.retailProfit(profit,null,[]).total,null);
assert.equal(context.retailProfit(profit,[imported("A",1,30)],null).total,620);
console.log("Historical retail coverage, ambiguity and fallback passed");

