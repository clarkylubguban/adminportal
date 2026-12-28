import {openShift} from './employeeShift.js';
import {employeeRequest} from './employeeAccess.js';
const keys=document.querySelector('#keys'),dots=document.querySelector('#dots'),notice=document.querySelector('main [role=alert]');
let session='',digits='',timer,loading=false,epoch=0,shift,deadline=0;
let invite=new URLSearchParams(location.hash.slice(1)).get('setup')??undefined;
if(invite!==undefined){
 history.replaceState(null,'',location.pathname);
 notice.textContent='Enter your PIN to connect this phone.';
}
function reset(){
 digits='';dots.textContent='○ ○ ○ ○';
}
function lock(message=''){
 const old=session;
 session='';epoch++;clearTimeout(timer);reset();
 shift?.querySelector('dialog[open]')?.close();
 shift?.close();shift?.remove();shift=null;
 notice.textContent=message;
 if(old)employeeRequest({op:'lock',session:old}).catch(()=>{});
}
function touch(){
 clearTimeout(timer);
 if(session&&Date.now()>=deadline){lock();return}
 if(session||digits)timer=setTimeout(()=>lock(),session?Math.min(90000,deadline-Date.now()):15000);
}
async function submit(){
 const start=++epoch;
 loading=true;keys.inert=true;
 try{
  const result=await employeeRequest({op:'login',pin:digits,invite});
  invite=undefined;
  if(epoch!==start){employeeRequest({op:'lock',session:result.session}).catch(()=>{});return}
  session=result.session;reset();deadline=Date.now()+90000;touch();
  const request=async p=>{
   if(start!==epoch)throw Error('Locked');
   const expiry=Date.now()+90000;
   try{
    const d=await employeeRequest({...p,session});
    if(epoch!==start)throw Error('Locked');
    if(!p.passive){deadline=Math.max(deadline,expiry);touch()}return d;
   }catch(e){
    if(epoch===start&&['expired','device'].includes(e.code))lock(e.message);
    throw e;
   }
  };
  shift=openShift({actor:()=>session,kiosk:true,access:request,
   rpc:p=>request({op:'shift',qr:p.qr,action:p.p_action,start:p.p_from,passive:p.passive})});
  shift.addEventListener('close',()=>{if(epoch===start)lock()},{once:true});
 }catch(e){if(epoch===start)lock(e.message)}
 finally{loading=false;keys.inert=false}
}
function key(k){
 if(loading||session)return;
 notice.textContent='';
 digits=k==='Clear'?'':k==='Backspace'?digits.slice(0,-1):digits+k;
 dots.textContent=Array.from({length:4},(_,i)=>i<digits.length?'●':'○').join(' ');
 touch();if(digits.length===4)submit();
}
for(const k of [...'123456789','Clear','0','Backspace']){
 const b=document.createElement('button');b.textContent=k==='Backspace'?'⌫':k;
 b.setAttribute('aria-label',k);b.onclick=()=>key(k);keys.append(b);
}
document.addEventListener('keydown',e=>{
 if(session){touch();return}
 if(!e.repeat&&(/^[0-9]$/.test(e.key)||e.key==='Backspace')){e.preventDefault();key(e.key)}
});
document.addEventListener('pointerdown',touch);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()});
window.addEventListener('pagehide',()=>lock());
