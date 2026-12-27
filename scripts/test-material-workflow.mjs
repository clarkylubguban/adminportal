import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
globalThis.window={TRRY_ADMIN_ENV:{VITE_SUPABASE_URL:'https://fszkypwovpdthqfobxrk.supabase.co',VITE_SUPABASE_ANON_KEY:'mock'}};
globalThis.localStorage=window.localStorage={getItem:()=>JSON.stringify({access_token:'mock',user:{id:'u'}})};
const panel={querySelector:()=>null};
globalThis.document={querySelector:s=>s==='#root'?null:panel};
globalThis.FormData=class extends Map { constructor(form){ super(Object.entries(form.fields)); } };
const rows={admin_users:[{id:"u",role:"owner",is_active:true}],products:[{id:"p",name:"Film",purchasable:true,readiness_status:"READY_FOR_USE"}],
 product_variants:[{id:"v",product_id:"p"}],inventory_locations:[{id:"l",name:"Main"}],
 material_unit_configs:[{variant_id:"v",base_unit:"mm",purchase_unit:"roll",units_per_purchase_unit:100000}],
 material_cost_balances:[{variant_id:"v",cost_status:"CURRENT",average_cost_per_base_unit:0.03,inventory_value:6000}],
 inventory_balances:[{variant_id:"v",location_id:"l",quantity_on_hand:200000}]};
const corrections=[];
const calls=[];
const receipts=[];
globalThis.fetch=async(url,options)=>{
 const path=new URL(url).pathname.split('/').at(-1);
 if(path==="correct_material_row"){corrections.push(JSON.parse(options.body).d);return Response.json({});}
 if(path==="receive_material_stock_total"){
   receipts.push(JSON.parse(options.body));
   return Response.json({idempotent_replay:false});
 }
 if(path==="material_workflow"){
  const {d}=JSON.parse(options.body);
  calls.push(d);
  return Response.json(d.kind==="list"?{recipes:[],orders:[],posted:[]}:[]);
 }
 return Response.json(rows[path]||[]);
};
const source=(await readFile(new URL("../src/materials5a.js",import.meta.url),"utf8"))
 .replaceAll('from "./','from "' + new URL("../src/",import.meta.url).href);
const {state,loadLibrary,handleClick,handleSubmit,displayQty,planForm,refreshLine,handleLineInput,reviewLine,onCorrectionInput,saveCorrection,previewCorrection,correctionLog}=await import('data:text/javascript;base64,'+
 Buffer.from(source+'\nexport {state,loadLibrary,handleClick,handleSubmit,displayQty,planForm,refreshLine,handleLineInput,reviewLine,onCorrectionInput,saveCorrection,previewCorrection,correctionLog}').toString("base64"));
state.active=true;
await loadLibrary();
assert.equal(displayQty(state.library.materials[0],200000),"2 rolls (200,000 mm)");
function open(type){
 handleClick({target:{matches:()=>false,closest:s=>s==='[data-material-action]'?{dataset:{materialAction:type,variantId:'v'}}:null}});
}
async function save(type,fields,lines=[]){
 const form={dataset:{materialForm:type},fields,querySelector:()=>({remove(){}}),querySelectorAll:()=>lines};
 await handleSubmit({preventDefault(){},target:{closest:()=>form}});
}
open("move");
assert.match(panel.innerHTML,/Opening balance/);
await save("move",{kind:"consume",quantity:"1.25",factor:"1000",location:"l",reason:"sample"});
assert.equal(calls.at(-1).quantity,1250);
assert.equal(calls.at(-1).expected,200000);
open("create");
await save("create",{unit:"roll",name:"Film 2",meters:"75"});
assert.equal(calls.at(-1).meters,"75");
open("recipe");
await save("recipe",{name:"Print",output:"meter"},[{dataset:{line:"v"},value:"1000"}]);
assert.equal(calls.at(-1).lines[0].unit,"mm");
const plan=planForm({recipes:[{id:"r",name:"Print",output_unit:"meter"}],orders:[{id:"o",ref:"QA"}],posted:[]});
assert.match(plan,/Assign BOM/);
open("plan");
await new Promise(resolve=>setImmediate(resolve));
assert.match(panel.innerHTML,/New BOM/);
await save("plan",{recipe:"r",order:"o",quantity:"2",location:"l"});
assert.equal(calls.at(-1).kind,"assign");
console.log("Material workflow form simulation passed.");

