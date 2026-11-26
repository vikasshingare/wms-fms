import assert from 'node:assert/strict';
const base=process.env.TEST_API_URL;if(!base||new URL(base).port!=='4001')throw Error('Use isolated test runner');
async function req(app,path,body,token,status=200){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(app?{'X-Service360-App':app}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();assert.equal(r.status,status,JSON.stringify({app,path,data}));return data;}
const login=(app,email='admin@service360.local',password='Service360!')=>req(app,'/auth/login',{email,password});
const service=await login('service360'),warehouse=await login('wms');
const s=await req('service360','/bootstrap',null,service.token),w=await req('wms','/bootstrap',null,warehouse.token);
assert.equal(s.application,'service360');assert.equal(w.application,'wms');assert.ok(s.work_orders.length);assert.equal(w.work_orders.length,0);assert.equal(s.asns.length,0);assert.equal(s.cartons.length,0);assert.ok(w.asns.length);assert.equal(w.checklist_templates.length,0);
await req('wms','/fsm',null,warehouse.token,403);await req('wms','/work-orders',null,warehouse.token,403);
await req('wms','/mobile/tasks',null,warehouse.token,403);
await req('service360','/outbound/transfers',null,service.token,403);
await req('service360','/inbound/masters',null,service.token,403);await req('service360','/asns',null,service.token,403);
await req('wms','/bootstrap',null,service.token,403);await req('service360','/bootstrap',null,warehouse.token,403);
// Removing/changing the app header cannot widen a bound session.
await req(null,'/inbound/masters',null,service.token,403);await req(null,'/fsm',null,warehouse.token,403);
await req('service360','/auth/refresh',{refresh_token:warehouse.refresh_token},null,403);
const next=await req('wms','/auth/refresh',{refresh_token:warehouse.refresh_token});assert.ok(next.token);
await req('wms','/inbound/masters',null,next.token);await req(null,'/fsm',null,next.token,403);
await req('service360','/auth/logout',{},service.token);await req('service360','/auth/me',null,service.token,401);await req('wms','/auth/me',null,next.token);
await req('wms','/auth/login',{email:'rahul@service360.local',password:'Service360!'},null,403);
await req('wms','/auth/login',{email:'customer@service360.local',password:'Service360!'},null,403);
const fse=await login('service360','rahul@service360.local');const f=await req('service360','/bootstrap',null,fse.token);assert.ok(f.work_orders.every(x=>x.engineer_id===f.user.id));await req('service360','/transfers',null,fse.token);
const legacy=await login(null);await req(null,'/users',{name:'Warehouse operator',email:'split-wh@qa.test',password:'Warehouse123!',role:'WAREHOUSE_OPERATOR',location_id:2},legacy.token,201);
await req('service360','/auth/login',{email:'split-wh@qa.test',password:'Warehouse123!'},null,403);
const whUser=await login('wms','split-wh@qa.test','Warehouse123!');const inventory=await req('wms','/bootstrap',null,whUser.token);assert.ok(inventory.assets.every(a=>a.location_id===2));
await req('unknown','/auth/login',{email:'admin@service360.local',password:'Service360!'},null,400);
console.log('PASS: separate application sessions, app-bound refresh, independent logout, role gates, domain endpoints, bootstrap separation and shared warehouse/engineer handover.');
