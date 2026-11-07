import assert from 'node:assert/strict';
import {normalizeOptionalPhone} from '../server/src/validation.js';

for(const phone of ['9876543210','+91 98765 41001','(212) 555-0123','+44.20.7946.0958'])
 assert.equal(normalizeOptionalPhone(phone),phone);

assert.equal(normalizeOptionalPhone(undefined),'');
for(const phone of ['call-me-123','12345','1234567890123456','++1234567','123 4567a'])
 assert.throws(()=>normalizeOptionalPhone(phone),{status:400,code:'VALIDATION_ERROR'});

console.log('PASS: optional customer phone normalization accepts supported formats and rejects invalid values.');
