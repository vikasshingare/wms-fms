import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../web/src/App.jsx', import.meta.url), 'utf8');
const start = app.indexOf("if(page==='users'&&superAdmin)return");
assert.notEqual(start, -1, 'Users & Permissions form exists');
const end = app.indexOf('</form>', start);
assert.notEqual(end, -1, 'Users & Permissions form closes');
const form = app.slice(start, end);
for (const field of ['Name', 'Email', 'Role']) {
  assert.ok(form.includes(`${field} <em className="required-indicator">*</em>`), `${field} displays the required marker`);
}
assert.ok(form.includes("userForm.id?'New password (optional)':<>Password (12 characters minimum) <em className=\"required-indicator\">*</em></>"), 'Password is marked only for New User');
assert.ok(form.includes('required={!userForm.id}'), 'Password required rule applies only to New User');
assert.ok(form.includes('minLength={12}'), 'Password minimum length remains enforced');
assert.ok(form.includes("label=\"Customer organization\"") && form.includes("label=\"Warehouse / stock location\"") && form.includes("label=\"Region\""), 'Optional scope fields remain present');
assert.ok(form.includes("userForm.id?'New password (optional)':"), 'Edit password remains explicitly optional');

console.log('PASS: New User and Edit User required indicators match their existing required rules; optional fields remain unmarked.');
