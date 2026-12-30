import {isMixed,openMixed} from './mixedQuote.js';
import { shirtSizes, extended, validShirt } from './shared/plainShirt.js';
import { openShirtLookup } from './shirtLookup.js';
import { downloadQuotation } from './quotationPdf.js';
import { depositCents } from './shared/nativeOrderStatus.js';
const garments=['T-shirt','Polo shirt','Long sleeve','Hoodie','Jacket','Cap','Tote bag','Towel','Apron','Boxtee','Oversize','Tank top','Dri-fit','Jersey']
const chest=[['Left chest',64,29],['Right chest',36,29],['Center chest',50,37],['Full front',50,55],['Lower front',50,79]], short=[['Left sleeve',85,31],['Right sleeve',15,31]],long=[['Left upper sleeve',83,36],['Right upper sleeve',17,36],['Left cuff',87,87],['Right cuff',13,87]],back=[['Back neck',50,10],['Upper back',50,29],['Full back',50,51],['Lower back',50,79]]
const bag=[['Upper left',27,55],['Upper right',73,55],['Center',50,69],['Lower center',50,86]],towel=[['Top left',13,39],['Top right',87,39],['Center',50,56],['Bottom left',13,71],['Bottom right',87,71]]
const maps=[[chest.concat(short),back],[[...chest.slice(0,2),['Center chest',50,43],['Full front',50,60],chest[4],...short,['Collar',59,12]],back],[chest.concat(long),back],[[['Left chest',65,39],['Right chest',35,39],['Center chest',50,53],['Pocket',50,74],...long.slice(0,2),['Left cuff',87,91],['Right cuff',13,91]],[['Hood',50,14],['Upper back',50,40],back[2].map((v,i)=>i==2?56:v),back[3]]],[[['Left chest',64,41],['Right chest',36,41],['Left pocket',66,68],['Right pocket',34,68],['Collar',56,18],['Left sleeve',83,49],['Right sleeve',17,49]],[['Back collar',50,17],back[1],back[2],['Lower back',50,73]]],[[['Front center',50,41],['Left panel',74,50],['Right panel',26,50],['Brim',50,76]],[['Above opening',50,42],['Left panel',22,57],['Right panel',78,57],['Strap',50,75]]],[bag,bag],[towel,towel]]
maps.push([[['Center bib',50,30],['Left chest',62,44],['Right chest',38,44],['Left pocket',61,69],['Right pocket',39,69],['Lower front',50,89]],[]])
maps.push(...[[33,33,42,56,75,40,20,35,52,74],[30,30,39,54,79,40,16,31,52,79]].map(([l,r,c,f,b,h,n,u,m,d])=>[[['Left chest',65,l],['Right chest',35,l],['Center chest',50,c],['Full front',50,f],['Lower front',50,b],['Left sleeve',84,h],['Right sleeve',16,h]],[['Back neck',50,n],['Upper back',50,u],['Full back',50,m],['Lower back',50,d]]]))
maps.push([[['Left chest',64,34],['Right chest',36,34],['Center chest',50,43],['Full front',50,57],['Lower front',50,80]],back],[chest.concat(short),back])
maps.push([[['Left chest',63,30],['Right chest',37,30],['Team name',50,43],['Front number',50,63],['Front sponsor',50,84]],[['Back neck',50,12],['Player name',50,29],['Back number',50,54],['Back sponsor',50,82]]])
const tints={Black:'#191a1d',Navy:'#233662',Red:'#c62436',Green:'#18644e',Blue:'#2057bc',Gray:'#868a90',White:'#eeeef1'};

function locations(idx) {
 return maps[idx].flatMap((list,v)=>list.map(([area,x,y])=>({
  area:area==='Front center'?area:idx>=5&&idx<=7?(v?'Back · ':'Front · ')+area:area, x,y,side:v
 })))
}

const filters=Object.entries(tints).map(([name,c])=>'<filter id="'+name+'" color-interpolation-filters="sRGB"><feComponentTransfer>'+[1,3,5].map((n,k)=>{let v=parseInt(c.slice(n,n+2),16)/255;return '<feFunc'+'RGB'[k]+' type="table" tableValues="0 '+[.63,.94,1.12,1.23,1.38,1.6,1.9,2.1,2.2].map((f,i)=>i>=7?1:Math.min(.99,v*f)).join(' ')+' 1"/>'}).join('')+'</feComponentTransfer></filter>').join('')
function picture(idx,side,c){return `<div role=img aria-label="${garments[idx]} ${side?'back':'front'}" class="productImage ${idx===13?'jersey':idx===11?'tank':idx===12?'drifit':idx===9?'fits':idx===10?'fits longfit':idx===8?'apron':idx<4?'a':'b'}" style="background-position:${idx===10?(side?97.52:2.48):side*100}% ${idx>=9?0:idx%4*100/3}%;--tint:${!Object.hasOwn(tints,c)||c==='Black'?'none':'url(#'+c+')'}"></div>`}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=n=>'₱'+(n/100).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const read=(s,k)=>s.split('\n').find(t=>t.startsWith(k+' — '))?.slice(k.length+3).trim()||'';
const shadeOf=c=>/^(black|white|gold|navy|maroon|green|red|blue|gray|grey|orange|pink|purple|yellow|beige|brown|teal|lime|silver)$/i.test(c)?c:'';

