import { shirts, extended } from './shared/plainShirt.js';

export function openShirtLookup(dialog, sizes, selection, qty, money, apply) {
  const find = selector => dialog.querySelector(selector);
  dialog.innerHTML = `<div class=row><h2>Plain shirt cost</h2><button id=dismiss>Cancel</button></div>
   <p>Internal costing only · Selling price and customer specs stay unchanged.</p>
   <label>Plain shirt<select id=blank style="width:100%;padding:10px;margin:8px 0 12px;border:1px solid #cdd2d9;border-radius:8px;font:inherit">
   <option value="">Select a shirt</option></select></label>
   <div class=row><b>Cost by size</b><button id=resetRates>Reset costs</button></div>
   <div class=shirtGrid><small>Size</small><small>Qty</small><small>Unit cost ₱</small><small>Subtotal</small></div>
   <div id=sizeRates></div>
   <div class=line><span>Average cost / pc</span><b id=average></b></div>
   <div class=line><span>Total for ${qty} shirts</span><b id=extended></b></div>
   <p>Size edits apply to this quotation only. Recheck the selected shirt against the original request.</p>
   <button class="primary wide" id=applyShirt>Apply to Quotation</button>`;
  const select=find('#blank'), button=find('#applyShirt');
  for(const [name,cents] of Object.entries(shirts))select.add(new Option(name+' · '+money(cents),name));
  select.value=selection?.name||'';
  const controls=sizes.map(({size,qty})=>{
    const row=document.createElement('div');
    row.className='shirtGrid';
    row.innerHTML='<span></span><span></span><input type=number required min=0.01 max=99999.99 step=0.01 inputmode=decimal><b></b>';
    row.children[0].textContent=size;
    row.children[1].textContent=qty;
    const input=row.children[2];
    input.setAttribute('aria-label',size+' unit cost');
    input.oninput=refresh;
    find('#sizeRates').append(row);
    return {input,amount:row.children[3]};
  });
  function refresh(){
    const rows=controls.map(({input,amount},i)=>{
      const cents=input.validity.valid && /^\d+(?:\.\d{1,2})?$/.test(input.value)?Math.round(input.value*100):0;
      amount.textContent=cents?money(cents*sizes[i].qty):'—';
      return {...sizes[i],cents};
    });
    button.disabled=!select.value||rows.some(r=>!r.cents);
    find('#average').textContent=button.disabled?'—':money(Math.round(extended(rows)/qty));
    find('#extended').textContent=button.disabled?'—':money(extended(rows));
    return rows;
  }
  function fill(saved){
    controls.forEach(({input},i)=>{
      input.disabled=!select.value;
      input.value=select.value?((saved?.rows[i].cents??shirts[select.value])/100).toFixed(2):'';
    });
    refresh();
  }
  select.onchange=()=>fill();
  find('#resetRates').onclick=()=>fill();
  find('#dismiss').onclick=()=>dialog.close();
  button.onclick=()=>{
    const rows=refresh();
    if(button.disabled)return;
    dialog.close();
    apply({name:select.value,rows});
  };
  fill(selection);
  dialog.showModal();
}
