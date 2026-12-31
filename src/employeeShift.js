import {scanShopQr} from './employeeQr.js';
import {bindMemos} from "./employeeAccess.js";
const esc = s => String(s ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const money = n => n.toLocaleString("en-PH",{style:"currency",currency:"PHP"});
const time = t => t ? new Date(t).toLocaleTimeString("en-PH",{timeZone:"Asia/Manila",hour:"numeric",minute:"2-digit"}) : "—";
const pending = t => ["IN_PROGRESS","TO_DO","NEEDS_REVISION"].includes(t.status);

export function estimate(days, rates) {
  const ordered = [...rates].sort((a,b)=>b.effective.localeCompare(a.effective));
  let cents=0, count=0, hours=0, missing=0, open=0, review=0;
  for (const d of days) {
    if (!d.in) continue;
    const duration=(Date.parse(d.out)-Date.parse(d.in))/3600000;
    if (!(duration>0)) { open++; continue; }
    count++;
    hours+=duration;
    if (d.approved != null) { cents+=Math.round(100*d.approved); continue; }
    if (!d.fullDay) { review++; continue; }
    const rate=ordered.find(r=>r.effective<=d.date);
    if (!rate) { missing++; continue; }
    cents+=Math.round(100*rate.amount);
  }
  return {amount:cents/100,count,hours,missing,open,review};
}

function schedulePanel(d) {
  const s=d.schedule||{};
  const field=(name,label,required="")=>`<label>${label}<input type="time" name="${name}" value="${esc(s[name])}" ${required}></label>`;
  return `<p>Default shift · ${s.start?esc(s.start)+" – "+esc(s.end):"Not set"}${s.breakStart?" · Break "+esc(s.breakStart)+" – "+esc(s.breakEnd):""}</p>
    ${d.owner?`<details><summary>Set schedule</summary>
      <p>Manila time, same day. Applies from the next time in. Leave both break fields empty for no break.</p>
      <form data-schedule>${field("start","Time in","required")}${field("end","Time out","required")}
      ${field("breakStart","Break starts")}${field("breakEnd","Break ends")}<button>Save schedule</button></form></details>`:""}`;
}

function overtime(d) {
  if(!d.canPay || d.payroll?.confirmed) return "";
  return (d.days||[]).filter(a=>a.ot>0).map(a=>`
    <details ${a.otPay==null?"open":""}><summary>${a.date} · ${a.ot} min OT · ${a.otPay==null?"Pending":a.otApproved? a.otApproved+" min approved · "+money(a.otPay):"Declined"}</summary>
      ${d.owner?`<form data-ot>
      <input type="hidden" name="key" value="${esc(a.reviewKey)}"><input type="hidden" name="date" value="${a.date}">
      <label>Approved minutes<input name="minutes" type="number" min="1" max="${a.ot}" value="${a.otApproved||a.ot}" required></label>
      <label>OT pay (PHP)<input name="amount" type="number" min="0.01" max="9999999" step="0.01" required></label>
      <button>Approve OT</button><button value="decline" formnovalidate>Decline OT</button></form>`:""}
    </details>`).join("");
}

function payslip(p) {
  if (!p?.confirmed) return "";
  return `<details class="es-slip"><summary>View payslip</summary>
    <div class="es-paper">
    <small>TRRY APPAREL · PAYSLIP</small><h2>${esc(p.name)}</h2>
    <p>${esc(p.start)} to ${esc(p.end)} · ${p.days} paid shifts</p>
    <p>Confirmed ${esc(new Date(p.confirmedAt).toLocaleString("en-PH",{timeZone:"Asia/Manila"}))} PH</p>
    <div class="es-row"><span>Base pay</span><b>${money(p.base??p.gross)}</b></div>
    <div class="es-row"><span>Approved overtime</span><b>${money(p.overtime||0)}</b></div>
    <div class="es-row"><span>Gross pay</span><b>${money(p.gross)}</b></div>
    ${p.lines.map(l=>`<div class="es-row"><span>Cash advance · ${esc(l.ref)}</span><b>− ${money(l.amount)}</b></div>`).join("")}
    <div class="es-row"><strong>After CA</strong><h2>${money(p.net)}</h2></div>
    ${earlyPayment(p)}
    <p>CA carried forward · ${money(p.remaining)}</p>
    ${p.records?`<p>Late ${p.late} min · Undertime ${p.early} min</p>`:""}
    <p>Other deductions and premiums are excluded.</p>
    </div><button data-print type="button">Print / Save PDF</button></details>`;
}

function earlyPayment(p) {
  if(!p.paidEarly) return "";
  const due=p.balanceDue;
  return `<div class="es-row"><span>Paid early · ${esc(new Date(p.paidAt).toLocaleDateString("en-PH",{timeZone:"Asia/Manila"}))}</span><b>${money(p.paidEarly)}</b></div>
    ${due==null?"<p>Wait for time-out and reviews before paying any balance.</p>":
    `<div class="es-row"><strong>${due<0?"Excess · manual review":p.confirmed?"Final payment":"Still to pay"}</strong><b>${money(Math.abs(due))}</b></div>`}
    ${due<0?"<p>No automatic deduction. Resolve separately with the employee.</p>":""}`;
}
function earlyOffer(p) {
  const offer=p.earlyOffer;
  if(!offer) return "";
  return `<section><h3>Early Payroll Release</h3>
    <p>Reviewed gross ${money(p.gross)} + today’s full rate ${money(offer.rate)} − CA ${money(offer.ca)}</p>
    ${offer.excluded?`<strong>${offer.excluded} other pending item(s) excluded. This is a partial payment.</strong>`:""}
    <p>Time out as usual. Review OT, short hours and CA at final close.</p>
    <button type="button" class="es-action" data-early>Record early payment · ${money(offer.amount)}</button></section>`;
}
function paySummary(d) {
  const p=d.payroll;
  if (!p) return "<p>Salary unavailable. Refresh to retry.</p>";
  const eligible=p.days>0 && !p.pending && p.end<=d.today;
  return `<div class="es-pay">
    <small>${p.confirmed?"Confirmed payroll":"Estimated pay"}</small>
    <div class="es-row"><span>Base pay</span><b>${money(p.base??p.gross)}</b></div>
    <div class="es-row"><span>Approved OT</span><b>${money(p.overtime||0)}</b></div>
    ${p.otPending?`<p>${p.otPending} overtime decisions pending</p>`:""}
    <div class="es-row"><span>Cash advance</span><b>− ${money(p.deduction)}</b></div>
    ${p.lines.map(line=>`<p>${esc(line.ref)} · ${money(line.amount)}</p>`).join("")}
    <div class="es-row"><strong>After CA</strong><h2>${money(p.net)}</h2></div>
    ${earlyPayment(p)}${d.owner?earlyOffer(p):""}
    ${p.remaining?`<p>CA balance carried forward · ${money(p.remaining)}</p>`:""}
    ${p.confirmed?"<p>Payroll release recorded. CA already applied.</p>":
      p.pending?`<p>${p.pending} items pending review.</p>`:
      !p.days?"<p>No payable shifts yet.</p>":
      !eligible?`<p>Estimate only until ${esc(p.end)}.</p>`:
      d.owner?`<button class="es-action" data-release>${p.paidEarly?"Finalize payroll":"Confirm payroll release"}</button>`:"<p>Awaiting owner confirmation.</p>"}
  </div>`;
}

function salary(d) {
  const rates=d.rates||[], days=(d.payroll?.confirmed && d.payroll.records)||d.days||[];
  const s=estimate(days,rates);
  const current=rates.filter(r=>r.effective<=d.today).sort((a,b)=>b.effective.localeCompare(a.effective))[0];
  return `<section><h3>Attendance ${d.canPay?"& salary":""}</h3>
    ${schedulePanel(d)}<form data-range><label>Month<input required type="month" name="month" value="${d.start.slice(0,7)}"></label>
    <label>Cutoff<select name="half"><option value="01">1–15</option><option value="16" ${d.start.endsWith("16")?"selected":""}>16–end</option></select></label><button>View</button></form>
    <p>${d.start} to ${d.end}</p>
    <p>${s.count} closed shifts · ${(days.reduce((n,a)=>n+(a.worked||0),0)/60).toFixed(2)} h after breaks${s.open?` · ${s.open} excluded for review`:""}</p>
    ${d.canPay?`${paySummary(d)}${payslip(d.payroll)}${overtime(d)}
    <p>${current?`Current rate · ${money(current.amount)} ${current.basis}`:"No current rate"}${s.missing?` · ${s.missing} shifts missing rates`:""}</p>
    <p>Full scheduled shifts use the daily rate. Short or unscheduled days need owner review. OT requires owner approval. Only CA is deducted automatically.</p>
    ${s.review?`<strong>${s.review} pending owner review</strong>`:""}
    ${days.filter(a=>a.in && Date.parse(a.out)>Date.parse(a.in) && (!a.fullDay || a.approved!=null)).map(a=>`
      <details ${a.approved==null?"open":""}><summary>${a.date} · ${a.approved==null?"Pending":money(a.approved)+" reviewed"}</summary>
      <p>${time(a.in)} – ${time(a.out)} · ${((Date.parse(a.out)-Date.parse(a.in))/3600000).toFixed(2)} hours</p>
      ${d.owner&&!d.payroll?.confirmed?`<form data-review><input type="hidden" name="date" value="${a.date}"><input type="hidden" name="basis" value="${esc(a.reviewKey)}">
      <label>Base pay for this day (PHP)<input type="number" name="amount" min="0" max="9999999" step="0.01" required></label>
      <button>Confirm amount</button></form>`:""}</details>`).join("")}
    ${d.owner?`<details><summary>Set pay rate</summary>
      <form data-rate><label>PHP<input type="number" min="0.01" max="9999999" step="0.01" required name="amount"></label>
      <input type="hidden" name="basis" value="daily">
      <label>Effective<input type="date" required value="${d.today}" name="date"></label>
      <button>Save rate</button></form>
      ${rates.map(r=>`<p>${r.effective} · ${money(r.amount)} ${r.basis}</p>`).join("")}</details>`:""}`:""}
    <details><summary>Time records (${days.length})</summary>
    ${days.map(a=>`<div class="es-row"><span>${a.date}<br><small>${esc(a.status)} · ${a.late||0} min late<br>${a.early||0} min short · ${a.ot||0} min OT</small></span><b>${time(a.in)} – ${time(a.out)}</b></div>`).join("")}</details></section>`;
}

export function openShift({rpc,actor,mine,board,access,kiosk=false,focus="",scan=kiosk}) {
  const user=actor();
  const modal=document.createElement("dialog");
  modal.className="employee-shift";
  modal.setAttribute("aria-label","Employee shift");
  document.body.append(modal);
  modal.innerHTML='<header><b>TRRY / Shift</b><button type="button" data-close>Close</button></header><div role="alert"></div><article>Loading shift…</article>';
  const content=modal.querySelector("article"), alert=modal.querySelector("[role=alert]");
  const observer=new MutationObserver(()=>{
    if(actor()!==user || (!kiosk&&!document.querySelector(".shift-launch"))) modal.close();
  });
  observer.observe(document.getElementById("root"),{childList:true,subtree:true});
  modal.onclose=()=>{observer.disconnect();modal.remove()};
  modal.querySelector("[data-close]").onclick=()=>modal.close();
  modal.showModal();
  if(kiosk)modal.querySelector("[data-close]").textContent="Lock";
  let data,busy=false,polling=false,activeTab="attendance";
  if(kiosk) modal.classList.add("es-mobile");
  if(kiosk){
    const idle=()=>modal.open&&!busy&&!document.hidden&&actor()===user&&!modal.querySelector("dialog[open],details[open],[data-cancel],input:focus,select:focus");
    const timer=setInterval(async()=>{
      if(!data||polling||!idle())return;
      polling=true;
      const before=data;
      try{
        const next=await rpc({p_from:before.start,passive:true});
        if(before===data&&idle()&&JSON.stringify(next)!==JSON.stringify(before)){
          data=next;draw(data);
        }
      }catch(e){if(idle())alert.textContent="Updates paused. Refresh to retry."}
      finally{polling=false}
    },15000);
    modal.addEventListener("close",()=>clearInterval(timer),{once:true});
  }
  function attachAccess(d){
    if(!access||(!kiosk&&!d.owner)||modal.querySelector("[data-memos]"))return;
    const button=document.createElement("button");
    button.dataset.memos="";
    button.textContent=kiosk?"Memos":"Memos & PINs";
    modal.querySelector("[data-close]").before(button);
    bindMemos(modal,access,!kiosk);
  }
  function draw(d,confirmOut=false) {
    if(kiosk&&confirmOut)activeTab="attendance";

    const a=d.shift||{}, tasks=d.tasks||[], left=tasks.filter(pending);
    const selection=d.people.find(p=>p.id===d.employee);
    const state=a.out?"Shift ended":a.in?"On shift":"Off shift";
    if(focus){
      const body=focus==="payroll"?salary(d):`<section>${schedulePanel(d)}</section>`;
      content.innerHTML=`<h2>${esc(selection.name)}</h2>${body}<button data-refresh>Refresh</button>`;
      if(focus==="access")content.querySelector("details")?.setAttribute("open","");
      modal.querySelector("header b").textContent=focus==="payroll"?"Payroll":"Schedule";
      return;
    }
    content.innerHTML=`${d.people.length>1?`<label>Team today · attendance / pending
      <select data-person>${d.people.map(p=>`<option value="${p.id}" ${p.id===d.employee?"selected":""}>${esc(p.name)} · ${esc(p.state)} · ${p.pending} pending</option>`).join("")}</select></label>`:""}
      <section class="es-today"><small>${esc(selection.name)} · ${d.today} PH</small>
      <h2>${state}</h2>
      <p>In ${time(a.in)} &nbsp; / &nbsp; Out ${time(a.out)} ${a.late?` · ${a.late} min late`:""}</p>
      ${kiosk&&d.self&&a.in&&!a.out&&d.canOpenPos&&!confirmOut?'<button type="button" class="es-action" data-pos>Open POS</button> ':''}
      ${kiosk&&d.canOpenPos&&confirmOut?'<p>Close your cash drawer shift first. Time Out ends POS access.</p>':''}
      ${d.self&&!a.out?confirmOut?`<p role="status">${left.length?`${left.length} unfinished. Review below or leave pending and time out.`:"Ready to end your shift?"}</p>
      <button data-clock="clock_out">${scan?"Scan to time out":"Confirm time out"}</button> <button data-cancel>Cancel</button>`:
      `<button class="es-action" data-clock="${a.in?"review":"clock_in"}">${scan?(a.in?"Review time out":"Scan to time in"):(a.in?"Time out":"Time in")}</button>`:""}</section>
      <section><div class="es-row"><h3>Tasks · ${left.length} pending</h3>
      ${d.self&&mine?'<a href="/my-tasks">My Tasks ↗</a>':board?'<a href="/workboard">Workboard ↗</a>':""}</div>
      ${tasks.map(t=>`<div class="es-row"><span>${esc(t.title)}</span><small>${esc(t.status.replaceAll("_"," "))}</small></div>`).join("")||"<p>No tasks due today.</p>"}
      ${d.self&&board&&mine?'<a href="/workboard">Assign in Workboard ↗</a>':""}</section>
      ${salary(d)}<button data-refresh>Refresh</button>`;
    if(kiosk) mobileLayout(d,left,confirmOut);
  }
  function mobileLayout(d,left,confirmOut){
    const today=content.querySelector(".es-today"), tasks=today.nextElementSibling, pay=tasks.nextElementSibling;
    const records=pay.querySelector("details:last-child");
    const range=pay.querySelector("[data-range]");
    const p=d.payroll, days=d.days||[], allTasks=d.tasks||[];
    const selection=d.people.find(person=>person.id===d.employee);
    const name=(selection?.name||"Employee").split(/\s+/)[0];
    const displayDate=new Date(d.today+"T12:00:00+08:00").toLocaleDateString("en-PH",{weekday:"long",month:"long",day:"numeric",timeZone:"Asia/Manila"});
    modal.querySelector("header b").textContent="TRRY / Employee";
    const intro=document.createElement("div");intro.className="es-intro";intro.innerHTML=`<p>${esc(displayDate)}</p><h2>Hi, ${esc(name)}!</h2>`;
    content.prepend(intro);
    const taskHeading=tasks.querySelector("h3");taskHeading.textContent="Today's tasks · "+left.length+" pending";
    const taskRows=Array.from(tasks.querySelectorAll(".es-row")).slice(1);
    taskRows.forEach(row=>row.classList.add("es-task-row"));
    const dateRange=`${esc(d.start)} to ${esc(d.end)}`;
    const attendance=document.createElement("div");attendance.className="es-screen";attendance.dataset.screen="attendance";
    today.before(attendance);attendance.append(today);
    const quick=document.createElement("section");quick.className="es-quick";
    quick.innerHTML=`<button data-tab="tasks"><span>Today's tasks</span><strong>${left.length} pending ›</strong></button>${d.canPay&&p?`<button data-tab="salary"><span>${p.confirmed?"Confirmed pay":"Estimated pay after CA"}</span><strong>${money(p.net)} ›</strong><small>${dateRange}</small></button>`:""}`;
    attendance.append(quick);
    const history=document.createElement("section");history.innerHTML=`<h3>Attendance history</h3><p>${dateRange}</p>`;
    if(records)history.append(records);attendance.append(history);
    if(confirmOut)attendance.append(tasks.cloneNode(true));
    tasks.dataset.screen="tasks";tasks.classList.add("es-screen");
    pay.dataset.screen="salary";pay.classList.add("es-screen");pay.querySelector("h3").textContent="Salary";
    if(range)range.classList.add("es-cutoff");
    const ca=document.createElement("section");ca.dataset.screen="ca";ca.innerHTML=`<h3>Cash advance</h3>${p&&d.canPay?`<div class="es-highlight"><small>CA ${p.confirmed?"carried forward":"balance after estimated deduction"}</small><h2>${money(p.remaining||0)}</h2></div><div class="es-row"><span>${p.confirmed?"Deducted":"Estimated deduction"}</span><b>${money(p.deduction||0)}</b></div><p>${dateRange}</p>${(p.lines||[]).map(line=>`<div class="es-row"><span>${esc(line.ref)}</span><b>${money(line.amount)}</b></div>`).join("")}<p>Contact your manager to request a cash advance.</p>`:"<p>Cash advance details unavailable.</p>"}`;
    const kpi=document.createElement("section");kpi.dataset.screen="kpi";
    const attended=days.filter(a=>a.in), late=attended.filter(a=>Number(a.late)>0).length, done=allTasks.filter(t=>t.status==="DONE").length;
    kpi.innerHTML=`<h3>My performance</h3><p>${dateRange}</p><div class="es-metrics"><div><span>Recorded days</span><strong>${attended.length}</strong></div><div><span>Late arrivals</span><strong>${late}</strong></div></div><h3>Today's tasks</h3><div class="es-metrics"><div><span>Completed</span><strong>${done}</strong></div><div><span>Pending</span><strong>${left.length}</strong></div></div><p>Based on recorded attendance and current task statuses.</p>`;
    pay.after(ca,kpi);
    const nav=document.createElement("nav");nav.className="es-nav";nav.setAttribute("aria-label","Employee sections");
    const icons={attendance:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',salary:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M21 10h-6v4h6"/>',tasks:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6m-6 4h6m-6 4h4"/>',ca:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',kpi:'<path d="M4 20V10m8 10V4m8 16v-7"/>'};
    nav.innerHTML=Object.entries({attendance:"Attendance",salary:"Salary",tasks:"Tasks",ca:"CA",kpi:"KPI"}).map(([id,label])=>`<button data-tab="${id}" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg><span>${label}</span></button>`).join("");
    content.append(nav);showTab(activeTab);
  }
  function showTab(tab){
    if(!kiosk||!content.querySelector(`[data-screen="${tab}"]`))return;
    activeTab=tab;
    content.querySelectorAll("[data-screen]").forEach(el=>{el.hidden=el.dataset.screen!==tab});
    content.querySelectorAll(".es-nav button").forEach(el=>el.setAttribute("aria-current",el.dataset.tab===tab?"page":"false"));
    modal.scrollTop=0;

  }
  async function load(changes={},review=false) {
    if(busy||actor()!==user) return;
    busy=true;
    alert.textContent="";
    content.inert=true;
    try {
      const result=await rpc({...(data?{p_employee:data.employee,p_from:data.start,p_to:data.end}:{}),...changes});
      if(actor()!==user||!modal.open) return;
      data=result;
      attachAccess(data);
      draw(data,review&&data.shift?.in&&!data.shift.out);
      if(changes.p_action) alert.textContent=changes.p_action==="early_payroll"?"Early payment recorded. Time out as usual.":changes.p_action==="schedule"?"Schedule saved.":changes.p_action==="ot"?"Overtime reviewed.":changes.p_action==="release_payroll"?"Payroll confirmed.":changes.p_action==="rate"?"Rate saved.":changes.p_action==="review"?"Day reviewed.":"Attendance recorded.";
    } catch(e) {
      alert.textContent=e.message||"Unable to load shift.";
      if(!data) content.innerHTML='<button data-refresh>Retry</button>';
      else if(changes.p_employee) draw(data);
    } finally { busy=false; content.inert=false; }
  }
  content.onchange=e=>{if(e.target.matches("[data-person]")) load({p_employee:e.target.value})};
  content.onclick=e=>{
    const tabButton=e.target.closest("[data-tab]");
    if(kiosk&&tabButton){showTab(tabButton.dataset.tab);return;}
    const b=e.target.dataset;
    if('pos' in b && kiosk && data?.canOpenPos && !busy){
      busy=true;content.inert=true;
      access({op:'posLaunch'}).then(({tab})=>{
        if(!modal.open||actor()!==user||!/^[a-f0-9]{64}$/.test(tab))return;
        location.assign('https://pos.trryapparel.com/#cashier='+tab);
      }).catch(()=>{alert.textContent='Unable to open POS. Refresh and check your Time In and cashier assignment.'})
        .finally(()=>{busy=false;content.inert=false});
      return;
    }
    if("print" in b && data.payroll?.confirmed) {
      const paper=content.querySelector(".es-paper").cloneNode(true);
      const frame=document.createElement("iframe");
      frame.style.cssText="position:fixed;width:1px;height:1px;left:-10000px;border:0";
      document.body.append(frame);
      const doc=frame.contentDocument;
      doc.title="TRRY-payslip-"+data.start;
      const style=doc.createElement("style");
      style.textContent="body{font:15px system-ui;color:#151c24;margin:32px}.es-row{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #ddd;padding:12px 0}h2{margin:8px 0}";
      doc.head.append(style);
      doc.body.append(paper);
      frame.contentWindow.onafterprint=()=>frame.remove();
      modal.addEventListener("close",()=>frame.remove(),{once:true});
      frame.contentWindow.print();
      return;
    }
    if("early" in b && data.owner && data.payroll?.earlyOffer) {
      const p=data.payroll, offer=p.earlyOffer;
      if(confirm(`Record ${money(offer.amount)} as paid to ${p.name} for ${p.start} to ${p.end}? Includes today at ${money(offer.rate)}. Other pending items excluded: ${offer.excluded}. CA of ${money(offer.ca)} posts at final close. Confirm only once payment is made. No money is transferred.`))
        load({p_action:"early_payroll",snapshot:p});
      return;
    }
    if("release" in b && data.owner && !data.payroll.confirmed) {
      const p=data.payroll;
      const name=data.people.find(person=>person.id===data.employee).name;
      if(p.paidEarly) {
        if(p.pending || p.balanceDue==null) return;
        const note=p.balanceDue<0?`Excess of ${money(-p.balanceDue)} for separate manual review. No automatic recovery.`:
          `Final payment only: ${money(p.balanceDue)}. Confirm after settling it.`;
        if(confirm(`Close ${name}’s payroll for ${p.start} to ${p.end}? Already paid ${money(p.paidEarly)}. ${note} Post CA of ${money(p.deduction)} once and lock this cutoff?`))
          load({p_action:"release_payroll",snapshot:p,ackEarly:p.paidEarly,creditReview:p.balanceDue<0?"manual":null});
        return;
      }
      if(confirm(`Record payroll release for ${name} (${p.start} to ${p.end})? Deduct ${money(p.deduction)} from CA and record ${money(p.net)} after CA. This locks the cutoff. No cash is transferred or added to the drawer.`))
        load({p_action:"release_payroll",snapshot:p});
      return;
    }
    if("refresh" in b) load();
    if("cancel" in b) draw(data);
    if(b.clock==="review") load({},true);
    else if(b.clock&&scan&&!busy){
      scanShopQr(modal,b.clock,qr=>{if(modal.open&&user===actor())load({p_action:b.clock,qr})});
    }else if(b.clock) load({p_action:b.clock});
  };
  content.onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target));
    if(e.target.matches("[data-schedule]")) {
      if(f.start>=f.end || !!f.breakStart!==!!f.breakEnd || (f.breakStart && !(f.start<f.breakStart && f.breakStart<f.breakEnd && f.breakEnd<f.end))){
        alert.textContent="Use a same-day shift and a complete break inside it.";return;
      }
      load({p_action:"schedule",...f});
    } else if(e.target.matches("[data-ot]")) {
      const decline=e.submitter?.value==="decline";
      const minutes=decline?0:Number(f.minutes), amount=decline?0:Number(f.amount);
      if(confirm(`${decline?"Decline OT":"Approve "+minutes+" min OT at "+money(amount)} for ${data.people.find(p=>p.id===data.employee).name} on ${f.date}?`))
        load({p_action:"ot",date:f.date,key:f.key,minutes,amount});
    } else if(f.month) load({p_from:f.month+"-"+f.half,p_to:null});
    else if(e.target.matches("[data-review]")) {
      if(confirm(`Confirm ${money(Number(f.amount))} for ${data.people.find(p=>p.id===data.employee).name} on ${f.date}?`))
        load({p_action:"review",p_rate:Number(f.amount),p_basis:f.basis,p_effective:f.date});
    }
    else if(confirm(`Save ${money(Number(f.amount))} ${f.basis} for ${data.people.find(p=>p.id===data.employee).name} from ${f.date}?`))
      load({p_action:"rate",p_rate:Number(f.amount),p_basis:f.basis,p_effective:f.date});
  };
  load();
  return modal;
}

