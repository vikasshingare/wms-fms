import assert from 'node:assert/strict';
import {pool,query,transaction} from '../server/src/db.js';
import {unifyWarehouses} from '../server/src/warehouse-unification.js';
const base=process.env.TEST_API_URL;if(!base||new URL(base).port!=='4001'||!/^service360_test_\d+$/.test(process.env.DB_NAME))throw Error('Use isolated test runner');
async function req(path,body,token,status=200){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();assert.equal(r.status,status,JSON.stringify({path,data}));return data}
try{
 const token=(await req('/auth/login',{email:'admin@service360.local',password:'Service360!'})).token;
 const wh=await req('/inbound/masters',{kind:'WAREHOUSE',code:'SAME',name:'Warehouse',region:'North'},token,201);
 const location=(await query("INSERT INTO locations(code,name,type,region) VALUES ('LEGACY-HUB','Legacy stock','HUB','North')")).insertId;
 const hub=(await query("INSERT INTO inbound_masters(kind,code,name,location_id,region,location_type) VALUES ('HUB','SAME','Legacy master',?,'North','HUB')",[location])).insertId;
 const zone=await req('/inbound/masters',{kind:'ZONE',code:'LEGACY-Z',name:'Legacy zone',warehouse_id:hub},token,201);
 const bin=await req('/inbound/masters',{kind:'PALLET',code:'R1-P1-L0',name:'Legacy bin',warehouse_id:hub,parent_id:zone.id,capacity:100},token,201);
 await query("INSERT INTO assets(serial,product_id,status,location_id) VALUES ('LEGACY-STOCK',1,'AVAILABLE',?)",[location]);
 const asn=await req('/asns',{warehouse_id:hub,invoice_no:'LEGACY-ASN',lines:[{product_id:1,expected_qty:1}]},token);
 const result=await transaction(c=>unifyWarehouses(c));assert(result.converted.includes(hub));
 const [converted]=await query('SELECT * FROM inbound_masters WHERE id=?',[hub]);assert.equal(converted.kind,'WAREHOUSE');assert.equal(converted.code,'SAME-WH-'+hub);assert.equal(converted.location_id,location);
 assert.equal((await query('SELECT type FROM locations WHERE id=?',[location]))[0].type,'STAGING');
 assert.equal((await query("SELECT location_id FROM assets WHERE serial='LEGACY-STOCK'"))[0].location_id,location);
 assert.equal((await query('SELECT warehouse_id FROM inbound_masters WHERE id=?',[bin.id]))[0].warehouse_id,hub);
 assert.equal((await query('SELECT warehouse_id FROM asns WHERE id=?',[asn.id]))[0].warehouse_id,hub);
 assert.equal((await query('SELECT kind FROM inbound_masters WHERE id=?',[wh.id]))[0].kind,'WAREHOUSE');
 const options=await req('/outbound/options',null,token);assert(options.sources.some(r=>r.id===hub));assert(options.bins.some(r=>r.id===location&&r.warehouse_id===hub));
 const again=await transaction(c=>unifyWarehouses(c));assert.equal(again.converted.length,0);assert.equal(again.created.length,0);
 const compatibility=await req('/inbound/masters',{kind:'HUB',code:'OLD-CLIENT',name:'Old client warehouse',region:'North'},token,201);assert.equal(compatibility.kind,'WAREHOUSE');
 assert.equal((await req('/inbound/masters',null,token)).filter(r=>r.kind==='HUB').length,0);
 console.log('PASS: warehouse unification preserves IDs, physical stock, zone/bin and ASN mappings, duplicate codes, outbound stock, legacy requests and repeat migrations.');
}finally{await pool.end()}
