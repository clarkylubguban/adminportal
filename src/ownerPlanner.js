import {getCurrentAdminAuthSession,readSupabaseTableWithAuth,writeSupabaseTableWithAuth} from "./lib/supabaseClient.js";
import {getApprovedAdminUser} from "./services/adminUsers.js";

export async function ownerAccess(){
  const session=await getCurrentAdminAuthSession();
  const user=await getApprovedAdminUser(session);
  if(user?.role!=="owner")return null;
  return {id:user.userId,token:session.access_token};
}
async function pages(table,query,token){
  const rows=[];
  for(;;){
    const batch=await readSupabaseTableWithAuth(table,{...query,order:"id.asc",offset:String(rows.length),limit:"250"},token);
    if(!Array.isArray(batch))throw Error("Invalid planner rows");
    rows.push(...batch);
    if(batch.length<250)return rows;
  }
}
export async function followUps(token,date,now=Date.now()){
  const quotes=await pages("ops_inquiries",{
    select:"id,customer_name,status,quote_status,quote_sent_at,quote_approved_at,follow_up_date,quote_valid_until,customer_response",
    status:"eq.sent",quote_status:"eq.ready",quote_approved_at:"is.null",
    quote_sent_at:"lte."+new Date(now-86400000).toISOString()
  },token);
  const eligible=quotes.filter(q=>q.status==="sent"&&q.quote_status==="ready"&&!q.quote_approved_at&&!q.customer_response&&
    Date.parse(q.quote_sent_at)<=now-86400000&&(!q.follow_up_date||q.follow_up_date<=date)&&(!q.quote_valid_until||q.quote_valid_until>=date));
  if(!eligible.length)return [];
  const linked=new Set();
  for(let i=0;i<eligible.length;i+=30){
    const ids=eligible.slice(i,i+30).map(q=>q.id);
    const rows=await pages("orders",{select:"id,source_inquiry_id",source_inquiry_id:"in.("+ids.join(",")+")"},token);
    rows.forEach(o=>linked.add(o.source_inquiry_id));
  }
  return eligible.filter(q=>!linked.has(q.id)).sort((a,b)=>Date.parse(b.quote_sent_at)-Date.parse(a.quote_sent_at));
}

const styles=`
#planner{background:white;border:1px solid #e1e6ea;border-radius:16px;padding:20px;min-width:0;color:#171c20}
#planner .pr{display:flex;gap:10px;align-items:center;justify-content:space-between;overflow-wrap:anywhere}
#planner .task{border-top:1px solid #edf0f1;padding:12px 0;font-size:14px}
#planner small{display:block;font-size:12px;color:#59636c;margin-top:3px}
#planner button{background:#fff;border:1px solid #d8dfe2;border-radius:8px;padding:8px 10px;color:#192023;font:600 13px Inter,Arial,sans-serif;white-space:nowrap}
#planner .primary{background:#c0fa37;border-color:#b3eb36}
#planner progress::-webkit-progress-bar{background:#edf1f3;border-radius:10px}#planner progress::-webkit-progress-value{background:#93cd21;border-radius:10px}#planner progress{appearance:none;border:0;display:block;width:100%;height:8px;accent-color:#82bb17;margin:10px 0 14px}
#planner summary{cursor:pointer;padding:9px 0;font-size:13px;font-weight:600}
#planner input{min-width:0;flex:1;padding:9px;border:1px solid #dde2e5;border-radius:7px;font-size:14px}
#planner .counter{white-space:nowrap;display:flex;align-items:center;gap:6px}
#planner .quotes{background:#f5f7f8;padding:0 10px;border-radius:10px;max-height:240px;overflow:auto}
#planner .notice{color:#944103}
@media(max-width:680px){#planner{padding:14px}#planner .task{flex-wrap:wrap}#planner button{min-height:38px}}
`;

