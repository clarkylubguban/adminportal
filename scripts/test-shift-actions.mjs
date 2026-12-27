import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {listAssignmentUsers} from "../api/_lib/adminAssignments.js";
const rows=["admin","staff","owner"].map(role=>({user_id:role,role,is_active:true,display_name:role}));
const db={from(){return this},select(){return this},eq(){return this},or(){return this},in(){return {data:rows}}};
const admin=await listAssignmentUsers(db,{role:"admin",userId:"admin"},{includeReviewers:true});
assert.deepEqual(admin.users.map(x=>x.role),["staff"]);
assert.deepEqual(admin.reviewers.map(x=>x.role),["owner","admin"]);
assert.deepEqual((await listAssignmentUsers(db,{role:"staff",userId:"staff"},{includeReviewers:true})).reviewers,[]);
const source=readFileSync("src/main.js","utf8");
const functions=["openTaskDetail","runTaskCommand","upsertTaskRecord","applyTaskCommandResponse","getEligibleReviewerUsers","getPrimaryTaskAction"];
const snippet=functions.map(name=>{
 const start=source.search(new RegExp("^(async )?function "+name+"\\(","m"));
 assert.ok(start>=0);
 return source.slice(start,source.indexOf("\n}",start)+2);
}).join("\n");
const before={id:"qa",version:2,allowedActions:["START_WORK"]};
const after={id:"qa",version:3,allowedActions:["SUBMIT_FOR_REVIEW"]};
let resolve,reads=0;
const ctx=vm.createContext({
 adminUser:{role:"admin"},taskReviewers:admin.reviewers,adminAuthSession:{},myTasks:[before],workboardTasks:[],
 taskCommandState:"idle",taskDetailRequest:0,taskWriteEpoch:0,selectedTaskId:null,selectedTaskDetail:null,
 render(){},syncMyTasksTimerTick(){},seedTaskFormFromDetail(){},createIdempotencyKey(){return "qa"},
 sortMyTasks:x=>x,sortWorkboardTasks:x=>x,startTaskWork:()=>new Promise(r=>resolve=r),
 getTaskDetail:async()=>{reads++;return {task:before}}
});
vm.runInContext(snippet,ctx);
assert.equal(ctx.getEligibleReviewerUsers().length,2);
const start=ctx.runTaskCommand("qa","start");
const open=ctx.openTaskDetail("qa");
assert.equal(reads,0);
resolve({task:after});
await Promise.all([start,open]);
assert.equal(reads,1);
assert.equal(ctx.getPrimaryTaskAction(ctx.selectedTaskDetail.task),"SUBMIT_FOR_REVIEW");
assert.equal(ctx.myTasks[0].version,3);
console.log("Reviewer isolation and delayed Start / stale drawer response passed");
