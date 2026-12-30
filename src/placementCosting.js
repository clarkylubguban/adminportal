import {chargesUI,unpack,feeRows,extraName,isExtra,applyExtras} from './quoteExtras.js';
import {monitor} from './blankStock.js';
import {isMixed,quoteLines,restoreMixed} from './mixedQuote.js';
import {shirts as catalog,shirtSizes,validShirt} from './shared/plainShirt.js';
import {depositCents} from './shared/nativeOrderStatus.js';
import {downloadQuotation} from './quotationPdf.js';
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
 const digital=read(msg,'Service');
 if(['Layout','Digitizing'].includes(digital)&&msg.includes('TRRY · Walk-in inquiry · For review')){
  const qty=Number(String(item.qty).match(/^(\d+)(?: pcs?)?$/i)?.[1]);
  if(!Number.isSafeInteger(qty)||qty<1||qty>100000||parseInt(read(msg,'Quantity'),10)!==qty)return;
  if(item.quoteBreakdown&&(rows[0]?.item!==digital||rows[0].unit!=='service'||Number(rows[0].qty)!==qty||rows.slice(1).some(x=>!isExtra(x.item)||x.unit!=='service'||Number(x.qty)!==1)))return;
  return {item,qty,msg,designs:[],labels:[digital,'Setup fee'],serviceOnly:true,standalone:true,services:digital,billLabel:digital};
 }
 rows=feeRows(rows);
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
 const serviceOnly=/^(customer|client)$/i.test(read(msg,'Supplied by'));
 const services=[...new Set(designs.map(d=>d.service))].join(' + ');
 const billLabel=serviceOnly?services+' only (customer-supplied '+labels[0]+')':labels[0];
 const saved=!!item.quoteBreakdown&&!isMixed(item.quoteBreakdown);
 if(saved&&(rows.length!==labels.length||rows.some((r,i)=>(r.item!==labels[i]&&(i!==0||r.item!==billLabel))||Number(r.qty)!==(i===labels.length-1?1:qty)||r.unit!==(i===labels.length-1?'service':'pcs'))))return;
 return {item,idx,positions,qty,designs,labels,msg,serviceOnly,services,billLabel,prices:labels.map((_,i)=>saved?rows[i].price:i===labels.length-1?'0':'')};
}

const count=g=>g.sizes.reduce((a,b)=>a+b,0);
const price=n=>(n/100).toFixed(2);
const cents=v=>/^\d+(?:\.\d{1,2})?$/.test(v)&&+v<=99999.99?Math.round(v*100):NaN;
const fmt=n=>Number.isSafeInteger(n)?money(n):'—';
const line=(a,b)=>'<div class=line><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>';
const option=(v,title,selected)=>'<option value="'+esc(v)+'" '+(selected?'selected':'')+'>'+esc(title)+'</option>';

