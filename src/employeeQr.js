// Local vendor modules. No camera frames, PINs or employee data go to a QR service.
const format=/^TRRY1:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export function shopDisplay(container,request){
 const button=container.querySelector('[data-shop-code]');
 const panel=container.querySelector('[data-qr-panel]');
 let epoch=0, timer;
 function hide(){
  ++epoch;clearTimeout(timer);
  panel.hidden=true;panel.replaceChildren();
  button.textContent='Shop QR';button.setAttribute('aria-expanded','false');
 }
 async function rotate(){
  const id=++epoch;
  clearTimeout(timer);
  if(document.hidden||!container.isConnected){hide();return}
  panel.innerHTML='<span role="status">Getting shop QR…</span>';
  try{
   const [{default:generator},data]=await Promise.all([import('./vendor/qrGenerator.js'),request()]);
   if(id!==epoch||!container.isConnected)return;
   if(!format.test(data.code))throw Error('Missing code');
   const qr=generator(0,'M');
   qr.addData(data.code,'Byte');qr.make();
   panel.innerHTML=`<img alt="Shop attendance QR"><div><strong>Scan attendance</strong>
    <p>Use the scanner in your employee dashboard.</p><small>New code every 30 seconds</small></div>`;
   panel.querySelector('img').src=qr.createDataURL(8,32);
   timer=setTimeout(rotate,30000);
  }catch{
   if(id!==epoch)return;
   panel.innerHTML='Shop QR unavailable. <button type="button">Retry</button>';
   panel.querySelector('button').onclick=rotate;
  }
 }
 button.onclick=()=>{
  if(!panel.hidden){hide();return}
  panel.hidden=false;button.textContent='Hide QR';button.setAttribute('aria-expanded','true');rotate();
 };
 function visible(){if(!panel.hidden)rotate()}
 document.addEventListener('visibilitychange',visible);
 return {hide,dispose(){hide();document.removeEventListener('visibilitychange',visible)}};
}

export function scanShopQr(parent,action,onCode,onCancel=()=>{}){
 if(parent.querySelector('dialog[open]'))return;
 const panel=document.createElement('dialog');
 panel.className='employee-scan';
 const pairing=action==='pair';
 panel.innerHTML=pairing?`<h2>Connect this phone</h2><p>Scan the Shop QR to sign in. This won’t clock you in or out.</p>`:`<h2>Scan to time ${action==='clock_in'?'in':'out'}</h2>`;
 panel.innerHTML+=`
  <video autoplay muted playsinline></video><p role="status">Starting camera…</p>
  <button type="button" data-retry hidden>Retry camera</button>
  <button type="button" data-dismiss>Cancel</button>`;
 parent.append(panel);
 const video=panel.querySelector('video'),msg=panel.querySelector('p'),retry=panel.querySelector('[data-retry]');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 let stream,timeout,done=false;
 const active=()=>!done&&(pairing||parent.open)&&panel.open&&panel.isConnected&&!document.hidden;
 function stop(){
  clearTimeout(timeout);
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;
 }
 function close(success=false){
  if(done)return;
  done=true;stop();panel.close();panel.remove();
  document.removeEventListener('visibilitychange',close);parent.removeEventListener('close',close);
  if(success!==true)onCancel();
 }
 async function start(){
  retry.hidden=true;
  msg.textContent='Starting camera…';
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('camera');
   await import('./vendor/jsQR.js');
   if(!active())return;
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(!active()){stop();return}
   video.srcObject=stream;await video.play();
   msg.textContent='Point the camera at the Shop QR on the shop screen.';
   function tick(){
    if(!active()){close();return}
    if(video.readyState>=2&&video.videoWidth){
     const side=Math.min(video.videoWidth,video.videoHeight);
     canvas.width=canvas.height=Math.min(640,side);
     ctx.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,canvas.width,canvas.height);
     const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
     const code=window.jsQR(pixels.data,canvas.width,canvas.height,{inversionAttempts:'dontInvert'});
     if(code){
      if(format.test(code.data)){close(true);onCode(code.data);return}
      msg.textContent='Wrong QR. Scan the current TRRY Shop QR.';
     }
    }
    timeout=setTimeout(tick,200);
   }
   tick();
  }catch{
   stop();
   msg.textContent='Camera unavailable. Allow camera access in a secure browser and retry.';
   retry.hidden=false;
  }
 }
 retry.onclick=start;panel.querySelector('[data-dismiss]').onclick=close;
 panel.addEventListener('close',close,{once:true});
 parent.addEventListener('close',close);
 document.addEventListener('visibilitychange',close);
 panel.showModal();start();return close;
}
