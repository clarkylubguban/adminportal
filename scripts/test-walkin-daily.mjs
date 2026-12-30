import assert from 'node:assert/strict';
import {placementRecord} from '../src/placementCosting.js';
import {buildProductionSlip} from '../src/productionJobSlip.js';
import {quoteLines} from '../src/mixedQuote.js';
import {productionDepositMet, nativeOrderPaymentFullyConfirmed, nativeOrderReleaseRequirementsMissing, depositCents} from '../src/shared/nativeOrderStatus.js';

for (const [garment,service,blank] of [['T-shirt','DTF print',142],['Polo shirt','Embroidery',210],['T-shirt','Screen print',142]]) {
 for (const supply of ['TRRY','Customer']) {
  const message = [
   'Garment — '+garment,'Supplied by — '+supply,'Fabric — Not specified','Color — Black',
   'Sizes — M × 21','Quantity — 21 pcs','1. Center chest · '+service+' · Individual',
   'Size — 4 × 4 in','Colors — Black','Personalized — No','Artwork — Send later','Deadline — 2027-01-15'
  ].join('\n');
  const item = {id:'TRY-POS-QA',message,qty:21,dueDate:'2027-01-15',productDesc:garment};
  const record=placementRecord(item,[]);
  const own=supply==='Customer';
  assert.equal(record.serviceOnly,own);
  assert.equal(record.billLabel,own?service+' only (customer-supplied '+garment+')':garment);
  const q=quoteLines([{name:garment,color:'Black',sizes:[21],cost:String(own?0:blank),sell:'390'}],['M'],
    [{label:service,target:-1,cost:'25',sell:'0'}],{cost:'0',sell:'0'});
  assert.equal(q.cost,2100*(25+(own?0:blank)));
  assert.equal(q.total,819000);
  assert.equal(depositCents(q.total/100),573300);
  const rows=record.labels.map((label,i)=>({item:i?label:record.billLabel,qty:i===2?1:21,unit:i===2?'service':'pcs',price:i?'0.00':'390.00'}));
  item.quoteBreakdown=rows.map(r=>[r.item,r.qty+' '+r.unit,'PHP '+r.price,'PHP '+(r.price*r.qty).toFixed(2)].join(' | ')).join('\n');
  assert.ok(placementRecord(item,rows));
  assert.ok(placementRecord(item,[{...rows[0],item:garment},...rows.slice(1)]));
  assert.ok(!placementRecord(item,[{...rows[0],item:'Unknown'},...rows.slice(1)]));
  const facts={...item,artworkStatus:'approved',assignedStaff:'QA',quotedAmount:8190,paymentStatus:'partially_paid',paymentVerifiedAmount:5733};
  assert.ok(!productionDepositMet({...facts,paymentVerifiedAmount:5732.99}));
  assert.deepEqual(nativeOrderReleaseRequirementsMissing(facts),[]);
  assert.ok(!nativeOrderPaymentFullyConfirmed(facts));
  assert.ok(nativeOrderPaymentFullyConfirmed({...facts,paymentStatus:'paid',paymentVerifiedAmount:8190}));
  const paid={...facts,paymentStatus:'paid',paymentVerifiedAmount:8190};
  assert.ok(!nativeOrderPaymentFullyConfirmed({...paid,paymentConfirmedAmount:5733}));
  assert.ok(!nativeOrderPaymentFullyConfirmed({...paid,paymentVerifiedAmount:8191}));
  assert.ok(!nativeOrderPaymentFullyConfirmed({...paid,quotedAmount:null,amountDue:8190}));
  assert.ok(nativeOrderReleaseRequirementsMissing({...paid,quotedAmount:null}).includes('confirmed payment'));
  assert.ok(!productionDepositMet({...facts,quotedAmount:8190.01}));
  assert.ok(productionDepositMet({...facts,quotedAmount:8190.01,paymentVerifiedAmount:5733.01}));
  const opts={ref:'QA',inquiryRef:item.id,assigned:'QA',released:true,gateClear:true};
  assert.equal(buildProductionSlip(item,{...opts,gateClear:false}),null);
  const slip=buildProductionSlip(item,opts);
  assert.equal(slip.data.supply,supply);
  assert.equal(slip.data.placements[0].service,service);
  assert.ok(!JSON.stringify(slip).includes('8190'));
 }
}
console.log('Daily walk-in costing and production slip checks passed');
