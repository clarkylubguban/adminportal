const errors={
 qrInvalid:"Scan the current Shop QR. The previous code may have expired.",
 qrUsed:"Already scanned. Wait for the next Shop QR.",
 qrState:"Attendance changed. Refresh your shift before scanning again.",
 qrDenied:"Attendance needs manager review. No punch recorded.",
 invalid:"Incorrect PIN.",wait:"Too many attempts. Wait five minutes.",
 noPin:"Set a PIN first.",device:"Open a new personal setup link from your manager or use the shop PC.",
 expired:"Session ended. Enter your PIN again.",conflict:"Already in use. Try another value.",
 configuration:"Employee access is not configured.",denied:"Access denied."
};
export async function employeeRequest(p,bearer){
 const r=await fetch('/api/employee-access',{method:'POST',headers:{'Content-Type':'application/json',
  ...(bearer?{Authorization:'Bearer '+bearer}:{})},body:JSON.stringify(p),keepalive:p.op==='lock'});
 const data=await r.json();
 if(!r.ok)throw Object.assign(Error(errors[data.error]||'Could not save or load. Please retry.'),{code:data.error});
 return data;
}
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const stamp=t=>new Date(t).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})+' PH';
const message=m=>`<small>Owner · ${stamp(m.at)}</small><h3>${esc(m.title)}</h3><p class="memo-text">${esc(m.body)}</p>`;
export function bindMemos(modal,request,owner,onDismiss){
 const active=()=>modal.isConnected && (modal.tagName!=='DIALOG'||modal.open);
 const panel=document.createElement('dialog');
 panel.className='employee-shift memo-panel';
 if(onDismiss)panel.addEventListener('close',()=>onDismiss());

 const button=modal.querySelector('[data-memos]');
 let busy=false;
 function close(){panel.close();panel.replaceChildren()}
 function render(d,popup){
  const pending=d.notes.filter(m=>!m.ack);
  if(!owner)button.textContent='Memos'+(pending.length?' · '+pending.length:'');
  if(popup&&!pending.length){close();return}
  const options=(d.people||[]).map(u=>`<option value="${esc(u.id)}">${esc(u.name)}${u.hasPin?' · PIN set':''}</option>`).join('');
  const controls=owner?`<section><h3>New memo</h3>
   <form data-op="post"><label>Send to<select name="target"><option value="">All active staff</option>${options}</select></label>
   <input name="title" placeholder="Memo title" required maxlength="80" aria-label="Memo title">
   <textarea name="body" placeholder="Message" aria-label="Message" required maxlength="1000"></textarea>
   <button class="es-action">Post memo</button></form>
   <details><summary>Employee PINs & shop browser</summary>
   <form data-op="pin"><label>Employee<select required name="target">${options}</select></label>
   <label>New PIN<input type="password" inputmode="numeric" autocomplete="new-password" name="pin" pattern="[0-9]{4}" maxlength="4" required></label>
   <button>Save PIN</button><button value="revoke" formnovalidate>Revoke PIN</button></form>
   <button type="button" data-invite>Create phone link for selected employee</button>
   <div data-phone hidden><p>Private, one use within 15 minutes. Send the PIN separately. Resetting the PIN disconnects all phones.</p>
   <input aria-label="Phone link" readonly></div>
   <button data-device="${d.enabled?'disable':'register'}">${d.enabled?'Disable this browser':'Enable this browser for 30 days'}</button>
   <p>Use a shop browser only. Sign out of the owner account before sharing the PC.</p>
   <a href="/src/employee.html">Employee PIN screen</a></details></section>`:'';
  const cards=(popup?pending.slice(0,1):d.notes).map(m=>`<section>${message(m)}
   ${owner?`<details><summary>${m.receipts.filter(x=>x.at).length} / ${m.receipts.length} acknowledged</summary>
    ${m.receipts.map(x=>`<div class="es-row"><span>${esc(x.name)}</span><small>${x.at?stamp(x.at):'Pending'}</small></div>`).join('')}</details>`:
    m.ack?`<small>Acknowledged · ${stamp(m.ack)}</small>`:`<button class="es-action" data-ack="${m.id}">Acknowledge</button>`}</section>`).join('');
  panel.innerHTML=`<header><b>${popup?'New memo':owner?'Memos & PINs':'My memos'}</b><button data-dismiss>${popup?'Later':'Close'}</button></header>
    <div role="alert"></div><article>${controls}${cards||'<p>No memos yet.</p>'}</article>`;
  panel.querySelector('[data-dismiss]').onclick=close;
  panel.querySelectorAll('[data-ack]').forEach(b=>b.onclick=()=>run({op:'ack',id:b.dataset.ack},popup));
  const invite=panel.querySelector('[data-invite]');
  if(invite){
   const select=panel.querySelector('[data-op=pin] select'),box=panel.querySelector('[data-phone]');
   select.onchange=()=>{box.hidden=true;box.querySelector('input').value=''};
   invite.onclick=async()=>{
    if(busy||!select.value)return;
    busy=true;panel.inert=true;select.onchange();
    const alert=panel.querySelector('[role=alert]');
    alert.textContent='';
    try{
     const {link}=await request({op:'invite',target:select.value});
     const input=box.querySelector('input');
     input.value=location.origin+'/src/employee.html#setup='+link;
     input.onclick=()=>input.select();box.hidden=false;
    }catch(e){alert.textContent=e.message}
    finally{busy=false;panel.inert=false}
   };
  }
  const device=panel.querySelector('[data-device]');
  if(device)device.onclick=()=>run({op:device.dataset.device});
  panel.onsubmit=e=>{
   e.preventDefault();
   const f=e.target,op=e.submitter?.value||f.dataset.op;
   if(op==='revoke'&&!confirm('Remove this employee’s PIN and end their PIN session?'))return;
   if(op==='post'&&[f.elements.title,f.elements.body].some(x=>!x.value.trim())){panel.querySelector('[role=alert]').textContent='Enter a title and message.';return}
   run({op,...Object.fromEntries(new FormData(f))});
  };
  if(!panel.isConnected)modal.append(panel);
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
 }
 async function run(params,popup=false){
  if(busy||!active())return;
  busy=true;panel.inert=true;
  try{
   const d=await request(params);
   if(!active())return;
   render(d,popup);
   if(owner&&params.op!=='manage'){
    panel.querySelector('[role=alert]').textContent=params.op==='post'?'Memo posted.':'Access updated.';
    if(params.op!=='post')panel.querySelector('details').open=true;
   }
  }catch(e){
   if(active())(panel.open?panel:modal).querySelector('[role=alert]').textContent=e.message;
  }finally{busy=false;panel.inert=false}
 }
 button.onclick=()=>run({op:owner?'manage':'inbox'});
 if(!owner)run({op:'inbox'},true);
}
