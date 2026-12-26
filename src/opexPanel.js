import { executeSupabaseRpcWithAuth, getCurrentAdminAuthSession } from "./lib/supabaseClient.js";

const fields = {
  rent:"Rent", payroll:"Salaries", power:"Electricity", internet:"Internet",
  software:"Subscriptions", utilities:"Other utilities", days:"Operating days", margin:"Margin (%)"
};
const fixed = Object.keys(fields).slice(0,6);
const money = n => n == null ? "—" : "₱"+n.toLocaleString("en-PH",{maximumFractionDigits:2});
export function estimate(plan, stats) {
  if (!plan || Object.keys(fields).some(k => !Number.isFinite(plan[k]) || plan[k]<0 || plan[k]>99999999)
      || plan.margin < .01 || plan.margin>100 || !Number.isInteger(plan.days) || plan.days<1 || plan.days>31) return null;
  const recurring = fixed.reduce((sum,k)=>sum+Math.round(plan[k]*100),0)/100;
  if (!stats) return {recurring};
  const total = Math.round((recurring + Number(stats.approved))*100)/100;
  const monthly = total*100/plan.margin;
  return {recurring,total,monthly:Math.ceil(monthly-1e-8),daily:Math.ceil(monthly/plan.days-1e-8)};
}
async function request(month, plan=null, revision=null) {
  const token = (await getCurrentAdminAuthSession())?.access_token;
  if (!token) throw Error("No session");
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
`;

export function mountPlan(host, initialMonth, api=request, preview=false) {
  const root=host.attachShadow({mode:"open"});
  let seq=0;
  const next=new Date(initialMonth+"T00:00:00Z");
  next.setUTCMonth(next.getUTCMonth()+1);
  const months=[initialMonth,next.toISOString().slice(0,10)];
  const label=d=>new Date(d+"T00:00:00Z").toLocaleDateString("en-PH",{month:"long",year:"numeric",timeZone:"UTC"});
  async function load(month, saved=null) {
    const id=++seq;
    let record;
    try { record=saved || await api(month); }
    catch {
      if(id===seq) root.innerHTML='<small>Operating expenses unavailable. Check access or reload.</small>';
      return;
    }
    if(id!==seq) return;
    const {stats,plan}=record;
    root.innerHTML=`<style>${styles}</style><section>
    <header><h2>Operating expenses</h2><select aria-label="Budget month">${months.map(d=>`<option value="${d}" ${d===month?"selected":""}>${label(d)}</option>`).join("")}</select></header>
    <div class="grid">${["Recurring budget","Approved extras","Planned OPEX","Daily sales target"].map(l=>`<div><small>${l}</small><strong>—</strong></div>`).join("")}</div>
    <small id="goal"></small>
    <p>${stats ? `Pending review ${money(stats.pending)} · Excluded ${money(stats.excluded)}` : "POS expenses unavailable. Combined targets are paused."}
    ${preview?"":'<a href="/expenses">Review expenses</a>'}</p>
    <details ${preview||!plan?"open":""}><summary>${plan?"Edit recurring budget":"Set monthly budget"}</summary>
    <form><fieldset><div class="grid">${Object.entries(fields).map(([k,title])=>`<label>${title}<input required type="number" name="${k}" value="${plan?.[k]??""}" min="${k==="days"?1:k==="margin"?0.01:0}" max="${k==="days"?31:k==="margin"?100:99999999}" step="${k==="days"?1:0.01}"></label>`).join("")}</div>
    <p>Use gross margin after variable costs for planning. Approved supplies, transport, meals, repairs, cleaning, office and delivery expenses add to this budget once. Exclude these from recurring amounts. Utilities, packaging, emergency and other POS entries stay separate.</p>
    <footer><small>Applies from ${label(month)} until replaced. No cash is moved.</small>
    <button type="${preview?"reset":"submit"}">${preview?"Reset estimates":"Save budget"}</button></footer></fieldset></form></details>
    <small role="status">${preview?"Preview only · changes stay on this screen":saved?"Budget saved":""}</small></section>`;
    const form=root.querySelector("form"), select=root.querySelector("select"), status=root.querySelector('[role="status"]');
    const read=()=>Object.fromEntries(Object.keys(fields).map(k=>[k,form.elements.namedItem(k).valueAsNumber]));
    function render() {
      const values=read(), result=estimate(values,stats);
      const amounts=[result?.recurring,stats?.approved,result?.total,result?.daily];
      root.querySelectorAll("strong").forEach((el,i)=>el.textContent=money(amounts[i]));
      root.querySelector("#goal").textContent=result?.monthly!=null ?
        "Estimated monthly break-even "+money(result.monthly)+" at "+values.margin+"% over "+values.days+" days. Includes approved extras to date." : "Enter a full budget and margin to estimate break-even.";
    }
    render();
    let dirty=false;
    form.oninput=()=>{dirty=true;render();status.textContent=preview?"Preview only · unsaved":"Unsaved changes";};
    form.onreset=()=>queueMicrotask(()=>{dirty=false;render();status.textContent="Preview reset";});
    select.onchange=()=>{
      if(dirty && !confirm("Discard unsaved changes?")){select.value=month;return;}
      form.querySelector("fieldset").disabled=select.disabled=true;
      load(select.value);
    };
    form.onsubmit=async e=>{
      e.preventDefault();
      const values=read();
      if(preview || !estimate(values,stats)) return;
      form.querySelector("fieldset").disabled=select.disabled=true;
      status.textContent="Saving…";
      try { const updated=await api(month,values,record.revision);await load(month,updated); }
      catch {status.textContent="Could not confirm save. Reload and check the latest budget.";form.querySelector("fieldset").disabled=select.disabled=false;}
    };
  }
  return load(initialMonth);
}
