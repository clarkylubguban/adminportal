import assert from 'node:assert/strict';
import {dailyInsights,shift} from '../src/retailInsights.js';
const keys=Array.from({length:15},(_,i)=>shift('2026-12-22',i));
const sale=(i,t,total)=>({completed_at:keys[i]+'T'+t+':00+08:00',total});
const input=[sale(0,'12:00',100),sale(7,'12:00',150),sale(7,'17:00',150),sale(14,'12:00',180),
 {historical:true,dateKey:keys[7],total:460},{isRefund:true,created_at:keys[7]+'T07:00Z',total:-20},
 sale(2,'14:00',19172),sale(9,'14:00',500)];
const run=t=>dailyInsights(keys,input,new Date(keys[14]+'T'+t+':00+08:00'));
const rows=run('13:00'),last=rows.get(keys[14]),prior=rows.get(keys[7]);
assert.equal(last.growth,20);
assert.equal(prior.growth,200);
assert.equal(prior.net,740);
assert.equal(prior.basket,150);
assert.equal(last.avg,1240/7);
assert.equal(rows.get(keys[2]).basket,null);
assert.equal(rows.get(keys[9]).growth,undefined);
assert.equal(rows.get(keys[0]).avg,undefined);
assert.equal(run('19:00').get(keys[14]).growth,-40);
assert.equal(run('09:00').get(keys[14]).growth,undefined);
assert.equal(last.prev.count,1);
console.log('11 comparison, refund, history, cutoff and month-boundary checks passed');
