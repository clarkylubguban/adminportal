const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const money=n=>"PHP "+Number(n).toLocaleString("en-PH",{maximumFractionDigits:2});
const time=t=>new Date(t).toLocaleString("en-PH",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Manila"});
export async function approvals(root,rpc,register){
 const admin=!register;
 root.innerHTML=`<div class="ca-head"><h1>${admin?"Approval Center":"My requests"}</h1><button id="reloadQueue">Refresh</button>${admin?'':'<button class="ca-primary" id="withdraw">Request cash out</button>'}</div>
 <div class="ca-tools"><select aria-label="Show requests"><option>Pending</option><option>History</option></select><input type="search" placeholder="Search name or reference"></div>
 ${admin?"":"<p>Send void or refund requests from Transactions. Check History before handing out cash. Completed requests already updated the drawer.</p>"}<p role="status"></p><div class="ca-list"></div><dialog aria-label="Review request"></dialog>`;
 const $=s=>root.querySelector(s),d=$("dialog"),status=$('[role="status"]'),list=$(".ca-list");
 let rows=[],busy=false;
 function draw(){
  const history=$("select").value==="History",term=$("input").value.toLowerCase();
  const shown=rows.filter(r=>history===r.history&&[r.name,r.ref,r.kind].join(" ").toLowerCase().includes(term));
  list.innerHTML=shown.map((r,i)=>`${r.kind==="Expense"&&shown[i-1]?.kind!=="Expense"?'<h3 style="padding:12px">Expense reviews · already recorded</h3>':""}<button class="ca-row" data-index="${i}"><span><b>${esc(r.kind)}</b><small>${esc(r.name)} · ${time(r.created)}</small></span><span class="ca-tag">${esc(r.state)}</span><b>${money(r.amount)}</b><span>›</span></button>`).join("")||'<p class="ca-empty">No matching requests</p>';
  list.onclick=e=>{let b=e.target.closest("button");if(b&&!busy)show(shown[b.dataset.index])};
 }
 async function load(msg=""){
  if(busy)return;
  busy=true;status.textContent="Loading…";
  try{
   if(register){if(!await register.sync())throw Error();register.updateGcashRefunds()}
   rows=await rpc("list",{admin});
   rows.sort((a,b)=>Number(a.kind==="Expense")-Number(b.kind==="Expense")||Date.parse(b.created)-Date.parse(a.created));
   draw();status.textContent=msg;
   if(admin)document.querySelectorAll('[href="/approvals"] .approval-count').forEach(b=>b.textContent=rows.filter(x=>!x.history&&x.state==="Pending").length||"");
  }catch{list.innerHTML="";rows=[];status.textContent=msg+" Refresh to load requests."}
  finally{busy=false}
 }
 function show(r){
  const btn=(op,title,main=true)=>`<button type="submit" name="${op}" class="${main?"ca-primary":""}">${title}</button>`;
  const note='<label>Reason<input name="note" maxlength="240" required></label>';
  let content="",buttons="";
  if(!r){
   content='<p>For other drawer withdrawals only. Use Expenses for purchases and Cash Advance for employees.</p><label>Amount (PHP)<input required type="number" name="amount" min="0.01" step="0.01"></label>'+note;
   buttons=btn("request","Send request");
  }else{
   content=`<h2>${money(r.amount)}</h2><p>${esc(r.name)} · ${esc(r.ref)} · ${esc(r.state)}</p><p>${esc(r.reason)}</p><p>${esc(r.details)}</p><p>${esc(r.review)}</p>`;
   if(r.kind==="Expense")buttons='<a href="/expenses">Review in Expenses →</a>';
   else if(r.kind==="Cash advance"&&r.state!=="Pending")buttons='<a href="/cash-advance">Open Cash Advance →</a>';
   else if(!r.history){
    if(admin&&r.state==="Pending"){
     if(r.kind==="Discount" && r.details.includes("Below 35% margin"))content+='<label><input type="checkbox" name="override" value="true"> Owner only · Allow margin below 35%</label>';
     if(r.method==="GCASH")content+='<label>GCash transfer reference for approval<input name="external" maxlength="64"></label>';
     content+=`<label>Reason if declining<input name="note" maxlength="240"></label><p>${r.kind==="Discount"?"Valid for this cart for 15 minutes from request. No payment is taken on approval.":r.kind==="Cash advance"?"Cash is deducted only on release.":r.method==="GCASH"?"Approve only after the GCash transfer. Records reversal immediately.":"Approval updates the register immediately. Confirm the cashier is ready."}</p>`;
     buttons=btn("decline","Decline",false)+btn("approve","Approve "+money(r.amount));
    }else if(!admin)buttons=btn("cancel","Cancel request",false);
   }
  }
  d.innerHTML=`<form><div class="ca-head"><h2>${esc(r?.kind||"Cash out")}</h2><button type="button" aria-label="Close">×</button></div>${content}<div class="ca-buttons">${buttons}</div></form>`;
  d.querySelector("button").onclick=()=>{if(!busy)d.close()};
  d.oncancel=e=>{if(busy)e.preventDefault()};
  const form=d.querySelector("form");
  form.onsubmit=async e=>{
   e.preventDefault();if(!e.submitter||busy||register?.busy)return;
   const op=e.submitter.name,values=Object.fromEntries(new FormData(form));
   if(["decline","request"].includes(op)&&!values.note?.trim()){form.elements.note.focus();return}
   if(op==="approve"&&form.elements.override&&!values.override){form.elements.override.focus();form.elements.override.parentElement.style.color="crimson";return}
   if(op==="approve"&&r.method==="GCASH"&&!values.external?.trim()){form.elements.external.focus();return}
   if(register&&(register.reason||register.pending)){d.close();status.textContent="Check your shift and pending payments first.";return}
   busy=true;if(register)register.busy=true;
   let msg="Check the request status before retrying. Do not pay twice.";
   try{
    const result=await rpc(op,{...values,id:r?.id,key:crypto.randomUUID(),advance:r?.kind==="Cash advance",version:r?.version,p_shift:register?.active?.id,p_kind:"OUT",p_amount:values.amount,p_reason:values.note});
    if(result?.success)msg=({finish:"Completed.",request:"Request sent.",approve:"Approved.",decline:"Declined.",cancel:"Cancelled."})[op];
   }catch{}finally{
    busy=false;if(register)register.busy=false;d.close();
    if(register){$("select").value="Pending";msg+=" Check History for completed requests."}
    await load(msg);
   }
  };
  d.showModal();
 }
 $("select").onchange=$("input").oninput=draw;
 $("#reloadQueue").onclick=()=>load();
 if(!admin)$("#withdraw").onclick=()=>{if(!busy)show()};
 await load();
}
