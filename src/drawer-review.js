import {executeSupabaseRpcWithAuth,getCurrentAdminAuthSession} from "./lib/supabaseClient.js";

async function request(args){
 const token=(await getCurrentAdminAuthSession())?.access_token;
 if(!token)throw Error();
 return executeSupabaseRpcWithAuth("pos_register_action_v1",{action:"drawer_control",args},token);
}
const money=x=>Number(x).toLocaleString("en-PH",{style:"currency",currency:"PHP"});
const time=x=>new Date(x).toLocaleString("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"});
function append(parent,tag,value){
 const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;
}
export function mountDrawerReview(root,rpc=request){
 const title=append(root,"summary","Drawer reviews and safe deposits");
 const reload=append(root,"button","Refresh");
 const status=append(root,"p","");
 status.setAttribute("role","status");
 const list=append(root,"div","");
 async function load(){
  reload.disabled=true;list.replaceChildren();status.textContent="Checking deposits…";
  try{
   const {safe,reviews}=await rpc({op:"queue"});
   const pending=safe.filter(h=>!h.receipt).length;
   const issues=reviews.filter(v=>v.category!=="balanced").length;
   title.textContent="Drawer reviews · "+issues+" flagged closes · "+pending+" pending safe deposits";
   status.textContent="Last 31 days plus all outstanding deposits. Differences are preserved at closing.";
   for(const h of safe){
    const block=append(list,"section","");
    append(block,"strong","Safe #"+h.ref+" · "+money(h.amount));
    append(block,"p",h.shift+" · "+time(h.sent));
    if(h.receipt){append(block,"p","Received · "+h.receipt+" · "+time(h.received));continue}
    if(!h.canReceive){append(block,"p","A different owner or admin must confirm receipt.");continue}
    const f=append(block,"form","");
    const field=(name,type,label)=>{
     const l=append(f,"label",label+" ");const input=append(l,"input","");
     input.name=name;input.required=true;input.type=type;return input;
    };
    const amt=field("amount","number","Counted in safe (PHP)");amt.min="0.01";amt.step="0.01";
    const ref=field("receipt","text","Receipt ID");ref.maxLength=40;ref.minLength=4;
    const submit=append(f,"button","Confirm receipt");submit.type="submit";
    const msg=append(f,"p","");msg.setAttribute("role","alert");
    f.onsubmit=async e=>{
     e.preventDefault();if(submit.disabled)return;
     if(amt.valueAsNumber!==Number(h.amount)){msg.textContent="Amount differs. Recount and keep this deposit pending.";return}
     if(!/^[a-z0-9_-]{4,40}$/i.test(ref.value.trim())){msg.textContent="Use 4–40 letters, digits, - or _.";return}
     submit.disabled=true;
     try{
      const r=await rpc({op:"receive",ref:h.ref,amount:amt.valueAsNumber,receipt:ref.value.trim()});
      if(!r?.success)throw Error();
      await load();
     }catch{msg.textContent="Receipt unconfirmed. Refresh and check the reference.";submit.disabled=false}
    };
   }
   for(const v of reviews){
    const row=append(list,"details","");row.style.padding="12px 0";
    append(row,"summary",v.shift+" · "+v.category+" · Cash "+money(v.cash)+" · GCash "+money(v.gcash));
    const s=v.snapshot;
    append(row,"p",time(v.at)+" · "+(v.note||"Balanced"));
    append(row,"p","Expected cash "+money(s.expected)+" · Counted "+money(s.expected+v.cash)+" · Manufacturing cash "+money(s.manufacturing));
    append(row,"p","Expected GCash "+money(s.gcash)+" · Reported "+money(s.gcash+v.gcash));
    for(const r of s.payouts)append(row,"p",[r.sale,r.type,r.ref,money(r.amount),v.payouts[r.id].replace("_"," "),"Approval actor "+r.approvedBy].join(" · "));
    for(const h of s.safes)append(row,"p","Safe #"+h.ref+" · "+money(h.amount)+" · At close "+(h.receipt||"pending"));
   }
  }catch{title.textContent="Drawer reviews unavailable";status.textContent="Check owner access and refresh."}
  finally{reload.disabled=false}
 }
 reload.onclick=load;return load();
}
