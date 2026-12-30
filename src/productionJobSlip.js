import "./thermal-slip.js";
import { placementRecord } from "./placementCosting.js";
// Existing production release is the operational authority. Never promote an inquiry here.
export function buildProductionSlip(item,{released,gateClear,ref,inquiryRef,assigned}={}){
 if(!released||!gateClear||!ref||!/^TRY-POS-/.test(inquiryRef||'')||!assigned||!item.dueDate)return null;
 const rec=placementRecord({...item,id:inquiryRef,quoteStatus:'draft',quoteBreakdown:'',qty:String(item.qty||'').trim()},[]);
 if(!rec)return null;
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
