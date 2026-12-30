import {shirts} from './shared/plainShirt.js';
import {depositCents} from './shared/nativeOrderStatus.js';
import {downloadQuotation} from './quotationPdf.js';

const count=g=>g.sizes.reduce((a,b)=>a+b,0);
const number=s=>/^\d+(?:\.\d{1,2})?$/.test(s)&&Number(s)<=99999.99?Math.round(Number(s)*100):NaN;
const price=c=>(c/100).toFixed(2);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const safe=s=>s&&s.length<=32&&!/[|·\r\n]/.test(s);
export const isMixed=value=>/^Fit 1 · /.test(value||'');

// Keep customer lines in the ordinary itemized quote. Unit costs remain private.
export function quoteLines(groups,keys,prints,setup){
 const lines=groups.map((g,i)=>{
   const detail=keys.map((k,j)=>g.sizes[j]?k+'×'+g.sizes[j]:'').filter(Boolean).join(', ');
   return {label:'Fit '+(i+1)+' · '+g.name+' · '+g.color.trim()+' · '+detail,qty:count(g),cost:number(g.cost),sell:number(g.sell)};
 });
 const pcs=lines.reduce((n,l)=>n+l.qty,0);
 for(const p of prints){
   const scope=p.target===-1?'All fits':'Fit '+(p.target+1);
   lines.push({label:p.label+' · '+scope,qty:p.target===-1?pcs:count(groups[p.target]),cost:number(p.cost),sell:number(p.sell)});
 }
 lines.push({label:'Setup fee',qty:1,cost:number(setup.cost),sell:number(setup.sell)});
 const cost=lines.reduce((n,l)=>n+l.qty*l.cost,0);
 const total=lines.reduce((n,l)=>n+l.qty*l.sell,0);
 const breakdown=lines.map((l,i)=>l.label+' | '+l.qty+(i===lines.length-1?' service':' pcs')+' | PHP '+price(l.sell)+' | PHP '+price(l.qty*l.sell)).join('\n');
 return {lines,pcs,cost,total,breakdown};
}

export function restoreMixed(item,costing,keys,labels){
 const raw=item.quoteBreakdown.split('\n').map(s=>s.split(' | '));
 const n=raw.length-labels.length-1;
 if(n<1||costing?.costsCents?.length!==raw.length||costing?.checks?.length!==raw.length-2)throw Error('Missing private costs. Reload Inquiries.');
 const rate=i=>({cost:price(costing.costsCents[i]),sell:raw[i][2].slice(4)});
 const groups=raw.slice(0,n).map((r,i)=>{
   const [,name,color,spec]=r[0].split(' · ');
   if(!Object.hasOwn(shirts,name)||!safe(color))throw Error('Review saved garment details.');
   const sizes=keys.map(()=>0);
   for(const pair of spec.split(', ')){
     const [k,v]=pair.split('×');
     if(!keys.includes(k))throw Error('Sizes changed. Refresh Inquiries.');
     sizes[keys.indexOf(k)]=Number(v);
   }
   return {name,color,sizes,...rate(i)};
 });
 const prints=labels.map((label,i)=>{
   const scope=raw[n+i][0].split(' · ').pop();
   const target=scope==='All fits'?-1:Number(scope.slice(4))-1;
   return {label,target,checked:costing.checks[n-1+i],...rate(n+i)};
 });
 const setup=rate(raw.length-1);
 const q=quoteLines(groups,keys,prints,setup);
 if(q.breakdown!==item.quoteBreakdown||q.total!==Math.round(Number(item.quotedAmount)*100))throw Error('Mixed lines changed. Review the shared draft.');
 return {groups,prints,setup};
}

