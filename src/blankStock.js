// One location-scoped quote check. Duplicate fit rows share the same availability.
export function compareStock(groups,stock){
 const needs=new Map();
 for(const g of groups)for(const [size,qty] of Object.entries(g.sizes)){
  if(!Number.isInteger(qty)||qty<=0)continue;
  const color=g.color.trim().toLowerCase(),key=JSON.stringify([g.name,color,size]);
  const row=needs.get(key)||{model:g.name,color,size,qty:0};
  row.qty+=qty;needs.set(key,row);
 }
 return [...needs.values()].map(r=>{
  const match=stock.filter(s=>s.model===r.model&&s.color===r.color&&s.size===r.size);
  const free=match.length===1?match[0].available:null;
  const known=Number.isSafeInteger(free)&&free>=0;
  return {...r,free:known?free:null,buy:known?Math.max(0,r.qty-free):null};
 });
}
export function monitor(el,load){
 let previous,version=0,timer;
 el.style.cssText='background:#f5f7f8;border:1px solid #dbe1e4;border-radius:12px;padding:12px;margin:12px 0;font:13px/1.5 system-ui;color:#182528;overflow-wrap:anywhere';
 el.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between"><b>Plain stock</b><button type="button">Recheck</button></div><div role="status"></div><small>On hand − reserved · No stock held. Verify before promising pickup.</small>';
 const out=el.querySelector('[role=status]'),btn=el.querySelector('button');
 function show(groups,force=false){
  const key=JSON.stringify(groups);
  if(!force&&key===previous)return;
  previous=key;const token=++version;clearTimeout(timer);
  el.hidden=!groups;
  if(!groups)return;
  btn.onclick=()=>show(groups,true);
  if(!compareStock(groups,[]).length){out.textContent='Enter sizes and quantities.';return}
  out.textContent='Checking availability…';
  timer=setTimeout(async()=>{
   let stock;
   try{stock=(await load()).filter(x=>x.verified===true);if(!Array.isArray(stock))throw Error()}
   catch{if(version===token)out.textContent='Unverified · Stock lookup unavailable. Retry.';return}
   if(token!==version||!el.isConnected)return;
   const rows=compareStock(groups,stock);
   const sum=f=>rows.reduce((n,r)=>n+f(r),0);
   const unknown=sum(r=>r.buy==null?r.qty:0);
   out.replaceChildren();
   function line(msg,color,bold=false){
    const p=document.createElement('div');p.style.cssText='padding:5px 0;border-top:1px solid #ddd;color:'+color+(bold?';font-weight:650':'');p.textContent=msg;out.append(p)
   }
   line('Requested '+sum(r=>r.qty)+' · Covered '+sum(r=>r.buy==null?0:r.qty-r.buy)+(unknown?' · Known shortage ':' · Need to buy ')+sum(r=>r.buy||0)+(unknown?' · Unverified '+unknown:''),'#202731',true);
   for(const r of rows){
    const state=r.buy==null?'Unverified':r.free===0?'Out of stock':r.buy?'Short':'In stock';
    line([r.model||'Choose garment',r.color||'Choose color',r.size].join(' / ')+' · '+r.qty+' requested · '+(r.free==null?'':r.free+' available · ')+state+(r.buy?' · Buy '+r.buy:''),r.buy===0?'#126142':'#944407')
   }
   for(const {model,alt} of replacements(rows,stock))line('Offer '+alt+' instead of '+model+' · All requested sizes and colors covered. Confirm fit and price with the customer first.','#126142',true);
   if(unknown)line('Awaiting actual count. Unverified sizes are excluded from the purchase list.','#944407');
  },230)
 }
 return show;
}

// Offer a complete replacement only when both the shortage and replacement are verified.
// Other rows in this same order must be covered first.
export function replacements(rows,stock){
 const suggestions=[];
 for(const model of new Set(rows.map(r=>r.model))){
  const current=rows.filter(r=>r.model===model);
  if(current.some(r=>r.free==null)||!current.some(r=>r.buy>0))continue;
  for(const alt of ['Oversize','Boxtee','Softext','Reductive Cotton','Premium Cotton']){
   if(alt===model)continue;
   const ok=current.every(r=>{
    const match=x=>x.model===alt&&x.color===r.color&&x.size===r.size;
    const found=stock.filter(match);
    const used=rows.find(match)?.qty||0;
    return found.length===1&&Number.isSafeInteger(found[0].available)&&found[0].available>=r.qty+used;
   });
   if(ok)suggestions.push({model,alt});
  }
 }
 return suggestions;
}
