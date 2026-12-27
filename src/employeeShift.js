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

function paySummary(d) {
  const p=d.payroll;
  if (!p) return "<p>Salary unavailable. Refresh to retry.</p>";
  const eligible=p.days>0 && !p.pending && p.end<=d.today;
  return `<div class="es-pay">
    <small>${p.confirmed?"Confirmed payroll":"Estimated pay"}</small>
    <div class="es-row"><span>Base pay</span><b>${money(p.gross)}</b></div>
    <div class="es-row"><span>Cash advance</span><b>− ${money(p.deduction)}</b></div>
    ${p.lines.map(line=>`<p>${esc(line.ref)} · ${money(line.amount)}</p>`).join("")}
    <div class="es-row"><strong>After CA</strong><h2>${money(p.net)}</h2></div>
    ${p.remaining?`<p>CA balance carried forward · ${money(p.remaining)}</p>`:""}
    ${p.confirmed?"<p>Payroll release recorded. CA already applied.</p>":
      p.pending?`<p>${p.pending} incomplete or unreviewed shifts excluded.</p>`:
      !p.days?"<p>No payable shifts yet.</p>":
      !eligible?`<p>Estimate only until ${esc(p.end)}.</p>`:
      d.owner?'<button class="es-action" data-release>Confirm payroll release</button>':"<p>Awaiting owner confirmation.</p>"}
  </div>`;
}

function salary(d) {
  const rates=d.rates||[], days=d.days||[];
  const s=estimate(days,rates);
  const current=rates.filter(r=>r.effective<=d.today).sort((a,b)=>b.effective.localeCompare(a.effective))[0];
  return `<section><h3>Attendance ${d.canPay?"& salary":""}</h3>
    <form data-range><label>Month<input required type="month" name="month" value="${d.start.slice(0,7)}"></label>
    <label>Cutoff<select name="half"><option value="01">1–15</option><option value="16" ${d.start.endsWith("16")?"selected":""}>16–end</option></select></label><button>View</button></form>
    <p>${d.start} to ${d.end}</p>
    <p>${s.count} closed shifts · ${s.hours.toFixed(2)} h recorded${s.open?` · ${s.open} excluded for review`:""}</p>
    ${d.canPay?`${paySummary(d)}
    <p>${current?`Current rate · ${money(current.amount)} ${current.basis}`:"No current rate"}${s.missing?` · ${s.missing} shifts missing rates`:""}</p>
    <p>Full scheduled shifts use the daily rate. Short or unscheduled days need owner review. Excludes overtime premiums and other deductions.</p>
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
    ${days.map(a=>`<div class="es-row"><span>${a.date}<br><small>${esc(a.status)} · ${a.late||0} min late</small></span><b>${time(a.in)} – ${time(a.out)}</b></div>`).join("")}</details></section>`;
}

export function openShift({rpc,actor,mine,board}) {
  const user=actor();
  const modal=document.createElement("dialog");
  modal.className="employee-shift";
  modal.setAttribute("aria-label","Employee shift");
  document.body.append(modal);
  modal.innerHTML='<header><b>TRRY / Shift</b><button type="button" data-close>Close</button></header><div role="alert"></div><article>Loading shift…</article>';
  const content=modal.querySelector("article"), alert=modal.querySelector("[role=alert]");
  const observer=new MutationObserver(()=>{
    if(actor()!==user || !document.querySelector(".shift-launch")) modal.close();
  });
  observer.observe(document.getElementById("root"),{childList:true,subtree:true});
  modal.onclose=()=>{observer.disconnect();modal.remove()};
  modal.querySelector("[data-close]").onclick=()=>modal.close();
  modal.showModal();
  let data, busy=false;
  function draw(d,confirmOut=false) {
    const a=d.shift||{}, tasks=d.tasks||[], left=tasks.filter(pending);
    const selection=d.people.find(p=>p.id===d.employee);
    const state=a.out?"Shift ended":a.in?"On shift":"Off shift";
    content.innerHTML=`${d.people.length>1?`<label>Team today · attendance / pending
      <select data-person>${d.people.map(p=>`<option value="${p.id}" ${p.id===d.employee?"selected":""}>${esc(p.name)} · ${esc(p.state)} · ${p.pending} pending</option>`).join("")}</select></label>`:""}
      <section class="es-today"><small>${esc(selection.name)} · ${d.today} PH</small>
      <h2>${state}</h2>
      <p>In ${time(a.in)} &nbsp; / &nbsp; Out ${time(a.out)} ${a.late?` · ${a.late} min late`:""}</p>
      ${d.self&&!a.out?confirmOut?`<p role="status">${left.length?`${left.length} unfinished. Review below or leave pending and time out.`:"Ready to end your shift?"}</p>
      <button data-clock="clock_out">Confirm time out</button> <button data-cancel>Cancel</button>`:
      `<button class="es-action" data-clock="${a.in?"review":"clock_in"}">${a.in?"Time out":"Time in"}</button>`:""}</section>
      <section><div class="es-row"><h3>Tasks · ${left.length} pending</h3>
      ${d.self&&mine?'<a href="/my-tasks">My Tasks ↗</a>':board?'<a href="/workboard">Workboard ↗</a>':""}</div>
      ${tasks.map(t=>`<div class="es-row"><span>${esc(t.title)}</span><small>${esc(t.status.replaceAll("_"," "))}</small></div>`).join("")||"<p>No tasks due today.</p>"}
      ${d.self&&board&&mine?'<a href="/workboard">Assign in Workboard ↗</a>':""}</section>
      ${salary(d)}<button data-refresh>Refresh</button>`;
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
      draw(data,review&&data.shift?.in&&!data.shift.out);
      if(changes.p_action) alert.textContent=changes.p_action==="release_payroll"?"Payroll confirmed.":changes.p_action==="rate"?"Rate saved.":changes.p_action==="review"?"Day reviewed.":"Attendance recorded.";
    } catch(e) {
      alert.textContent=e.message||"Unable to load shift.";
      if(!data) content.innerHTML='<button data-refresh>Retry</button>';
      else if(changes.p_employee) draw(data);
    } finally { busy=false; content.inert=false; }
  }
  content.onchange=e=>{if(e.target.matches("[data-person]")) load({p_employee:e.target.value})};
  content.onclick=e=>{
    const b=e.target.dataset;
    if("release" in b && data.owner && !data.payroll.confirmed) {
      const p=data.payroll;
      const name=data.people.find(person=>person.id===data.employee).name;
      if(confirm(`Record payroll release for ${name} (${p.start} to ${p.end})? Deduct ${money(p.deduction)} from CA and record ${money(p.net)} after CA. This locks the cutoff. No cash is transferred or added to the drawer.`))
        load({p_action:"release_payroll",snapshot:p});
      return;
    }
    if("refresh" in b) load();
    if("cancel" in b) draw(data);
    if(b.clock==="review") load({},true);
    else if(b.clock) load({p_action:b.clock});
  };
  content.onsubmit=e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target));
    if(f.month) load({p_from:f.month+"-"+f.half,p_to:null});
    else if(e.target.matches("[data-review]")) {
      if(confirm(`Confirm ${money(Number(f.amount))} for ${data.people.find(p=>p.id===data.employee).name} on ${f.date}?`))
        load({p_action:"review",p_rate:Number(f.amount),p_basis:f.basis,p_effective:f.date});
    }
    else if(confirm(`Save ${money(Number(f.amount))} ${f.basis} for ${data.people.find(p=>p.id===data.employee).name} from ${f.date}?`))
      load({p_action:"rate",p_rate:Number(f.amount),p_basis:f.basis,p_effective:f.date});
  };
  load();
}
