import assert from 'node:assert/strict';
import {quoteLines,restoreMixed} from '../src/mixedQuote.js';
import {placementRecord} from '../src/placementCosting.js';
const keys=['S','M','L','XL','2XL','3XL','4XL'];
const groups=[
 {name:'Reductive Cotton',sizes:[1,2,3,2,2,0,0],cost:'142',sell:'390'},
 {name:'Boxtee',sizes:[0,1,1,1,2,1,0],cost:'222',sell:'490'},
 {name:'Oversize',sizes:[0,0,1,1,1,0,2],cost:'237',sell:'520'}
].map(g=>({...g,color:'Black'}));
const setup={cost:'0',sell:'0'},label='Center chest · DTF print';
const prints=[{label,target:-1,checked:true,cost:'25',sell:'0'}];
const q=quoteLines(groups,keys,prints,setup);
assert.deepEqual([q.pcs,q.cost,q.total],[21,446200,944000]);
const item={id:'TRY-POS-MIXED',quoteStatus:'pending',qty:21,message:'Garment — T-shirt\nQuantity — 21\n1. Center chest · DTF print · Individual\nSize — 11 × 16 in',quoteBreakdown:q.breakdown,quotedAmount:q.total/100};
assert(placementRecord(item,q.lines));
const saved=restoreMixed(item,{checks:[true,true,true],costsCents:q.lines.map(l=>l.cost)},keys,[label]);
assert.equal(quoteLines(saved.groups,keys,saved.prints,saved.setup).breakdown,q.breakdown);
prints[0].target=1;
const selected=quoteLines(groups,keys,prints,{cost:'20',sell:'100'});
assert.deepEqual([selected.lines[3].qty,selected.cost,selected.total],[6,410700,954000]);
console.log('Mixed quote round trip passed');
