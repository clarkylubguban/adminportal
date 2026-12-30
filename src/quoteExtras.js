export const types=['Layout fee','Digitizing fee','Screen frame fee','Other','Setup fee'];
const cash=n=>(n/100).toFixed(2);
export const isExtra=name=>types.includes(name)||/^Other: [^|\r\n]{1,60}$/.test(name);
export function extraName(row){
 return row.type==='Other'?'Other: '+row.note.trim():row.type;
}
export function feeRows(rows){
 if(!rows.length)return rows;
 let n=rows.length;
 while(n>1 && isExtra(rows[n-1].item)&&rows[n-1].unit==='service'&&Number(rows[n-1].qty)===1)n--;
 return n===rows.length?rows:[...rows.slice(0,n),{item:'Setup fee',qty:1,unit:'service',price:'0'}];
}
// Normalize the trailing service lines only for the legacy fit parser. Never rewrite the saved draft on load.
export function unpack(item,costing,standalone){
 const raw=item.quoteBreakdown?.split(/\r?\n/);
 if(!raw)return {base:item,costing,extras:[]};
 const costs=costing?.costsCents,checks=costing?.checks;
 if(costing&&(costs?.length!==raw.length||!Array.isArray(checks)))throw Error('Check the saved charge and cost lines.');
 const extras=[];
 let n=raw.length,amount=Math.round(+item.quotedAmount*100);
 while(n>1){
  const [label,unit,rate,sum]=raw[n-1].split('|').map(x=>x.trim());
  if(!isExtra(label))break;
  if(unit!=='1 service'||!/^PHP \d+(?:\.\d{1,2})?$/.test(rate)||rate!==sum)throw Error('Review the saved charge totals.');
  const sell=rate.slice(4),cost=costs?cash(costs[n-1]):'';
  if(label!=='Setup fee'||+sell||+cost)extras.unshift({type:label.startsWith('Other: ')?'Other':label,note:label.slice(7),sell,cost});
  amount-=Math.round(+sell*100);
  n--;
 }
 if((costing&&checks.length!==n-1)||(standalone?n!==1:n===raw.length))throw Error('Review the original quote format before editing.');
 const body=raw.slice(0,n);
 if(standalone)body[0]=body[0].replace(' service |',' pcs |');
 body.push('Setup fee | 1 service | PHP 0.00 | PHP 0.00');
 return {base:{...item,quotedAmount:cash(amount),quoteBreakdown:body.join('\n')},extras,
  costing:costing?{...costing,costsCents:[...costs.slice(0,n),0],checks:checks.slice(0,n-1)}:null};
}
export function applyExtras(q,extras,standalone,cents){
 if(!extras.length&&!standalone)return;
 const lines=q.breakdown.split('\n');
 lines.pop();q.lines.pop();
 if(standalone)lines[0]=lines[0].replace(' pcs |',' service |');
 for(const row of extras){
  const label=extraName(row),cost=cents(row.cost),sell=cents(row.sell);
  q.lines.push({label,cost,sell,qty:1});q.cost+=cost;q.total+=sell;
  lines.push(label+' | 1 service | PHP '+cash(sell)+' | PHP '+cash(sell));
 }
 q.breakdown=lines.join('\n');
}
export function chargesUI(root,extras,change,esc){
 const rows=root.getElementById('charges');
 function draw(){
  rows.innerHTML=extras.map((r,i)=>`<div class="foot">
   <div class="bar"><select aria-label="Charge ${i+1}">${types.map(t=>'<option'+(r.type===t?' selected':'')+'>'+t+'</option>').join('')}</select>
   <button type="button" aria-label="Remove charge ${i+1}">Remove</button></div>
   ${r.type==='Other'?'<label>Charge description<input data-key="note" maxlength="60" value="'+esc(r.note)+'"></label>':''}
   <div class="change"><label>Internal cost ₱<input data-key="cost" type=number min=0 step=.01 value="${esc(r.cost)}"></label>
   <label>Customer fee ₱<input data-key="sell" type=number min=0 step=.01 value="${esc(r.sell)}"></label></div></div>`).join('');
  [...rows.children].forEach((el,i)=>{
   el.querySelector('select').onchange=e=>{extras[i].type=e.target.value;draw();change()};
   el.querySelector('button').onclick=()=>{extras.splice(i,1);draw();change()};
   el.querySelectorAll('input').forEach(input=>input.oninput=()=>{extras[i][input.dataset.key]=input.value;change()});
  });
 }
 root.getElementById('addFee').onclick=()=>{
  extras.push({type:types.find(t=>!extras.some(r=>r.type===t)&&t!=='Setup fee')||'Other',note:'',cost:'',sell:''});
  draw();change();rows.lastElementChild.querySelector('select').focus();
 };
 draw();
}