export function openCosting(records,start,adapter,done){
 const actor=adapter.actor(),view=document.createElement('div'),root=view.attachShadow({mode:'open'});
 view.style.cssText='position:fixed;inset:0;overflow:auto;overscroll-behavior:contain;z-index:2147483646;background:#f4f5f7';
 view.setAttribute('role','region');view.setAttribute('aria-label','Costing & Quotation');
 document.body.append(view);
 const valid=()=>view.isConnected&&actor===adapter.actor()&&!!document.querySelector('.mvp-inquiries-page');
 const guard=new MutationObserver(()=>{if(!valid())destroy()});
 guard.observe(document.body,{childList:true,subtree:true});
 function destroy(){guard.disconnect();view.remove()}
 const $=id=>root.getElementById(id);
 let generation=0;
 async function show(pos){
  const version=++generation;
  const current=()=>valid()&&generation===version;
  const {item,idx,positions,qty,designs,labels,msg,serviceOnly,services,billLabel,standalone=false}=records[pos];
  let extras=[];
  const field=k=>read(msg,k), sizes=serviceOnly?[]:shirtSizes(msg,qty);
  const canMix=!!sizes.length;
  const keys=canMix?[...new Set([...sizes.map(s=>s.size),'S','M','L','XL','2XL','3XL','4XL'])]:['Qty'];
  const original=keys.map(k=>canMix?(sizes.find(s=>s.size===k)?.qty||0):qty);
  const printLabels=labels.slice(1,-1);
  let groups=[],prints=[],setup,dirty=false,busy=false,revision,active=0,adjusted=false;
  const shade=Object.keys(tints).find(k=>k.toLowerCase()===field('Color').toLowerCase())||'Black';
  const model=[field('Garment'),field('Fabric')].find(k=>Object.hasOwn(catalog,k));
  const fabric=field('Fabric')==='Not specified'?'':field('Fabric');
  const baseName=serviceOnly?labels[0]:model||fabric||labels[0];
  const serviceName=services+' only';
  const displayName=g=>serviceOnly?serviceName:[!canMix&&g.name!==labels[0]?labels[0]:'',g.name].filter(Boolean).join(' · ');
  let previousBlank=0;
  const header=`<link rel=stylesheet href="/src/costingV2.css"><link rel=stylesheet href="/src/walk14.css">
   <header><div class=bar><button id=back>← Inquiries</button><b>TRRY<i>.</i></b></div><span class=brand>Costing &amp; Quotation</span>
   <div class=bar><button id=prev ${pos?'':'disabled'}>← Previous</button>${pos+1} / ${records.length}<button id=next ${pos===records.length-1?'disabled':''}>Next →</button></div></header>
   <main><div class="bar wrap"><div><div class=ref>WALK-IN · ${esc(item.id)}</div><div class=bar style="justify-content:start;margin-top:3px"><h1>${esc(item.customer)}</h1><em class=gold>Draft quotation</em></div>
   <p>${esc([field('Company'),field('Fulfillment'),item.dueDate||field('Deadline')].filter(Boolean).join(' · '))}</p></div><button id=details>Inquiry details</button></div><div id=feedback role=status></div>`;
  function go(fn){
   if(busy)return;
   if(!dirty)return fn();
   $('feedback').innerHTML='<article class="bar foot">Unsaved changes <button id=stay>Keep editing</button><button id=discard>Discard changes</button></article>';
   $('stay').onclick=()=>$('feedback').replaceChildren();
   $('discard').onclick=()=>{if(!busy)fn()};
   view.scrollTop=0;
  }
  function bindNav(){
   $('back').onclick=()=>go(()=>{destroy();done()});
   $('details').onclick=()=>go(()=>{destroy();done(item.id)});
   $('prev').onclick=()=>go(()=>show(pos-1));
   $('next').onclick=()=>go(()=>show(pos+1));
   view.scrollTop=0;
  }
  root.innerHTML=header+'<p>Loading shared costs…</p></main>';bindNav();
  try{
   const {inquiry:fresh,specMessage,costing:stored}=await adapter.load(item);
   if(!current())return;
   if(String(specMessage||'').replace(/\r/g,'')!==msg||fresh.quoteSentAt||fresh.quotePublishedAt||fresh.quoteApprovedAt||
    !['','pending','draft'].includes(String(fresh.quoteStatus||'').toLowerCase())||!fresh.updatedAt)throw Error('Inquiry changed. Refresh Inquiries.');
   Object.assign(item,fresh);revision=fresh.updatedAt;
   const normalized=unpack(item,stored,standalone);
   const {base:basic,costing}=normalized;
   extras=normalized.extras;
   if(serviceOnly&&isMixed(item.quoteBreakdown))throw Error('Check garment supply before editing this mixed draft.');
   if(isMixed(item.quoteBreakdown)){
    ({groups,prints,setup}=restoreMixed(basic,costing,keys,printLabels));
   }else{
    const raw=basic.quoteBreakdown?.split(/\r?\n/).map(l=>l.split('|').map(x=>x.trim()));
    if(raw&&(raw.length!==labels.length||raw.some((l,i)=>(l[0]!==labels[i]&&(i!==0||l[0]!==billLabel))||l[1]!== (i===labels.length-1?'1 service':qty+' pcs')||!/^PHP \d+(?:\.\d{1,2})?$/.test(l[2]))))throw Error('Shared quotation format changed. Review inquiry details.');
    if(costing&&(costing.costsCents?.length!==labels.length||costing.checks?.length!==designs.length))throw Error('Check the shared costs before editing.');
    const rates=i=>({cost:costing?price(costing.costsCents[i]):i===labels.length-1?'0':'',sell:raw?raw[i][2].slice(4):'0'});
    const base={name:baseName,color:field('Color')||'',sizes:[...original],...rates(0)};
    if(!raw)base.sell='';
    if(serviceOnly&&!standalone){
     previousBlank=costing?.costsCents[0]||0;
     base.cost='0';
    }
    if(!base.cost&&!costing&&canMix&&model)base.cost=price(catalog[model]);
    if(costing?.shirt){
     if(!validShirt(costing.shirt,msg,qty,costing.costsCents[0]))throw Error('Shirt costs and sizes no longer match.');
     for(const r of costing.shirt.rows){
      const cost=price(r.cents);
      let g=groups.find(t=>t.cost===cost);
      if(!g){g={...base,name:costing.shirt.name,cost,sizes:keys.map(()=>0)};groups.push(g)}
      g.sizes[keys.indexOf(r.size)]+=r.qty;
     }
    }else groups=[base];
    prints=printLabels.map((label,i)=>({label,target:-1,checked:!!costing?.checks[i],...rates(i+1)}));
    setup=rates(labels.length-1);
   }
   // Preserve the original charge exactly when opening older itemized drafts.
   for(const p of prints){
    if(+p.sell){
     for(const [i,g] of groups.entries())if(p.target===-1||p.target===i)g.sell=price(cents(g.sell)+cents(p.sell));
     p.sell='0';adjusted=true;
    }
   }
   if(item.quoteBreakdown&&quoteLines(groups,keys,prints,setup).total!==Math.round(+basic.quotedAmount*100))throw Error('Saved total mismatch. Review the quotation before editing.');
  }catch(e){
   if(!current())return;
   root.innerHTML=header+'<article class=foot>'+esc(e.message)+' <button id=retry>Retry</button></article></main>';bindNav();$('retry').onclick=()=>show(pos);return;
  }
  root.innerHTML=header+`<svg style="position:absolute;width:0;height:0">${filters}</svg>
   <div class=layout><div class=left><article id=placementPanel><div class=bar><h2>Design placement</h2><em>${designs.length} selected</em></div>
   <div id=shirts class=shirts></div><div id=selection></div></article>
   <article><div class=bar><h2>Original request</h2><em class=gray>${qty} pcs</em></div>
   <p>${esc([field('Color'),labels[0],field('Fabric'),field('Supplied by')].filter(Boolean).join(' · '))}</p>
   <div class="tags wrap">${sizes.map(r=>'<div class=tag><small>'+esc(r.size)+'</small><b>'+r.qty+'</b></div>').join('')}</div>
   ${line('Contact',item.contact||'—')}${line('Fulfillment',field('Fulfillment'))}
   ${field('Address')?line('Address',field('Address')):''}
   <details><summary>Original request</summary><p style="white-space:pre-wrap">${esc(msg)}</p></details></article></div>
   <div><article><div class=bar><h2>${esc(serviceOnly?serviceName:'Garments & pricing')}</h2>${canMix?'<button id=add>＋ Add garment</button>':''}</div>
   <p>${standalone?'Enter the cost and selling price per design.':serviceOnly?'Customer supplies the '+esc(labels[0])+'. Enter the service price per piece for all placements.':'TRRY supplies the garment. Enter one price per piece including '+esc(services)+'.'}</p>
   ${previousBlank?'<label id=legacy><input type=checkbox id=confirmBlank> Previous garment cost was '+fmt(previousBlank)+' per piece. Confirm removal after checking all service costs.</label>':''}
   ${adjusted?'<p>Previous print charges are included in the displayed selling prices.</p>':''}
   <div class="fields heads" ${serviceOnly?'style="display:none"':''}><span>Garment</span><span>Color</span><span>Qty</span><span>Blank cost</span><b>Selling ₱</b></div>
   <div id=rows></div><div class="bar foot"><em id=match></em><span id=blanks></span></div>
   <label id=amend hidden><input id=ack type=checkbox> Use this revised allocation for the quote only. Original inquiry unchanged.</label></article>
   <div id=stock hidden></div><article id=methodPanel><div class=bar><h2>${esc(services)} costs</h2><em class=gray>Cost only</em></div><div id=prints></div>
   <p>Enter the internal cost per piece for each placement.</p>
   </article><article><div class=bar><h2>Additional charges</h2><button id=addFee>＋ Add charge</button></div>
   <p>Each charge applies once to the whole order.</p><div id=charges></div></article>
   <article id=review class=foot hidden></article></div>
   <aside id=quote><div class=bar><h2>Quotation</h2><em id=pcs></em></div><div id=items></div>
   <div class=dark>Total quotation<strong id=total></strong><hr><div id=payments></div></div>
   <div class="bar foot"><h3>Estimated profit</h3><small>Internal only</small></div><div id=internal></div>
   <div class=action><button id=save>Save draft</button><button id=pdf>↓ Download PDF</button></div>
   <button id=approve class=primary>Proceed to approval →</button><p id=status class=note role=status></p>
   <button id=reload class=foot>Reload shared draft</button></aside></div></main>
   <div class="compact bar"><b id=sticky></b><button id=jump>View quotation ↑</button></div>`;
  bindNav();
  $('jump').onclick=()=>$('quote').scrollIntoView();
  $('reload').onclick=()=>go(()=>show(pos));
  $('ack').checked=!!item.quoteBreakdown;
  $('ack').onchange=()=>calc();
  function selectDesign(i){
   active=i;
   $('shirts').classList.toggle('single',!maps[idx][1].length);
   $('shirts').innerHTML=[0,1].filter(side=>maps[idx][side].length).map(side=>
    '<div><div class=photo>'+picture(idx,side,shade)+designs.map(({area,spot},j)=>{
     const p=positions[spot];
     return p.side===side?`<button class=marker data-index="${j}" aria-label="${esc(area)}" aria-pressed="${j===active}" style="left:${p.x}%;top:${p.y}%">${j+1}</button>`:'';
    }).join('')+'</div><b>'+(side?'Back':'Front')+'</b></div>').join('');
   root.querySelectorAll('[data-index]').forEach(el=>el.onclick=()=>selectDesign(+el.dataset.index));
   const d=designs[i];
   $('selection').innerHTML='<h3><span class=marker>'+(i+1)+'</span>'+esc(d.area)+'</h3>'+
    line('Service',[d.service,d.get('Embroidery')].filter(Boolean).join(' · '))+line('Design size',d.get('Size'))+
    line('Colors',d.get('Colors'))+line('Personalized',d.get('Personalized'))+line('Artwork · '+d.mode,d.get('Artwork'));
  }
  const detail=g=>keys.map((k,i)=>g.sizes[i]?k+' × '+g.sizes[i]:'').filter(Boolean).join(', ');
  function change(allocation=false){
   dirty=true;
   if(allocation){$('ack').checked=false;prints.forEach((p,i)=>{p.checked=false;root.querySelectorAll('.print input[type=checkbox]')[i].checked=false})}
   $('feedback').replaceChildren();$('review').hidden=true;calc();
  }
  function scopes(){
   if(serviceOnly)return;
   prints.forEach((p,i)=>{
    const el=$('scope'+i);
    el.innerHTML=option(-1,'All garments',p.target===-1)+groups.map((g,j)=>option(j,(j+1)+'. '+(g.name||'Choose shirt')+' · '+g.color,j===p.target)).join('');
    el.disabled=groups.length===1;
   });
  }
  function render(){
   if(serviceOnly){
    const g=groups[0];
    $('rows').innerHTML=`<div class=fit><p>${esc([g.color,field('Sizes')].filter(Boolean).join(' · '))}</p>
     ${standalone?'<label>Internal cost / design ₱<input id=designCost type=number min=0 step=.01 value="'+esc(g.cost)+'"></label>':''}
     <label class=price>${standalone?'Selling price / design':'Service price / pc'} ₱<input aria-label="Service price per piece" type=number min=.01 step=.01 placeholder="₱" value="${esc(g.sell)}"></label>
     <div class=sub id=b0></div></div>`;
    if(standalone)$('designCost').oninput=e=>{g.cost=e.target.value;change()};
    $('rows').querySelector('.price input').oninput=e=>{g.sell=e.target.value;change()};
   }else{
   if(canMix)$('add').disabled=groups.length+prints.length+1>=32;
   $('rows').innerHTML=groups.map((g,i)=>`<div class=fit><div class=fields>
   <select aria-label="Garment ${i+1}" ${canMix?'':'disabled'}>${[...new Set([...(canMix?Object.keys(catalog):[]),g.name])].map(k=>option(k,k||'Choose shirt',g.name===k)).join('')}</select>
   <select aria-label="Color ${i+1}" ${canMix?'':'disabled'}>${[...new Set([g.color,'Black','White','Navy','Gray','Red','Blue','Green','Maroon','Pink','Beige','Brown','Orange','Purple','Yellow','Gold','Teal','Silver','Lime'])].map(k=>option(k,k||'—',g.color===k)).join('')}</select>
   <b id=q${i}></b><span id=c${i}></span><label class=price><input aria-label="Selling price ${i+1}" type=number min=.01 step=.01 placeholder="₱" value="${esc(g.sell)}"></label>
   <button class=del aria-label="Remove garment ${i+1}" ${groups.length===1?'disabled':''}>×</button></div>
   <details ${g.open??(i===0)?'open':''}><summary>${canMix?'Sizes':'Details'} <span id=s${i}></span></summary>
   ${canMix?'<div class=sz>'+keys.map((k,j)=>'<label>'+esc(k)+'<input type=number min=0 max=100000 step=1 value="'+g.sizes[j]+'"></label>').join('')+'</div>':'<p>'+esc(field('Sizes'))+'</p>'}</details>
   <div class=sub id=b${i}></div>
   <details ${!g.cost?'open':''}><summary>Adjust unit cost</summary><label>Internal cost per piece ₱<input class=override type=number min=0 step=.01 value="${esc(g.cost)}"></label></details></div>`).join('');
   root.querySelectorAll('.fit').forEach((el,i)=>{
    const g=groups[i],[name,color]=el.querySelectorAll('select'),override=el.querySelector('.override');
    name.onchange=()=>{g.name=name.value;g.cost=catalog[g.name]?price(catalog[g.name]):'';override.value=g.cost;scopes();change(true)};
    color.onchange=()=>{g.color=color.value;scopes();change(true)};
    override.oninput=()=>{g.cost=override.value;change()};
    el.querySelector('.price input').oninput=e=>{g.sell=e.target.value;change()};
    el.querySelector('details').ontoggle=e=>g.open=e.target.open;
    el.querySelectorAll('.sz input').forEach((input,j)=>input.oninput=()=>{g.sizes[j]=Number(input.value);change(true)});
    el.querySelector('.del').onclick=()=>{
     if(prints.some(p=>p.target===i))return status('Reassign the print for this garment before removing it.',true);
     groups.splice(i,1);
     prints.forEach(p=>{if(p.target>i)p.target--;if(groups.length===1)p.target=-1});
     render();change(true);
    };
   });
   }
   $('prints').innerHTML=prints.map((p,i)=>`<div class=print>
    <div><button class=marker aria-label="View placement ${i+1}">${i+1}</button><b>${esc(designs[i].area)}</b><p>${esc(designs[i].service)}</p></div>
    ${serviceOnly?'<span>'+qty+' pcs</span>':'<label>Apply to<select id=scope'+i+'></select></label>'}<label>Cost / pc ₱<input id=dtf${i} type=number min=0 step=.01 placeholder="₱" value="${esc(p.cost)}"></label>
    <div style="text-align:right"><small id=count${i}></small><h3 id=ink${i}></h3></div>
    <label style="grid-column:1/-1"><input type=checkbox ${p.checked?'checked':''}> Verify ${esc(p.label)}</label></div>`).join('');
   scopes();
   root.querySelectorAll('.print').forEach((el,i)=>{
    const p=prints[i],check=el.querySelector('[type=checkbox]');
    el.querySelector('button').onclick=()=>selectDesign(i);
    check.onchange=()=>{p.checked=check.checked;change()};
    if(!serviceOnly)$('scope'+i).onchange=e=>{p.target=+e.target.value;check.checked=p.checked=false;change()};
    $('dtf'+i).oninput=e=>{p.cost=e.target.value;change()};
   });
   calc();
  }
  if($('confirmBlank'))$('confirmBlank').onchange=()=>change();
  if(canMix)$('add').onclick=()=>{
   groups.push({name:'',color:field('Color')||'Black',sizes:keys.map(()=>0),cost:'',sell:'',open:true});
   render();change(true);$('rows').lastElementChild.querySelector('select').focus();
  };
  chargesUI(root,extras,change,esc);
  const stock=monitor($('stock'),adapter.stock);
  if(standalone){
   $('placementPanel').remove();$('methodPanel').hidden=true;
   $('rows').closest('article').querySelector('h2').textContent=services;
   root.querySelector('.left .tags').textContent=field('Item')+' · '+qty+' design(s)';
   root.querySelector('.left em').textContent=qty+' design(s)';
  }
  function status(msg,error=false){$('status').classList.toggle('error',error);$('status').textContent=msg}
  function calc(){
   const q=quoteLines(groups,keys,prints,setup);
   stock(serviceOnly?null:groups.map(g=>({name:g.name,color:g.color,sizes:Object.fromEntries(keys.map((k,i)=>[k,g.sizes[i]]))})));
   const diff=keys.map((k,i)=>{const d=groups.reduce((a,g)=>a+g.sizes[i],0)-original[i];return d?k+' '+(d>0?'+':'')+d:''}).filter(Boolean);
   const simple=groups.length===1&&!diff.length&&groups[0].name===baseName&&groups[0].color===field('Color')&&!isMixed(item.quoteBreakdown);
   if(simple)q.breakdown=q.lines.map((l,i)=>(i===0?billLabel:labels[i])+' | '+l.qty+(i===labels.length-1?' service':' pcs')+' | PHP '+price(l.sell)+' | PHP '+price(l.sell*l.qty)).join('\n');
   applyExtras(q,extras,standalone,cents);
   const dp=depositCents(q.total/100),gp=q.total-q.cost;
   $('match').className=diff.length?'warn':'';
   $('match').textContent=diff.length?'Changed · '+diff.join(', '):standalone?qty+' design(s)':'✓ All '+qty+' pcs allocated';
   $('amend').hidden=!diff.length;
   $('blanks').textContent=standalone?'':serviceOnly?'Customer-supplied': 'Garment cost  '+fmt(groups.reduce((a,g)=>a+count(g)*cents(g.cost),0));
   $('items').innerHTML=groups.map((g,i)=>{
    const n=count(g),unit=cents(g.cost)+prints.reduce((a,p)=>a+(p.target===-1||p.target===i?cents(p.cost):0),0);
    const sell=cents(g.sell);
    if(!serviceOnly){$('q'+i).textContent=n;$('s'+i).textContent='· '+n+' pcs';$('c'+i).textContent=fmt(cents(g.cost)).replace(/\.00$/,'');}
    $('b'+i).innerHTML='<span>Cost / '+(standalone?'design':'pc')+' <b>'+fmt(unit)+'</b></span><span>Margin <b>'+(sell&&Number.isFinite(unit)?((sell-unit)*100/sell).toFixed(2)+'%':'—')+'</b></span><b>'+fmt(n*sell)+'</b>';
    return line((displayName(g)||'Select garment')+' × '+n,fmt(n*sell));
   }).join('')+extras.map(x=>line(extraName(x),fmt(cents(x.sell)))).join('');
   prints.forEach((p,i)=>{const r=q.lines[groups.length+i];$('count'+i).textContent=r.qty+' pcs';$('ink'+i).textContent=fmt(r.cost*r.qty)});
   const valid=Number.isSafeInteger(q.total)&&q.total>0&&Number.isSafeInteger(q.cost);
   $('total').textContent=fmt(q.total);$('pcs').textContent=q.pcs+(standalone?' design(s)':' pcs');$('sticky').textContent=q.pcs+(standalone?' design(s) · ':' pcs · ')+fmt(q.total);
   $('payments').innerHTML=line('70% deposit',fmt(dp))+line(field('Fulfillment')==='Pickup'?'Pickup balance':'Release balance',fmt(q.total-dp));
   $('internal').innerHTML=line('Production cost',fmt(q.cost))+line('Gross profit',fmt(gp))+'<div class=line><span>Gross margin</span><em class="'+(gp<0?'warn':'')+'">'+(valid?(gp*100/q.total).toFixed(2)+'%':'—')+'</em></div>';
   let error='';
   if(extras.some(x=>!isExtra(extraName(x))||!Number.isSafeInteger(cents(x.cost))||!Number.isSafeInteger(cents(x.sell))))error='Complete each charge description, cost and fee. Enter 0 for waived amounts.';
   else if(new Set(extras.map(x=>extraName(x).toLowerCase())).size!==extras.length)error='Combine duplicate charges or use a distinct description.';
   else if(previousBlank&&!$('confirmBlank').checked)error='Review the previous garment cost.';
   else if(groups.some(g=>!g.name||!count(g)||g.sizes.some(n=>!Number.isInteger(n)||n<0))||q.pcs>100000)error='Choose a garment and enter whole quantities for each fit.';
   else if(!simple&&groups.some(g=>!Object.hasOwn(catalog,g.name)||!g.color.trim()||/[|·\r\n]/.test(g.color)))error='Select a catalog shirt and color for each fit.';
   else if(diff.length&&!$('ack').checked)error='Check the revised quantities under Garments & pricing.';
   else if(!valid||groups.some(g=>!cents(g.sell)))error=standalone?'Enter cost and price per design.':serviceOnly?'Enter a service price and each placement cost.':'Enter garment cost, selling price and each placement cost.';
   else if(q.breakdown.length>5000||q.lines.length>32||(!simple&&q.lines.some(l=>l.label.length>120||/[|\r\n]/.test(l.label))))error='Shorten the garment or size list before saving.';
   for(const id of ['save','pdf','approve'])$(id).disabled=busy||!!error;
   status(error||(gp<0?'Selling below cost. ':'')+(dirty?'Unsaved changes':item.quoteBreakdown?'Shared draft loaded':'No changes sent to customer.'),!!error||gp<0);
   return error?null:q;
  }
  function customer(q){
   const dp=depositCents(q.total/100);
   return {serviceOnly,standalone,id:item.id,customer:item.customer,company:field('Company'),method:field('Fulfillment')||'Fulfillment',date:item.dueDate||field('Deadline'),qty:q.pcs,
    items:groups.map((g,i)=>({name:(groups.length>1?'Fit '+(i+1)+' · ':'')+displayName(g),detail:standalone?field('Item'):[serviceOnly?'Customer-supplied '+labels[0]:'',g.color,canMix?detail(g):field('Sizes')].filter(Boolean).join(' · '),quantity:count(g),unit:money(cents(g.sell)),amount:money(count(g)*cents(g.sell))})),
    sizes:[],placements:[...groups.map(()=>''),...prints.map((p,i)=>{
     const d=designs[i];
     return [p.label,d.get('Embroidery'),d.get('Size'),d.get('Colors'),d.get('Personalized')==='Yes'?'Personalized':'',p.target===-1?'All garments':'Fit '+(p.target+1)+' · '+groups[p.target].name,q.lines[groups.length+i].qty+' pcs','Included'].filter(Boolean).join(' · ');
    })],extras:extras.map(x=>({label:extraName(x),amount:money(cents(x.sell))})),pending:standalone?field('Design')==='Send later':designs.some(d=>/send later|pending/i.test(d.get('Artwork'))),total:money(q.total),deposit:money(dp),balance:money(q.total-dp)};
  }
  function lock(v){
   busy=v;root.querySelector('main').inert=v;
   root.querySelectorAll('header button').forEach(el=>el.disabled=v||el.id==='prev'&&!pos||el.id==='next'&&pos===records.length-1);
  }
  async function save(q){
   if(!current()||busy||!q)return false;
   lock(true);status('Saving shared draft…');
   try{
    const costsCents=q.lines.map(l=>l.cost),checks=[...groups.slice(1).map(()=>true),...prints.map(p=>p.checked)];
    const {inquiry,costing}=await adapter.save(item,{action:'save_placement_costing',quotedAmount:price(q.total),amountDue:price(q.total),quoteBreakdown:q.breakdown,quoteNotes:item.quoteNotes||'',quoteValidUntil:item.quoteValidUntil||'',expectedRevision:revision,shirt:null,costsCents,checks});
    if(!current())return false;
    if(!inquiry?.updatedAt||inquiry.quoteBreakdown!==q.breakdown||Math.round(Number(inquiry.quotedAmount)*100)!==q.total||
      JSON.stringify(costing?.costsCents)!==JSON.stringify(costsCents)||JSON.stringify(costing?.checks)!==JSON.stringify(checks))throw Error('Could not verify saved draft. Reload to check.');
    if(previousBlank){previousBlank=0;$('legacy').remove()}
    Object.assign(item,inquiry);revision=item.updatedAt;dirty=false;status('Draft saved · Shared across Admin');return true;
   }catch(e){status(e.message||'Unable to save. Reload shared draft.',true);return false}
   finally{if(current())lock(false)}
  }
  $('save').onclick=()=>save(calc());
  $('pdf').onclick=()=>{const q=calc();if(q&&current())try{downloadQuotation(customer(q))}catch{status('Download failed. Check browser permissions.',true)}};
  $('approve').onclick=async()=>{
   if(!current()||busy)return;
   const q=calc();if(!q)return;
   if(prints.some(p=>!p.checked)){status('Verify each print placement first.',true);$('prints').scrollIntoView({block:'center'});return}
   if((dirty||!item.quoteBreakdown||item.quoteBreakdown!==q.breakdown)&&!await save(q))return;
   const review=$('review'),data=customer(q),approved=item.artworkStatus==='approved';
   review.innerHTML=`<h2>Customer approval</h2><p>${esc(item.customer)} · ${esc(item.id)}</p>
    ${data.items.map(r=>line(r.name+' × '+r.quantity,r.amount)+'<small>'+esc(r.detail)+'</small>').join('')}
    ${data.placements.filter(Boolean).map(v=>'<p>'+esc(v)+'</p>').join('')}
    ${data.extras.map(x=>line(x.label,x.amount)).join('')}
    ${line('Total quotation',data.total)}${line('70% deposit',data.deposit)}
    <p style="white-space:pre-wrap">${esc(item.quoteNotes)}</p>
    <hr><p>Record only after the customer agrees. No message or payment will be sent.</p>
    <form novalidate><div class=change>
    <label>Approval channel<select name=channel required><option value="">Choose channel</option><option>Walk-in</option><option>Messenger</option><option>Phone</option></select></label>
    <label>Evidence<select name=evidence required><option value="">Choose method</option><option>Verbal</option><option>Message</option><option>Signed</option></select></label></div>
    <label>Agreed due date<input name=due type=date required value="${esc(item.dueDate||field('Deadline'))}"></label>
    <label>Confirmation notes<textarea name=note required minlength=3 maxlength=500 placeholder="Who confirmed, when, and what was agreed?"></textarea></label>
    <label><input type=checkbox name=consent required> Customer confirmed the price, specifications and date.</label>
    ${approved?'<p>Artwork already approved.</p>':'<label><input type=checkbox name=artwork> I verified separate customer approval of the final artwork.</label>'}
    <p id=hint></p><p id=issue role=alert style="color:#9b3000"></p>
    <button class=primary type=submit></button><button type=button id=cancel>Back to editing</button></form>`;
   const form=review.querySelector('form'),submit=form.querySelector('[type=submit]');
   form.onchange=()=>{
    const ready=approved||form.elements.artwork?.checked;
    submit.textContent=ready?'Confirm & create order':'Record quote approval';
    $('hint').textContent=ready?'Creates an order awaiting payment.':'Artwork approval is required before order creation.';
   };
   form.onchange();
   $('cancel').onclick=()=>{review.hidden=true;$('approve').focus()};
   form.onsubmit=async e=>{
    e.preventDefault();
    if(!current()||busy||dirty||review.hidden)return;
    const values=new FormData(form);
    if(!form.checkValidity()||values.get('note').trim().length<3){
     $('issue').textContent='Complete the channel, evidence, date, notes and customer confirmation.';return;
    }
    lock(true);$('issue').textContent='Recording approval…';
    try{
     const result=await adapter.consent(item.id,{action:'record_consent',amount:q.total/100,revision,channel:values.get('channel'),evidence:values.get('evidence'),note:values.get('note').trim(),due:values.get('due'),consent:values.has('consent'),artwork:values.has('artwork')});
     if(!result?.approved)throw Error('Refresh Inquiries to verify approval.');
     destroy();done();adapter.refreshApproval(result);
    }catch(err){if(current()){lock(false);$('issue').textContent=err.message||'Check the approval status before retrying.'}}
   };
   review.hidden=false;review.scrollIntoView({block:'start'});
  };
  if(!standalone)selectDesign(0);render();
 }
 show(start);
}
