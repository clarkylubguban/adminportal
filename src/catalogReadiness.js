import { getCurrentAdminAuthSession, executeSupabaseRpcWithAuth } from './lib/supabaseClient.js';
const root = document.getElementById('root');
const routes=[['/inquiries','Inquiries'],['/online-orders','Online Orders'],['/production','Production Board'],['/my-tasks','My Tasks'],['/catalog/inventory','Inventory']];
const css=`
:host{display:block;min-width:0;font:14px/1.45 Inter,Arial,sans-serif;color:#171a1d}
*{box-sizing:border-box}button,a{font:inherit;font-size:13px;font-weight:600;color:inherit;border:1px solid #d5d9d6;background:white;border-radius:7px;padding:9px 12px;cursor:pointer;text-decoration:none}
button:hover,a:hover{background:#f5f6f1}button:disabled{background:#eeefeb;color:#646b65;cursor:not-allowed}
dialog{width:min(760px,95vw);padding:0;border:1px solid #ddd;border-radius:14px;color:inherit;max-height:90dvh;overflow:auto}
dialog::backdrop{background:#0f151c66}
header,section,footer{padding:18px 22px}header,footer,.title,nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between}
header{border-bottom:1px solid #ddd;position:sticky;top:0;background:white}
h2,h3,p{margin:0}h2{font-size:19px;letter-spacing:-.4px}h3{font-size:16px}small,p{font-size:12px;color:#616861}p{margin-top:5px}
article{border-bottom:1px solid #e7e9e6;padding:16px 0}
article:first-child{padding-top:0}article:last-child{padding-bottom:0;border:0}
.line{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:6px;align-items:center;padding:9px 0;border-bottom:1px solid #f0f1ee;font-size:13px}
.line:last-child{border:0}.line span:last-child{text-align:right}.tag{color:#765017;background:#faf1dd;padding:4px 8px;border-radius:6px;font-size:12px}
footer{background:#f8f9f6}nav{justify-content:flex-start;gap:6px}
@media(max-width:520px){section,header,footer{padding:14px}button,a{font-size:12px;padding:8px}.line{font-size:12px}}
`;
function make(tag,text,cls){
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=text;
 if(cls)el.className=cls;
 return el;
}
function renderProduct(item){
 const card=make('article'), title=make('div',undefined,'title'), label=make('div');
 label.append(make('h3',item.name),make('small',item.product_code+' · '+(item.ready?'Active':'Draft')));
 const stop=make('button','Produce');stop.type='button';stop.disabled=true;
 stop.title='Production requires a verified blank and an enabled production workflow.';
 title.append(label,stop);card.append(title);
 for(const row of item.variants){
  const line=make('div',undefined,'line');
  line.append(make('b',[row.color,row.size].filter(Boolean).join(' / ')),make('span',row.available==null?'Count pending':row.available+' free'),make('span',row.reason,'tag'));
  card.append(line);
 }
 return card;
}
function install(){
 const target=root.querySelector('[data-dashboard="products"] .catalog-heading-actions');
 if(!target||!root.querySelector('a[data-route-link][href="/online-orders"]')||!target.querySelector('[data-catalog-add-product]'))return;
 for(const pid of ['17efc064-4047-48fd-bb3b-bbcb3a2c86e1','db7792f2-3652-4a22-9b1b-bc131fb73c0a']){
  const detail=root.querySelector('tr[data-catalog-toggle-product="'+pid+'"] + .catalog-product-quick-row .catalog-quick-summary');
  if(detail&&!detail.querySelector('[data-produce-lock]')){
   const lock=make('button','Produce · Locked');lock.dataset.produceLock='';lock.disabled=true;lock.type='button';
   lock.title='Use Produce · Check stock for availability by size and color.';detail.append(lock);
  }
 }
 if(target.querySelector('[data-produce-check]'))return;
 const host=make('div');host.dataset.produceCheck='';target.prepend(host);
 const ui=host.attachShadow({mode:'open'});ui.append(make('style',css));
 const open=make('button','Produce · Check stock');open.type='button';
 if(location.hostname.startsWith('adminportal-staging-')){
 open.textContent='Master Catalog V5 · Test stock';open.onclick=()=>location.assign('/src/catalog-v5.html');ui.append(open);return;
 }
 const dialog=make('dialog'),head=make('header'),body=make('section'),foot=make('footer'),close=make('button','Close');
 dialog.setAttribute('aria-label','Production readiness');close.type='button';close.onclick=()=>dialog.close();
 head.append(make('h2','Production readiness'),close);
 const nav=make('nav');
 for(const [path,label] of routes){
  if(!root.querySelector('a[data-route-link][href="'+path+'"]'))continue;
  const a=make('a',label);a.href=path;nav.append(a);
 }
 foot.append(make('p','Only verified blanks for the exact garment, color and size can be used. Generic retail stock is excluded.'),nav);
 dialog.append(head,body,foot);ui.append(open,dialog);
 let token=0;
 dialog.onclose=()=>{token++;body.replaceChildren()};
 open.onclick=async()=>{
  const current=++token;body.replaceChildren(make('p','Checking blank stock…'));dialog.showModal();
  try{
   const session=await getCurrentAdminAuthSession();
   const rows=await executeSupabaseRpcWithAuth('catalog_produce_readiness_v1',{},session?.access_token);
   if(current!==token||!host.isConnected)return;
   if(!Array.isArray(rows)||!rows.length)throw Error();
   body.replaceChildren(...rows.map(renderProduct));
  }catch{
   if(current===token)body.replaceChildren(make('b','Produce unavailable'),make('p','Stock could not be verified. Close and reopen to retry.'));
  }
 };
}
if(root){new MutationObserver(install).observe(root,{childList:true,subtree:true});install()}
