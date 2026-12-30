import assert from 'node:assert/strict';
import {applyExtras,unpack} from '../src/quoteExtras.js';
import {compareStock,replacements} from '../src/blankStock.js';
import {placementRecord} from '../src/placementCosting.js';
const fees=[{type:'Layout fee',sell:'300',cost:'100'},{type:'Digitizing fee',sell:'500',cost:'200'}];
const q={total:550000,cost:280000,lines:[{}, {}, {}],breakdown:'Polo shirt | 10 pcs | PHP 550.00 | PHP 5500.00\nLeft chest · Embroidery | 10 pcs | PHP 0.00 | PHP 0.00\nSetup fee | 1 service | PHP 0.00 | PHP 0.00'};
applyExtras(q,fees,false,n=>Number(n)*100);
assert.equal(q.total,630000);
assert.equal(q.cost,310000);
assert.equal(q.lines.length,4);
const saved=unpack({quoteBreakdown:q.breakdown,quotedAmount:6300},{costsCents:[20000,8000,10000,20000],checks:[true]},false);
assert.equal(saved.base.quotedAmount,'5500.00');
assert.deepEqual(saved.extras.map(x=>x.sell),['300.00','500.00']);
for(const service of ['Layout','Digitizing']){
 const item={id:'TRY-POS-SAMPLE',qty:'2 pcs',message:'TRRY · Walk-in inquiry · For review\nService — '+service+'\nQuantity — 2 design(s)'};
 assert.equal(placementRecord(item,[]).standalone,true);
 const q={lines:[{},{}],total:60000,cost:10000,breakdown:service+' | 2 pcs | PHP 300.00 | PHP 600.00\nSetup fee | 1 service | PHP 0.00 | PHP 0.00'};
 applyExtras(q,[],true,n=>Number(n)*100);
 assert.equal(q.breakdown,service+' | 2 service | PHP 300.00 | PHP 600.00');
}
const stock=['Boxtee','Oversize'].flatMap(model=>['M','L'].map(size=>({model,color:'black',size,available:model==='Boxtee'?3:8})));
const rows=[{name:'Boxtee',color:'Black',sizes:{M:5,L:6}}];
const offers=(g,s)=>replacements(compareStock(g,s),s);
assert.deepEqual(offers(rows,stock),[{model:'Boxtee',alt:'Oversize'}]);
assert.deepEqual(offers(rows,stock.slice(1)),[]);
assert.deepEqual(offers(rows,stock.slice(0,-1)),[]);
assert.deepEqual(offers([...rows,{name:'Oversize',color:'Black',sizes:{L:3}}],stock),[]);
assert.deepEqual(offers([...rows,...rows],stock),[]);
console.log('PASS itemized fees, standalone and complete variant coverage');
