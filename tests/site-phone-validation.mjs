import assert from 'node:assert/strict';
import {validateIndianMobile} from '../server/src/validation.js';

for (const phone of ['9876543210', '6123456789', '+919876543210']) {
  assert.equal(validateIndianMobile(phone), phone);
}

for (const phone of [
  '',
  '1234567890',
  '987654321',
  '09876543210',
  '+911234567890',
  '+91 9876543210',
  '98765-43210',
  '98765abc10',
  '++919876543210',
]) {
  assert.throws(() => validateIndianMobile(phone), {
    status: 400,
    code: 'VALIDATION_ERROR',
  });
}

console.log('PASS: Add Site mobile validation accepts 10-digit Indian mobiles and optional +91; invalid input is rejected.');
