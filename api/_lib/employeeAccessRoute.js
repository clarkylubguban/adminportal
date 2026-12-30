import {createServerSupabaseClient} from './supabaseServer.js';
import {getAuthorizedAdmin} from './adminAccess.js';
import {employeeHandler} from './employeeAccess.js';

const config={
 secret:process.env.EMPLOYEE_PIN_SECRET,
 async owner(token){
  const caller=await getAuthorizedAdmin(createServerSupabaseClient(),token);
  return caller?.role==='owner'?caller.userId:null;
 },
 async signFile({bucket,path,action}){
  const store=createServerSupabaseClient().storage.from(bucket);
  const {data,error}=action==='upload'?await store.createSignedUploadUrl(path,{upsert:false}):await store.createSignedUrl(path,30);
  if(error)throw error;
  return {data:data.signedUrl};
 },
 async rpc(p){
  const {data,error}=await createServerSupabaseClient().rpc(['posRun','posLaunch','posCheck'].includes(p.op)?'cashier_pin_v1':p.op==='pair'?'employee_pair_phone_v1':p.op.startsWith('displayPin')?'attendance_display_pin_v1':p.op.startsWith('display')?'attendance_display_v1':p.qr?'employee_pin_scan_v1':'employee_access_v1',{p});
  if(error)throw error;
  return data;
 }
};
const standardHandler=employeeHandler(config);
const stagingUrl='https://fszkypwovpdthqfobxrk.supabase.co';
let cachedHandler;
export default async function handleEmployee(req,res){
 const project=(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/,'');
 const keyRpc=process.env.VERCEL_ENV==='preview'&&project===stagingUrl?'trry_staging_pin_key_v1':
  process.env.VERCEL_ENV==='production'&&project==='https://wcgtwfctpnwgpglywvvx.supabase.co'?'trry_employee_pin_key_v1':null;
 if(!keyRpc||config.secret) return standardHandler(req,res);
 if(req.method!=='POST'||(req.headers.origin!=='https://'+req.headers.host&&!(req.headers.host==='admin.trryapparel.com'&&req.headers.origin==='https://pos.trryapparel.com'))) return standardHandler(req,res);
 if(!cachedHandler){
  try{
   const {data,error}=await createServerSupabaseClient().rpc(keyRpc);
   if(!error && typeof data==='string' && /^[0-9a-f]{64}$/.test(data))cachedHandler=employeeHandler({...config,secret:data});
  }catch{
   // Fail closed without disclosing any credentials or server responses.
  }
 }
 return (cachedHandler||standardHandler)(req,res);
}
export const localEmployeeAccess=employeeHandler({...config,local:true});
