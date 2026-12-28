import assert from 'node:assert/strict';
import {authenticateTaskRequest} from '../api/_lib/taskApi.js';
import {assignToday} from '../src/employeeTeam.js';

delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const request = {headers:{authorization:'Bearer session-a'}};
let profile = {id:'profile',user_id:'actor',role:'admin',is_active:true,is_test:false};
const caller = {
  auth:{getUser:async token=>({data:{user:token==='session-a'?{id:'actor'}:null}})},
  from(name){assert.equal(name,'admin_users');return this},
  select(fields){assert.ok(fields.includes('is_test'));return this},
  eq(field,value){assert.equal(field,'user_id');assert.equal(value,'actor');return this},
  async maybeSingle(){return {data:profile}}
};
const verify=req=>authenticateTaskRequest(req,{callerClient:caller});
await assert.rejects(verify({headers:{}}),{status:401});
await assert.rejects(verify({headers:{authorization:'Bearer invalid'}}),{status:401});
const ctx=await verify(request);
assert.equal(ctx.authClient,caller);
assert.equal(ctx.callerClient,caller);
profile.is_test=true;
await assert.rejects(verify(request),{status:403});
profile.is_test=false;
profile.is_active=false;
await assert.rejects(verify(request),{status:403});
const original=globalThis.fetch;
try {
  const requests=[];
  globalThis.fetch=async (path,opts)=>{
    requests.push([path,opts.headers.Authorization,opts.headers['Idempotency-Key']]);
    if(requests.length===2)return Response.json({ok:false,error:{message:'Expired'}},{status:401});
    return Response.json({ok:true,task:{id:'id',status:requests.length===1?'DRAFT':'TO_DO',version:1,assignedUserId:'staff'}});
  };
  const job={key:'qa',payload:{assignedUserId:'staff',reviewerUserId:'actor'}};
  let count=0;
  const session=()=>({access_token:'session-'+(++count)});
  await assert.rejects(assignToday(job,session),{status:401});
  await assignToday(job,session);
  assert.deepEqual(requests.map(r=>r.slice(1)),[['Bearer session-1','qa'],['Bearer session-2','qa-assign'],['Bearer session-3','qa-assign']]);
  assert.equal(requests.filter(r=>r[0]==='/api/tasks').length,1);
} finally {globalThis.fetch=original}
console.log('PASS task auth, account restrictions, refreshed session and single-draft retry');
