import {ownerAccess,mountPlanner} from "./ownerPlanner.js";
import {mountDrawerReview} from "./drawer-review.js";
import {renderInsights} from "./retailInsights.js";
import {getOverviewMonth,getPosProfit} from "./services/adminOverview.js";
import {overviewBudget,mountCashEditor} from "./opexPanel.js";

const fmt=n=>Number.isFinite(n)?(n<0?"−":"")+"₱"+Math.abs(n).toLocaleString("en-PH",{maximumFractionDigits:2}):"—";
const template=`<style>*{box-sizing:border-box}:host{margin:0;background:#f6f7f8;color:#16191e;font:14px/1.45 "Inter Labels",sans-serif;font-variant-numeric:tabular-nums;--lime:#bdff41;--line:#e0e3e6;--muted:#5c6470}
nav{background:white;border-bottom:1px solid var(--line)}main,header{max-width:1240px;padding:0 26px;margin:auto}header,.flex,.row{display:flex;align-items:center;justify-content:space-between;gap:10px}header{height:60px}header b,h1,h2{font-size:18px;letter-spacing:-.45px;margin:0}header b{letter-spacing:-1px}small,.badge{font-size:12px;color:var(--muted)}.badge{background:#fff2d6;color:#795000;border-radius:20px;padding:5px 12px}main>.flex{margin:20px 0}main{padding-bottom:30px}
.top,.bottom,aside{display:grid;gap:16px}.top{grid-template-columns:1fr 1fr;margin-bottom:16px}.bottom{grid-template-columns:minmax(0,2fr) minmax(310px,1fr)}section{min-width:0;padding:20px 22px;background:white;border-radius:14px;border:1px solid var(--line)}.sale{background:var(--lime);border-color:#abe73a}.amount{display:block;font-size:24px;letter-spacing:-.7px;font-weight:700;margin:6px 0}button, input,select{font:600 16px Inter,sans-serif;color:inherit;border:1px solid #d4d8dc;border-radius:8px;background:white;padding:9px 12px;cursor:pointer}button:hover{background:#f1f4ed}button:focus-visible,select:focus-visible{outline:3px solid #376dcf}#edit{background:#171b20;color:white;border:0}.top section{display:flex;flex-direction:column;justify-content:space-between;gap:4px}.top svg{width:22px;height:22px}#progress{height:7px;border-radius:5px;background:#eceff1;overflow:hidden;margin-top:8px}#fill{background:#94d313;height:100%;width:0}.row{border-top:1px solid var(--line);padding:11px 0}.row:last-child{padding-bottom:0}.row b{font-size:16px}.alert b{background:#fff0d4;color:#804608;padding:2px 9px;border-radius:6px}aside h2{margin-bottom:14px}#plot{height:235px;position:relative;margin:32px 12px 43px 48px}#plot svg{width:100%;height:100%;position:absolute}#plot button{width:3.84%;height:100%;transform:translateX(-50%);border:none;background:none;position:absolute;padding:0;top:0}#plot button:hover,#plot button[aria-pressed=true]{background:#99ce241c}#plot i{position:absolute;left:50%;transform:translate(-50%,50%);width:8px;height:8px;border:2px solid #1e252c;border-radius:50%;background:white}#plot button[aria-pressed=true] i{width:14px;height:14px;background:var(--lime)}#plot small{position:absolute;transform:translateX(-50%);top:calc(100% + 10px);left:50%}.axis{position:absolute;right:102%;font-size:12px;color:var(--muted);transform:translateY(50%)}.summary{padding:12px;background:#f5f7f9;border-radius:8px}.summary b{font-size:18px}.graph{display:flex;flex-direction:column}.graph #plot{flex:1;min-height:215px}.graph>.flex{flex-wrap:wrap}.foot{margin-top:12px;display:block}dialog{width:min(380px,94%);border:0;border-radius:16px;padding:24px;color:inherit}dialog::backdrop{background:#11182766}input{display:block;width:100%;margin:8px 0}form>.flex{margin-top:18px}#apply{background:var(--lime)}label{display:block;margin-top:14px}
@container(max-width:850px){.bottom{grid-template-columns:100%}aside{grid-template-columns:1fr 1fr}.graph #plot{min-height:180px}}
@container(max-width:620px){main,header{padding:0 12px}.top,.bottom,aside{gap:10px;grid-template-columns:100%}.top{margin-bottom:10px}section{padding:15px}main>.flex{margin:14px 0;flex-wrap:wrap}#plot i{width:5px;height:5px;border-width:1px}#plot{margin-left:40px}#plot button[aria-pressed=true] i{width:10px;height:10px}.graph #plot{min-height:155px}select{max-width:112px}main{padding-bottom:24px}.flex{flex-wrap:wrap}}

.profit{margin:0 0 16px;border-radius:12px;background:#202429;color:white;overflow:hidden}
.profit summary{cursor:pointer;display:flex;align-items:center;gap:22px;padding:13px 20px;list-style:none}
.profit summary::-webkit-details-marker{display:none}
.profit summary strong{color:var(--lime);font-size:18px;margin-right:6px}
.profit summary small{color:#d1d6de}
.profit summary b{margin-left:auto;color:var(--lime)}
.profit summary b:after{content:' ＋'}
.profit[open] summary b:after{content:' −'}
.profit summary:focus-visible{outline:2px solid var(--lime);outline-offset:-4px}
.breakdown{display:grid;grid-template-columns:1fr 1fr;gap:25px;background:white;color:#16191e;padding:16px 20px;border:1px solid var(--line);border-radius:0 0 12px 12px}
.breakdown .row{padding:6px 0}.breakdown .row:first-child{border:0}
.breakdown p{margin:7px 0}.idea{background:#f2f8e9;padding:14px;border-radius:9px}
@container(max-width:960px){.profit summary{display:grid;grid-template-columns:1fr 1fr;gap:6px}.profit summary b{margin-left:0}.breakdown{grid-template-columns:1fr;gap:10px}}
@container(max-width:600px){.profit summary{grid-template-columns:1fr auto;padding:12px;gap:6px}.profit summary span,.profit summary small{grid-column:1/-1}.profit summary b{grid-column:2;grid-row:1}.profit summary span:first-child{grid-column:1}.profit summary strong{display:block}.breakdown{padding:12px}}

:host{--lime:#b9ff36;background:#f5f6f8}
.sale{border-color:#aef12e}
#attention .alert:not(:nth-child(2)) b{background:#ffebec;color:#b4232e}
#attention .alert:nth-child(2) b{color:#924900;background:#fff0cf}
.row:not(.alert):not(.active) b{color:#69717e}
#ops .active b{padding:2px 9px;border-radius:6px;background:#e9f1ff;color:#1e54ba}
#ops .active:last-child b{background:#dcfce7;color:#136b34}
#gap.done b{color:#137a39}
#progress{background:#e7ebee;height:8px}
#fill{background:#3971c7}
#gap.done+#progress #fill{background:#15803d}
.profit summary span:first-child strong{color:#ffca66}
.profit summary span small{display:block;color:#ffda93}
.profit summary{gap:18px}
@container(max-width:960px){.profit summary{gap:8px}}

.breakdown{padding:22px;gap:30px}.breakdown h2{margin-bottom:10px}.breakdown .row{padding:9px 0}.breakdown .row b{color:#202429!important}.breakdown .earned b,.green{color:#13773c!important}.breakdown .row.earned b{color:#13773c!important;font-size:18px}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.metrics b{display:block;font-size:18px}.meter{margin:10px 0 18px;height:9px;border-radius:9px;background:#ebeef1;overflow:hidden}.meter div{height:100%;background:#e5a326;width:93.11%;border-radius:9px}.idea{padding:15px}.idea .metrics{margin:9px 0}.idea h2{font-size:16px}
#review{font-size:14px;color:#864300;background:#fff4dd;border:0;width:100%;margin-top:12px;text-align:left;display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap}
#costs{width:min(445px,95%)}#costs h2{margin-bottom:12px}#costs .row{font-size:14px}#costs button{margin-top:12px;width:100%}
@container(max-width:600px){.breakdown{padding:14px;gap:20px}.metrics b{font-size:16px}.idea{padding:10px}.metrics small{display:block}.metrics{gap:4px}}

:host{display:block;container-type:inline-size;width:100%;min-width:0;overflow-wrap:normal}
main{padding-top:1px}#profit[hidden],[hidden]{display:none!important}
#costs{max-height:80vh;overflow:auto}#tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
a{color:inherit;font-weight:600}#profit .row b{flex-shrink:0}
#plot small,.axis{white-space:nowrap}#costs .row{overflow-wrap:anywhere}#plot button{display:flex;justify-content:center}#monthInput{max-width:175px;font-size:14px}
#plot button:focus-visible{z-index:1}
@container(max-width:620px){main{padding-top:1px}.profit summary span:first-child{grid-column:1/-1}.profit summary b{grid-row:1;justify-self:end}.profit summary span:first-child{padding-right:75px;grid-row:1}}
.graph{container-type:inline-size}#metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border-radius:12px;overflow:hidden;margin:15px 0 10px;font:600 13px/1.5 "Inter Labels",sans-serif}
#metrics>div{padding:12px 9px;background:#f6f8f7;overflow-wrap:anywhere}#metrics>div:first-child{background:#e8fbc1}#metrics b{display:block;font-size:clamp(17px,3cqw,25px);letter-spacing:-.6px}#metrics small,#legend{font-size:11px;font-weight:500}.positive{color:#08765d}.negative{color:#a74821}#goalLabel{color:#93570a}
#brief:not([hidden]){display:flex;align-items:center;gap:12px;justify-content:space-between;border-radius:12px;background:#f3f6f3;padding:14px;font-size:13px}#showInsights{background:#17231e;color:white;white-space:nowrap;font-size:13px}#signal{margin:3px 0}#insights{width:min(550px,94vw);overflow-wrap:anywhere}#closeInsights{float:right;font-size:13px}#breakdown h2{margin-bottom:18px}#breakdown .row b{text-align:right;font-size:14px}#breakdown p{color:var(--muted);font-size:12px}#breakdown summary{cursor:pointer}#monthInput{width:auto;margin:0;font-size:14px}#pick{font-size:14px}
@container(max-width:645px){#metrics{grid-template-columns:1fr 1fr}#metrics>div{padding:8px 12px}#metrics>div:first-child{grid-column:span 2}#metrics b{font-size:21px}#brief:not([hidden]){flex-direction:column;align-items:stretch}#monthInput{max-width:158px}}
</style><main><div class=flex><h1>Overview</h1><div id=tools><small id=stamp></small><button type="button" id="quotaRefresh">Refresh</button><a class=ov2-open-pos href="https://trry-pos.vercel.app" target="_blank" rel="noreferrer">Open POS</a></div></div>
<div id="targets" hidden></div><div class=top>
<section class=sale><div class=flex><h2>Today's sales</h2><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8h18l-2-5H5L3 8Zm1 0v3q2 4 5 0 3 4 6 0 3 4 5 0V8M5 13v8h14v-8M10 21v-5h4v5"/></svg></div><strong class=amount id=today></strong><div id=separate></div></section>
<section id="ownerCash" hidden></section><section><div class=flex><h2>Daily retail budget target</h2><button id=edit>Set target</button></div><div id=gap aria-live=polite>Checking target…</div><div id=progress><div id=fill></div></div></section></div>
<details class="profit" id="profit" hidden></details><details id="drawerReview" style="background:white;padding:14px;margin-bottom:16px"></details><details id="cashCheck" style="background:white;padding:14px;margin-bottom:16px"><summary>Cash reconciliation</summary></details><div class=bottom><section class=graph><div class=flex><div><h2>Daily retail sales</h2><small>Net sales · Philippine time</small></div><input type=month id=monthInput min="2026-12" aria-label="Sales month"><select id=pick aria-label="Select date"></select></div><div id=metrics></div><div id=legend hidden>● Net sales　<span class=positive>━ 7-day average</span>　<span id=goalLabel></span></div><div id=plot></div>
<div id=brief hidden><div><b>✦ Smart Insight</b><div id=signal></div><b>Recommendation </b><span id=advice></span></div><button id=showInsights>View Insights →</button></div>
<dialog id=insights aria-label="Sales insights"><button id=closeInsights>Close ×</button><div id=breakdown></div></dialog><small class=foot></small></section>
<aside><section><h2>Needs attention</h2><div id=attention></div></section><section><h2>Operations</h2><div id=ops></div></section></aside></div></main>
<dialog id=target><form id=form><h2>Daily retail target</h2><label>Goal in pesos<input id=goal  type=number required min=1 max=99999999 step=1 inputmode=numeric></label><small>For this view only. Reload to restore the budget target.</small><div class=flex><button type=button id=cancel>Cancel</button><button id=apply>Apply</button></div></form></dialog>
<dialog id=costs aria-label="Review missing costs"></dialog>`;

