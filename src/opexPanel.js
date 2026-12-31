import {adminCapabilities} from "./services/adminUsers.js";
import { executeSupabaseRpcWithAuth, getCurrentAdminAuthSession } from "./lib/supabaseClient.js";

const fields={rent:"Rent",payroll:"Salaries",power:"Electricity",internet:"Internet",software:"Subscriptions",utilities:"Other utilities"};
const links={"":"No POS link","exp-cat-trans":"Transportation","exp-cat-office":"Office","exp-cat-meal":"Meals","exp-cat-clean":"Cleaning","exp-cat-repair":"Repairs"};
const money=n=>n==null?"—":(n<0?"−₱":"₱")+Math.abs(n).toLocaleString("en-PH",{maximumFractionDigits:2});
const cents=n=>Math.round(n*100);
const valid=n=>Number.isFinite(n)&&n>=0&&n<=99999999&&cents(n)/100===n;
export function normalize(plan) {
  if(plan?.categories) return plan;
  const categories=Object.entries(fields).map(([key,name])=>({name,amount:plan?.[key]??0,match:""}));
  categories.push({name:"Fuel",amount:0,match:"exp-cat-trans"});
  return {categories,loan:0,days:plan?.days??30,margin:plan?.margin??null};
}
export function estimate(plan,stats) {
  if(!plan) return null;
  const {categories,loan,margin,days}=normalize(plan);
  if(!valid(loan)||!valid(margin)||margin<=0||margin>100||!Number.isInteger(days)||days<1||days>31) return null;
  const names=new Set(), linked=new Set();
  let fixed=0,covered=0,other=0,buffer=0;
  for(const row of categories) {
    const key=row.name.trim().toLowerCase();
    if(!key||key.length>60||names.has(key)||!valid(row.amount)||!Object.hasOwn(links,row.match)) return null;
    names.add(key);
    if(key==="other cash commitments" || key==="additional opex (estimate)"){
      if(row.match) return null;
      if(key==="other cash commitments") other=cents(row.amount);
      else buffer=cents(row.amount);
      continue;
    }
    fixed+=cents(row.amount);
    if(row.match){
      if(linked.has(row.match)) return null;
      linked.add(row.match);
      covered+=Math.min(cents(row.amount),cents(stats?.byCategory?.[row.match]??0));
    }
  }
  const recurring=fixed/100;
  if(!stats) return {recurring};
  const extras=cents(stats.approved)-covered+cents(stats.manual??0);
  if(extras<0||!Number.isFinite(extras)) return null;
  const operating=fixed+extras, cash=operating+cents(loan)+other+Math.max(0,buffer-extras);
  // Whole-peso targets rounded up, with loan servicing only in the cash target.
  const target=(amount,count=1)=>Math.ceil(amount*100/(cents(margin)*count));
  return {recurring,other:other/100,buffer:buffer/100,budget:cash/100,cash:cash/100,extras:extras/100,total:operating/100,monthly:target(operating),
    daily:target(operating,days),cashDaily:target(cash,days),cashMonthly:target(cash)};
}
async function request(month, plan=null, revision=null) {
  const token = (await getCurrentAdminAuthSession())?.access_token;
  if (!token) throw Error("No session");
  if (!(await adminCapabilities(token)).pos) throw Error("Budget requires an active POS manager profile.");
  return executeSupabaseRpcWithAuth("admin_opex_v1",{p_month:month,p_plan:plan,p_revision:revision},token);
}

const styles = `
:host{display:block;font:14px/1.45 Inter,system-ui,sans-serif;color:#17251e}
*{box-sizing:border-box}section{border:1px solid #dce3df;background:white;border-radius:16px;padding:20px}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
h2{font-size:17px;letter-spacing:-.4px;margin:0}small,label,summary,p{font-size:12px;color:#53675d}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:12px;margin:16px 0}
.grid>div{padding:12px;background:#f4f7f5;border-radius:10px}.grid>div:last-child{background:#ddf8b2}
strong{font-size:clamp(18px,2vw,24px);display:block;overflow-wrap:anywhere;letter-spacing:-.6px}
summary{cursor:pointer;color:#185d42;font-weight:650;padding:10px 0}
details{border-top:1px solid #e4e9e6}input,select,button{font:inherit;padding:9px;border:1px solid #cddad2;border-radius:8px;background:white;color:inherit}
input{display:block;width:100%;margin-top:4px;font-size:16px}button{background:#173d30;color:white;cursor:pointer;padding:10px 16px}button:disabled{opacity:.6}
a{color:#185d42}p{margin:8px 0 14px}fieldset{border:0;margin:0;padding:0;min-width:0}
@media(max-width:510px){section{padding:12px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.grid>div{padding:8px}}
.row{display:grid;grid-template-columns:2fr 1fr 1.4fr auto;gap:8px;align-items:end;margin-bottom:9px}
.row select,.row input{min-width:0;width:100%;height:40px;font-size:14px;margin:0}
.row label{min-width:0}.light{color:#17533d;background:#edf4ef;border:0}
.row button{height:40px;padding:0 12px}.row[hidden]{display:none}
@media(max-width:620px){.row{grid-template-columns:1.4fr 1fr;border-bottom:1px solid #eee;padding-bottom:10px}}
`;

export function dailyPerformance(sales,targets) {
  if(!Number.isFinite(sales) || !Number.isFinite(targets?.cashDaily) || targets.cashDaily<=0) return null;
  const net=cents(sales), goal=cents(targets.cashDaily), delta=net-goal;
  const percent=net*100/goal;
  return {
    status:delta>=0 ? "Target reached" : net>=cents(targets.daily) ? "Break-even reached" : "Below break-even",
    progress:Math.max(0,Math.min(100,percent)),
    percent:delta<0 ? Math.min(99.9,Math.round(percent*10)/10) : Math.round(percent*10)/10,
    gap:delta/100
  };
}

