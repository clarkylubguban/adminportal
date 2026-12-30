import assert from 'node:assert/strict';
import { shirts,shirtSizes,validShirt,extended } from '../src/shared/plainShirt.js';
const msg='Garment — T-shirt\nSupplied by — TRRY\nSizes — S × 1, M × 3, L × 5, XL × 4, 2XL × 5, 3XL × 1, 4XL × 2';
const sizes=shirtSizes(msg,21);
assert.equal(sizes.length,7);
assert.deepEqual(shirts,{Softext:10500,'Reductive Cotton':14200,'Premium Cotton':19700,Boxtee:22200,Oversize:23700});
for(const [name,cents] of Object.entries(shirts)){
  const rows=sizes.map(s=>({...s,cents}));
  assert(validShirt({name,rows},msg,21,cents));
  assert.equal(extended(rows),21*cents);
  rows[6].cents+=500;
  assert(validShirt({name,rows},msg,21,cents+48));
  assert.equal(extended(rows),21*cents+1000);
  assert(!validShirt({name,rows},msg,21,cents));
  assert(!validShirt({name,rows},msg,20,cents+48));
  assert(!validShirt({name,rows},msg.replace('T-shirt','Cap'),21,cents+48));
  assert(!validShirt({name,rows},msg.replace('TRRY','Customer'),21,cents+48));
}
console.log('Plain shirt costs passed');