export function placementRecord(item,rows){
 if(!/^TRY-POS-/.test(item.id)||!rows||!['','draft','pending'].includes(String(item.quoteStatus||'').toLowerCase()))return;
 const msg=String(item.message||'').replace(/\r/g,'');
 const idx=garments.indexOf(read(msg,'Garment'));
 if(idx<0)return;
 const positions=locations(idx);
 const parts=msg.split('\nDeadline — ')[0].split(/\n(?=\d+\. [^\n]+ · (?:Embroidery|Screen print|DTF print) · (?:Shared|Individual)[ \t]*(?:\n|$))/);
 const qty=Number(String(item.qty).match(/^(\d+)(?: pcs?)?$/i)?.[1]);
 if(!Number.isSafeInteger(qty)||qty<=0||qty>100000||parts.length<2||qty!==parseInt(read(msg,'Quantity'),10))return;
 const designs=parts.slice(1).map(s=>{
   const fields=s.split('\n')[0].replace(/^\d+\. /,'').split(' · ');
   const mode=fields.pop(), service=fields.pop(), area=fields.join(' · ');
   return {area,spot:positions.findIndex(pos=>pos.area===area),service,mode,get:k=>read(s,k)};
 });
 if(designs.some(d=>d.spot<0||!d.service||!d.mode)||new Set(designs.map(d=>d.spot)).size!==designs.length)return;
 const labels=[read(msg,'Garment'),...designs.map(d=>d.area+' · '+d.service),'Setup fee'];
 if(labels.some(l=>!l||/[|\r\n]/.test(l)||l.length>120))return;
 const saved=!!item.quoteBreakdown&&!isMixed(item.quoteBreakdown);
 if(saved&&(rows.length!==labels.length||rows.some((r,i)=>r.item!==labels[i]||Number(r.qty)!==(i===labels.length-1?1:qty)||r.unit!==(i===labels.length-1?'service':'pcs'))))return;
 return {item,idx,positions,qty,designs,labels,msg,prices:labels.map((_,i)=>saved?rows[i].price:i===labels.length-1?'0':'')};
}

