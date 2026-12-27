// Same component in POS and Admin. The RPC enforces permissions and owns all balances.

const stamp=t=>new Date(t).toLocaleString("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"});
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const due=r=>r.status==="Released"?Math.round((r.amount-r.repaid)*100)/100:0;
const actions={request:"Request advance",approve:"Approve",decline:"Decline",cancel:"Cancel request",
  revoke:"Cancel approval",release:"Release cash",repay:"Record cash repayment"};
const past={request:"Requested",approve:"Approved",decline:"Declined",cancel:"Cancelled",revoke:"Approval cancelled",
  release:"Cash released",payroll:"Payroll deduction",repay:"Cash repaid"};
const labels={Pending:"For approval",Approved:"Ready to release",Released:"Outstanding",Paid:"Paid",Cancelled:"Cancelled",Declined:"Declined"};
const errors={"42501":"Access denied. Check your account.","23505":"This employee already has a pending or approved advance.",
  "22023":"Check the amount and reason.",P1001:"Updated by another user. Refresh to check the status.",
  P1002:"Employee unavailable. Refresh the staff list.",P1004:"Open your shift first.",P1005:"Check the drawer balance and refresh."};
const item=(label,value)=>'<div class="ca-line"><span>'+label+'</span><b>'+esc(value)+'</b></div>';
const amountInput=(max,unit)=>'<label>Amount ('+unit+')<input required name="amount" inputmode="decimal" type="number" min="0.01" step="0.01" max="'+max+'" placeholder="0.00"></label>';
const noteInput='<label>Reason<input name="note" required maxlength="240" pattern=".*\\S.*" placeholder="Enter a short reason"></label>';
const badge=r=>'<span class="ca-tag ca-'+r.status+'">'+labels[r.status]+'</span>';

