import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source = readFileSync(new URL("../src/opexPanel.js", import.meta.url),"utf8");
const {estimate} = await import("data:text/javascript;base64,"+Buffer.from(source.replace(/^import .*;$/m,"")).toString("base64"));
const plan={rent:500,payroll:1000,power:200,internet:100,software:100,utilities:100,days:20,margin:50};
const stats={approved:100,excluded:100,pending:200};
assert.deepEqual(estimate(plan,stats),{recurring:2000,total:2100,monthly:4200,daily:210});
assert.deepEqual(estimate(plan,null),{recurring:2000});
assert.equal(estimate({...plan,days:30,margin:40},stats).daily,175);
assert.equal(estimate({...plan,margin:33},stats).daily,319);
for (const change of [{margin:0},{margin:101},{days:0},{days:2.2},{days:32},{rent:-1},{power:NaN}])
  assert.equal(estimate({...plan,...change},stats),null);
console.log("OPEX calculations and input validation passed");
