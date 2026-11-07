import assert from 'node:assert/strict';
import {required} from '../server/src/db.js';

for(const label of ['Industry','Contact name']){
 assert.equal(required(` ${label} value `,label),`${label} value`);
 for(const value of ['', '   ', '\t\n'])
  assert.throws(()=>required(value,label),error=>error.status===400&&error.message===`${label} is required`);
}

console.log('PASS: Industry and Contact name reject empty and whitespace-only values and normalize valid input.');
