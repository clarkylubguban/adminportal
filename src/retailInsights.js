const date=d=>new Date(d+'T00:00:00Z');
export function shift(d,n){
  return new Date(date(d).getTime()+86400000*n).toISOString().slice(0,10);
}
const local=t=>new Date(new Date(t).getTime()+28800000).toISOString();
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const money=n=>Number.isFinite(n)?'₱'+Math.round(n).toLocaleString('en-US'):'—';
const delta=(a,b)=>b>0?Math.round((a/b-1)*100):null;
const pct=n=>n==null?'—':(n>0?'+':'')+n+'%';
const short=d=>date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
// History has no receipt IDs or times. Keep it in net sales only.
export function dailyInsights(keys,events,now=new Date()){
 const today=local(now).slice(0,10), days=new Map();
 for(const d of keys)days.set(d,{d,net:0,gross:0,n:0,refund:0,matched:0,count:0,early:0,earlyCount:0,products:new Map(),history:[],batch:false});
 const cutoff=Math.min(64800000,Date.parse(local(now))-Date.parse(today+'T00:00:00Z'));
 for(const e of events){
   const stamp=e.historical?null:local(e.completed_at||e.created_at);
   const row=days.get(e.dateKey||stamp.slice(0,10));
   if(!row)continue;
   const value=Number(e.total); row.net+=value;
   if(e.historical){row.history.push(e);continue}
   const ms=Date.parse(stamp)-Date.parse(row.d+'T00:00:00Z');
   if(e.isRefund){row.refund-=value;continue}
   if(row.d==='2026-12-24'&&value===19172)row.batch=true;
   row.n++;row.gross+=value;
   if(ms>=36000000 && ms<=64800000){
     row.matched+=value;row.count++;
     if(ms<=cutoff){row.early+=value;row.earlyCount++;}
   }
   for(const item of e.sale_lines||[]){
     const name=item.product_name_snapshot||'Unnamed item';
     const p=row.products.get(name)||{name,qty:0,total:0};
     p.qty+=Number(item.quantity);p.total+=Number(item.line_total);row.products.set(name,p);
   }
 }
 for(const r of days.values()){
   r.partial=r.d===today;
   const last=r.partial?shift(r.d,-1):r.d;
   const week=Array.from({length:7},(_,i)=>days.get(shift(last,i-6)));
   if(week.every(Boolean)){
     const net=sum(week.map(a=>a.net));
     r.avg=net/7;r.range=short(week[0].d)+' – '+short(last);
     const peak=week.reduce((a,b)=>a.net>b.net?a:b);
     r.peak={d:peak.d,net:peak.net};
     r.rest=(net-r.peak.net)/6;
   }
   const prior=days.get(shift(r.d,-7));
   const prev=prior&&r.partial?{d:prior.d,batch:prior.batch,matched:prior.early,count:prior.earlyCount}:prior;
   if(r.partial){r.matched=r.early;r.count=r.earlyCount;}
   r.basket=!r.batch&&r.n?r.gross/r.n:null;
   if(prev&&!prev.batch&&!r.batch&&prev.count&&prev.matched>0&&r.n){
     r.prev=prev;r.growth=delta(r.matched,prev.matched);
     r.hours='10 AM–'+(r.partial&&cutoff<64800000?local(now).slice(11,16):'6 PM');
     r.volume=delta(r.count,prev.count);
     r.spend=r.count?delta(r.matched/r.count,prev.matched/prev.count):null;
   }
 }
 return days;
}
export function renderInsights(el,r,total,goal){
 const tile=(title,value,sub,cls='')=>'<div><span>'+title+'</span><b class="'+cls+'">'+value+'</b><small>'+sub+'</small></div>';
 const tone=n=>n==null?'':n>=0?'positive':'negative';
 const diff=r.net-goal;
 el('metrics').innerHTML=tile(r.partial?'Today’s sales':short(r.d)+' sales',money(r.net),r.partial?'Partial · PH time':'Net retail sales')+
 tile('Daily target',goal?Math.round(100*r.net/goal)+'%':'—',goal?money(Math.abs(diff))+(diff>=0?' above':' short'):'No target set',goal?tone(diff):'')+
 tile('POS growth',pct(r.growth),r.prev?'vs '+short(r.prev.d)+' · '+r.hours:'No matched data',tone(r.growth))+
 tile('7-day average',money(r.avg),r.range||'Needs 7 full days')+
 tile('Avg. purchase',money(r.basket),r.batch?'Batch entry':r.n?r.n+' POS receipts':'No receipt data');
 const products=[...r.products.values()].sort((a,b)=>b.qty-a.qty||b.total-a.total);
 let insight='Receipt comparisons need POS sales from both dates.',action='Review the full week before changing production.';
 if(r.batch){
   insight='₱19,172 covers several purchases recorded together. Net sales include the full amount.';
   action='Use units sold to plan stock. Receipt count is unreliable for this date.';
 }else if(r.prev){
   insight=r.hours+' vs '+short(r.prev.d)+' · Receipts '+pct(r.volume)+' · Average purchase '+pct(r.spend)+'.';
   if(!r.count)action='Verify opening hours and POS activity before comparing sales.';
   else if(r.volume<0&&r.spend<0)action='Check foot traffic and missing sizes before changing prices.';
   else if(r.volume<0)action='Check traffic during the same hours and feature a best seller.';
   else if(r.spend<0)action='Suggest one matching item at checkout and track basket size.';
   else if(products.length)action='Check sizes for '+products.slice(0,2).map(p=>p.name).join(' and ')+'. Refill low sizes first.';
 }else if(r.history.length)insight='Retail history is included in sales. Time and receipt data are limited.';
 else if(r.n)insight=r.n+' completed POS receipts totaling '+money(r.gross)+' before returns.';
 el('signal').textContent=insight;el('advice').textContent=action;
 const row=(k,v)=>'<div class="row"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>';
 const p=r.prev;
 el('breakdown').innerHTML='<h2>Sales insights · '+short(r.d)+'</h2>'+row('Month total',money(total))+row('Selected day · net',money(r.net))+row('Daily target',money(goal))+
 row('Completed POS sales',money(r.gross))+row('Returns',money(r.refund))+
 (r.history.length?row('Retail history',money(sum(r.history.map(x=>x.total))))+'<details><summary>Historical items</summary>'+r.history.map(x=>row(x.item+' × '+x.qty,money(x.total))).join('')+'</details>':'')+
 (p?'<h3>POS · '+short(p.d)+' → '+short(r.d)+' · '+r.hours+'</h3>'+row('Sales',money(p.matched)+' → '+money(r.matched))+row('Receipts',p.count+' → '+r.count)+row('Average purchase',money(p.matched/p.count)+' → '+money(r.count?r.matched/r.count:null)):'')+
 '<p>POS comparisons use completed receipts before returns during matched hours. The main average uses all completed receipts that day. Untimed history is excluded from both.</p>'+
 (r.batch?'<p>'+esc(insight)+' Actual receipt count and average are unknown.</p>':'')+
 (r.avg!=null?'<h3>'+r.range+'</h3>'+row('Daily average',money(r.avg))+row('Peak · '+short(r.peak.d),money(r.peak.net))+row('Average without peak',money(r.rest)):'')+
 (products.length?'<h3>Top items by units · POS</h3>'+products.slice(0,8).map(p=>row(p.name+' × '+p.qty,money(p.total))).join(''):'');
}