assert.match(panel.innerHTML,/data-add-line/);
const input = {price:{value:"30"},total:{value:""},qty:{value:"2"}};
const controls = {output:{},small:{},"[type=submit]":{}};
const draft={key:"draft",variant:"v",qty:"2",price:"30",total:"",mode:"price"};
state.lines=[draft];
const lineForm={elements:input,dataset:{purchaseLine:"draft"},querySelector:s=>controls[s]};
refreshLine(lineForm,draft);
assert.equal(input.total.value,"6000");
handleLineInput({target:{closest:()=>lineForm,name:"total",value:"7200"}});
assert.equal(input.price.value,"36");
assert.equal(controls["[type=submit]"].disabled,false);
assert.equal(receipts.length,0);
assert.match(controls.output.textContent,/33.00\/m/);
state.modal=null;
const receive={elements:{purchaseQuantity:{},totalPurchaseCost:{}},closest:()=>receive,
  dataset:{materialForm:"receive"},querySelector:selector=>selector==="[data-preview]"?null:({classList:{remove(){}}})};
panel.querySelector=()=>receive;
reviewLine({preventDefault(){},target:{closest:()=>lineForm}});
assert.equal(receipts.length,0);
assert.equal(receive.elements.totalPurchaseCost.value,"7200");
assert.equal(receive.elements.purchaseQuantity.value,"2");
panel.querySelector=()=>null;
draft.key=state.modal.key="12345678-1234-1234-1234-123456789012";
await save("receive",{locationId:"l",purchaseQuantity:"2",totalPurchaseCost:"7200"});
assert.equal(receipts.length,1);
assert.equal(receipts[0].p_total_cost,"7200");
assert.equal(state.lines.length,0);
console.log("Purchase line editing passed.");

const a={unit:"m",factor:1000,qty:150000,balances:{l:150000},price:36,total:1800,received:50000,value:4800,location:"l",token:"latest",retained:1};
rows.material_edit_rows={v:a};
await loadLibrary();
assert.match(panel.innerHTML,/data-mc-open="price"/);
const dialog={open:false,showModal(){this.open=true},close(){this.open=false},querySelector:()=>({})};
const fields={".mc-dialog":dialog,"[data-mc-notice]":{},"[data-mc-confirm]":{},"[data-mc-save]":{},"[data-mc-average]":{},"[data-mc-value]":{},"[data-mc-error]":{}};
panel.querySelector=s=>fields[s]||null;
panel.querySelectorAll=()=>[];
const clickCell=()=>handleClick({target:{closest:s=>s==="[data-mc-open]"?{dataset:{id:"v",mcOpen:"price"}}:null}});
const typeCell=(mc,value)=>onCorrectionInput({target:{dataset:{mc},value}});
const tableShape=()=>[...panel.innerHTML.matchAll(/<(?:tr|td|th)(?: |>)/g)].map(m=>m[0]);
const originalShape=tableShape();
clickCell();
assert.deepEqual(tableShape(),originalShape);
assert.match(panel.innerHTML,/Actual count/);
assert.match(panel.innerHTML,/mc-overlay/);
assert.doesNotMatch(panel.innerHTML,/mc-note|mc-row|>Preview<|Count at location/);
assert.match(panel.innerHTML,/CURRENT/);
typeCell("price","39");
typeCell("qty","140");
assert.match(fields["[data-mc-average]"].textContent,/33\.00/);
assert.match(fields["[data-mc-value]"].textContent,/4,620/);
assert.equal(fields["[data-mc-save]"].disabled,false);
const clickControl=key=>handleClick({target:{closest:s=>s==="[data-mc-"+key+"]"?{}:null}});
clickControl("save");
assert.equal(dialog.open,true);
assert.equal(fields["[data-mc-confirm]"].disabled,true);
clickControl("back");
assert.equal(dialog.open,false);
assert.equal(state.edit.qty,"140");
handleClick({target:{closest:s=>s==="[data-mc-cancel]"?{}:null}});
assert.equal(corrections.length,0);
clickCell();
typeCell("price","39");
typeCell("qty","140");
clickControl("save");
typeCell("reason","Physical count and invoice");
assert.equal(fields["[data-mc-confirm]"].disabled,false);
assert.equal(fields["[data-mc-save]"].disabled,false);
assert.equal(corrections.length,0);
await saveCorrection(panel);
assert.equal(corrections.length,1);
assert.equal(corrections[0].quantity,140000);
assert.equal(corrections[0].price,39);
assert.match(correctionLog([{before:a,after:{...a,qty:140000,price:39},actor:"Admin",reason:"<count>",date:new Date()}]),/&lt;count&gt;/);
assert.equal(previewCorrection({...a,qty:75000,balances:{l:75000},value:2400,retained:0.5},{qty:"75",price:"39",location:"l"}).value,2475);
console.log("Correction preview, cancel, save and history passed.");