export function openCosting(records,start,adapter,done){
 const actor=adapter.actor(), sessions=new Map();
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Costing & Quotation');
 dialog.style.cssText='margin:0;padding:0;border:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;background:#f4f5f7;overflow:auto';
 const host=document.createElement('div'),root=host.attachShadow({mode:'open'});
 dialog.append(host);
 // Inquiries is redrawn while assignment data loads. Keep unsaved edits outside that subtree.
 document.body.append(dialog);
 const guard=new MutationObserver(()=>{
   if(actor!==adapter.actor() || !document.querySelector('.mvp-inquiries-page') || !dialog.isConnected){
     guard.disconnect();
     dialog.close();
     dialog.remove();
   }
 });
 guard.observe(document.body,{childList:true,subtree:true});
 const $=id=>root.getElementById(id);
 let busy=false;
 dialog.oncancel=e=>{e.preventDefault();if(!busy)$('back').click()};
 dialog.showModal();
 function show(pos){
 const {item,idx,positions,qty,designs,labels,msg,prices}=records[pos],end=labels.length-1;
 const field=k=>read(msg,k), key='trry.cost.v1:'+actor+':'+item.id;
 const names=[labels[0],...designs.map(d=>d.area),'Setup fee'];
 const counts=labels.map((_,i)=>i===end?1:qty);
 const sub=[field('Supplied by')+' · '+field('Fabric'),...designs.map(d=>d.service),'One-time'];
 const shade=Object.keys(tints).find(k=>k.toLowerCase()===field('Color').toLowerCase())||'Black';
 function blankState(){
   return {shirt:null,values:prices.map((p,i)=>[i===end?'0':'',p]),checks:designs.map(()=>false),active:1,dirty:false,ready:false,revision:null};
 }
 const previous=sessions.get(item.id);
 const state=previous||blankState();
 sessions.set(item.id,state);
 const sizes=shirtSizes(msg,qty);
 root.innerHTML=`<style>
.shirtGrid{display:grid;grid-template-columns:1fr .5fr 1.1fr 1.2fr;align-items:center;gap:6px;margin:7px 0;text-align:right;overflow-wrap:anywhere}
.shirtGrid>:first-child{text-align:left}.shirtGrid input{min-width:0;width:100%}
#shirtDialog{max-height:90dvh;overflow:auto;padding:16px}#shirtDialog .line{margin:10px 0}
#shirtDialog .primary{margin-top:10px}#lookup{color:#294300;background:#effbd4}

*{box-sizing:border-box}:host{display:block;background:#f4f5f7;color:#111419;margin:0;font:14px/1.45 Inter,Arial,sans-serif;font-variant-numeric:tabular-nums}header,.row,nav,.title,.line,.actions{display:flex;justify-content:space-between;align-items:center;gap:10px}header{background:#101215;color:white;padding:0 2.3%;height:60px}header .row{gap:24px}strong{font-size:24px;font-weight:700;letter-spacing:-1.6px}strong i{color:#adff05;font-style:normal}header small{color:#c9cdd3}main{max-width:1680px;margin:auto;padding:22px 2.3%}small,.pill,th,summary{font-size:12px}small,p,.sub{color:#5d6673}p{margin:5px 0;line-height:1.5}h1,h2,h3{margin:0;letter-spacing:-.5px}h1{font-size:24px}h2{font-size:18px}h3{font-size:16px}.pill{border-radius:6px;padding:5px 9px;background:#eef1f4;font-weight:600;white-space:nowrap}.warn{color:#924309;background:#fff1dc}.green{color:#335909;background:#e7f9cc}.title{margin:9px 0 20px}.layout{display:grid;grid-template-columns:1.14fr 1.53fr .93fr;gap:16px;align-items:start}article,aside,dialog{border-radius:12px;background:white;border:1px solid #dce0e5;padding:19px;min-width:0}article+article{margin-top:16px}hr{border:0;border-top:1px solid #e3e6e9;margin:16px 0}button,input{font:inherit;border:1px solid #d5dae0;background:white;border-radius:7px;color:inherit;padding:9px 12px}button{font-weight:600;cursor:pointer}button:hover{border-color:#222}button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #425bc4;outline-offset:2px}button:disabled{opacity:.55;cursor:default}button.primary{background:#adff05;border-color:#adff05;color:#101215;font-size:16px;padding:13px}.wide{width:100%}.shirts{display:grid;grid-template-columns:1fr 1fr;background:radial-gradient(white,#eef0f2);padding:16px 4px 13px;border-radius:10px;margin:15px 0 8px;text-align:center}.shirts svg{display:block;width:100%;margin-bottom:7px}.shirts b{font-weight:600}.marker{cursor:pointer}.marker:hover circle,.marker:focus circle{stroke:#adff05;stroke-width:6}.hint{display:block;text-align:center}.choice{background:#f6f8fa;padding:14px;margin-top:15px;border-radius:9px}.num{display:inline-grid;place-items:center;background:#202328;color:white;font-weight:700;border-radius:50%;height:25px;width:25px;font-size:12px;flex-shrink:0}.active .num,.choice .num{background:#adff05;color:#0c0e11}.choice .row{justify-content:flex-start}.line{margin:11px 0}.line span{color:#5d6673}.line b{text-align:right;font-weight:600}.thread{display:inline-flex;align-items:center;gap:6px;margin-right:8px}.swatch{width:16px;height:16px;display:inline-block;border:1px solid #0002;border-radius:50%}.sizes{display:flex;gap:6px;margin:12px 0}.sizes div{flex:1;background:#f4f6f8;text-align:center;padding:8px;border-radius:6px}.sizes b{display:block;font-size:16px}
table{width:100%;border-collapse:separate;border-spacing:0 7px;text-align:right;table-layout:fixed}th{text-align:right;font-weight:500;color:#606876;padding:5px 6px}th:first-child,td:first-child{text-align:left;width:36%}th:nth-child(2){width:10%}th:nth-child(3),th:nth-child(4){width:17%}th:last-child{width:20%}td{padding:15px 5px;background:#f7f8fa;border-block:1px solid transparent}td:first-child{padding-left:10px;border-radius:8px 0 0 8px;border-left:1px solid transparent}td:last-child{padding-right:10px;border-radius:0 8px 8px 0;border-right:1px solid transparent;font-weight:600}tr.active td{background:#f2fcdf;border-color:#aed768}td input{font-size:14px;width:100%;padding:9px 4px;text-align:center;appearance:textfield}input::-webkit-inner-spin-button{appearance:none}input:invalid{border-color:#c24a21}td button,.item{display:flex;gap:8px;align-items:center;text-align:left;padding:0;border:0;background:none;font-weight:600}.item small,td button small{display:block;font-weight:400;margin-top:3px}td button:hover{text-decoration:underline}.soft{background:#f5f7f9;padding:13px;border-radius:9px}.soft .line:first-child{margin-top:0}.soft .line:last-child{margin-bottom:0}.dark{background:#13161a;color:white;border-radius:10px;padding:17px;margin:17px 0}.dark small,.dark .line span{color:#c8ced7}.total{font-size:24px;letter-spacing:-.8px;font-weight:700;margin:4px 0}.dark hr{border-color:#383d45}.dark .line b{color:#bbff42}.dark .line{margin-bottom:0}aside .line{font-size:14px}.attention{color:#994814}.actions{margin-top:20px}.actions button{flex:1}.status{margin-top:12px;min-height:18px;display:block;text-align:center}dialog{max-width:520px;width:94%;padding:26px}dialog::backdrop{background:#0d111871}dialog .line{gap:18px}.info{font-size:12px;color:#5d6673;margin-top:8px}.sub{font-size:12px}.cost{margin-top:14px}details{margin-top:10px}summary{cursor:pointer;font-weight:600}#priceErr{color:#a63319}#rates tr[data-n]{cursor:pointer}#rates td:last-child{overflow-wrap:anywhere}.section{display:flex;align-items:center;gap:9px}
@media(max-width:1360px){main{padding:15px}.layout{gap:11px}article,aside{padding:13px}td{padding:12px 3px}td:first-child{padding-left:5px}td:last-child{padding-right:6px}.num{width:22px;height:22px}}
@media(max-width:1190px){.layout{grid-template-columns:1fr 1.45fr}aside{grid-column:1/-1}.title,.row{flex-wrap:wrap}}
@media(max-width:870px){.layout{grid-template-columns:1fr}.title,header .row{flex-wrap:wrap}header small{display:none}.tablebox{overflow:auto}table{min-width:475px}main{padding:10px}}

 header{position:sticky;top:0;z-index:3;flex-wrap:wrap;height:auto;padding:10px 2%}header .row{gap:8px}header button{color:#121419}header b{border-bottom:2px solid #adff05;padding:7px 0}
 .sizes,.title,.section,.actions,.row{flex-wrap:wrap}.line b{max-width:66%;overflow-wrap:anywhere}.choice .line{gap:5px}.sizes div{min-width:44px}.status{white-space:normal}.tablebox{overflow:auto}tr[data-n]{cursor:pointer}
 .thread{display:inline-flex}summary{cursor:pointer}details p{white-space:pre-wrap;overflow-wrap:anywhere}
 @media(max-width:650px){header button{padding:6px 9px}header{gap:6px}header .row{width:100%}header b{font-size:12px}}
 .shirts{gap:6px;isolation:isolate;padding:10px 4px}.shirts .photo{width:100%;margin:auto;position:relative;aspect-ratio:1}.shirts .marker{position:absolute;display:grid;place-items:center;transform:translate(-50%,-50%);width:22px;height:22px;min-height:0;border-radius:50%;padding:0;font-size:12px;color:black;background:white;border:1px solid #888}.shirts .marker[aria-pressed=true]{background:#adff05;z-index:2}.shirts .marker:hover{z-index:3;background:#adff05}.shirts.single{grid-template-columns:1fr;max-width:235px;margin:auto}.shirts:has(.dense){grid-template-columns:1fr;max-width:275px;margin:auto}
 </style><link rel="stylesheet" href="/src/walk14.css"><svg style="position:absolute;width:0;height:0">${filters}</svg>
 <header><div class=row><button id=back>← Inquiries</button><b>Costing &amp; Quotation</b></div><div class=row><button id=prev ${pos?'':'disabled'}>← Previous</button><span>${pos+1} of ${records.length}</span><button id=next ${pos===records.length-1?'disabled':''}>Next →</button></div></header>
 <main><small>WALK-IN &nbsp; / &nbsp; ${esc(item.id)}</small>
 <div class=title><div><div class=section><h1>${esc(item.customer)}</h1><span class="pill warn">Draft quotation</span></div><p>${qty} × ${esc(field('Color')+' '+labels[0])} · ${esc([...new Set(designs.map(d=>d.service))].join(' + '))} · Due ${esc(item.dueDate||field('Deadline'))}</p></div><div class=row><button id=details>Inquiry details</button><button class=preview>Preview customer quote ↗</button></div></div>
 <div class=layout><div><article><div class=row><h2>Design placement</h2><span class=pill>${designs.length} selected</span></div>
 <div id=shirts class=shirts></div><small class=hint>Select a number to review its specifications.</small><div id=selection class=choice></div></article>
 <article><div class=row><h2>Item details</h2><span class="pill green">${qty} pcs</span></div><p>${esc(sub[0]+' · '+field('Color'))}</p>
 <div class=sizes>${field('Sizes').split(', ').map(s=>'<div>'+esc(s).replace(' × ','<b>')+'</b></div>').join('')}</div>
 ${line('Company',esc(field('Company')))}${line('Contact',esc(item.contact))}${line('Fulfillment',esc(field('Fulfillment')))}
 ${field('Address')?line('Address',esc(field('Address'))):''}
 ${msg.includes('\nNotes: ')?line('Notes',esc(msg.split('\nNotes: ').slice(1).join('\nNotes: '))):''}
 <details><summary>Original request</summary><p>${esc(msg)}</p></details></article></div>
 <article><div class=row><h2>Costing per placement</h2><span class=pill>Admin only</span></div><p>Enter cost and selling price in pesos for each unit.</p>
<div class=row ${sizes.length?'':'style="display:none"'}><button id=lookup disabled>Plain Shirt Cost Lookup</button><button id=addGarment disabled>＋ Add garment</button><small id=shirtName></small></div>
<div class=tablebox><table><thead><tr><th>Item / placement</th><th>Qty</th><th>Cost ₱</th><th>Price ₱</th><th>Line total</th></tr></thead><tbody id=rates></tbody></table></div>
<div class=info>Each placement applies to all ${qty} pieces. Setup is charged once.</div><div id=priceErr role=alert></div>
<hr><div class=row><h3>Estimated profit</h3><small>Internal only</small></div>
<div class="soft cost"><div class=line><span>Production cost</span><b id=costSum></b></div><div class=line><span>Gross profit</span><b id=profit></b></div><div class=line><span>Gross margin</span><b class="pill green" id=margin></b></div></div>
<details><summary>View cost and profit by line</summary><div id=breakdown></div></details>
<div class=actions><button  id=saveBtn>Save draft</button><button  id=restoreBtn disabled>Reload shared draft</button></div><small class=status id=message>Loading shared Admin costing…</small></article>
<aside><div class=row><h2>Quotation</h2><span class="pill green">Auto total</span></div>
<div id=lines></div>
<div class=dark><small>Total quotation</small><div class=total id=grand></div><small id=unit></small><hr><div class=line><span>70% deposit</span><b id=dp></b></div><div class=line><span>Pickup / release balance</span><b id=bal></b></div></div>
<div class=row><h3>Before sending</h3><span id=pending class="pill warn"></span></div>
<div id=approval></div><p class=info>${field('Fulfillment')==='Delivery'?'Delivery fee excluded. Confirm separately.':''}</p><hr>
<button class="primary wide preview" >Preview quotation →</button><small class=status>Preview only · Nothing will be sent.</small><button class="wide pdf" style="margin:8px 0" disabled>Download PDF</button><small role="status" class="pdfStatus"></small></aside>
</div></main>

 <dialog id=mixed aria-label="Mixed garments"></dialog><dialog id=shirtDialog aria-label="Plain shirt cost"></dialog><dialog id=quote><div class=row><strong>TRRY.</strong><span class=pill>Customer preview</span></div><hr><h2>${esc(item.customer)}</h2><p>${esc(item.id)} · ${qty} pcs</p><div id=client></div><p>${esc(item.quoteNotes)} ${field('Fulfillment')==='Delivery'?'Delivery fee excluded.':''}</p><p>Draft for review only.</p><button class="wide pdf" style="margin:8px 0" disabled>Download PDF</button><small role="status" class="pdfStatus"></small><button id=close class="wide primary">Back to costing</button></dialog>`;
 dialog.scrollTop=0;
 function leave(id){
   if(busy||([...sessions.values()].some(s=>s.dirty)&&!confirm('Discard unsaved costing changes?')))return;
   guard.disconnect();dialog.close();dialog.remove();done(id);
 }
 $('back').onclick=()=>leave();
 $('details').onclick=()=>leave(item.id);
 $('prev').onclick=()=>{if(!busy&&pos)show(pos-1)};
 $('next').onclick=()=>{if(!busy&&pos+1<records.length)show(pos+1)};
 function line(k,v){return '<div class=line><span>'+k+'</span><b>'+v+'</b></div>'}
 function shirt(side){
   if(!maps[idx][side].length)return '';
   return `<div class="${designs.filter(d=>positions[d.spot].side===side).length>4?'dense':''}"><div class=photo>${picture(idx,side,shade)}${designs.map(({spot,area},i)=>{
     const pos=positions[spot],n=i+1;
     if(pos.side!==side)return '';
     return `<button type="button" class="marker" data-point="${n}" aria-label="${esc(area)}" title="${esc(area)}" aria-pressed="${state.active===n}" style="left:${pos.x}%;top:${pos.y}%">${n}</button>`;
   }).join('')}</div><b>${side?'Back':'Front'}</b></div>`;
 }
 function pick(n){
   state.active=n;
   $('shirts').classList.toggle('single',!maps[idx][1].length);$('shirts').innerHTML=shirt(0)+shirt(1);
   root.querySelectorAll('[data-point]').forEach(p=>{
     p.onclick=()=>pick(+p.dataset.point);
     p.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();p.onclick()}};
   });
   root.querySelectorAll('tr[data-n]').forEach(tr=>tr.classList.toggle('active',+tr.dataset.n===n));
   const {area,service,mode,get}=designs[n-1];
   $('selection').innerHTML=`<div class=row><span class=num>${n}</span><h3>${esc(area)}</h3></div>`+
     line('Service',esc([service,get('Embroidery')].filter(Boolean).join(' · ')))+
     line('Design size',esc(get('Size')))+line(service==='Embroidery'?'Thread colors':'Print colors',get('Colors').split(', ').map(c=>`<span class=thread><i class=swatch style="background:${shadeOf(c)||'transparent'}"></i>${esc(c)}</span>`).join(' '))+
     line('Personalized',esc(get('Personalized')))+line('Artwork · '+esc(mode),esc(get('Artwork')))+'<hr>'+
     line('Placement cost','<span id=pc></span>')+line('Placement price','<span id=ps></span>');
   calc();
 }
 function changed(){state.dirty=true;$('message').textContent='Unsaved changes';calc()}
 $('lookup').onclick=()=>{
   if(!sizes.length||busy||!state.ready)return;
   openShirtLookup($('shirtDialog'),sizes,state.shirt,qty,money,selection=>{
     if(busy||!state.ready||actor!==adapter.actor())return;
     state.shirt=selection;
     state.values[0][0]=$('v00').value=(Math.round(extended(selection.rows)/qty)/100).toFixed(2);
     changed();
     $('message').textContent='Shirt cost applied · Save draft to keep changes.';
   });
 };
 function mixed(saved){
   openMixed({dialog:$('mixed'),item,adapter,sizes,designs,state,field,money,saved,
    active:{ok:()=>dialog.isConnected&&actor===adapter.actor(),reload:hydrate},
    exit:()=>leave()});
 }
 $('addGarment').onclick=()=>{if(!busy&&state.ready&&sizes.length)mixed(null)};
 function build(){
   $('rates').innerHTML=names.map((name,i)=>`<tr ${i&&i<end?'data-n="'+i+'"':''}><td><div class=item>${i&&i<end?'<span class=num>'+i+'</span>':''}<span>${esc(name)}<small>${esc(sub[i])}</small></span></div></td><td>${counts[i]}</td>${[0,1].map(j=>`<td><input aria-label="${esc(name)} ${j?'price':'cost'}" id="v${i}${j}" required min=0 max=99999.99 type=number step=0.01 inputmode=decimal placeholder="₱"></td>`).join('')}<td id="sum${i}"></td></tr>`).join('');
   state.values.forEach((row,i)=>row.forEach((v,j)=>{
      const input=$('v'+i+j);input.value=v;
      input.oninput=()=>{if(i===0&&j===0)state.shirt=null;row[j]=input.value;changed()};
      input.onfocus=()=>{if(i&&i<end)pick(i)};
   }));
   root.querySelectorAll('tr[data-n]').forEach(tr=>tr.onclick=()=>pick(+tr.dataset.n));
   $('approval').innerHTML=designs.map((d,i)=>`<label class=line style="justify-content:flex-start;margin:10px 0"><input type=checkbox ${state.checks[i]?'checked':''}> Verify ${esc(labels[i+1])}</label>`).join('');
   root.querySelectorAll('#approval input').forEach((el,i)=>el.onchange=()=>{state.checks[i]=el.checked;changed()});
   $('restoreBtn').disabled=busy;
   root.querySelectorAll('input').forEach(x=>x.disabled=busy||!state.ready);
   pick(state.active);
 }
 function calc(){
   const lines=state.values.map((r,i)=>r.map((v,j)=>$('v'+i+j).validity.valid&&/^\d+(?:\.\d{1,2})?$/.test(v)?Math.round(+v*100)*counts[i]:NaN));
   $('addGarment').disabled=$('lookup').disabled=busy||!state.ready;
   $('shirtName').textContent=state.shirt?state.shirt.name+' · '+money(extended(state.shirt.rows))+' total':'Manual cost';
   if(state.shirt)lines[0][0]=extended(state.shirt.rows);
   const [cost,total]=[0,1].map(j=>lines.reduce((sum,r)=>sum+r[j],0));
   const fmt=n=>Number.isSafeInteger(n)?money(n):'—';
   const dp=depositCents(total/100);
   lines.forEach((r,i)=>$('sum'+i).textContent=fmt(r[1]));
   $('pc').textContent=fmt(lines[state.active][0]);$('ps').textContent=fmt(lines[state.active][1]);
   $('costSum').textContent=fmt(cost);$('profit').textContent=fmt(total-cost);
   $('margin').textContent=total>0&&Number.isFinite(cost)?((total-cost)*100/total).toFixed(1)+'%':'—';
   $('margin').className=total<cost?'pill warn':'pill green';
   $('lines').innerHTML=lines.map((r,i)=>line(esc(names[i]),fmt(r[1]))).join('');
   $('breakdown').innerHTML=lines.map(([a,b],i)=>line(esc(names[i]),fmt(a)+' cost · '+fmt(b-a)+' profit')).join('');
   $('grand').textContent=fmt(total);$('unit').textContent=fmt(Math.round(total/qty))+' / piece incl. setup';
   $('dp').textContent=Number.isFinite(total)?fmt(dp):'—';$('bal').textContent=fmt(total-dp);
   const pending=state.checks.filter(v=>!v).length;
   $('pending').textContent=pending?pending+' pending':'Checked';
   $('pending').className=pending?'pill warn':'pill green';
   const valid=Number.isSafeInteger(total)&&total>0&&Number.isSafeInteger(cost);
   $('priceErr').textContent=!valid?'Enter all costs and prices to two decimals or less. Use 0 if waived. Total must be positive.':total<cost?'Selling price is below total cost.':'';
   $('saveBtn').disabled=busy||!state.ready||!valid; $('restoreBtn').disabled=busy;
   root.querySelectorAll('.preview').forEach(b=>b.disabled=busy||!state.ready||!(total>0));
   root.querySelectorAll('.pdf').forEach(b=>b.disabled=busy||!state.ready||!valid);
   return {total,lines,valid};
 }
 root.querySelectorAll('.preview').forEach(b=>b.onclick=()=>{
   const {lines,total}=calc();if(!state.ready||!(total>0))return;
   $('client').innerHTML=lines.map((r,i)=>line(esc(labels[i])+' · '+counts[i]+' × '+money(r[1]/counts[i]),money(r[1]))).join('')+'<hr>'+line('Total quotation',money(total))+line('70% deposit',$('dp').textContent)+line('Balance',$('bal').textContent);
   $('quote').showModal();
 });
 root.querySelectorAll('.pdf').forEach(button=>button.onclick=()=>{
   const {lines,total,valid}=calc();
   if(!valid||busy||!state.ready||actor!==adapter.actor())return;
   const status=button.nextElementSibling;
   status.textContent='';
   const setup=lines[end][1], subtotal=total-setup, dp=depositCents(total/100);
   try{
     downloadQuotation({
       id:item.id, customer:item.customer, company:field('Company'),
       method:field('Fulfillment')||'Fulfillment', date:item.dueDate||field('Deadline'),
       product:[field('Color'),labels[0]].filter(Boolean).join(' '),
       fabric:[field('Supplied by'),field('Fabric')].filter(Boolean).join(' · '),
       qty, sizes:field('Sizes').split(/,\s*/).filter(Boolean),
       placements:designs.map(({area,service,get})=>[
         area,service,get('Embroidery'),get('Size'),get('Colors'),
         get('Personalized')==='Yes'?'Personalized':''
       ].filter(Boolean).join(' · ')),
       pending:designs.some(d=>/send later|pending/i.test(d.get('Artwork'))),
       unit:money(subtotal/qty), subtotal:money(subtotal), setup:setup?money(setup):'',
       total:money(total), deposit:money(dp), balance:money(total-dp)
     });
   }catch{
     status.textContent='PDF export failed. Please retry in a browser with downloads enabled.';
   }
 });
 $('close').onclick=()=>$('quote').close();
 async function hydrate(){
   busy=true;state.ready=false;build();$('message').textContent='Loading shared Admin costing…';
   try{
     const {inquiry:fresh,specMessage,costing}=await adapter.load(item);
     if(!dialog.isConnected||actor!==adapter.actor())return;
     if(String(specMessage||'').replace(/\r/g,'')!==msg || fresh.quoteSentAt||fresh.quotePublishedAt||fresh.quoteApprovedAt||
        !['','draft','pending'].includes(String(fresh.quoteStatus||'').toLowerCase())||!fresh.updatedAt)
       throw Error('Inquiry details or status changed. Close and refresh Inquiries.');
     const breakdown=String(fresh.quoteBreakdown||'');
     if(isMixed(breakdown)){
       if(!sizes.length||!costing)throw Error('Mixed garment costs unavailable. Refresh Inquiries.');
       Object.assign(item,fresh);
       Object.assign(state,blankState(),{ready:true,revision:fresh.updatedAt});
       mixed(costing);
       return;
     }
     if(breakdown){
       const rows=breakdown.split(/\r?\n/).map(line=>line.split('|').map(v=>v.trim()));
       if(rows.length!==labels.length||rows.some((r,i)=>r.length!==4||r[0]!==labels[i]||r[1]!==counts[i]+(i===end?' service':' pcs')||!/^PHP \d+(?:\.\d{1,2})?$/.test(r[2])))
         throw Error('Shared quotation format changed. Close and refresh Inquiries.');
       rows.forEach((r,i)=>prices[i]=r[2].slice(4));
     }else prices.forEach((_,i)=>prices[i]=i===end?'0':'');
     Object.assign(item,fresh);
     Object.assign(state,blankState(),{ready:true,revision:fresh.updatedAt});
     if(costing){
       if(costing.costsCents?.length!==labels.length||costing.checks?.length!==designs.length||
          costing.costsCents.some(v=>!Number.isSafeInteger(v)||v<0||v>9999999)||costing.checks.some(v=>typeof v!=='boolean'))
         throw Error('Shared costing is invalid. Ask an admin to review.');
       state.values.forEach((v,i)=>v[0]=(costing.costsCents[i]/100).toFixed(2));
       if(costing.shirt && !validShirt(costing.shirt,msg,qty,costing.costsCents[0]))throw Error('Shirt costs no longer match this inquiry. Refresh to review.');
       state.shirt=costing.shirt??null;
       state.checks=[...costing.checks];
       $('message').textContent='Shared draft loaded · Saved on server.';
     }else{
       let legacy;
       try{legacy=JSON.parse(localStorage.getItem(key))}catch{}
       if(breakdown&&legacy?.quote===breakdown&&legacy.costs?.length===labels.length&&legacy.checks?.length===designs.length){
         state.values.forEach((v,i)=>v[0]=String(legacy.costs[i]??''));
         state.checks=legacy.checks.map(Boolean);state.dirty=true;
         $('message').textContent='Previous browser draft found. Save draft to synchronize it across Admin computers.';
       }else $('message').textContent='No shared costs yet. Enter costs and review placements, then Save draft.';
     }
   }catch(err){state.ready=false;$('message').textContent=err.message||'Unable to load shared costing. Retry.'}
   finally{busy=false;if(dialog.isConnected)build()}
 }
 $('restoreBtn').onclick=()=>{if(!busy&&(!state.dirty||confirm('Discard unsaved changes and reload shared draft?')))hydrate()};
 $('saveBtn').onclick=async()=>{
   const {total,lines,valid}=calc();
   if(busy||!state.ready||!state.revision||!valid||actor!==adapter.actor())return;
   const quoteBreakdown=labels.map((l,i)=>l+' | '+counts[i]+(i===end?' service':' pcs')+' | PHP '+Number(state.values[i][1]).toFixed(2)+' | PHP '+(lines[i][1]/100).toFixed(2)).join('\n');
   const amount=(total/100).toFixed(2), costsCents=state.values.map(v=>Math.round(Number(v[0])*100)),checks=[...state.checks];
   busy=true;calc();$('message').textContent='Saving shared draft…';
   root.querySelectorAll('input').forEach(x=>x.disabled=true);
   try{
     const {inquiry:updated,costing}=await adapter.save(item,{action:'save_placement_costing',quotedAmount:amount,amountDue:amount,quoteBreakdown,quoteNotes:item.quoteNotes||'',quoteValidUntil:item.quoteValidUntil||'',expectedRevision:state.revision,costsCents,checks,shirt:state.shirt});
     if((costing?.shirt?.name??null)!==(state.shirt?.name??null)||
        (state.shirt&&(!validShirt(costing.shirt,msg,qty,costsCents[0])||state.shirt.rows.some((r,i)=>r.cents!==costing.shirt.rows[i].cents)))||
        updated?.quoteBreakdown!==quoteBreakdown||Number(updated.quotedAmount)!==Number(amount)||!updated.updatedAt||
        JSON.stringify(costing?.costsCents)!==JSON.stringify(costsCents)||JSON.stringify(costing?.checks)!==JSON.stringify(checks))
       throw Error('Could not verify saved draft. Reload to check.');
     Object.assign(item,updated);state.values.forEach((v,i)=>prices[i]=v[1]);
     state.revision=updated.updatedAt;state.dirty=false;
     try{localStorage.removeItem(key)}catch{}
     $('message').textContent='Draft saved · Costs and placement checklist synchronized.';
   }catch(err){$('message').textContent=err.message||'Save failed. Reload shared draft before retrying.'}
   finally{busy=false;if(dialog.isConnected){root.querySelectorAll('input').forEach(x=>x.disabled=!state.ready);calc()}}
 };
 build();
 if(previous?.dirty&&previous.ready){$('message').textContent='Unsaved changes';}
 else hydrate();
 }
 show(start);
}