function chart(el,month,current,rows,total,goal,selected,selectTarget) {
  const a=rows.map(r=>r.value);
  const averages=rows.map(r=>r.insight.avg).filter(Number.isFinite);
  const high=Math.max(goal||0,...a,...averages);
  const low=Math.min(0,...a,...averages),span=Math.max(1,high-low);
  const magnitude=10**Math.floor(Math.log10(span/4));
  const step=Math.max(1,Math.ceil(span/4/magnitude)*magnitude);
  const min=Math.floor(low/step)*step;
  const ticks=Math.max(4,Math.ceil((Math.max(0,high)-min)/step));
  const x=i=>a.length===1?50:100*i/(a.length-1);
  const y=v=>100*(v-min)/(ticks*step);
  const pts=a.map((v,i)=>x(i)+','+(100-y(v)));
  const label=new Date(month+"-01T12:00Z").toLocaleString('en-US',{month:'short',timeZone:'UTC'});
  const partial=current===month;
  const solid=partial?pts.slice(0,-1):pts;
  const plot=el("plot"),pick=el("pick");
  el('brief').hidden=el('legend').hidden=false;
  el('goalLabel').textContent=goal?(selectTarget?'┄ Daily average target ':'┄ Target ')+fmt(goal):'';
  const trend=rows.flatMap(({insight:r},i)=>r.avg!=null&&!r.partial?[x(i)+','+(100-y(r.avg))]:[]);
  plot.innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#b9fb40" stop-opacity=".32"/><stop offset="1" stop-color="#b9fb40" stop-opacity=".02"/></linearGradient></defs>
    ${Array.from({length:ticks+1},(_,i)=>`<path d="M0 ${100*i/ticks}H100" stroke="#e3e6e9" vector-effect="non-scaling-stroke"/>`).join("")}
    <polygon fill="url(#fade)" points="0,100 ${pts.join(' ')} 100,100"/>
    <polyline points="${trend.join(' ')}" stroke="#08765d" stroke-width="2" vector-effect="non-scaling-stroke" fill="none"/>
    ${goal?'<path stroke="#c78326" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" d="M0 '+(100-y(goal))+'H100"/>':''}
    <polyline fill="none" stroke="#1b2129" vector-effect="non-scaling-stroke" stroke-width="2.5" points="${solid.join(' ')}"/>
    ${partial?`<polyline fill="none" stroke="#1b2129" stroke-dasharray="4 4" vector-effect="non-scaling-stroke" stroke-width="2" points="${pts.slice(-2).join(' ')}"/>`:""}</svg>`;
  for(let i=0;i<=ticks;i++){
    const mark=document.createElement("span"),v=min+i*step;
    mark.className="axis";mark.style.bottom=(100*i/ticks)+"%";
    mark.textContent=Math.abs(v)>=1000?"₱"+v/1000+"k":fmt(v);plot.append(mark);
  }
  const select=i=>{
    pick.value=i;
    const quota=selectTarget?.(i);
    renderInsights(el,rows[i].insight,total,quota?.retail ?? goal);
    if(quota?.retail===0){
      const tile=el('metrics').children[1];
      if(tile)tile.innerHTML='<span>Daily target</span><b>₱0</b><small>Month covered at opening</small>';
    }
    plot.querySelectorAll('button').forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
  };
  pick.replaceChildren();
  a.forEach((v,i)=>{
    const name=label+" "+(i+1);
    pick.add(new Option(name,i));
    const b=document.createElement("button");
    b.title=name+" · "+fmt(v);b.setAttribute("aria-label",b.title);
    b.style.left=x(i)+"%";b.style.width=Math.min(12,100/a.length)+"%";
    const tick=i===a.length-1 || (i%Math.ceil(a.length/6)===0 && a.length-1-i>=a.length/10);
    b.innerHTML=`<i style="bottom:${y(v)}%"></i>${tick?`<small>${i+1}</small>`:""}`;
    b.onclick=()=>select(i);plot.append(b);
  });
  pick.onchange=()=>select(+pick.value);select(selected??(a.length-1));
}

function renderProfit(el,p,budget,month) {
  const panel=el('profit');
  if(!p||p.total==null||p.catalogMissing||!(p.covered||p.units)){
    panel.replaceWith(Object.assign(document.createElement("p"),{textContent:"Profit unavailable · Check sales and catalog costs."}));
    return;
  }
  const goal=Number(budget.margin)>0 && Number(budget.margin)<=100?Number(budget.margin):null;
  const margin=p.margin==null?"—":p.margin.toFixed(1)+"%";
  const gap=goal!=null && p.margin!=null?goal-p.margin:null;
  const coverage=p.total>0&&p.net>=0&&p.net<=p.total?(100*p.net/p.total).toFixed(1)+"% of sales covered":"Coverage unavailable";
  const opportunity=p.teeUnits>0 && p.net>0;
  const bar=gap==null?0:Math.min(100,Math.max(0,100*p.margin/goal));
  const gapText=gap==null?"":Math.abs(gap).toFixed(1)+" pts "+(gap>0?"below":"above")+" "+goal+"% plan";
  const row=(k,v,cls="")=>`<div class="row ${cls}">${k}<b>${fmt(v)}</b></div>`;
  panel.innerHTML=`<summary><span><strong style="color:${gap==null?'white':gap>5?'#ff9999':gap>0?'#ffca66':'#b9ff36'}">${margin}</strong> Est. gross margin<small>${gapText}</small></span>
    <span><strong style="color:${p.gross<0?'#ff9999':'#b9ff36'}">${fmt(p.gross)}</strong> Est. gross profit</span>
    <small>${coverage} · ${fmt(p.omitted)} excluded</small><b>Profit Details</b></summary>
    <div class="breakdown"><div><h2>Retail profit · ${month} to date</h2>
    ${row("Net retail sales",p.total)}${row("Sales with matched costs",p.net)}${row("Estimated cost of goods sold",-p.cost)}${row("Est. gross profit",p.gross,"earned")}
    <small>Before expenses · Current catalog costs · Refunds deducted without stock recovery. ${p.provisional} provisional units.</small>
    ${budget.target?'<p>Planned OPEX '+fmt(budget.target.total)+' · Difference '+fmt(p.gross-budget.target.total)+'</p>':''}
    ${p.omitted||p.excluded||p.unmatched.length?'<button id="review">Review missing costs → <span>'+fmt(p.omitted)+' excluded</span></button>':''}
    </div><div><h2>Gross margin</h2><div class="metrics">
    <div><small>Estimated</small><b>${margin}</b></div><div><small>Plan</small><b>${goal==null?'—':goal+'%'}</b></div><div><small>Gap</small><b>${gap==null?'—':Math.abs(gap).toFixed(1)+' pts'}</b></div></div>
    <div class="meter" ${gap==null?'hidden':''}><div style="width:${bar}%;background:${gap<=0?'#15803d':'#e5a326'}"></div></div>
    ${opportunity?`<div class="idea"><h2>TRRY 280 · Cost savings example</h2><div class="metrics"><div><small>Unit cost</small><b>₱135</b></div><div><small>Test cost</small><b>₱130</b></div><div><small>Potential gain</small><b class="green">+${fmt(p.teeUnits*5)}</b></div></div>
    <small>Test a supplier quote. At unchanged prices, ₱5 less across ${p.teeUnits} matched units adds ${(p.teeUnits*500/p.net).toFixed(2)} points to covered margin.</small></div>`:""}
    </div></div>`;
  panel.open=false;panel.hidden=false;
  if(el("review"))el("review").onclick=()=>{
    const modal=el("costs");
    modal.innerHTML='<h2>Sales without matched costs</h2>';
    const line=(label,value)=>{
      const div=document.createElement("div"),b=document.createElement("b");
      div.className="row";b.textContent=fmt(value);div.append(String(label),b);modal.append(div);
    };
    for(const item of p.unmatched)line(item.name||"Unnamed item",item.amount);
    for(const item of p.gaps)line("POS · "+item.name,item.amount);
    if(p.missing.length)modal.append("Verify unit costs against purchase records.");
    line("Total excluded",p.omitted);
    const close=document.createElement("button");close.textContent="Close";close.onclick=()=>modal.close();modal.append(close);modal.showModal();
  };
}


export async function mountOwner(host,snapshot){
  const [data,owner]=await Promise.all([snapshot,ownerAccess().catch(()=>null)]);
  const date=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Manila"});

  if(!host.isConnected)return;
  const root=host.attachShadow({mode:"open"});root.innerHTML=template;
  const el=id=>root.getElementById(id),current=data.sales.currentMonth;
  el("quotaRefresh").onclick=()=>location.reload();
  mountDrawerReview(el("drawerReview"));
  const today=data.sales.available?data.sales.periods?.Today:null;
  const net=today?.historyOK?today.net:null;
  el("stamp").textContent=new Date().toLocaleString("en-US",{timeZone:"Asia/Manila",month:"short",year:"numeric",day:"numeric",hour:"numeric",minute:"2-digit"})+" PH";
  el('today').textContent=fmt(net)+" retail";
  el("separate").textContent="Manufacturing collections (separate) · "+fmt(today?.manufacturing);
  const list=(id,rows)=>{
    for(const [label,value] of rows){
      const div=document.createElement("div"),b=document.createElement("b");
      div.className="row"+(Number(value)>0?(id==="attention"?" alert":" active"):"");
      b.textContent=value??"—";div.append(label,b);el(id).append(div);
    }
  };
  const metric=i=>data.attention[i]?.available?data.attention[i].value:null;
  list("attention",[["Overdue orders",data.overdue],["Quotes waiting over 24h",metric(0)],["Blocked production",metric(1)]]);
  list("ops",[["Orders due today",metric(2)],["Queued for production",data.queued],["In production / QC",data.working],["Ready for release",data.readyToRelease.value]]);
  const foot=root.querySelector(".foot"),input=el("monthInput");
  el('edit').hidden=true;
  if(!current){
    foot.textContent="Sales unavailable.";el("gap").textContent="Target unavailable.";
    input.disabled=true;el("pick").disabled=true;return;
  }
  input.max=input.value=current;
  let revision=0,active=null,daily=null;
  el("showInsights").onclick=()=>el("insights").showModal();
  el("closeInsights").onclick=()=>el("insights").close();
  function repaint(index){
    if(active)chart(el,active.month,current,active.rows,active.summary.net,active.selectTarget?monthlyPlan.retail/monthDays(active.month):active.month===current?daily:active.goal,index,active.selectTarget);
  }
  async function draw(month){
    const request=++revision;
    const planned=!!owner&&month>="2027-01";
    const panel=el("targets");
    panel.style.marginBottom="16px";
    panel.hidden=!planned&&!(owner&&month===current);
    const preview=!!owner&&month==="2026-12"&&current===month;
    const top=root.querySelector(".top");
    top.hidden=planned||preview;
    top.style.display=top.hidden?"none":"";
    if(preview)root.querySelector(".graph .flex").append(el("edit"));
    else top.querySelector("section:last-child .flex").append(el("edit"));
    panel.textContent=planned?"Loading monthly progress…":"";
    el("cashCheck").replaceChildren(Object.assign(document.createElement("summary"),{textContent:"Cash reconciliation unavailable"}));active=null;el("insights").close();el("brief").hidden=el("legend").hidden=true;
    el("metrics").replaceChildren();el("breakdown").replaceChildren();
    foot.textContent="Loading sales…";el("plot").replaceChildren();el("pick").replaceChildren();

    try{
      const [result,prior]=await Promise.all([getOverviewMonth(month),month===current?null:overviewBudget(month+"-01").catch(()=>null)]);
      if(request!==revision)return;
      if(owner&&month===current){
        const control=result.summary.controls?.find(r=>r.d===date);
        const flagged=control?.shifts?.filter(s=>s.variance!==0||s.ledgerDelta!==0).length;
        el("attention").querySelector("[data-cash]")?.remove();
        list("attention",[["Flagged shifts today",flagged]]);
        el("attention").lastElementChild.dataset.cash="true";
      }
      const attach=dest=>{
        const dateKey=month+"-"+String(result.rows.length).padStart(2,"0");
        if(dateKey!==date){dest.textContent="Refresh for the current Manila date.";return}
        mountPlanner(dest,{id:owner.id,date});
      };
      if(preview){
        showUpcoming(panel,result,date);
        attach(el("planner"),null);
      }
      const selectTarget=planned?showTargets(panel,result,month,current,attach,index=>{
        el("pick").value=index;
        el("pick").onchange();
      }):null;
      const check=el("cashCheck"),controls=result.summary.controls;
      check.replaceChildren(document.createElement("summary"));
      const add=message=>{const p=document.createElement("p");p.textContent=message;check.append(p)};
      const shifts=controls?.flatMap(r=>r.shifts.map(s=>({...s,d:r.d})))||[];
      const issues=shifts.filter(s=>s.variance!==0||s.ledgerDelta!==0);
      const bad=controls?.reduce((n,r)=>n+r.errors,0);
      check.firstChild.textContent="Cash reconciliation · "+month+" · "+(!controls?"Unavailable":issues.length+" shifts to review · "+bad+" receipt mismatches");
      if(controls){
        const sum=k=>controls.reduce((n,r)=>n+Number(r[k]),0);
        add("Net POS cash "+fmt(sum("cash"))+" · GCash "+fmt(sum("gcash"))+" · Separate legacy retail "+fmt(sum("legacy")));
        add("Manufacturing collections "+fmt(result.summary.manufacturing)+" · Drawer variances use closed shifts only. Verify receipts before adjusting.");
        if(!shifts.length)add("No closed shifts found.");
        for(const r of controls)if(r.errors)add(r.d+" · "+r.errors+" receipt totals need review");
        for(const r of issues)add(r.d+" · "+r.ref+" · Expected "+fmt(r.expected)+" · Counted "+fmt(r.counted)+" · "+(r.variance==null?"Count missing":r.variance===0?"Balanced":(r.variance>0?"Over ":"Short ")+fmt(Math.abs(r.variance)))+" · Ledger difference "+fmt(r.ledgerDelta));
      }
      active={...result,month,selectTarget,goal:prior?.target?.cashDaily||null};repaint();
      foot.textContent=month===current?"Today’s sales are partial.":"Profit stays on the current month.";
     }catch{if(request===revision){foot.textContent="Month unavailable. Select another month or reload.";panel.textContent="Monthly progress unavailable. Reload to retry."}}
  }
  input.onchange=()=>{if(!input.value)input.value=current;void draw(input.value)};
  void draw(current);
  if(owner)mountCashEditor(el("ownerCash"),current==="2026-12"?"2027-01-01":current+"-01").catch(()=>{});
  const budget=await overviewBudget(current+"-01").catch(()=>null);
  
  const setGoal=(n,temporary)=>{
    daily=n>0?Number(n):null;
    if(active?.month===current && !active.selectTarget)repaint(+el("pick").value);
    el('goal').value=n||"";
    el("edit").textContent=owner&&current==="2026-12"?"December retail budget":n?"Edit target":"Set target";
    const diff=net-n;
    el('gap').classList.toggle('done',!!n && net!=null && diff>=0);
    el('gap').innerHTML=net==null?"Retail sales unavailable.":!n?"Set a retail goal for this view.":`<b>${diff===0?"Goal reached":fmt(Math.abs(diff))+(diff>0?" above goal":" to go")}</b> · ${fmt(n)} ${temporary?"temporary":"budget"} target`;
    el("fill").style.width=(n?Math.max(0,Math.min(100,net*100/n)):0)+"%";
  };
  setGoal(budget?.target?.cashDaily,false);
  el("edit").hidden=false;
  el('edit').onclick=()=>el('target').showModal();el('cancel').onclick=()=>el('target').close();
  el('form').onsubmit=e=>{e.preventDefault();setGoal(+el("goal").value,true);el("target").close()};
  if(!budget){
    el('gap').textContent='Budget unavailable. Set a temporary goal or reload.';
    return;
  }
  const profit=await getPosProfit().catch(()=>null);
  renderProfit(el,profit,budget,current);
}



// The PH month report already nets retail returns and deduplicates manufacturing receipts.
const monthlyPlan = Object.freeze({retail:262500, manufacturing:87500});
const monthDays = key => new Date(Date.UTC(+key.slice(0,4),+key.slice(5),0)).getUTCDate();
const targetCss = `
#targets{margin:0 0 18px;font:14px/1.45 "Inter Labels",Inter,Arial,sans-serif;color:#171b20;font-variant-numeric:tabular-nums;container-type:inline-size}
#targets *{box-sizing:border-box}
#targets .tg-row{display:flex;justify-content:space-between;gap:12px;align-items:center}
#targets .tg-hero{background:#191d20;color:white;padding:23px 26px;border-radius:17px}
#targets .tg-date{display:flex;align-items:center;gap:10px;color:#d6d9da;font-size:13px}
#targets button{color:white;background:#313639;border:1px solid #45494d;font:600 14px Inter,Arial,sans-serif;border-radius:8px;padding:5px 11px;cursor:pointer}
#targets button:disabled{opacity:.4;cursor:default}
#targets .tg-note{font-size:13px;color:#bec4c8}
#targets .tg-lime{color:#bdff41}
#targets .tg-track{height:9px;border-radius:5px;background:#e9ecee;position:relative;margin:12px 0}
#targets .tg-track i{display:block;height:100%;border-radius:5px;background:var(--ink,#bdff41)}
#targets .tg-hero .tg-track{background:#41474a}
#targets .tg-track em{position:absolute;top:-4px;height:17px;width:2px;background:currentColor;box-shadow:0 0 0 1px #191d2040}
#targets .tg-card{background:white;border:1px solid #dfe3e6;border-radius:16px;padding:21px 24px}
#targets .tg-money{font-size:28px;letter-spacing:-1px;font-weight:700;margin:14px 0 0}
#targets .tg-muted{color:#606a74;font-size:13px;letter-spacing:0;font-weight:450}
#targets .tg-detail{margin-top:17px;padding-top:11px;border-top:1px solid #e6e8ea}
#targets .tg-detail>div{padding:4px 0}
#targets .tg-fine{color:#5a636c;font-size:12px;line-height:1.65;margin:5px 2px}
@container(max-width:760px){#targets .tg-card,#targets .tg-hero{padding:16px}#targets .tg-money{font-size:24px}}

    #targets .duo{display:grid;grid-template-columns:1.2fr 1fr;gap:16px;margin-bottom:16px}
    #targets .tg-hero{align-items:center;gap:32px}
    #targets .tg-hero .tg-track{background:#454b50;margin:9px 0;height:7px}
    #targets .tg-hero .tg-track i{background:var(--ink,#bcfa39)}
    #targets .tg-card{--ink:#119b78;min-width:0}
    #targets .tg-card .tg-row{flex-wrap:wrap}
    #targets .tg-date{margin-bottom:14px}
    #targets .major{font-size:clamp(32px,4.5cqw,48px);letter-spacing:-.045em;display:block;margin:4px 0}
    #targets .tg-row{flex-wrap:wrap}
    #targets #planner button{color:#192023;background:#fff;border-color:#d8dfe2}
    #targets #planner button.primary{background:#c0fa37}
    @container(max-width:810px){#targets .duo{grid-template-columns:1fr;gap:14px}}
`;
function showUpcoming(node,result,date){
  const retail=result.rows.at(-1)?.value;
  const payment=result.summary.controls?.find(row=>row.d===date)?.amount;
  const manufacturing=payment==null?null:Number(payment);
  const combined=Number.isFinite(retail)&&Number.isFinite(manufacturing)?retail+manufacturing:null;
  const label=new Date(date+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  const goal=monthlyPlan.retail+monthlyPlan.manufacturing;
  const channels=[["Retail","Net sales",retail,"#62dfc3"],["Manufacturing","Payments received",manufacturing,"#b1a2ff"]];
  const sales=channels.map(([name,desc,amount,color])=>{
    const share=combined>0&&retail>=0&&manufacturing>=0?100*amount/combined:null;
    return `<div><div class="tg-row"><b>${name}</b><b style="color:${color}">${Number.isFinite(amount)?fmt(amount):"Unavailable"}</b></div>
    ${share==null?"":`<div class="tg-track"><i style="--ink:${color};width:${share}%"></i></div>`}
    <div class="tg-row tg-note"><span>${desc}</span><span>${share==null?"":share.toFixed(1)+"% of today’s total"}</span></div></div>`;
  }).join("");
  node.innerHTML=`<style>${targetCss}</style>
    <div class="tg-hero duo"><div><div class="tg-date">${label}</div>
      <b>Today’s combined total</b><strong class="major tg-lime">${combined==null?"Unavailable":fmt(combined)}</strong>
      <span class="tg-note">Net retail sales + manufacturing collections</span></div>
      <div style="display:grid;gap:18px">${sales}</div></div>
    <div class="duo"><div id="planner"></div>
      <div class="tg-card"><div class="tg-row"><b>January 2027 goal</b>
        <span style="color:#405d09;background:#effbd8;padding:6px 10px;border-radius:20px;font-size:12px;font-weight:600">Starts Jan 1</span></div>
        <div class="tg-money">${fmt(goal)}</div>
        <div class="tg-track" style="display:flex;overflow:hidden"><i style="width:${monthlyPlan.retail*100/goal}%;background:#13896f;border-radius:0"></i><i style="flex:1;background:#8772dd;border-radius:0"></i></div>
        ${channels.map(([name,desc],i)=>`<div class="tg-row" style="margin-top:20px"><b><span style="color:${i?'#8772dd':'#13896f'}">●</span> ${name}</b><b>${fmt(i?monthlyPlan.manufacturing:monthlyPlan.retail)}</b></div><div class="tg-row tg-muted"><span>${desc}</span><span>${i?25:75}% of goal</span></div>`).join("")}
        <div class="tg-detail tg-muted">Tracking starts January 1, 2027 (Philippine time). December sales and collections stay in December.</div>
      </div></div>`;
}
function showTargets(node,result,month,current,attach,onDay) {
  const {rows,summary}=result;
  const days=monthDays(month),last=rows.length;
  const payments=new Map((summary.controls||[]).map(r=>[r.d,r.amount]));
  const goals=Object.values(monthlyPlan),totalGoal=goals[0]+goals[1];
  const sum=values=>values.every(Number.isFinite)?Math.round(values.reduce((a,b)=>a+b,0)*100)/100:null;
  const percent=(a,g)=>a==null?'Unavailable':(100*a/g).toFixed(1)+'%';
  return function paint(index){
    const day=index+1;
    const key=month+'-'+String(day).padStart(2,'0');
    const label=new Date(key+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',year:'numeric',day:'numeric',timeZone:'UTC'});
    const today=day===last&&month===current;
    const daily=[rows.slice(0,day).map(r=>r.value),rows.slice(0,day).map((_,i)=>{
      const n=payments.get(month+'-'+String(i+1).padStart(2,'0'));
      return n==null?null:Number(n);
    })];
    const amounts=daily.map(sum),total=sum(amounts);
    const gap=(g,a)=>a==null?'—':fmt(Math.max(0,g-a));
    const line=(k,v,cls='')=>'<div class="tg-row '+cls+'"><span>'+k+'</span><b>'+v+'</b></div>';
    const track=(a,g)=>'<div class="tg-track"><i style="width:'+(a==null?0:Math.min(100,Math.max(0,a*100/g)))+'%"></i><em style="left:'+day*100/days+'%"></em></div>';
    const pace=Math.round(totalGoal*day/days*100)/100;
    const targets=goals.map((goal,i)=>{
      const before=sum(daily[i].slice(0,-1));
      return before==null?null:Math.round(Math.max(0,Math.round((goal-before)*100))/(days-day+1))/100;
    });
    const todaySum=sum(daily.map(values=>values.at(-1)));
    const todayGoal=sum(targets);
    const channels=goals.map((goal,i)=>{
      const paid=daily[i].at(-1),need=targets[i];
      const left=need==null||paid==null?"Unavailable":paid>=need?"Target met":gap(need,paid)+" left";
      const percent=paid==null||need==null?0:need?Math.min(100,Math.max(0,paid/need*100)):100;
      return `<div style="--ink:${i?'#b1a2ff':'#62dfc3'}">
        <div class="tg-row"><b>${i?'Manufacturing':'Retail'}</b><b style="color:var(--ink)">${left}</b></div>
        <div class="tg-track"><i style="width:${percent}%"></i></div>
        <div class="tg-row tg-note"><span>${i?'Payments received':'Net sales'}</span><span>${fmt(paid)} of ${fmt(need)}</span></div></div>`;
    });
    const missing=todaySum==null||todayGoal==null;
    const met=!missing&&todaySum>=todayGoal;
    const title=missing?"Combined quota unavailable":met?"Daily target met":today?"Still needed today":"Daily shortfall";
    const amount=missing?"—":met?fmt(todaySum):gap(todayGoal,todaySum);
    const monthRows=goals.map((g,i)=>`<div class="tg-row" style="margin:16px 0 4px"><b>${i?'Manufacturing':'Retail'}</b><span>${fmt(amounts[i])} / ${fmt(g)}</span></div>
      <div class="tg-muted">${amounts[i]==null?'Unavailable':gap(g,amounts[i])+' left this month'}</div>`).join("");
    node.innerHTML=`<style>${targetCss}    </style><div class="tg-hero duo">
      <div><div class="tg-date"><button aria-label="Previous day" ${day===1?'disabled':''}>‹</button>${label}<button aria-label="Next day" ${day===last?'disabled':''}>›</button></div>
      <b>${title}</b><strong class="major tg-lime">${amount}</strong>
      <div class="tg-row tg-note"><span>${fmt(todaySum)} combined</span><span>Daily target ${fmt(todayGoal)}</span></div></div>
      <div style="display:grid;gap:18px">${channels.join("")}</div></div>
      <div class="${today?'duo':''}">${today?'<div id="planner"></div>':''}
      <div class="tg-card"><div class="tg-row"><b>Monthly goal</b><span>Day ${day} of ${days}</span></div>
      <div class="tg-money">${fmt(total)} <span class="tg-muted">of ${fmt(totalGoal)}</span></div>
      ${track(total,totalGoal)}
      <div class="tg-row"><b>${percent(total,totalGoal)}</b><span>${total==null?'Combined total unavailable':gap(totalGoal,total)+' left'}</span></div>
      ${monthRows}
      <div class="tg-detail">${line('Planned by day-end',fmt(pace))}${line('Vs. planned pace',total==null?'—':fmt(total-pace))}</div>
      <p class="tg-fine">Daily targets divide the remaining goal at opening by calendar days left. Retail is net of refunds. Manufacturing includes deposits, balances and DTF when paid.</p></div></div>`;
    node.querySelectorAll('.tg-date button').forEach((b,i)=>b.onclick=()=>onDay(index+(i?1:-1)));
    if(today)attach(node.querySelector("#planner"),targets[0]);
    return {retail:targets[0]};
  };
}
