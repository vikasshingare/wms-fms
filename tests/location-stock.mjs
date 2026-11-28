import assert from 'node:assert/strict';
import {query,pool} from '../server/src/db.js';
const base=process.env.TEST_API_URL;
if(!base||new URL(base).port!=='4001'||!/^service360_test_\d+$/.test(process.env.DB_NAME))throw Error('Use isolated test runner');
async function req(path,body,token,status=200){const response=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await response.json();assert.equal(response.status,status,JSON.stringify({path,data}));return data;}
try {
 const admin=(await req('/auth/login',{email:'admin@service360.local',password:'Service360!'})).token;
 const master=body=>req('/inbound/masters',body,admin,201);
 const wh=await master({kind:'WAREHOUSE',code:'STOCK-WH',name:'Stock warehouse',region:'North'});
 const zone=await master({kind:'ZONE',code:'STOCK-Z',name:'Stock zone',warehouse_id:wh.id});
 const bin=await master({kind:'PALLET',code:'R1-P1-L0',name:'Test bin',parent_id:zone.id,capacity:100});
 const other=await master({kind:'HUB',code:'STOCK-HUB',name:'Other hub',region:'South'});
 const otherZone=await master({kind:'ZONE',code:'OTHER-Z',name:'Other zone',warehouse_id:other.id});
 const otherBin=await master({kind:'PALLET',code:'R1-P1-L0',name:'Same code other hub',parent_id:otherZone.id,capacity:100});
 for(let i=0;i<26;i++)await query('INSERT INTO assets(serial,product_id,status,location_id) VALUES (?,1,?,?)',[`STOCK-${String(i).padStart(3,'0')}`,i===24?'EXPECTED':i===25?'IN_TRANSIT':'AVAILABLE',bin.location_id]);
 await query("INSERT INTO assets(serial,product_id,status,location_id) VALUES ('OTHER-HUB-SECRET',1,'AVAILABLE',?)",[otherBin.location_id]);
 // Legacy masters can reference the same physical location: never multiply stock rows.
 await query("INSERT INTO inbound_masters(kind,code,name,warehouse_id,parent_id,location_id,capacity) VALUES ('PALLET','LEGACY-ALIAS','Legacy duplicate',?,?,?,100)",[wh.id,zone.id,bin.location_id]);
 const endpoint=`/inbound/masters/${bin.id}/stock`;
 const first=await req(endpoint,null,admin);assert.equal(first.total,24);assert.equal(first.rows.length,10);assert.equal(first.pages,3);assert.equal(first.summary[0].qty,24);assert(first.rows.every(r=>r.location_code==='R1-P1-L0'&&r.zone_code==='STOCK-Z'));
 const second=await req(endpoint+'?page=2&page_size=10',null,admin);assert.equal(second.rows.length,10);assert(!second.rows.some(r=>first.rows.some(f=>f.id===r.id)));
 const last=await req(endpoint+'?page=999&page_size=10',null,admin);assert.equal(last.page,3);assert.equal(last.rows.length,4);
 const filtered=await req(endpoint+'?search=STOCK-003',null,admin);assert.equal(filtered.total,1);assert.equal(filtered.rows[0].product_barcode,'STOCK-003');assert.equal(filtered.summary[0].qty,24);
 const empty=await req(endpoint+'?search=not-found',null,admin);assert.equal(empty.total,0);assert.equal(empty.page,1);assert.equal(empty.rows.length,0);
 for(const id of [wh.id,zone.id])assert.equal((await req(`/inbound/masters/${id}/stock`,null,admin)).total,24);
 await req(endpoint+'?page=0',null,admin,400);await req(endpoint+'?page_size=1000',null,admin,400);
 await req('/users',{name:'Scoped stock operator',email:'stock-scope@test.local',password:'TestPassword123!',role:'WAREHOUSE_OPERATOR',location_id:wh.location_id,region:'North'},admin,201);
 const operator=(await req('/auth/login',{email:'stock-scope@test.local',password:'TestPassword123!'})).token;
 assert.equal((await req(endpoint,null,operator)).total,24);
 await req(`/inbound/masters/${otherBin.id}/stock`,null,operator,404);
 for(const email of ['rahul@service360.local','customer@service360.local']){const token=(await req('/auth/login',{email,password:'Service360!'})).token;await req(endpoint,null,token,403)}
 await req(endpoint,null,null,401);
 console.log('PASS: location stock pagination, totals, search, warehouse/zone aggregation, shipped/expected exclusions, duplicate bin names and warehouse/customer/FSE isolation.');
} finally {await pool.end()}
