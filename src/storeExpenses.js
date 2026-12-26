import { executeSupabaseRpcWithAuth, getSupabaseConfig } from "./lib/supabaseClient.js";

const money=n=>"₱"+Number(n).toLocaleString("en-PH",{maximumFractionDigits:2});
const stamp=s=>new Date(s).toLocaleString("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"});
const day=s=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Manila"}).format(new Date(s));
const labels={"FOR REVIEW":"For review",APPROVED:"Approved",VOIDED:"Voided"};
const events={new:"Recorded",approve:"Approved",flag:"Flagged",receipt:"Receipt updated",void:"Voided"};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const pair=(label,value)=>value?`<div class="sx-line"><span>${label}</span><b>${esc(value)}</b></div>`:"";
async function download(record,token){
  const key=record.attachmentMetadata?.blobKey;
  if(!token||!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|pdf)$/.test(key))throw Error();
  const {url,anonKey}=getSupabaseConfig();
  const response=await fetch(url+"/storage/v1/object/authenticated/pos-expense-receipts/"+key,
    {headers:{Authorization:"Bearer "+token,apikey:anonKey}});
  if(!response.ok)throw Error();
  const link=document.createElement("a");
  link.href=URL.createObjectURL(await response.blob());
  link.download=record.expenseReference+"."+key.split(".").pop();
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export function mountStoreExpenses(root,token){
  const rpc=(op,payload)=>executeSupabaseRpcWithAuth("pos_store_expenses_v1",{op,payload},token());
  root.innerHTML=`<div class="sx-top"><h1>Store expenses</h1><button data-refresh>Refresh</button></div>
    <div class="sx-cards"></div>
    <details data-budget style="margin:14px 0">
      <summary style="cursor:pointer;font-weight:600;padding:10px 0">Monthly budget &amp; categories</summary>
      <div data-budget-panel></div>
    </details>
    <div class="sx-tools"><input type="search" placeholder="Search expense, reference or cashier" aria-label="Search expenses">
    <select aria-label="Expense status"><option value="">All statuses</option><option value="FOR REVIEW">For review</option>
    <option value="APPROVED">Approved</option><option value="VOIDED">Voided</option><option value="missing">Pending receipt</option></select>
    <input type="date" aria-label="Expense date in the Philippines"></div>
    <p role="status"></p><div class="sx-list"></div><dialog aria-label="Expense details"></dialog>`;
  const $=s=>root.querySelector(s);
  const dialog=$("dialog"),status=$('[role="status"]');
  const budget=$("[data-budget]"), panel=$("[data-budget-panel]");
  let mounted=false;
  budget.ontoggle=async ()=>{
    if(!budget.open||mounted)return;
    mounted=true;
    panel.textContent="Loading monthly budget…";
    try {
      const {mountPlan}=await import("./opexPanel.js");
      await mountPlan(panel,day(Date.now()).slice(0,7)+"-01");
    } catch {panel.textContent="Budget unavailable. Reload to retry.";}
  };
  budget.open=new URLSearchParams(location.search).get("budget")==="1";
  let rows=[],busy=false;
  function draw(){
    const active=rows.filter(e=>e.status!=="VOIDED" && day(e.expenseDate)===day(Date.now()));
    const sum=list=>money(list.reduce((n,e)=>n+e.amount,0));
    $(".sx-cards").innerHTML=[["Spent today",sum(active)],["From drawer today",sum(active.filter(e=>e.affectsDrawerCash))],["For review",rows.filter(e=>e.status==="FOR REVIEW").length]]
      .map(([label,value])=>`<div>${label}<strong>${value}</strong></div>`).join("");
    const needle=$("input").value.trim().toLowerCase(),filter=$("select").value,when=$('[type="date"]').value;
    const list=rows.filter(e=>(!filter || (filter==="missing"?e.status!=="VOIDED"&&e.receiptStatus==="NEEDS RECEIPT":e.status===filter)) &&
      (!when||day(e.expenseDate)===when)&&[e.expenseReference,e.description,e.recordedBy,e.receiptReference,e.vendorName,e.paymentReference,e.categoryName,e.paymentSource].join(" ").toLowerCase().includes(needle));
    $(".sx-list").innerHTML=list.length?list.map(e=>`<button data-row="${esc(e.id)}">
      <span><b>${esc(e.description)}</b><small>${esc(e.categoryName)} · ${stamp(e.expenseDate)}</small></span>
      <span>${esc(e.recordedBy)}<small>${esc(e.paymentSource)}</small></span>
      <span>${labels[e.status]}${e.receiptStatus==="NEEDS RECEIPT"?'<small>Pending receipt</small>':""}</span><b>${money(e.amount)} ›</b>
      </button>`).join(""):"<p>No expenses to show.</p>";
  }
  async function load(message=""){
    busy=true;status.textContent="Loading expenses…";
    try{
      const next=[];
      for(;;){
        const page=await rpc("admin_list",{offset:next.length});
        if(!page.manager||!Array.isArray(page.rows))throw Error();
        next.push(...page.rows);
        if(page.rows.length<200)break;
      }
      rows=next;draw();status.textContent=message;
      panel.refreshExpenses?.().catch(()=>{status.textContent="Budget refresh failed. Reload to update targets.";});
    }catch{
      rows=[];$(".sx-list").textContent="";$(".sx-cards").textContent="";
      status.textContent=message+" Could not load expenses. Refresh or check your POS access.";
    }finally{busy=false}
  }
  function details(e){
    dialog.innerHTML=`<div class="sx-top"><h2>${esc(e.expenseReference)}</h2><button data-close>Close</button></div>
      <p>${esc(e.description)} · ${labels[e.status]}</p>
      ${pair("Amount",money(e.amount))}${pair("Source",e.paymentSource)}${pair("Other source",e.paymentSourceNote)}
      ${pair("Category",e.categoryDetail||e.categoryName)}${pair("Cashier",e.recordedBy)}${pair("Shift",e.shiftReference)}
      ${pair("Paid to",e.vendorName)}${pair("Payment reference",e.paymentReference)}${pair("Notes",e.internalNote)}
      ${pair("Receipt",e.receiptReference||e.receiptStatus)}
      ${e.attachmentMetadata?'<button data-download>Download receipt</button>':""}
      <h3>Activity</h3>${e.events.map(v=>`<p>${events[v.action]} · ${esc(v.name)} · ${stamp(v.time)}${v.note?"<br>"+esc(v.note):""}</p>`).join("")}
      ${e.reviewReasons.filter(v=>!v.addedBy).map(v=>pair("Review",v.reason)).join("")}
      ${e.status==="VOIDED"?"":`<div class="sx-tools">
      ${e.status==="FOR REVIEW"?'<button data-op="approve" class="sx-lime">Approve</button>':""}
      <button data-op="flag">Flag for review</button><button data-op="void">Void expense</button></div>`}
      <form hidden><p></p><input aria-label="Reason" placeholder="Reason" maxlength="180"><button>Confirm</button></form>
      <p role="alert"></p>`;
    let op,key;
    const error=$('dialog [role="alert"]'),form=$("form"),reason=form.querySelector("input");
    dialog.onclick=async ev=>{
      if(busy)return;
      const b=ev.target.closest("button");if(!b)return;
      if(b.hasAttribute("data-close"))dialog.close();
      if(b.hasAttribute("data-download")){
        try{await download(e,token())}catch{error.textContent="Receipt unavailable. Refresh and retry."}
      }
      if(!b.dataset.op)return;
      op=b.dataset.op;key=crypto.randomUUID();form.hidden=false;
      error.textContent="";reason.value="";reason.hidden=op==="approve";reason.required=!reason.hidden;
      form.querySelector("p").textContent=op==="approve"?"Confirm review. This will not deduct cash again.":
        op==="flag"?"Explain what the cashier needs to check.":e.affectsDrawerCash?
        "Only void if "+money(e.amount)+" was returned to the original open drawer.":"Void this expense? The original record will stay in the activity history.";
      form.querySelector("button").textContent=op==="approve"?"Confirm approval":op==="flag"?"Save flag":"Confirm void";
      if(!reason.hidden)reason.focus();form.scrollIntoView({block:"nearest"});
    };
    dialog.oncancel=ev=>{if(busy)ev.preventDefault()};
    form.onsubmit=async ev=>{
      ev.preventDefault();if(busy||!op||!root.isConnected)return;
      if(op!=="approve"&&!reason.value.trim()){error.textContent="Enter a reason.";return}
      busy=true;error.textContent="Saving…";
      try{
        const result=await rpc(op,{id:e.id,version:e.version,note:reason.value.trim(),key});
        if(!result?.success)throw Error();
        dialog.close();await load(e.expenseReference+" · "+events[op]);
      }catch(err){
        error.textContent=err.message.includes("P1004")?"The original shift is closed. Its cash cannot be changed.":"Could not confirm. Refresh to check the record before retrying.";
      }finally{busy=false}
    };
    dialog.showModal();
  }
  $(".sx-tools").oninput=draw;
  $("[data-refresh]").onclick=()=>{if(!busy)load()};
  $(".sx-list").onclick=ev=>{
    if(busy)return;
    const id=ev.target.closest("[data-row]")?.dataset.row;
    const row=rows.find(x=>x.id===id);if(row)details(row);
  };
  load();
}
