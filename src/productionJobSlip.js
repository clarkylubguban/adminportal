import {feeRows} from './quoteExtras.js';
import "./thermal-slip.js";
import { placementRecord } from "./placementCosting.js";
// Existing production release is the operational authority. Never promote an inquiry here.
export function buildProductionSlip(item,{released,gateClear,ref,inquiryRef,assigned}={}){
 if(!released||!gateClear||!ref||!/^TRY-POS-/.test(inquiryRef||'')||!assigned||!item.dueDate)return null;
 const rec=placementRecord({...item,id:inquiryRef,quoteStatus:'draft',quoteBreakdown:'',qty:String(item.qty||'').trim()},[]);
 if(!rec||rec.standalone)return null;
 const head=rec.msg.split(/\n(?=\d+\. )/)[0],read=k=>head.split('\n').find(l=>l.startsWith(k+' — '))?.slice(k.length+3).trim()||'';
 const itemName=read('Garment'),sizeText=read('Sizes');
 if(!itemName||!sizeText||!read('Color')||!read('Fabric')||!read('Supplied by'))return null;
 if(item.productDesc&&String(item.productDesc).trim().toLowerCase()!==itemName.toLowerCase())return null;
 const norm=v=>String(v||'').replace(/\s+/g,'').toLowerCase();
 if(item.sizeBreakdown&&norm(item.sizeBreakdown)!==norm(sizeText))return null;
 const sizes={}; for(const v of sizeText.split(',')){const m=v.trim().match(/^(.+?)\s*[×x]\s*(\d+)$/);if(!m)return null;sizes[m[1]]=+m[2];}
 if(Object.values(sizes).reduce((a,b)=>a+b,0)!==rec.qty)return null;
 const placements=rec.designs.map(d=>({area:d.area,service:d.service,style:d.get('Embroidery'),dimensions:d.get('Size'),colorText:d.get('Colors'),personalized:d.get('Personalized')}));
 if(placements.some(d=>!d.dimensions||!d.colorText||!d.personalized||/recommend|verify/i.test(d.dimensions+' '+d.colorText)))return null;
 // For revised fit allocations, print only the fit specs from the approved order.
 // Never pass the commercial columns or private costs to the production renderer.
 if(/^Fit 1 · /.test(item.quoteBreakdown||'')){
   const lines=item.quoteBreakdown.split('\n').map(row=>row.split(' | '));
   const n=feeRows(lines.map(([item,s])=>({item,qty:s?.split(' ')[0],unit:s?.split(' ')[1]}))).length-placements.length-1;
   if(n<1||!lines[n+placements.length]||lines[n+placements.length][1]!=='1 service')return null;
   let total=0;
   const fits=[];
   for(let i=0;i<n;i++){
     const [label,name,color,detail,...rest]=lines[i][0].split(' · ');
     if(label!=='Fit '+(i+1)||!name||!color||!detail||rest.length)return null;
     const amounts=detail.split(', ').map(pair=>Number(pair.match(/^.+×([1-9]\d*)$/)?.[1]));
     const pcs=amounts.reduce((a,b)=>a+b,0);
     if(!Number.isSafeInteger(pcs)||lines[i][1]!==pcs+' pcs')return null;
     fits.push({pcs,text:label+' · '+name+' / '+color+' / '+pcs+' pcs — '+detail});
     total+=pcs;
   }
   for(const [i,p] of placements.entries()){
     const row=lines[n+i],prefix=p.area+' · '+p.service+' · ';
     if(!row[0].startsWith(prefix))return null;
     const scope=row[0].slice(prefix.length);
     const pcs=scope==='All fits'?total:fits[Number(scope.match(/^Fit (\d+)$/)?.[1])-1]?.pcs;
     if(!pcs||row[1]!==pcs+' pcs')return null;
     p.area+=' / '+scope+' / '+pcs+' pcs';
   }
   return {kind:'production',released:true,ref,inquiryRef,data:{name:item.customer,company:item.company,item:'Quoted garments',qty:total+' pcs',supply:read('Supplied by'),sizeText:fits.map(f=>f.text).join('\n'),deadline:item.dueDate,assigned,placements,notes:item.productionNote||''}};
 }
 return {kind:'production',released:true,ref,inquiryRef,data:{name:item.customer,company:item.company,item:itemName,qty:rec.qty+' pcs',color:read('Color'),fabric:read('Fabric'),supply:read('Supplied by'),sizes,deadline:item.dueDate,assigned,placements,notes:item.productionNote||''}};
}
export function openProductionSlip(snapshot){
 if(!snapshot||!snapshot.released)return;
 const api=globalThis.TRRYInquirySlip,pages=api.render(snapshot),dialog=document.createElement('dialog');
 dialog.style.cssText='width:min(520px,94vw);max-height:90dvh;overflow:auto;border:1px solid #ddd;border-radius:12px;padding:16px;background:white;color:#111';
 const title=document.createElement('h2');title.textContent='Production Job Slip · 100 x 150 mm';
 const controls=document.createElement('div');controls.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:12px 0';
 const error=document.createElement('p');error.setAttribute('role','alert');
 for(const [label,fn] of [['Print Job Slip',()=>api.print(pages)],['Download PDF',()=>api.download(pages,snapshot.ref,'Production')],['Close',()=>dialog.close()]]){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='padding:10px 12px;border:1px solid #aaa;border-radius:7px;background:white;color:#111;font-weight:600';b.onclick=async()=>{try{await fn()}catch{error.textContent='Unable to print or download. Try again.'}};controls.append(b);
 }
 const content=document.createElement('div');api.preview(pages,content);dialog.append(title,controls,error,content);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}

