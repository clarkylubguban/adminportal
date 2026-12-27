import assert from 'node:assert/strict';
import {estimate} from '../src/employeeShift.js';
const day = date=>({date,in:date+'T01:00Z',out:date+'T09:00Z'});
const days=[day('2026-12-16'),day('2026-12-20'),{in:'2026-12-22T01:00Z',out:null}];
assert.deepEqual(estimate(days,[{effective:'2026-12-15',amount:500},{effective:'2026-12-20',amount:550}]),{count:2,open:1,hours:16,amount:1050,missing:0});
assert.equal(estimate(days,[]).missing,2);