export async function mountCashAdvance(root,{admin=false,rpc,register}){
  const unit=admin?"PHP":"₱";
  const money=n=>(admin?"PHP ":"₱")+Number(n).toLocaleString("en-PH",{maximumFractionDigits:2});
  root.innerHTML=`<div class="ca-head"><h1>${admin?"Cash Advance":"Employee advances"}</h1>
    <button data-ca="refresh">Refresh</button>${admin?"":'<button data-ca="request" class="ca-primary">+ Request advance</button>'}</div>
    <div class="ca-stats"></div><div class="ca-tools"><input type="search" aria-label="Search employee or reference" placeholder="Search employee or reference">
    <select aria-label="Advance status"><option value="">All statuses</option>${Object.entries(labels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join("")}</select></div>
    <p role="status"></p><div class="ca-list"></div><dialog aria-label="Cash advance details"></dialog>`;
  const $=s=>root.querySelector(s);
  const dialog=$("dialog"),list=$(".ca-list"),info=$('[role="status"]'),filter=$("select"),search=$("input");
  let rows=[],employees=[],busy=false;
  const act=(op,main=false)=>'<button type="button" data-ca="'+op+'" class="'+(main?'ca-primary':'')+'">'+actions[op]+'</button>';
  function draw(){
    const term=search.value.trim().toLowerCase();
    const matching=rows.filter(r=>(r.employee_name+' '+r.reference).toLowerCase().includes(term));
    const count=s=>matching.filter(r=>r.status===s).length;
    $(".ca-stats").innerHTML=[["For approval",count("Pending")],["Ready to release",count("Approved")],["Outstanding",money(matching.reduce((n,r)=>n+due(r),0))]]
      .map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join("");
    const order=admin?["Pending","Approved","Released"]:["Approved","Pending","Released"];
    const rank=r=>order.includes(r.status)?order.indexOf(r.status):3;
    const visible=matching.filter(r=>!filter.value||r.status===filter.value).sort((a,b)=>rank(a)-rank(b));
    list.innerHTML=visible.length?visible.map(r=>`<button type="button" class="ca-row" data-id="${r.id}">
      <span><b>${esc(r.employee_name)}</b><small>${esc(r.reference)} <span class="ca-date">${stamp(r.created_at)}</span></small></span>
      ${badge(r)}<span><b>${money(r.amount)}</b>${r.status==="Released"?'<small>'+money(due(r))+' left</small>':""}</span>
      <span aria-hidden="true">›</span></button>`).join(""):'<p class="ca-empty">'+(rows.length?'No matching advances.':'No cash advances yet.')+'</p>';
  }
  async function load(message="",sync=false){
    busy=true;
    info.textContent="Loading advances…";
    if(!admin)$('[data-ca="request"]').disabled=true;
    try{
      if(sync&&register){
        if(!await register.sync())throw Error();
        register.updateGcashRefunds();
      }
      const all=new Map();
      let page,offset=0;
      do {
        page=await rpc(admin?"review":"list",{offset});
        if(!Array.isArray(page?.rows)||admin&&!page.manager)throw Error();
        for(const r of page.rows)all.set(r.id,r);
        offset+=page.rows.length;
      }while(page.rows.length===200);
      rows=[...all.values()]; employees=page.employees;
      if(!admin)$('[data-ca="request"]').disabled=!employees.length;
      info.textContent=message||(!admin&&!employees.length?"No active staff available.":!page.manager?"Showing requests you recorded.":"");
      draw();
    }catch{
      rows=[]; list.innerHTML=""; $(".ca-stats").innerHTML="";
      info.textContent=(message?message+" ":"")+"Could not load advances. Refresh before continuing.";
    }finally{busy=false}
  }
  function close(){dialog.close();dialog.innerHTML=""}
  function show(title,body){
    dialog.innerHTML=`<div class="ca-head"><h2>${title}</h2><button type="button" data-ca="close" aria-label="Close">×</button></div>${body}`;
    if(!dialog.open)dialog.showModal();
    dialog.querySelector("input,select")?.focus();
  }
  function detail(r){
    let controls="";
    if(admin && r.status==="Pending")controls=act("decline")+act("approve",true);
    if(admin && r.status==="Approved")controls=act("revoke");
    if(!admin && r.status==="Pending")controls=act("cancel");
    if(!admin && r.status==="Approved")controls=act("release",true);
    if(!admin && r.status==="Released")controls=act("repay",true);
    const total=rows.filter(x=>x.employee_id===r.employee_id).reduce((n,x)=>n+due(x),0);
    show(esc(r.employee_name),`<div class="ca-line">${esc(r.reference)}${badge(r)}</div>
      ${item("Amount",money(r.amount))}${item("Reason",r.reason)}
      ${["Released","Paid"].includes(r.status)?item("Cash repaid",money(r.repaid))+item("Remaining balance",money(due(r))):""}
      ${admin?item("All outstanding for employee",money(total)):""}
      <h3>Activity</h3>${r.history.map(h=>`<p>${past[h.action]}${h.amount?" · "+money(h.amount):""}
        <small>${esc(h.actor)} · ${stamp(h.time)}</small>${h.note&&h.action!=="request"?esc(h.note):""}</p>`).join("")}
      <div class="ca-buttons">${controls}</div>`);
    dialog.querySelectorAll("button[data-ca]:not([data-ca=close])").forEach(b=>b.onclick=()=>edit(b.dataset.ca,r));
  }
  function edit(op,r){
    const isCash=op==="release"||op==="repay";
    if(isCash&&(!register?.ready||register.reason||register.pending)){
      show(actions[op],"<p>"+(register?.pending?"Resolve the pending payment first.":"Open your own shift today, then refresh.")+"</p>");
      return;
    }
    const shift=isCash?register.active:null;
    const payload={key:crypto.randomUUID(),id:r?.id,version:r?.version,shift:shift?.id,expected:shift?.expectedCash};
    const confirmText={request:"Send request",approve:"Confirm approval",decline:"Decline request",
      cancel:"Yes, cancel request",revoke:"Confirm cancellation",release:"Confirm release",repay:"Confirm repayment"};
    const heads={request:"Cash stays in the drawer until release.",approve:"This authorizes release at the POS. No cash moves yet.",
      decline:"The cashier will see the reason.",cancel:"Cancel this pending request?",revoke:"This prevents release at the counter.",
      release:"Confirm only when handing this amount to the employee. Do not record a second Cash Out.",
      repay:"Count the returned cash and place it in the drawer. Do not record a second Cash In."};
    const inputs=op==="request"?`<label>Employee<select name="employee" required><option value="">Select employee</option>
      ${employees.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join("")}</select></label>${amountInput(999999999999,unit)}${noteInput}`:
      op==="repay"?amountInput(due(r),unit):["decline","revoke"].includes(op)?noteInput:"";
    show(actions[op],`<form>${r?item("Employee",r.employee_name)+item("Reference",r.reference)+item(op==="repay"?"Remaining balance":"Amount",money(op==="repay"?due(r):r.amount)):""}
      ${inputs}${isCash?item("Expected cash",money(payload.expected)):""}<p>${heads[op]}</p>
      <p role="alert"></p><div class="ca-buttons"><button type="button" data-ca="close">Back</button>
      <button class="ca-primary" type="submit">${confirmText[op]}</button></div></form>`);
    const form=$("dialog form"),error=$('[role="alert"]');
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||register?.busy||!root.isConnected)return;
      const values=Object.fromEntries(new FormData(form));
      if(values.note!==undefined&&!values.note.trim()){error.textContent="Enter a reason.";return}
      if(op==="release"&&r.amount>payload.expected){error.textContent="Insufficient drawer cash.";return}
      busy=true;
      if(register)register.busy=true;
      form.querySelector("button[type=submit]").disabled=true;
      let saved=false,message="";
      try{
        const result=await rpc(op,{...payload,...values});
        saved=result?.success===true;
        if(!saved)throw Error();
        message=op==="request"?"Request sent for approval.":past[op]+".";
      }catch(e){
        const code=Object.keys(errors).find(k=>e.code===k||e.message?.includes(k));
        message=errors[code]||"Save unconfirmed. Check the record before retrying.";
      }
      try{
        if(isCash){
          if(await register.sync())register.updateGcashRefunds();
          else message+=" Reload the POS to verify the drawer.";
        }
      }finally{
        if(register)register.busy=false;
        busy=false;close();
        if(saved){filter.value="";search.value=""}
        if(root.isConnected)await load(message);
      }
    };
  }
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  root.onclick=e=>{
    if(busy)return;
    const b=e.target.closest("button");
    if(!b)return;
    if(b.dataset.id)detail(rows.find(r=>r.id===b.dataset.id));
    if(b.dataset.ca==="close")close();
    if(b.dataset.ca==="request")edit("request");
    if(b.dataset.ca==="refresh")load("",true);
  };
  search.oninput=filter.onchange=draw;
  await load();
}
