export function setupPinAttendance(){
 const $=id=>document.getElementById(id);
 const button=$('no-phone'),dialog=$('pin-dialog'),form=$('pin-form'),input=$('employee-pin'),
 review=$('pin-review'),message=$('pin-message'),punch=$('pin-punch');
 let session='',action='',epoch=0,timer,busy=false,enabled=false;
 const errors={invalid:'Incorrect PIN.',wait:'Too many attempts. Wait five minutes.',displayDevice:'This shop PC must be authorized by the owner.',expired:'Session ended. Enter your PIN again.',qrState:'Attendance changed. Enter your PIN again.',qrDenied:'Attendance needs manager review. No punch recorded.'};
 async function request(body){
  const r=await fetch('/api/employee-access',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),keepalive:body.op==='displayPinLock'});
  const data=await r.json();
  if(!r.ok)throw Error(errors[data.error]||'Unable to confirm attendance. Please retry.');
  return data;
 }
 function reset(){
  ++epoch;clearTimeout(timer);const old=session;session='';action='';busy=false;input.value='';
  $('pin-name').textContent='';$('pin-shift').textContent='';$('pin-tasks').replaceChildren();
  punch.hidden=true;form.hidden=false;review.hidden=true;form.inert=false;review.inert=false;message.textContent='';
  if(old)request({op:'displayPinLock',session:old}).catch(()=>{});
 }
 function close(){reset();if(dialog.open)dialog.close()}
 function timeout(){close()}
 function success(label){
  close();const notice=document.getElementById('status');notice.textContent=label+' recorded.';
 }
 button.onclick=()=>{if(!enabled)return;reset();dialog.showModal();input.focus();timer=setTimeout(timeout,90000)};
 $('pin-close').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||!enabled||!/^\d{4}$/.test(input.value))return;
  const v=++epoch;busy=true;form.inert=true;message.textContent='';
  const entered=input.value;input.value='';
  try{
   const data=await request({op:'displayPinLogin',pin:entered});
   if(v!==epoch||!dialog.open){if(data.session)request({op:'displayPinLock',session:data.session}).catch(()=>{});return}
   session=data.session;clearTimeout(timer);timer=setTimeout(timeout,90000);
   const shift=data.shift||{};
   $('pin-name').textContent=data.name;
   $('pin-shift').textContent=shift.out?'Shift ended':shift.in?'On shift':'Not yet timed in';
   const list=$('pin-tasks');list.replaceChildren();
   for(const task of data.tasks||[]){const li=document.createElement('li');li.textContent=task.title+' · '+String(task.status||'').replaceAll('_',' ');list.append(li)}
   if(!list.children.length){const li=document.createElement('li');li.textContent='No tasks due today.';list.append(li)}
   action=shift.out?'':shift.in?'clock_out':'clock_in';punch.hidden=!action;
   punch.textContent=action==='clock_out'?'Confirm Time Out':'Confirm Time In';
   form.hidden=true;review.hidden=false;
  }catch(e){if(v===epoch){message.textContent=e.message;input.focus()}}
  finally{if(v===epoch){busy=false;form.inert=false}}
 };
 punch.onclick=async()=>{
  if(busy||!session||!action||!enabled)return;
  const v=epoch,selected=action;busy=true;review.inert=true;message.textContent='';
  try{
   await request({op:'displayPinPunch',session,action:selected});
   if(v===epoch){session='';success(selected==='clock_in'?'Time In':'Time Out')}
  }catch(e){if(v===epoch){reset();message.textContent=e.message;input.focus()}}
  finally{if(v===epoch){busy=false;review.inert=false}}
 };
 return {available(value){enabled=value;button.hidden=!value;if(!value&&dialog.open)close()}};
}
