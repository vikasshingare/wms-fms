import test from 'node:test';
import assert from 'node:assert/strict';
import {canTransition,quote,pin,positiveMoney,publicOffer,ADMIN_ROLES,marketplaceKind,merchantOwns} from '../src/marketplace-domain.js';
test('marketplace money uses integer paise with server-side tax rounding',()=>{
 assert.deepEqual(quote({price_paise:10001,tax_bps:1800}),{base_paise:10001,tax_paise:1800,total_paise:11801,currency:'INR'});
 for(const invalid of [-1,0.01,Infinity,NaN,'100',null,100000001])assert.throws(()=>positiveMoney(invalid));
 assert.equal(positiveMoney(0),0);
});
test('PIN matching preserves exact six-digit Indian postal values',()=>{
 assert.equal(pin('400001'),'400001');for(const invalid of ['040001','40000','4000010','400 001',null])assert.throws(()=>pin(invalid));
});
test('execution status cannot skip arrival, restart cancelled work or close without OTP',()=>{
 for(const [from,to] of [['ASSIGNED','EN_ROUTE'],['EN_ROUTE','ARRIVED'],['ARRIVED','IN_PROGRESS'],['IN_PROGRESS','ON_HOLD'],['ON_HOLD','IN_PROGRESS'],['IN_PROGRESS','COMPLETION_PENDING_OTP']])assert.equal(canTransition(from,to),true);
 for(const [from,to] of [['ASSIGNED','IN_PROGRESS'],['SEARCHING','CLOSED'],['IN_PROGRESS','CLOSED'],['COMPLETION_PENDING_OTP','CLOSED'],['CANCELLED','ASSIGNED'],['CLOSED','IN_PROGRESS']])assert.equal(canTransition(from,to),false);
});
test('offer projection is a whitelist, including fields added to bookings in future',()=>{
 const projected=publicOffer({id:'booking',offer_id:'offer',city:'Mumbai',pincode:'400001',total_paise:10000,address:'PRIVATE',merchant_id:7,professional_id:8,idempotency_key:'PRIVATE',payload_hash:'PRIVATE',phone:'PRIVATE',future_sensitive_data:'PRIVATE'});
 assert.equal(projected.offer_id,'offer');assert.equal(projected.pincode,'400001');assert.ok(!JSON.stringify(projected).includes('PRIVATE'));
});
test('marketplace administration does not inherit warehouse, customer or auditor writes',()=>{
 for(const role of ['WAREHOUSE_OPERATOR','WAREHOUSE_MANAGER','CUSTOMER_USER','FIELD_ENGINEER','AUDITOR','REGIONAL_MANAGER'])assert.equal(ADMIN_ROLES.includes(role),false);
});
test('customer roles are Merchant identities; a customer ID alone grants no Merchant role',()=>{
 assert.equal(marketplaceKind({role:'customer'}),'MERCHANT');assert.equal(marketplaceKind({role:'CUSTOMER_ADMIN'}),'MERCHANT');
 assert.equal(marketplaceKind({role:'FIELD_ENGINEER',customer_id:1}),'SERVICE_MAN');assert.equal(marketplaceKind({role:'AUDITOR',customer_id:1}),null);
});
test('booking access follows its saved customer organization, including after creator reassignment',()=>{
 const b={merchant_id:1,customer_id:10};assert.equal(merchantOwns({id:2,role:'CUSTOMER_USER',customer_id:10},b),true);
 assert.equal(merchantOwns({id:1,role:'CUSTOMER_USER',customer_id:20},b),false);assert.equal(merchantOwns({id:2,role:'FIELD_ENGINEER',customer_id:10},b),false);
});
test('unmapped historical bookings retain creator-only access without guessing an organization',()=>{
 const b={merchant_id:1,customer_id:null};assert.equal(merchantOwns({id:1,role:'CUSTOMER_USER',customer_id:10},b),true);
 assert.equal(merchantOwns({id:2,role:'CUSTOMER_USER',customer_id:10},b),false);assert.equal(merchantOwns({id:1,role:'CUSTOMER_USER',customer_id:null},b),false);
});
