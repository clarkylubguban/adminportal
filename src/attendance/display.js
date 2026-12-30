import qr from '../vendor/qrGenerator.js';
import {setupPinAttendance} from './pinAttendance.js';
const $=id=>document.getElementById(id);
const title=document.querySelector('h1'),screen=$('screen'),status=$('status'),intro=$('intro');
const format=new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
const pin=setupPinAttendance();
let pending,timer,expiry,controller,version=0;
function clear(){
 ++version;controller?.abort();clearTimeout(timer);clearTimeout(expiry);
 screen.replaceChildren();status.textContent='';$('retry').hidden=true;
}
function offline(){
 pin.available(false);clear();title.textContent='QR unavailable';intro.textContent='Check the internet connection. Retrying automatically.';
 $('retry').hidden=false;timer=setTimeout(refresh,5000);
}
async function refresh(){
 clear();
 if(document.hidden){pin.available(false);return}
 if(!navigator.onLine){offline();return}
 const v=version,started=performance.now();
 controller=new AbortController();
 const timeout=setTimeout(()=>{if(v===version)offline()},10000);
 try{
  const response=await fetch('/api/employee-access',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({op:'displayRead'}),signal:controller.signal});
  if(!response.ok)throw Error();
  const {pairing,code,ms}=await response.json();
  if(v!==version)return;
  if(/^[a-f0-9]{16}$/.test(pairing)){
   pin.available(false);
   title.textContent='Connect this shop PC';
   intro.textContent='Owner • On your phone, open Admin → Employees → Shop PC and enter this code.';
   const box=document.createElement('code');box.textContent=pairing.toUpperCase().match(/.{4}/g).join(' ');screen.append(box);
   status.textContent='Waiting for owner approval';$('retry').hidden=false;
   timer=setTimeout(refresh,6500);return;
  }
  if(!/^TRRY1:[a-f0-9-]{36}$/.test(code)||!(ms>0&&ms<=30000))throw Error();
  const remain=ms-(performance.now()-started);
  if(remain<100){timer=setTimeout(refresh,Math.max(ms,500));return}
  const q=qr(0,'M');q.addData(code,'Byte');q.make();
  const img=new Image();img.alt='Shop attendance QR';img.src=q.createDataURL(12,48);
  title.textContent='Scan attendance';intro.textContent='Open your employee dashboard and scan to time in or out.';
  screen.append(img);pin.available(true);status.textContent='New code every 30 seconds';
  expiry=setTimeout(()=>screen.replaceChildren(),remain);
  timer=setTimeout(refresh,ms+100);
 }catch{if(v===version)offline()}finally{clearTimeout(timeout)}
}
function clock(){document.querySelector('time').textContent=format.format(new Date())}
clock();setInterval(clock,1000);
$('retry').onclick=refresh;
window.addEventListener('online',refresh);
window.addEventListener('offline',offline);
window.addEventListener('pagehide',()=>{pin.available(false);clear()});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
document.addEventListener('visibilitychange',refresh);
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.onfullscreenchange=()=>{$('full').textContent=document.fullscreenElement?'Exit full screen':'Full screen'};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pending=e});
$('install').onclick=async()=>{
 if(!pending){$('help').hidden=!$('help').hidden;return}
 const event=pending;pending=null;await event.prompt();
};
$('back').onclick=e=>{if(history.length===1&&!matchMedia('(display-mode: standalone)').matches){e.preventDefault();window.close();setTimeout(()=>location.assign(e.target.href),250)}};
refresh();