export async function mountSummary(host,month,api=request,loadProfit=null,today=null,metric={}) {
  const root=host.attachShadow({mode:"open"});
  const date=new Date(month+"T00:00:00Z").toLocaleDateString("en-PH",{month:"short",year:"numeric",timeZone:"UTC"});
  root.innerHTML=`<style>
    :host{display:block;min-width:0;container-type:inline-size;font:400 13px/1.45 "Inter Labels",Arial,sans-serif;color:#15181c;font-variant-numeric:tabular-nums}
    *{box-sizing:border-box}
    .pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}
    section{border:1px solid #dedfe0;border-radius:13px;padding:20px 22px;min-width:0;overflow-wrap:anywhere}
    .today{background:#14171b;color:white;border-color:#14171b}
    header,.line,.amount{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:5px 12px}
    h2{font-size:14px;letter-spacing:-.02em;margin:0}
    small,summary{font-size:12px;color:#5b6169}
    .today small,.today summary{color:#c5ccd1}
    .amount{margin:8px 0 12px;align-items:baseline}
    strong{font-size:clamp(29px,4cqw,42px);line-height:1.15;letter-spacing:-.05em}
    b{font-weight:600}
    .today b{color:#ccfa65}
    .amount b{font-size:14px}
    progress{width:100%;height:6px;display:block;margin:10px 0;border:none;appearance:none;background:#43484e;border-radius:6px;overflow:hidden}
    progress::-webkit-progress-bar{background:#43484e}progress::-webkit-progress-value{background:#c0f842}progress::-moz-progress-bar{background:#c0f842}
    details{margin-top:10px;border-top:1px solid #81889040;padding-top:9px}
    summary{cursor:pointer;width:fit-content}summary:hover{text-decoration:underline}
    details div{margin-top:7px}a{color:inherit}p{margin:5px 0}
    .warn{color:#945000}.loss{color:#ad3232}
    [hidden]{display:none}
    @container(max-width:720px){.pair{grid-template-columns:1fr;gap:10px}section{padding:16px}.amount{margin:6px 0 10px}}
  </style>
  <div class="pair">
    <section class="today" aria-label="Operating expenses">
      <header><h2>Net retail today</h2><small data-count></small></header>
      <div class="amount"><strong data-sales>—</strong><b data-status></b></div>
      <div data-pace hidden>
        <div class="line"><span data-target></span><span data-percent></span></div>
        <progress max="100" value="0" aria-label="Daily retail sales target"></progress>
        <div class="line"><b data-gap></b><small data-break></small></div>
      </div>
      <p role="status">Loading budget…</p>
      <details><summary>Target details</summary><div data-plan></div><div><a href="/opex">Manage budget →</a></div></details>
    </section>
    <section aria-label="Retail profitability">
      <header><h2>Est. retail gross profit</h2><small>${date} · Month to date</small></header>
      <div class="amount"><strong data-gross>—</strong><b data-margin></b></div>
      <div class="line"><span data-net></span><span data-cost></span></div>
      <p data-coverage></p>
      <small data-warning role="status">Checking receipt costs…</small>
      <details><summary>Profit details</summary>
        <div data-receipts></div><div data-excluded></div>
        <div>Current catalog costs. Refunds deducted without stock recovery. Only costed retail sales enter profit and margin. Manufacturing excluded. The comparison uses full-month planned OPEX.</div>
      </details>
    </section>
  </div>`;
  const el=key=>root.querySelector('[data-'+key+']');
  const put=(key,value)=>{el(key).textContent=value;};
  put("sales",Number.isFinite(today)?money(today):metric.value||"—");
  put("count",metric.note?.split(" · ")[0]||"");
  const note=root.querySelector('[role="status"]');
  let result;
  try {
    const {plan,stats}=await api(month);
    if(!plan) note.textContent="No monthly budget saved yet.";
    else if(!stats) note.textContent="POS expenses unavailable. Targets paused.";
    else {
      result=estimate(plan,stats);
      if(!result) throw Error("Invalid budget");
      const daily=dailyPerformance(today,result);
      put("plan",`Planned OPEX ${money(result.total)} · Break-even ${money(result.daily)}/day · Loan ${money(normalize(plan).loan)}/month · ${plan.margin}% planning margin · ${plan.days} selling days`);
      if(!daily) note.textContent=result.cashDaily>0?"Daily progress unavailable. Check retail sales.":"No daily sales target set.";
      else {
        note.hidden=true;
        el("pace").hidden=false;
        put("status",daily.status);
        put("target",`Target ${money(result.cashDaily)}${plan.loan>0?" incl. commitments":""}`);
        put("percent",daily.percent+"%");
        root.querySelector("progress").value=daily.progress;
        put("gap",daily.gap<0?money(-daily.gap)+" to go":daily.gap>0?money(daily.gap)+" above target":"On target");
        put("break","Break-even "+money(result.daily));
      }
    }
  } catch {
    note.textContent="Budget unavailable. Check access or reload.";
    put("warning","Retail profitability unavailable.");
    return;
  }
  if(!loadProfit){put("warning","Retail profitability unavailable.");return;}
  try {
    const p=await loadProfit();
    const unavailable=p.total===null;
    put("net",unavailable?"Retail history unavailable":"Net retail sales "+money(p.total??p.net));
    const issues=[];
    if(unavailable) issues.push("POS only");
    if(p.catalogMissing) issues.push("Import costs unavailable");
    if(p.omitted) issues.push(money(p.omitted)+" excluded from profit");
    if(p.provisional) issues.push(p.provisional+" provisional units");
    put("warning",issues.join(" · ")||"All sales costed");
    if(issues.length)el("warning").classList.add("warn");
    put("receipts",`Costed sales ${money(p.net)} · ${p.covered} of ${p.covered+p.excluded} POS lines · Matched refunds ${money(p.returns)}`);
    put("excluded",[
      p.imported ? `Imported sales ${money(p.imported)} · Matched ${money(p.matched)} (${p.units} units) · Est. COGS ${money(p.historyCost)}` : "",
      p.missing.length?"Check POS costs or quantities for "+p.missing.join(", "):""
    ].filter(Boolean).join(" · "));
    if(!p.covered && !p.units){
      put("coverage","No fully costed sales this month.");
      return;
    }
    put("gross",money(p.gross));
    if(p.gross<0)el("gross").classList.add("loss");
    put("margin",p.margin==null?"":p.margin.toFixed(1)+"% margin");

    put("cost","Est. COGS "+money(p.cost));
    const gap=result?Math.round((p.gross-result.total)*100)/100:null;
    put("coverage",gap==null?"OPEX comparison pending.":`${money(Math.abs(gap))} ${gap<0?"below":"above"} planned OPEX of ${money(result.total)}`);
  } catch {put("warning","Retail profitability unavailable. Check access or reload.");}
}

