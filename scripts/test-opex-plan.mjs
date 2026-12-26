import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source = readFileSync(new URL("../src/opexPanel.js", import.meta.url),"utf8");
const {estimate,normalize,dailyPerformance} = await import("data:text/javascript;base64,"+Buffer.from(source.replace(/^import .*;$/m,"")).toString("base64"));
const plan={rent:500,payroll:1000,power:200,internet:100,software:100,utilities:100,days:20,margin:50};
const stats={approved:100,excluded:100,pending:200};
assert.deepEqual(estimate(plan,stats),{recurring:2000,extras:100,total:2100,monthly:4200,daily:210,cashDaily:210,cashMonthly:4200});
assert.deepEqual(estimate(plan,null),{recurring:2000});
assert.equal(estimate({...plan,days:30,margin:40},stats).daily,175);
assert.equal(estimate({...plan,margin:33},stats).daily,319);
for (const change of [{margin:0},{margin:101},{days:0},{days:2.2},{days:32},{rent:-1},{power:NaN}])
  assert.equal(estimate({...plan,...change},stats),null);
console.log("OPEX calculations and input validation passed");
const draft=normalize(plan);
draft.loan=500;
const fuel=draft.categories.find(c=>c.name==="Fuel");
fuel.amount=200;
const transport=amount=>({approved:amount,byCategory:{"exp-cat-trans":amount},pending:55,excluded:500});
assert.deepEqual(estimate(draft,transport(75)),{recurring:2200,extras:0,total:2200,monthly:4400,daily:220,cashMonthly:5400,cashDaily:270});
assert.equal(estimate(draft,transport(300)).total,2300);
const add=row=>({...draft,categories:[...draft.categories,row]});
assert.equal(estimate(add({...fuel,name:"Gas"}),transport(60)),null);
assert.equal(estimate(add({name:" rent ",amount:8,match:""}),stats),null);
assert.equal(estimate(add({name:"Events",amount:80,match:""}),transport(20)).total,2280);
assert.equal(estimate({...draft,loan:-1},stats),null);
assert.equal(estimate({...draft,categories:[]},transport(75)).total,75);
console.log("Loan separation, custom categories, archive and POS overlap passed");

const {mountSummary}=await import("data:text/javascript;base64,"+Buffer.from(source.replace(/^import .*;$/m,"")).toString("base64"));
const checkSummary=async (result,today=null,profit=null)=>{
  const nodes=new Map();
  const root={querySelector(selector){
    assert.ok(this.innerHTML.includes(selector.replace(/^\[|\]$/g,"")),selector);
    if(!nodes.has(selector)) nodes.set(selector,{classList:{add(){}}});
    return nodes.get(selector);
  }};
  await mountSummary({attachShadow:()=>root},"2027-01-01",async()=>result,profit,today);
  assert.match(root.innerHTML,/href="\/opex"/);
  assert.doesNotMatch(root.innerHTML,/<(form|input|select|button)\b/);
  return {note:root.querySelector('[role="status"]'),read:key=>root.querySelector('[data-'+key+']').textContent};
};
const view=await checkSummary({plan:draft,stats:transport(75)},240,async()=>({
  covered:2,excluded:1,missing:["ACC"],net:5000,cost:2500,gross:2500,margin:50,returns:0,omitted:100
}));
assert.match(view.read("plan"),/₱2,200/);
assert.match(view.read("break"),/₱220/);
assert.match(view.read("target"),/₱270/);
assert.equal(view.read("gap"),"₱30 to go");
assert.equal(view.read("sales"),"₱240");
assert.equal(view.read("gross"),"₱2,500");
assert.match(view.read("excluded"),/ACC/);
assert.match(view.read("coverage"),/₱300 above/);
assert.match((await checkSummary({plan:null,stats})).note.textContent,/No monthly budget/);
assert.match((await checkSummary({plan,stats:null})).note.textContent,/paused/);
console.log("Read-only summary, link and missing data states passed");


const monthly={categories:[{name:"Operating budget",amount:79537,match:""}],days:30,loan:4850,margin:50};
const targets=estimate(monthly,{approved:0});
assert.equal(targets.daily,5303);
assert.equal(targets.cashDaily,5626);
assert.equal(estimate({...monthly,margin:45.8},{approved:0}).cashDaily,6142);
assert.equal(dailyPerformance(4250,targets).gap,-1376);
assert.equal(dailyPerformance(5303,targets).status,"Break-even reached");
assert.equal(dailyPerformance(5625.99,targets).percent,99.9);
assert.equal(dailyPerformance(5626,targets).gap,0);
assert.deepEqual(dailyPerformance(34128,targets),{status:"Target reached",progress:100,percent:606.6,gap:28502});
assert.equal(dailyPerformance(-100,targets).progress,0);
assert.equal(dailyPerformance(null,targets),null);
assert.equal(dailyPerformance(50,{cashDaily:0}),null);
console.log("Daily sales targets, refunds, missing data and thresholds passed");
