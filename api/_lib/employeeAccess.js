import {createHmac,randomBytes} from 'node:crypto';
import {readJsonBody,sendJson,getBearerToken} from './adminAccess.js';

export function employeeHandler({owner,rpc,secret,local=false}){
 return async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const fail=(status,error)=>sendJson(res,status,{error});
  if(req.method!=='POST'||req.headers.origin!==(local?'http://':'https://')+req.headers.host||
     req.headers['content-type']?.split(';')[0]!=='application/json')return fail(403,'denied');
  if(!secret||secret.length<32)return fail(503,'configuration');
  const mac=(purpose,value)=>createHmac('sha256',secret).update(purpose+':'+value).digest('hex');
  const nonce=()=>randomBytes(32).toString('hex');
  const cookie=local?'shop_test':'__Host-trry-shop';
  const device=req.headers.cookie?.split(/; */).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
  try{
   const {op,pin,target,title,body,id,action,start,session,passive,qr,invite,pairing}=await readJsonBody(req);
   const p={op,device:device?mac('device',device):null};
   if(op==='displayRead'){
    const name=local?'display_test':'__Host-trry-display';
    const existing=req.headers.cookie?.split(/; */).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
    const key=/^[a-f0-9]{64}$/.test(existing||'')?existing:nonce();
    const display={op,device:mac('display',key),pairing:mac('pair',key).slice(0,16)};
    const data=await rpc(display);
    if(!data.code&&data.paired!==false)return fail(503,'configuration');
    res.setHeader('Set-Cookie',name+'='+key+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=33696000'+(local?'':'; Secure'));
    return sendJson(res,200,data.code?{code:data.code,ms:data.ms}:{pairing:display.pairing});
   }
   if(['displayApprove','displayRevoke','displayStatus'].includes(op)){
    const actor=await owner(getBearerToken(req));
    if(!actor)return fail(403,'denied');
    if(op==='displayApprove'&&(typeof pairing!=='string'||!/^[a-f0-9]{16}$/.test(pairing)))return fail(400,'invalidInput');
    return sendJson(res,200,await rpc({op,actor,pairing}));
   }
   let token,newDevice,link;
   if(['invite','manage','pin','revoke','register','disable','post'].includes(op)){
    p.actor=await owner(getBearerToken(req));
    if(!p.actor)return fail(403,'denied');
    if(op==='invite'){
     link=nonce();p.invite=mac('invite',link);p.target=target;
    }
    if(op==='register'){newDevice=nonce();p.newDevice=mac('device',newDevice)}
    if(op==='post'){
     if(typeof title!=='string'||typeof body!=='string'||!title.trim()||!body.trim())return fail(400,'invalidInput');
     p.title=title.trim();p.body=body.trim();
    }
    if(['pin','revoke','post'].includes(op))p.target=target||null;
   }else if(op==='pair'){
    if(typeof qr!=='string'||!/^TRRY1:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(qr))return fail(400,'qrInvalid');
    newDevice=nonce();p.newDevice=mac('device',newDevice);
    token=nonce();p.session=mac('session',token);p.qr=qr;
   }else if(op==='login'){
    if(invite!==undefined){
     if(typeof invite!=='string'||!/^[0-9a-f]{64}$/.test(invite))return fail(401,'device');
     p.device=mac('invite',invite);
     newDevice=nonce();p.newDevice=mac('device',newDevice);
    }
    token=nonce();p.session=mac('session',token);
   }else if(['inbox','ack','shift','lock'].includes(op)){
    if(typeof session!=='string'||!session)return fail(401,'expired');
    p.session=mac('session',session);
    if(op==='ack')p.id=id;
    if(op==='shift'&&['clock_in','clock_out'].includes(action)){
     if(typeof qr!=='string'||!/^TRRY1:[a-f0-9-]{36}$/.test(qr))return fail(400,'qrInvalid');
     p.qr=qr;
    }
    if(op==='shift'){p.action=action;p.start=start;p.passive=passive===true&&!action}
   }else return fail(400,'denied');
   if(op==='login'||op==='pin'||op==='pair'){
    if(typeof pin!=='string'||!/^\d{4}$/.test(pin))return fail(400,'invalid');
    p.digest=mac('pin',pin);
   }
   const result=await rpc(p);
   if(result.error)return fail(result.error==='wait'?429:401,result.error);
   if(op==='pair'&&result.ok!==true)return fail(400,'failed');
   if(link)return sendJson(res,200,{link});
   if(newDevice||op==='disable'){
    res.setHeader('Set-Cookie',cookie+'='+(newDevice||'')+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(newDevice?2592000:0)+(local?'':'; Secure'));
   }
   return sendJson(res,200,token?{session:token}:result);
  }catch(e){
   if(e.message==='Scan the current shop QR')return fail(400,'qrInvalid');
   if(e.message?.startsWith('Already scanned'))return fail(409,'qrUsed');
   if(e.message?.startsWith('Shift changed'))return fail(409,'qrState');
   if(e.message?.startsWith('Ask your manager'))return fail(409,'qrDenied');
   return fail(400,e.code==='23505'?'conflict':'failed')}
 };
}