export async function mountPlan(host,initialMonth,api=request,preview=false) {
  if(preview) return mountAdvanced(host,initialMonth,api,preview);
  const root=host.attachShadow({mode:"open"});
  const next=new Date(initialMonth+"T00:00:00Z");
  next.setUTCMonth(next.getUTCMonth()+1);
  const months=[initialMonth,next.toISOString().slice(0,10)];
  let month=initialMonth,record,busy=false,buffer=0;
  const $=id=>root.getElementById(id);
  async function read(m){
    const data=await api(m);
    if(!data?.plan||!Array.isArray(data.bills?.rows)) throw Error("Missing plan");
    return data;
  }
  function advanced(){
    root.innerHTML='<button id="back" style="padding:9px;border:0;border-radius:8px;margin-bottom:10px;cursor:pointer">← Monthly bills</button><div id="advanced"></div>';
    $("back").onclick=()=>location.reload();
    return mountAdvanced($("advanced"),initialMonth,api,false,month);
  }
  try {
    record=await api(month);
    if(!record?.bills){
      root.innerHTML='<div id="classic"></div>';
      const nested=$("classic");
      host.refreshExpenses=()=>nested.refreshExpenses?.();
      return mountAdvanced(nested,initialMonth,api);
    }
    if(initialMonth==="2026-12-01"&&!record.cash_snapshot){
      try {const jan=await read(months[1]);if(jan.cash_snapshot){month=months[1];record=jan;}}catch{}
    }
  }catch{root.textContent="Budget unavailable. Reload to try again.";return;}
  root.innerHTML=`<style>
*{box-sizing:border-box}:host{display:block;margin:0;background:#f5f6f3;color:#192720;font:14px/1.4 Inter,Arial,sans-serif;font-variant-numeric:tabular-nums}main,nav>div{width:100%;margin:auto}nav{background:white;border-bottom:1px solid #dfe4de}nav>div,.flex,header,footer{display:flex;align-items:center;justify-content:space-between;gap:12px}nav>div{height:58px}nav b{font-size:22px;letter-spacing:-1.6px}nav b i{color:#7abd23}nav span{margin-right:auto;border-left:1px solid #ddd;padding-left:16px;font-size:13px;color:#647069}nav label{background:#f2f6dd;padding:5px 10px;border-radius:6px;color:#506221;font-size:12px;font-weight:600}header{margin:24px 0 18px}h1,h2,p{margin:0}h1{font-size:28px;letter-spacing:-1px}h2{font-size:19px;letter-spacing:-.6px}section{border:1px solid #dfe5de;border-radius:16px;background:white;padding:22px;min-width:0}small,.note{font-size:13px;color:#647169}.money{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:15px}.money div,.highlight{padding:17px 19px;background:#f4f7f4;border-radius:11px}.money div:last-child{background:#def8b6}strong{display:block;font-size:30px;letter-spacing:-1px;overflow-wrap:anywhere}.layout{display:grid;grid-template-columns:1.75fr 1fr;gap:18px;margin-top:18px;align-items:start}button,input{font:inherit;color:inherit}button{border:0;border-radius:8px;cursor:pointer;padding:10px 14px;font-weight:600;background:#173e31;color:white}button:hover{filter:brightness(.94)}.track{height:7px;background:#edf0eb;border-radius:10px;overflow:hidden;margin:9px 0 14px}.track div{height:100%;background:#459365;border-radius:10px}.totals{margin-top:16px;font-size:13px;color:#48564e}.totals b{color:#1d3326}table{width:100%;border-collapse:collapse;text-align:left}td,th{border-bottom:1px solid #edf0ec;padding:8px 0}th{font-size:12px;color:#657269;font-weight:500}td:nth-child(2),th:nth-child(2),td:last-child,th:last-child{text-align:right}td:first-child{overflow-wrap:anywhere;width:49%}td:nth-child(2){font-weight:600}td:last-child{width:24%}.pill{font-size:12px;border-radius:20px;background:#fff3db;color:#885305;padding:5px 9px;width:86px}.pill:before{content:"●";font-size:9px;margin-right:6px;vertical-align:1px}.paid{background:#e3f6ea;color:#16673a}.paid:before{content:"✓";font-size:12px;vertical-align:0}.line{padding:13px 0;border-bottom:1px solid #e8ece7}.big{font-size:17px}.highlight{background:#143f31;color:white;margin:17px 0 6px}.highlight strong{color:#daf9ac;font-size:36px}.highlight small{color:#c8ded5}.after{margin:18px 0 12px;border-radius:10px;padding:14px;background:#edf7df}.after strong{font-size:25px}.note{margin-top:12px}footer{margin:14px 0 25px}.plain{background:#edf1ec;color:#263e30}.reserve{color:#607064;font-size:13px}.negative{background:#ffe4da!important;color:#912b1b}dialog{width:min(400px,92vw);border:0;border-radius:18px;padding:24px;color:inherit}dialog::backdrop{background:#12241d66}input:not([type=checkbox]){width:100%;display:block;padding:10px;border-radius:8px;border:1px solid #c8d2cc;margin-top:5px}form label{display:block;margin:16px 0}input[type=checkbox]{accent-color:#173e31}#error{color:#942f20}button:focus-visible{outline:3px solid #7cb546}
@media(max-width:760px){.layout,.money{grid-template-columns:1fr}section{padding:15px}.money{gap:6px}.money div{display:flex;justify-content:space-between;align-items:center;padding:12px}.money strong{font-size:21px}.money small{font-size:12px}.flex{gap:6px}header{margin:15px 0}h1{font-size:23px}h2{font-size:17px}small,.note,.totals{font-size:12px}nav span{font-size:11px;padding-left:8px}nav>div{gap:8px}td:first-child{width:40%}td{font-size:13px}.pill{width:73px;font-size:11px;padding:6px 3px}td:last-child{padding-left:6px}button{font-size:13px;padding:9px}footer{flex-wrap:wrap}.totals{flex-wrap:wrap}.layout{gap:12px;margin-top:12px}}

  [hidden]{display:none!important}select{padding:10px;border-radius:8px;border:1px solid #dce4dc;background:white;font:inherit}button:disabled{opacity:.5;cursor:wait}#notice,#error{color:#9b381d}#notice:not(:empty){padding:8px}#notice button{font-size:12px;padding:5px}td{overflow-wrap:anywhere}dialog{max-height:90vh}header{margin-top:6px}h1{font-size:22px}
  .check{display:grid;grid-template-columns:1.15fr 1fr;gap:26px;margin-top:20px;border-top:1px solid #e5ebe6;padding-top:20px}.inputs{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0 9px}.inputs label{font-size:12px;color:#53615a}.inputs input{font-size:16px;color:#192720;font-weight:600}.result{background:#143f31;color:white;border-radius:12px;padding:18px 21px;display:flex;flex-direction:column;justify-content:center}.result strong{color:#dbfba9;font-size:34px}.result small{color:#e2eee7}.result b{border-radius:20px;color:#143f31;background:#dbfba9;font-size:12px;padding:5px 11px}.warn b{background:#ffe4af}.warn strong{color:#ffe4af}.bad b{background:#ffcabf}.bad strong{color:#ffcabf}.quick{display:flex;gap:6px}.quick button{padding:6px 11px;font-size:12px}.quick button[aria-pressed=true]{background:#def8b6}.highlight{background:#f1f5ed;color:inherit}.highlight strong,.highlight small{color:#143f31}.check p{color:#647169;font-size:12px;margin-top:4px}.result .flex{flex-wrap:wrap}input{min-width:0}.money strong{font-size:clamp(21px,2.5vw,30px)}@media(max-width:760px){.check{grid-template-columns:1fr;gap:12px;padding-top:14px;margin-top:14px}.result{padding:14px}.quick{flex-wrap:wrap}.inputs{gap:7px}.inputs label{font-size:11px}.result strong{font-size:29px}.money strong{font-size:20px}.money div{padding:9px}.inputs input{padding:8px!important}header{flex-wrap:wrap}}
aside{min-width:0;display:grid;gap:16px}.layout{grid-template-columns:minmax(0,1.75fr) minmax(335px,1fr);margin:0}.money{display:block;margin-top:12px}.money div{background:white;display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-radius:0;border-top:1px solid #edf1ed}.money strong{font-size:17px;letter-spacing:-.4px}.money div:last-child{border-radius:9px;padding:13px;margin-top:6px}.money div:last-child strong{font-size:23px}details{margin-top:15px;border-top:1px solid #e6ebe6;padding-top:14px}summary{font-weight:650;cursor:pointer;color:#18553b}.check{display:block;padding:0;border:0;margin:10px 0 0}.result{margin-top:10px}.next{display:flex;justify-content:space-between;align-items:center;padding:15px 17px;background:#153e31;border-radius:11px;margin-top:16px;color:white;gap:8px}.next small{color:#c6e8d9}.next b{display:block;font-size:19px;margin-top:3px;overflow-wrap:anywhere}.next strong{font-size:26px;color:#ddf9b4;flex-shrink:0}td:first-child,th:first-child{width:21%;text-align:left}td:nth-child(2),th:nth-child(2){text-align:left;font-weight:500;width:34%}td:nth-child(3),th:nth-child(3){text-align:right}td:nth-child(3){font-weight:600}td:last-child,th:last-child{width:20%}td{padding:10px 0}select{font:inherit;color:#34473e;background:#f5f7f5;border:1px solid #dfe5df;padding:6px;border-radius:7px;cursor:pointer}tr:first-child.scheduled select{background:#e3f7c5;border-color:#c4e395;color:#214a26;font-weight:600}.done td:not(:last-child){color:#738077}#pick{display:block;width:100%;padding:10px;margin-top:5px}.highlight{background:#f1f6f2;color:#192720}.highlight strong{color:#193d31;font-size:29px}.highlight small{color:#53675d}.after{background:#f1f6f2}
@media(max-width:940px){.layout{grid-template-columns:1fr}}@media(max-width:550px){section{padding:12px}td,th{font-size:12px}td:nth-child(2){padding:0 5px;overflow-wrap:anywhere;width:28%}td:last-child{padding-left:4px}.pill{width:65px;font-size:10px}select{padding:6px 1px;font-size:12px}.next strong{font-size:22px}.next b{font-size:16px}nav label{font-size:10px;padding:5px}nav span{font-size:10px}header b{font-size:12px}.money div:last-child strong{font-size:21px}header h1{font-size:20px}}


:host{container-type:inline-size}
@container(max-width:940px){.layout{grid-template-columns:1fr}}
@container(max-width:550px){section{padding:12px}td,th{font-size:12px}td:nth-child(2){padding:0 5px;overflow-wrap:anywhere;width:28%}td:last-child{padding-left:4px}.pill{width:65px;font-size:10px}.due{padding:6px 1px;font-size:12px}.next strong{font-size:22px}.next b{font-size:16px}header h1{font-size:19px}}
#nextName{overflow-wrap:anywhere}.next>div{min-width:0}.next.late{background:#862f23}#rows .lateDate{background:#ffe4da;color:#862f23}
</style><main><header><h1>Operating expenses</h1><select aria-label="Budget month" id=month></select></header>
<div class=layout><section><div class=flex><h2>Monthly Bills</h2><button id=add>＋ Add Expense</button></div>
<div class=next id=nextBox aria-live=polite><div><small id=tag></small><b id=nextName></b></div><strong id=nextAmount></strong></div>
<div class="flex totals"><span>Paid &nbsp;<b id=paid></b></span><span>Unpaid &nbsp;<b id=due></b></span></div><div class=track><div id=progress></div></div>
<div role="alert" id=notice></div><table><thead><tr><th>Due date ↑</th><th>Bill</th><th>Amount</th><th>Status</th></tr></thead><tbody id=rows></tbody></table>
<div class="flex line reserve" id=posRow><span>Extra POS</span><b id=posExtra></b></div><div class="flex line reserve"><span>Additional OPEX buffer</span><b id=buffer></b></div><div class="flex big" style="margin-top:14px"><b>Total budget</b><b id=total></b></div>
<p class=note>Choose a date to sort unpaid bills. Paid bills move to the bottom. No money moves in POS.</p></section>
<aside><section><div class=flex><h2>My Money</h2><small id=date></small></div><div class=money><div><small>Cash on hand</small><strong id=cash>—</strong></div><div><small>Monthly budget</small><strong id=budget></strong></div><div id=box><small id=caption>Available after budget</small><strong id=available></strong></div></div><div id="cashEditor" hidden></div><details><summary>Can I Afford This?</summary><div class=check><div><p>Try a purchase outside your budget. Nothing here is saved.</p>
<div class=inputs><label>Purchase amount (₱)<input id=cost inputmode=decimal placeholder="0" autocomplete=off></label><label>Extra cash to keep (₱)<input id=keep autocomplete=off inputmode=decimal placeholder="0"></label></div>
<div class=quick><button class=plain data-cost="10000">₱10k</button><button class=plain data-cost="25000">₱25k</button><button class=plain data-cost="50000">₱50k</button><button class=plain data-cost="75000">₱75k</button><button class=plain id=clear>Clear</button></div></div>
<div class=result id=answer aria-live=polite><div class=flex><span id=label></span><b id=decision></b></div><strong id=balance></strong><small id=reason></small></div></div></details></section>
<section><h2>Sales Required</h2><div class=highlight>Daily sales needed<strong id=daily></strong><small id=terms></small></div>
<div class="flex line"><span>Monthly sales needed</span><b id=required></b></div>
<div class="flex line" id=goalRow><span>January sales goal</span><b>₱350,000</b></div>
<div class="flex line" id=goalDay><span>Daily sales for goal</span><b id=goalValue></b></div><div class=after id=forecast><span id=profitLabel>Left after budget at goal</span><strong id=profit></strong></div><p class=note id=explain></p></section></aside></div>
<footer><small id=status role=status></small><button type=button class=plain id=edit>Edit budget</button></footer></main>
<dialog id=modal><form id=form><h2>Add Expense</h2><label>Expense name<input required maxlength=45 id=titleInput placeholder="e.g. Machine repair"></label><label>Amount (₱)<input required type=number min=.01 max=99999999 step=.01 id=amount inputmode=decimal placeholder="0.00"></label><label>Due date (optional)<select id=pick></select></label><p class=note>New expenses start Unpaid for this month only. Exclude expenses already recorded in POS.</p><p class=note id=impact></p><p id=error></p><div class=flex style="margin-top:18px"><button type=button class=plain id=cancel>Cancel</button><button>Add Expense</button></div></form></dialog>
`;
  const put=(id,value)=>$(id).textContent=value;
  for(const m of months)$("month").add(new Option(new Date(m+"T00:00:00Z").toLocaleDateString("en-PH",{month:"long",year:"numeric",timeZone:"UTC"}),m));
  // Local what-if amounts in centavos. Never submitted with bill changes.
  let free=null;
  function readAmount(id){
    const raw=$(id).value.trim();
    if(!raw)return 0;
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw))return null;
    const value=Number(raw.replaceAll(",",""));
    return valid(value)?cents(value):null;
  }
  function calculate(){
    const cost=readAmount("cost"),reserve=readAmount("keep");
    root.querySelectorAll("[data-cost]").forEach(btn=>btn.setAttribute("aria-pressed",String(cost===cents(Number(btn.dataset.cost)))));
    function result(style,label,status,amount,reason){
      $("answer").className="result "+style;
      put("label",label);put("decision",status);
      put("balance",money(amount===null?null:Math.abs(amount)/100));put("reason",reason);
    }
    if(free===null)return result("warn","Available after budget","Unavailable",null,"Check the cash snapshot and budget for this month.");
    if(cost===null||reserve===null)return result("bad","Left after purchase","Check amount",null,"Enter 0 to 99,999,999 with up to two decimal places.");
    const left=free-cost;
    const label=cost?"Left after purchase":"Available after budget";
    if(left<0)return result("bad","Budget shortfall","Over budget",left,"The monthly budget would be short by "+money(-left/100)+".");
    if(left<reserve)return result("warn",label,"Below reserve",left,"You would be "+money((reserve-left)/100)+" below your extra reserve.");
    if(!left)return result("warn",label,"No cash left",0,"The budget is covered with no extra cash left.");
    if(!cost)return result("",label,"Ready",free,"Enter a purchase amount to check your balance.");
    result(left===reserve?"warn":"",label,left===reserve?"At reserve":"Fits budget",left,
      reserve?money((left-reserve)/100)+" left above your extra reserve.":money(free/100)+" available − "+money(cost/100)+" purchase.");
  }
  for(const btn of root.querySelectorAll("[data-cost]"))btn.onclick=()=>{
    $("cost").value=Number(btn.dataset.cost).toLocaleString("en-PH");calculate();
  };
  $("clear").onclick=()=>{$("cost").value=$("keep").value="";calculate();};
  $("cost").oninput=$("keep").oninput=calculate;
  function fillDays(input,date){
    const start=new Date(month+"T00:00:00Z");
    const last=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
    const prefix=start.toLocaleDateString("en-PH",{month:"short",timeZone:"UTC"});
    input.replaceChildren(new Option("No date",""));
    for(let day=1;day<=last;day++)input.add(new Option(prefix+" "+day,String(day)));
    input.value=date?String(Number(date.slice(-2))):"";
  }
  function render(){
    const {plan,bills,stats,cash_snapshot:snap}=record;
    const r=estimate(plan,stats),rows=[...bills.rows].sort((a,b)=>Number(a.paid)-Number(b.paid)||(a.due_date||"9999").localeCompare(b.due_date||"9999"));
    const first=rows.find(b=>!b.paid);
    const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Manila"});
    const date=first?.due_date;
    const overdue=!!date&&date<today;
    $("nextBox").classList.toggle("late",overdue);
    put("tag",date?((overdue?"Overdue":date===today?"Due today":"Next payment")+" · "+new Date(date+"T00:00:00Z").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})):first?"Next payment":"Monthly bills");
    put("nextName",date?first.name:first?"Set a due date to see what’s next":rows.length?"All bills paid":"No bills yet");
    put("nextAmount",date?money(first.amount):"");
    const pos=r?.extras==null?0:cents(r.extras)-cents(bills.manual);
    let paid=0,due=0;
    $("rows").replaceChildren();
    for(const bill of rows){
      if(bill.paid)paid+=cents(bill.amount);else due+=cents(bill.amount);
      const tr=$("rows").insertRow();
      tr.classList.toggle("done",bill.paid);
      tr.classList.toggle("scheduled",!bill.paid&&!!bill.due_date);
      const picker=document.createElement("select");
      picker.className="due";
      if(!bill.paid&&bill.due_date&&bill.due_date<today)picker.classList.add("lateDate");
      picker.setAttribute("aria-label",bill.name+" due date");
      fillDays(picker,bill.due_date);
      picker.onchange=()=>{
        const day=Number(picker.value)||null;
        fillDays(picker,bill.due_date);
        save({bill_action:"due",name:bill.name,amount:bill.amount,paid:bill.paid,due_day:day});
      };
      tr.insertCell().append(picker);
      tr.insertCell().textContent=bill.name;tr.insertCell().textContent=money(bill.amount);
      const button=document.createElement("button");
      button.className=bill.paid?"pill paid":"pill";
      button.textContent=bill.paid?"Paid":"Unpaid";
      button.setAttribute("aria-pressed",String(bill.paid));
      button.setAttribute("aria-label",bill.name+" "+button.textContent);
      button.onclick=()=>save({bill_action:"set",name:bill.name,amount:bill.amount,paid:!bill.paid});
      tr.insertCell().append(button);
    }
    $("month").value=month;
    $("progress").style.width=(paid+due?paid*100/(paid+due):0)+"%";
    put("paid",money(paid/100));put("due",money(due/100));
    buffer=Math.max(0,cents(r?.buffer||0)-cents(r?.extras||0));
    const ok=r?.cash!=null&&pos>=0&&paid+due+pos+buffer===cents(r.cash);
    $("posRow").hidden=!pos;put("posExtra",money(pos/100));
    const cash=snap?.month===month?snap.amount:null;
    put("cash",money(cash));
    put("date",cash==null?"No snapshot": "As of "+new Date(snap.as_of+"T00:00:00Z").toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}));
    const left=ok&&cash!=null?cents(cash)-cents(r.cash):null;
    free=left;calculate();
    $("cashEditor").hidden=true;
    $("box").hidden=Boolean(ok&&snap?.parts);
    if(ok&&snap?.parts)mountCashEditor($("cashEditor"),month,api,record,saved=>{record=saved;render()});
    put("caption",left<0?"Cash shortfall":"Available after budget");
    $("box").classList.toggle("negative",left<0);
    put("available",money(left==null?null:Math.abs(left)/100));
    for(const [id,val] of Object.entries({budget:r?.cash,total:r?.cash,buffer:buffer/100,daily:r?.cashDaily,required:r?.cashMonthly}))put(id,money(ok?val:null));
    put("terms",plan.days+" selling days · "+plan.margin+"% gross margin");
    const jan=month==="2027-01-01";
    put("goalValue",money(ok?Math.ceil(350000/plan.days):null));
    for(const id of ["goalDay","goalRow","forecast","explain"])$(id).hidden=!jan;
    const gross=350000*plan.margin/100, profit=ok?gross-r.cash:null;
    put("profitLabel",profit<0?"Shortfall at goal":"Left after budget at goal");
    $("forecast").classList.toggle("negative",profit<0);
    put("profit",money(profit==null?null:Math.abs(profit)));
    put("explain","At ₱350,000 in sales, estimated gross profit is "+money(gross)+" before expenses and tax.");
    $("add").disabled=!ok;
    put("notice",ok?"":"Budget unavailable. Refresh before adding expenses.");
    put("status",stats?.pending?money(stats.pending)+" pending POS review.":"");
  }
  function lock(flag){
    busy=flag;root.querySelectorAll("button,select,input").forEach(n=>n.disabled=flag);
  }
  async function save(change){
    if(busy)return;
    lock(true);
    try{
      const saved=await api(month,{...change,version:record.bills.version},record.revision);
      if(saved?.bills?.version!==record.bills.version+1)throw Error();
      record=saved;$("modal").close();lock(false);render();
      put("status","Saved");
    }catch{
      lock(false);
      const msg="Save unconfirmed. Reload before retrying.";
      put($("modal").open?"error":"notice",msg);
    }
  }
  async function refresh(m){
    if(busy||root.querySelector("dialog[open]")||$("modal").open||!$("month"))return;
    lock(true);
    try{record=await read(m);if(month!==m)$("cost").value=$("keep").value="";month=m;lock(false);render();}
    catch{lock(false);$("month").value=month;put("notice","Could not refresh. Reload this page.");}
  }
  $("month").onchange=()=>refresh($("month").value);
  host.refreshExpenses=()=>refresh(month);
  $("edit").onclick=advanced;
  function impact(){
    const excess=Math.max(0,cents(Number($("amount").value)||0)-buffer);
    put("impact","Available buffer "+money(buffer/100)+". "+(excess?"Budget increases by "+money(excess/100)+".":"Monthly budget stays the same."));
  }
  $("add").onclick=()=>{$("form").reset();fillDays($("pick"),null);put("error","");impact();$("modal").showModal();};
  $("amount").oninput=impact;$("cancel").onclick=()=>$("modal").close();
  $("form").onsubmit=e=>{
    e.preventDefault();
    const name=$("titleInput").value.trim(), amount=$("amount").valueAsNumber;
    if(!name||record.bills.rows.some(row=>row.name.toLowerCase()===name.toLowerCase())||!valid(amount)||amount<=0){put("error","Use a new bill name and a positive amount.");return;}
    save({bill_action:"add",name,amount,paid:false,due_day:Number($("pick").value)||null});
  };
  render();
}