export function openMixed({dialog,item,adapter,sizes,designs,state,field,money,exit,active,saved}){
 const $=id=>dialog.querySelector('#'+id);
 const keys=[...new Set([...sizes.map(s=>s.size),'S','M','L','XL','2XL','3XL','4XL'])];
 const original=keys.map(k=>sizes.find(s=>s.size===k)?.qty||0);
 const labels=designs.map(d=>d.area+' · '+d.service);
 const from=i=>({cost:state.values[i][0],sell:state.values[i][1]||'0'});
 const name=state.shirt?.name||[field('Garment'),field('Fabric')].find(v=>Object.hasOwn(shirts,v))||'';
 const base={name,color:field('Color'),sizes:original.slice(),...from(0)};
 if(!base.cost&&name)base.cost=price(shirts[name]);
 const initial=[base];
 if(state.shirt){
   initial.length=0;
   state.shirt.rows.forEach((r,i)=>{
     const cost=price(r.cents);
     let g=initial.find(x=>x.cost===cost);
     if(!g){g={...base,cost,sizes:keys.map(()=>0)};initial.push(g)}
     g.sizes[i]=r.qty;
   });
 }
 const blank=()=>({name:'',color:field('Color'),sell:'',cost:'',sizes:keys.map(()=>0)});
 const {groups,prints,setup}=saved?restoreMixed(item,saved,keys,labels):{
   groups:[...initial,blank()],prints:labels.map((label,i)=>({label,target:-1,checked:state.checks[i],...from(i+1)})),setup:from(labels.length+1)
 };
 let busy=false,dirty=!saved,locked=!!saved;
 dialog.innerHTML=`<style>
 #mixed{width:min(1170px,97%);max-width:none;max-height:96dvh;background:#f4f5f7;padding:18px}
 #mixed .mx{display:grid;grid-template-columns:minmax(0,1fr) 315px;gap:16px;align-items:start;margin-top:15px}
 #mixed .bar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}
 #mixed fieldset{padding:0;border:0;margin:0;min-width:0}
 #mixed .fit,#mixed .ink{background:#f6f7f9;border-radius:10px;padding:12px;margin:10px 0}
 #mixed .ink{background:#f4fcdf;border:1px solid #bbd978}
 #mixed .cells{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:8px;margin-top:7px}
 #mixed .sizeRow{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
 #mixed .sizeRow label{flex:1;min-width:54px}
 #mixed label{display:block;color:#555f69;font-size:12px}
 #mixed select,#mixed input:not([type=checkbox]){width:100%;min-width:0;padding:8px 5px;background:white;border:1px solid #ced4dc;border-radius:7px;color:#15171a;font-size:14px}
 #mixed input[type=checkbox]{width:auto;appearance:auto}
 #mixed .line{margin:8px 0;overflow-wrap:anywhere}
 #mixed button{justify-content:center}
 #mixed .darkbox{background:#15181a;color:white;padding:15px;border-radius:10px;margin:12px 0}
 #mixed .darkbox strong{color:#bdff43;letter-spacing:0}
 #mixed .mxAside{position:sticky;top:0}
 #mixed .mxAside button{width:100%;margin-top:8px}
 #mixed #warning{color:#993d0c}
 #mixed #customerView{max-height:87dvh;overflow:auto}
 @media(max-width:950px){#mixed .mx{grid-template-columns:1fr}#mixed .mxAside{position:static}}
 @media(max-width:620px){#mixed{padding:9px}#mixed .cells{grid-template-columns:1fr 1fr}#mixed article{padding:10px}}
 </style>
 <div class=bar><div><h2>${esc(item.customer)} · Mixed garments</h2><small>${esc(item.id)} · Original request: ${esc(field('Quantity'))} · ${esc(field('Sizes'))}</small></div><button id=mxClose></button></div>
 <fieldset id=mxBody><div class=mx><article>
 <div class=bar><h2>Garments &amp; pricing</h2><button id=addFit>＋ Add garment</button></div>
 <p>Split the original quantities across fits. Enter each selling price including print, or add print charges below.</p>
 <div id=fits></div><div id=allocation></div><label id=amend><input type=checkbox id=ack> Use revised quantities for this quote only. The original inquiry will not change.</label><hr><h2>Print placement</h2>
 <div id=inks></div><div id=oneTime></div></article>
 <article class=mxAside><div class=bar><h2>Quotation</h2><span class="pill green" id=pcs></span></div>
 <div id=summary></div><div class=darkbox>Total quotation<br><strong id=amount></strong><div id=split></div></div>
 <h3>Estimated profit · Admin only</h3><div id=profitView></div>
 <p id=warning role=alert></p><small id=mxStatus role=status></small>
 <button id=mxSave class=primary>Save draft</button><button id=mxPreview>Preview quotation</button><button id=mxPdf>Download PDF</button>
 <button id=mxReload>Reload shared draft</button></article></div></fieldset>
 <dialog id=customerView><div id=clientView></div><button id=closeView>Back</button> <button class=primary id=getPdf>Download PDF</button></dialog>`;
 const line=(k,v)=>'<div class=line><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>';
 const input=(k,label,v,type='number')=>`<label>${esc(label)}<input data-key="${k}" type="${type}" value="${esc(v)}" ${type==='number'?'min=0 max=99999.99 step=0.01':'maxlength=32'}></label>`;
 const rates=(g,extra=false)=>input('cost','Cost ₱',g.cost)+input('sell',extra?'Extra ₱ / pc':'Price ₱',g.sell);
 const bind=(node,g)=>node.querySelectorAll('[data-key]').forEach(el=>el.oninput=()=>{
   const k=el.dataset.key;
   if(k.startsWith('size'))g.sizes[+k.slice(4)]=el.value===''?0:Number(el.value);
   else g[k]=el.value;
   change();
 });
 function change(){$('ack').checked=false;dirty=true;$('mxStatus').textContent='Unsaved changes';calc()}
 function render(){
   $('mxClose').textContent=locked?'← Inquiries':'Back to single garment';
   $('fits').innerHTML=groups.map((g,i)=>`<div class=fit>
   <div class=bar><b>Fit ${i+1}</b><b id="fit${i}"></b><button class=remove ${groups.length===1?'disabled':''}>Remove</button></div>
   <div class=cells><label>Plain shirt<select><option value="">Select a shirt</option>${Object.keys(shirts).map(k=>`<option ${k===g.name?'selected':''}>${k}</option>`).join('')}</select></label>
   ${input('color','Color',g.color,'text')}${rates(g)}</div>
   <div class=sizeRow>${keys.map((k,j)=>input('size'+j,k,g.sizes[j])).join('')}</div></div>`).join('');
   $('fits').querySelectorAll('.fit').forEach((node,i)=>{
     const g=groups[i];bind(node,g);
     node.querySelectorAll('.sizeRow input').forEach(el=>{el.step='1';el.max='100000'});
     node.querySelector('select').onchange=e=>{
       g.name=e.target.value;g.cost=g.name?price(shirts[g.name]):'';
       node.querySelector('[data-key=cost]').value=g.cost;change();
     };
     node.querySelector('.remove').onclick=()=>{
       if(prints.some(p=>p.target===i)){alert('Reassign prints for this fit before removing it.');return}
       groups.splice(i,1);prints.forEach(p=>{if(p.target>i)p.target--});render();change();
     };
   });
   $('inks').innerHTML=prints.map((p,i)=>`<div class=ink><div class=bar><b>${esc(p.label)}</b><b id="print${i}"></b></div>
   <small>${esc([designs[i].get('Size'),designs[i].get('Colors')].filter(Boolean).join(' · '))} · Enter 0 extra if included.</small>
   <div class=cells><label>Apply print to<select><option value="-1">All garments</option>${groups.map((g,j)=>`<option value="${j}" ${p.target===j?'selected':''}>Fit ${j+1}</option>`).join('')}</select></label>
   ${rates(p,true)}<label><input type=checkbox ${p.checked?'checked':''}> Verified</label></div></div>`).join('');
   $('inks').querySelectorAll('.ink').forEach((node,i)=>{
     bind(node,prints[i]);
     node.querySelector('select').onchange=e=>{prints[i].target=+e.target.value;prints[i].checked=false;node.querySelector('[type=checkbox]').checked=false;change()};
     node.querySelector('[type=checkbox]').onchange=e=>{prints[i].checked=e.target.checked;change()};
   });
   $('oneTime').innerHTML='<div class=cells><b>Setup fee · once</b>'+rates(setup)+'</div>';
   bind($('oneTime'),setup);
   $('addFit').disabled=groups.length+prints.length+1>=32;
   $('mxReload').hidden=!locked;
   calc();
 }
 function calc(){
   const q=quoteLines(groups,keys,prints,setup),n=groups.length;
   const fmt=v=>Number.isSafeInteger(v)?money(v):'—';
   const diff=keys.map((k,j)=>{const d=groups.reduce((a,g)=>a+g.sizes[j],0)-original[j];return d?k+' '+(d>0?'+':'')+d:''}).filter(Boolean);
   $('allocation').textContent=diff.length?'Difference from inquiry: '+diff.join(' · '):'✓ All sizes match the inquiry';
   $('amend').style.display=diff.length?'block':'none';
   $('allocation').style.color=diff.length?'#993d0c':'#365204';
   groups.forEach((g,i)=>$('fit'+i).textContent=count(g)+' pcs · '+fmt(count(g)*number(g.sell)));
   prints.forEach((p,i)=>$('print'+i).textContent=q.lines[n+i].qty+' pcs · '+fmt(q.lines[n+i].qty*number(p.cost))+' cost');
   $('pcs').textContent=q.pcs+' pcs';
   $('summary').innerHTML=q.lines.map((l,i)=>i>=n&&!l.sell?'':line((i<n?'Fit '+(i+1)+' · '+groups[i].name:l.label)+' × '+l.qty,fmt(l.qty*l.sell))).join('');
   const dp=depositCents(q.total/100);
   $('amount').textContent=fmt(q.total);
   $('split').innerHTML=line('70% deposit',fmt(dp))+line('Pickup / release balance',fmt(q.total-dp));
   $('profitView').innerHTML=line('Production cost',fmt(q.cost))+line('Gross profit',fmt(q.total-q.cost))+line('Gross margin',q.total>0&&Number.isFinite(q.cost)?((q.total-q.cost)*100/q.total).toFixed(2)+'%':'—');
   let error='';
   if(groups.some(g=>!g.name||!safe(g.color.trim())||!count(g)||g.sizes.some(v=>!Number.isInteger(v)||v<0)))error='Select a shirt, enter a color and allocate whole pieces to every fit.';
   else if(q.pcs>100000)error='Review the quantity. The limit is 100,000 pieces.';
   else if(diff.length&&!$('ack').checked)error='Match the original sizes or confirm the revised allocation above.';
   else if(!Number.isSafeInteger(q.cost)||!Number.isSafeInteger(q.total)||q.total<=0||groups.some(g=>!number(g.cost)||!number(g.sell)))error='Enter garment costs and prices. Use 0 for included print charges.';
   else if(q.lines.length>32||q.breakdown.length>5000||q.lines.some(l=>l.label.length>120||/[|\r\n]/.test(l.label)))error='Shorten colors or split long size lists into separate fits.';
   $('warning').textContent=error||(q.cost>q.total?'Selling price is below cost.':'');
   for(const id of ['mxSave','mxPdf','mxPreview'])$(id).disabled=!!error||busy;
   return error?null:q;
 }
 $('ack').checked=locked;
 $('ack').onchange=calc;
 $('addFit').onclick=()=>{groups.push(blank());render();change();$('fits').lastElementChild.querySelector('select').focus()};
 function close(){
   if(busy||dirty&&!confirm('Discard unsaved mixed garment changes?'))return;
   dialog.close();
   if(locked)exit();
 }
 dialog.oncancel=e=>{e.preventDefault();close()};
 $('mxClose').onclick=close;
 $('mxReload').onclick=()=>{if(!busy&&(!dirty||confirm('Reload saved costs and discard unsaved changes?'))){dialog.close();active.reload()}};
 $('mxSave').onclick=async()=>{
   if(busy||!active.ok())return;
   const q=calc();if(!q)return;
   const amount=price(q.total),costsCents=q.lines.map(l=>l.cost);
   // V2 stores one flag per intermediate line. Extra fits are validated above.
   const checks=[...groups.slice(1).map(()=>true),...prints.map(p=>p.checked)];
   busy=true;$('mxBody').disabled=true;$('mxClose').disabled=true;$('mxStatus').textContent='Saving…';
   try{
     const {inquiry,costing}=await adapter.save(item,{action:'save_placement_costing',quotedAmount:amount,amountDue:amount,quoteBreakdown:q.breakdown,quoteNotes:item.quoteNotes||'',quoteValidUntil:item.quoteValidUntil||'',expectedRevision:state.revision,shirt:null,costsCents,checks});
     if(!active.ok())return;
     if(!inquiry?.updatedAt||inquiry.quoteBreakdown!==q.breakdown||JSON.stringify(costing?.costsCents)!==JSON.stringify(costsCents)||JSON.stringify(costing?.checks)!==JSON.stringify(checks))throw Error('Could not verify draft. Reload before saving again.');
     restoreMixed(inquiry,costing,keys,labels);
     Object.assign(item,inquiry);state.revision=inquiry.updatedAt;state.dirty=false;
     dirty=false;locked=true;$('mxClose').textContent='← Inquiries';$('mxReload').hidden=false;
     $('mxStatus').textContent='Mixed draft saved · Original inquiry unchanged';
   }catch(e){$('mxStatus').textContent=e.message||'Unable to save draft.'}
   finally{busy=false;$('mxBody').disabled=false;$('mxClose').disabled=false}
 };
 function customer(){
   const q=calc();if(!q||!active.ok())return;
   const deposit=depositCents(q.total/100);
   return {id:item.id,customer:item.customer,company:field('Company'),method:field('Fulfillment')||'Fulfillment',date:item.dueDate||field('Deadline'),
     items:groups.map((g,i)=>({name:'Fit '+(i+1)+' · '+g.name,detail:q.lines[i].label.split(' · ').slice(2).join(' · '),quantity:q.lines[i].qty,unit:money(q.lines[i].sell),amount:money(q.lines[i].qty*q.lines[i].sell)})),
     product:'Mixed garments',qty:q.pcs,unit:'Varies',subtotal:money(q.total),sizes:[],fabric:'',
     placements:q.lines.slice(0,-1).map((l,i)=>{
       const design=designs[i-groups.length];
       const spec=design?[design.get('Embroidery'),design.get('Size'),design.get('Colors'),design.get('Personalized')==='Yes'?'Personalized':''].filter(Boolean).join(' · '):'';
       return [l.label,spec,l.qty+' pcs'+(l.sell?' × '+money(l.sell)+' = '+money(l.qty*l.sell):' · Included')].filter(Boolean).join(' · ');
     }),setup:number(setup.sell)?money(number(setup.sell)):'',pending:designs.some(d=>/send later|pending/i.test(d.get('Artwork'))),
     total:money(q.total),deposit:money(deposit),balance:money(q.total-deposit)};
 }
 $('mxPreview').onclick=()=>{
   const q=customer();if(!q)return;
   $('clientView').innerHTML='<h2>'+esc(item.customer)+'</h2><small>Customer preview · '+q.qty+' pcs</small>'+q.placements.map(v=>'<p>'+esc(v)+'</p>').join('')+(q.setup?line('Setup fee',q.setup):'')+'<hr>'+line('Total',q.total)+line('70% deposit',q.deposit)+line('Balance',q.balance)+(q.method==='Delivery'?'<p>Delivery fee excluded.</p>':'');
   $('customerView').showModal();
 };
 $('closeView').onclick=()=>$('customerView').close();
 $('mxPdf').onclick=$('getPdf').onclick=()=>{
   const q=customer();if(!q)return;
   try{downloadQuotation(q)}catch{alert('PDF export failed. Check download permissions and retry.')}
 };
 render();dialog.showModal();dialog.scrollTop=0;
}