export function mountPlanner(node,{id,date}){
  const params={owner_id:"eq."+id,plan_date:"eq."+date};
  const table="owner_daily_plans";
  const outdated=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Manila"})!==date;
  let state={done:{},custom:[]},revision=0,busy=false,warning="";
  async function token(){
    const session=await getCurrentAdminAuthSession();
    if(session?.user?.id!==id||!session.access_token)throw Error("Session changed");
    return session.access_token;
  }
  function accept(row){
    if(!Array.isArray(row.state?.custom)||!row.state.done||!Number.isInteger(row.revision))throw Error("Invalid plan");
    state=row.state;
    revision=row.revision;
  }
  function lock(value){
    busy=value;
    node.setAttribute("aria-busy",String(value));
    node.inert=value;
  }
  async function sync(auto=false){
    if(busy||!node.isConnected)return;
    if(outdated()){
      node.textContent="New day in Manila. Refresh the Overview.";
      return;
    }
    const startRevision=revision;
    if(!auto)lock(true);
    try{
      const rows=await readSupabaseTableWithAuth(table,{...params,select:"state,revision"},await token());
      if(auto&&(busy||revision!==startRevision))return;
      if(rows.length) {
        if(auto&&rows[0].revision===revision){
          const el=node.querySelector("[role=status]");
          if(el&&!warning)el.textContent="Saved · Synced across devices";
          return;
        }
        accept(rows[0]);
      }else if(revision)throw Error("Missing record");
      if(!auto)warning="";
      draw();
    }catch{
      if(auto){
        const el=node.querySelector("[role=status]");
        if(el)el.textContent="Sync unavailable. Refresh to retry.";
        return;
      }
      node.textContent="Planner unavailable. ";
      const button=document.createElement("button");
      button.textContent="Retry";button.onclick=()=>sync();node.append(button);
    }finally{if(!auto)lock(false)}
  }
  async function update(fn){
    if(busy||outdated()){if(!busy)await sync();return}
    lock(true);
    warning="";
    const status=node.querySelector("[role=status]");
    if(status)status.textContent="Saving…";
    const previous=structuredClone(state);

    try{
      fn();
      const body={state,revision:revision+1,updated_at:new Date().toISOString()};
      const request=revision?{method:"PATCH",params:{...params,revision:"eq."+revision},body}:
        {method:"POST",body:{...body,owner_id:id,plan_date:date}};
      const rows=await writeSupabaseTableWithAuth(table,request,await token());
      if(rows.length!==1)throw Error("Plan changed");
      accept(rows[0]);
      draw();
    }catch{
      state=previous;
      lock(false);
      await sync();
      warning="Save not confirmed. Check the latest list and retry if needed.";
      const status=node.querySelector("[role=status]");
      if(status){status.textContent=warning;status.classList.add("notice")}
    }finally{lock(false)}
  }
  function draw(){
    const done=state.done;
    const tasks=[
      {id:"reel",title:"Post 1 Facebook Reel or customer photo",note:"9 AM · Show a TRRY fit, restock or print in progress.",max:1},
      {id:"follow5",title:"Follow up with 5 potential clients",note:"1 PM · Start with open quotes and inquiries.",max:5},
      {id:"story",title:"Post 3–5 product Stories with prices and sizes",note:"4 PM · Show available stock and how to order.",max:1}
    ];
    const count=t=>Math.max(0,Math.min(t.max,Math.floor(Number(done[t.id]??0)||0)));
    const finished=tasks.filter(t=>count(t)===t.max).length;
    node.innerHTML='<style>'+styles+'</style><div class="pr"><b>Owner Daily Planner</b><strong aria-live="polite">'+finished+' of 3 done</strong></div><progress max="3" value="'+finished+'"></progress><small style="margin-bottom:10px">DAILY MARKETING</small>';
    const make=(parent,tag,value,cls="")=>{
      const n=document.createElement(tag);n.textContent=value;n.className=cls;parent.append(n);return n;
    };
    const btn=(parent,label,fn,cls="")=>{const b=make(parent,"button",label,cls);b.type="button";b.onclick=fn;return b};
    const next=tasks.find(t=>count(t)<t.max);
    for(const t of tasks){
      const n=count(t),complete=n===t.max;
      const line=make(node,"div","","pr task"),copy=make(line,"div","");
      make(copy,complete?"s":"b",t.title);
      make(copy,"small",t.note);
      const action=make(line,"div","","counter");
      const set=v=>update(()=>done[t.id]=v);
      if(t.max===5){
        const minus=btn(action,"−",()=>set(n-1));
        minus.disabled=!n;
        minus.setAttribute("aria-label","Undo one follow-up");
        make(action,"b",n+"/5");
        const plus=btn(action,"+",()=>set(n+1),t===next?"primary":"");
        plus.disabled=complete;
        plus.setAttribute("aria-label","Log one follow-up");
      }else btn(action,complete?"Undo":"Posted",()=>set(complete?0:1),t===next?"primary":"");
    }
    if(finished===3)make(node,"p","Marketing complete for today.");
    const footer=make(node,"div","","pr");
    make(footer,"small",warning||(revision?"Saved · Synced across devices":"Ready to sync"),warning?"notice":"").setAttribute("role","status");
    btn(footer,"Sync",()=>sync());
  }
  node.textContent="Loading planner…";
  sync();
  const timer=setInterval(()=>{
    if(!node.isConnected){clearInterval(timer);return}
    if(!document.hidden&&!busy)sync(true);
  },30000);
}