function mountAdvanced(host,initialMonth,api=request,preview=false,selected=initialMonth) {
  const root=host.attachShadow({mode:"open"});
  const next=new Date(initialMonth+"T00:00:00Z");
  next.setUTCMonth(next.getUTCMonth()+1);
  const months=[initialMonth,next.toISOString().slice(0,10)];
  const label=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-PH",{month:"long",year:"numeric",timeZone:"UTC"});
  let seq=0;
  async function load(month,saved=null){
    const id=++seq;
    let record;
    try {record=saved||await api(month);}
    catch {root.innerHTML="<small>Operating expenses unavailable. Check access or reload.</small>";return;}
    const plan=normalize(record.plan);
    let stats=record.stats;
    const inputs=[["loan","Monthly loan payment"],["days","Operating days"],["margin","Planning margin (%)"]];
    const options=Object.entries(links).map(([key,name])=>`<option value="${key}">${name}</option>`).join("");
    root.innerHTML=`<style>${styles}</style><section>
    <header><h2>Operating expenses</h2><select aria-label="Budget month">${months.map(d=>`<option value="${d}" ${d===month?"selected":""}>${label(d)}</option>`).join("")}</select></header>
    <div id="cash" hidden>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(175px,100%),1fr))">
        <div><small>Cash on hand</small><strong id="balance"></strong></div>
        <div><small id="reservedLabel">Monthly budget</small><strong id="reserved"></strong></div>
        <div id="result"><small id="leftLabel"></small><strong id="available" aria-live="polite"></strong></div>
      </div>
      <p id="asof"></p>
    </div>
    <div class="grid" id="metrics">${["Monthly budget","Business OPEX","Other commitments incl. loan","Daily cash target"].map(l=>`<div><small>${l}</small><strong>—</strong></div>`).join("")}</div>
    <small id="goal"></small>
    <details id="notes" hidden open><summary>Owner breakdown · January 2027 reference</summary>
    <small>Already included in the January budget. These reference amounts stay fixed when you edit the plan.</small>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))"></div></details>
    <p id="pos"></p>
    <details open><summary>Monthly sales projections</summary>

    <p id="rates"></p><div id="forecast"></div>
    <p>Operating profit uses business OPEX. After budget also deducts other commitments, loans and unused buffer. Before tax.</p></details>
    <details><summary>What would be left?</summary>
    <label>Expected monthly sales (optional)<input type="number" min="0" step="0.01" placeholder="Enter monthly sales" id="scenario"></label>
    <p id="remaining" aria-live="polite"></p></details>
    <details open><summary>Edit monthly budget</summary>
    <form><fieldset>
    <p id="split"></p><div id="rows"></div>
    <details open><summary>Additional OPEX</summary>
    <p>Enter a monthly bill. Choose a category or type your own. Use POS for one-time expenses.</p>
    <div class="grid"><label>Category<input id="bill" list="bills" maxlength="60" placeholder="Choose or type"></label>
    <datalist id="bills">${["Water","Other utilities","Staff benefits","Marketing","Repairs","Cleaning","Office supplies","Meals","Transport","Insurance","Permits","Bank fees","Additional OPEX (estimate)"].map(n=>`<option value="${n}"></option>`).join("")}</datalist>
    <label>Amount (₱)<input id="cost" type="number" step=".01" min="0"></label></div>
    <label><input style="width:auto;display:inline" type="checkbox" id="deduct"> Deduct from Additional OPEX (estimate)</label>
    <footer><button type="button" id="include">+ Add bill</button><small role="alert" id="error"></small></footer>
    <p>Save budget to carry these changes forward.</p></details>
    <footer><button type="button" id="add" class="light">+ Add category</button><button type="button" class="light" id="undo" hidden>Undo archive</button></footer>
    <p>Link a budget to a POS category once. Only approved spending above that budget adds to the plan. Unlinked approved transport, meals, cleaning, office and repairs are extras. Keep one-time purchases in POS.</p>
    <div class="grid">${inputs.map(([key,title])=>`<label>${title}<input required type="number" name="${key}" min="${key==="days"?1:key==="margin"?0.01:0}" max="${key==="days"?31:key==="margin"?100:99999999}" step="${key==="days"?1:0.01}"></label>`).join("")}</div>
    <p>Keep Other cash commitments and Additional OPEX (estimate) unlinked. Extra POS costs use the buffer first. Enter each loan only once. Targets assume the same margin on each sale. Budget changes carry forward until the next saved plan. No cash moves.</p>
    <footer><small role="status"></small><button>${preview?"Reset preview":"Save budget"}</button></footer>
    </fieldset></form></details></section>`;
    const el=q=>root.querySelector(q), form=el("form"),select=el("header select"),status=el('[role="status"]');
    if(Array.isArray(record.owner_notes)){
      el("#notes").hidden=false;
      for(const [title,description] of record.owner_notes){
        const card=document.createElement("div"),head=document.createElement("b"),body=document.createElement("p");
        head.textContent=title;body.textContent=description;card.append(head,body);el("#notes .grid").append(card);
      }
    }
    const pos=el("#pos");
    function updatePos(){
    pos.textContent=stats?`Approved eligible ${money(stats.approved)} · Pending review ${money(stats.pending)} · Excluded ${money(stats.excluded)}. Delivery, supplies, packaging, utilities and other ambiguous costs stay separate. `:"POS expenses unavailable. Combined targets paused.";

    }
    updatePos();
    let dirty=false;
    const archived=[];
    for(const [key] of inputs) form.elements.namedItem(key).value=plan[key]??"";
    function add(row){
      const div=document.createElement("div");
      div.className="row";
      div.innerHTML=`<label>Category<input required maxlength="60" class="name" placeholder="Category name"></label>
        <label>Budget (₱)<input type="number" class="amount" min="0" max="99999999" step=".01" required></label>
        <label>POS link<select>${options}</select></label><button type="button" class="light">Archive</button>`;
      div.querySelector(".name").value=row.name;
      if([reserve,"other cash commitments"].includes(row.name.toLowerCase())){
        div.querySelector(".name").readOnly=true;
        div.querySelector("select").disabled=true;
      }
      div.querySelector(".amount").value=row.amount;
      div.querySelector("select").value=row.match;
      div.querySelector("button").onclick=()=>{
        div.hidden=true;
        div.querySelectorAll("input,select").forEach(n=>n.disabled=true);
        archived.push(div);el("#undo").hidden=false;change();
      };
      el("#rows").append(div);
      return div;
    }
    const reserve="additional opex (estimate)";
    plan.categories.forEach(add);
    function read(){
      const categories=Array.from(root.querySelectorAll(".row:not([hidden])"),div=>({
        name:div.querySelector(".name").value.trim(),amount:div.querySelector(".amount").valueAsNumber,match:div.querySelector("select").value
      }));
      return {categories,...Object.fromEntries(inputs.map(([key])=>[key,form.elements.namedItem(key).valueAsNumber]))};
    }

    const isReserve=row=>row.name.trim().toLowerCase()===reserve;

    el("#include").onclick=()=>{
      const name=el("#bill").value.trim(),amount=el("#cost").valueAsNumber;
      const rows=read().categories;
      const error=el("#error");
      if(!name||!valid(amount)||amount<=0||rows.some(row=>row.name.toLowerCase()===name.toLowerCase())){
        error.textContent="Enter a unique name and positive amount.";return;
      }
      if(el("#deduct").checked){
        const i=rows.findIndex(isReserve);
        if(i<0||!valid(rows[i].amount)||rows[i].amount<amount||rows[i].match){
          error.textContent="Check the unlinked Additional OPEX (estimate) balance.";return;
        }
        root.querySelectorAll(".row:not([hidden])")[i].querySelector(".amount").value=(cents(rows[i].amount)-cents(amount))/100;
      }
      add({name,amount,match:""});
      el("#bill").value=el("#cost").value=error.textContent="";
      el("#deduct").checked=false;change();
    };
    function render(){
      const values=read(), r=estimate(values,stats);
      const extra=values.categories.find(isReserve)?.amount??0;
      el("#split").textContent=r?`Itemized ${money(r.recurring+(r.other||0)+values.loan)} · Additional OPEX (estimate) ${money(extra)}`:"";
      const total=r?.cash,margin=values.margin;
      el("#rates").textContent=total==null?"Projections unavailable":`${money(total)} monthly · ${margin}% margin · Cash sales target ${money(r.cashMonthly)} · ${money(total*12/52)}/week · ${money(total/30)}/day (30 days) · ${money(total/26)}/day (26 days)`;
      el("#forecast").innerHTML=total==null?"":`<table style="width:100%;text-align:right;font-variant-numeric:tabular-nums"><thead><tr><th>Sales</th><th>Operating profit</th><th>After budget</th></tr></thead><tbody>${[350000,500000,1000000].map(s=>`<tr><td>${money(s)}</td><td>${money(s*margin/100-r.total)}</td><td>${money(s*margin/100-total)}</td></tr>`).join("")}</tbody></table>`;
      const amounts=[r?.budget,r?.total,r?.other==null?null:r.other+values.loan,r?.cashDaily];
      root.querySelectorAll("#metrics strong").forEach((box,i)=>box.textContent=money(amounts[i]));
      const snapshot=record.cash_snapshot;
      const visible=snapshot?.month===month && Number.isFinite(snapshot.amount);
      el("#cash").hidden=!visible;
      el("#metrics").firstElementChild.hidden=visible;
      if(visible){
        const budget=r?.budget;
        const remaining=budget==null?null:(cents(snapshot.amount)-cents(budget))/100;
        el("#balance").textContent=money(snapshot.amount);
        el("#reservedLabel").textContent=dirty?"Monthly budget · unsaved":"Monthly budget";
        el("#reserved").textContent=money(budget);
        el("#leftLabel").textContent=remaining<0?"Budget shortfall":"Available after budget";
        el("#available").textContent=money(remaining==null?null:Math.abs(remaining));
        el("#result").style.background=remaining==null?"#f4f7f5":remaining<0?"#ffe2dc":"#ddf8b2";
        const date=new Date(snapshot.as_of+"T00:00:00Z").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
        el("#asof").textContent="Owner snapshot · "+date+" · Cash on hand is fixed. POS activity does not update this balance.";
      }
      el("#goal").textContent=r?.monthly!=null?
        `Business break-even ${money(r.monthly)} · Sales to cover cash needs ${money(r.cashMonthly)} · Extra costs ${money(r.extras)} · Buffer left ${money(Math.max(0,r.buffer-r.extras))}`
        :r?"Budget "+money(r.recurring):"Check amounts, margin and days. Each category name and POS link must be unique.";
      const sales=el("#scenario").valueAsNumber;
      el("#remaining").textContent=valid(sales)&&r?.total!=null ?
        "Estimated surplus after the full budget "+money(sales*values.margin/100-r.cash)+". Before tax." :
        "For planning only. This sales estimate is never saved.";
      return r;
    }
    function change(){dirty=true;render();status.textContent=preview?"Preview only":"Unsaved changes";}
    el("#scenario").oninput=render;
    form.oninput=change;
    el("#add").onclick=()=>{const div=add({name:"",amount:0,match:""});div.querySelector("input").focus();change();};
    el("#undo").onclick=()=>{
      const div=archived.pop();div.hidden=false;div.querySelectorAll("input,select").forEach(n=>n.disabled=false);
      el("#undo").hidden=!archived.length;change();
    };
    select.onchange=()=>{
      if(dirty&&!confirm("Discard unsaved changes?")){select.value=month;return;}
      el("fieldset").disabled=select.disabled=true;load(select.value);
    };
    if(preview) form.noValidate=true;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(preview){load(month);return;}
      if(el("#bill").value.trim()||el("#cost").value){status.textContent="Add or clear the pending bill before saving.";el("#bill").closest("details").open=true;return;}
      if(!render()){status.textContent="Check inputs and duplicate names or links.";return;}
      const values=read();
      el("fieldset").disabled=select.disabled=true;status.textContent="Saving…";
      try {await load(month,await api(month,values,record.revision));}
      catch {status.textContent="Save unconfirmed. Reload to check the latest budget.";el("fieldset").disabled=select.disabled=false;}
    };
    host.refreshExpenses=async ()=>{
      const latest=await api(month);
      if(id!==seq)return;
      if(latest.revision!==record.revision){
        if(!dirty) return load(month,latest);
        status.textContent="Budget changed elsewhere. Reload before saving.";
      }
      record.cash_snapshot=latest.cash_snapshot;
      stats=latest.stats;
      updatePos();
      render();
    };
    render();
    status.textContent=preview?"Preview only":saved?"Budget saved":record.plan?"":"No budget saved yet";
  }
  return load(selected);
}



// Read-only budget access for the Overview. Keep the existing RPC permission gate.
export async function overviewBudget(month) {
  const {plan,stats}=await request(month);
  return {target:plan && stats ? estimate(plan,stats) : null, margin:plan?.margin};
}


export async function mountCashEditor(host,month,api=request,record=null,onSaved=null){
  record??=await api(month);
  const snap=record?.cash_snapshot;
  if(!host||!snap?.parts||!record.bills||snap.month!==month)return;
  const reserve=estimate(record.plan,record.stats)?.cash;
  if(!Number.isFinite(reserve))return;
  const left=cents(snap.amount)-cents(reserve);
  const box=document.createElement("div");
  host.replaceChildren(box);host.hidden=false;
  box.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0"><div><small>After Budget · '+month.slice(0,7)+'</small><strong style="display:block;font-size:22px">'+money(left/100)+'</strong></div><button type="button">Edit</button></div><dialog aria-label="Edit after budget" style="width:min(390px,90vw);max-height:85vh;overflow:auto;padding:20px;border:none;border-radius:14px;background:white;color:#16332a"><form style="display:grid;gap:12px"><h2>Edit After Budget</h2><small>Monthly budget · '+money(reserve)+'</small><div data-rows></div><button type="button">+ Add amount</button><output aria-live="polite"></output><small>Updates your cash snapshot only. No POS transaction.</small><div role="alert"></div><div style="display:flex;gap:8px"><button type="button">Cancel</button><button type="submit">Save</button></div></form></dialog>';
  const [open,add,cancel,save]=box.querySelectorAll("button");
  const dialog=box.querySelector("dialog"),form=box.querySelector("form"),rows=box.querySelector("[data-rows]"),error=form.querySelector("[role=alert]");
  const parts=()=>Array.from(rows.querySelectorAll("input"),i=>i.valueAsNumber);
  const sum=()=>parts().reduce((a,v)=>a+cents(v),0);
  function update(){
    add.disabled=rows.childElementCount>=50;
    form.querySelector("output").textContent="After Budget "+money(sum()/100)+" · Cash on hand "+money((sum()+cents(reserve))/100);
    save.disabled=!rows.childElementCount||!form.checkValidity()||sum()+cents(reserve)>9999999900;
  }
  function row(amount){
    const div=document.createElement("div");
    div.style="display:flex;gap:8px;align-items:center;margin:6px 0";
    div.innerHTML='<span>₱</span><input aria-label="Amount in pesos" style="min-width:0;width:100%;padding:9px;font-size:16px" type="number" required min="0" max="99999999" step=".01" inputmode="decimal"><button type="button" aria-label="Remove amount">×</button>';
    div.querySelector("input").value=amount;
    div.querySelector("button").onclick=()=>{div.remove();update()};
    rows.append(div);update();
  }
  open.onclick=()=>{
    rows.replaceChildren();error.textContent="";
    snap.parts.forEach(row);
    if(sum()!==left)error.textContent="Budget changed. Check the amounts before saving.";
    dialog.showModal();
  };
  cancel.onclick=()=>dialog.close();add.onclick=()=>row("");form.oninput=update;
  dialog.oncancel=e=>{if(form.inert)e.preventDefault()};
  form.onsubmit=async e=>{
    e.preventDefault();if(form.inert||save.disabled)return;
    form.inert=true;error.textContent="Saving…";
    try{
      const result=await api(month,{bill_action:"cash_parts",parts:parts(),reserve,version:record.bills.version,cash_version:snap.version},record.revision);
      if(result?.cash_snapshot?.version!==snap.version+1||cents(result.cash_snapshot.amount)!==sum()+cents(reserve))throw Error();
      dialog.close();
      if(onSaved)onSaved(result);else await mountCashEditor(host,month,api,result);
    }catch{form.inert=false;error.textContent="Save unconfirmed. Reload to check the latest amounts."}
  };
}
