import {saveCity,validateGeography} from './geography.js';
import {Router} from 'express';
import {randomBytes,createHash} from 'node:crypto';
import {parse} from 'csv-parse/sync';
import bcrypt from 'bcryptjs';
import {query,transaction,required,int,fail} from './db.js';
import {hasPermission,permittedLocations,assertLocation} from './authorization.js';
import {audit,getWork} from './data.js';
import {createWork,assignWork,workTypes} from './work-orders.js';
import {normalizeOptionalPhone} from './validation.js';
import {saveState,mountStateImport} from './state-master.js';

export const fsmRouter=Router();
export const masterKinds=['REGION','RE_LOCATION','STATUS','REMARK','MACHINE_TYPE','SERVICE_PROVIDER','MODEL','CLIENT','REPAIR_CENTRE','VENDOR','ACCESSORY','PAPER_ROLL'];
const workflowStates=['CREATED','ASSIGNED','ACCEPTED','EN_ROUTE','CHECKED_IN','IN_PROGRESS','PENDING','COMPLETED','QC_PENDING','CLOSED','CANCELLED','REOPENED'];
function ops(user){if(['engineer','customer'].includes(user.role))fail('Operations access required',403);}
function permit(user,p){if(!hasPermission(user,p))fail('Permission denied',403);}
function text(value,label,max=180,mandatory=false){const s=String(value??'').trim();if(mandatory&&!s)fail(`${label} is required`);if(s.length>max)fail(`${label} exceeds ${max} characters`);return s;}
function code(value,label,max=60){const s=text(value,label,max,true).toUpperCase();if(!/^[A-Z0-9][A-Z0-9._/-]*$/.test(s))fail(`${label} must use letters, digits, dots, slashes, underscores or hyphens`);return s;}
async function saveLocality(table,id,column,b,c){if(!Object.hasOwn(b,'locality'))return;const locality=text(b.locality,'Locality',180);await query(`UPDATE ${table} SET locality=? WHERE ${column}=?`,[locality,id],c);}
const active=value=>value===false||value===0?0:1;
const optionalId=(value,label)=>value==null||value===''?null:int(value,label);
function pin(value){const s=text(value,'PIN code',6);if(s&&!/^\d{6}$/.test(s))fail('PIN code must have 6 digits');return s;}
async function one(table,id,label,c,enabled=true){const [row]=await query(`SELECT * FROM ${table} WHERE id=?`,[int(id,label)],c);if(!row||(enabled&&row.active===0))fail(`${label} is unavailable`);return row;}
async function bank(id,c){const row=await one('customers',id,'Bank',c,false);if(row.organization_type!=='BANK')fail('Select a registered bank customer');return row;}
async function geo(b,c){
 await validateGeography(b,c);
 const state=await one('service_states',b.state_id,'State',c);
 const city=await one('service_cities',b.city_id,'City',c);
 if(city.state_id!==state.id)fail('City does not belong to the selected state');
 return {state,city};
}
async function reference(id,kind,c,mandatory=false){
 if(!id){if(mandatory)fail(`Select ${kind.replaceAll('_',' ').toLowerCase()}`);return null;}
 const row=await one('fsm_masters',id,kind.replaceAll('_',' '),c);
 if(row.kind!==kind)fail(`Selected reference is not ${kind}`);
 return row;
}
const branchSelect=`SELECT s.*,c.name bank_name,c.code bank_code,st.name state_name,ct.name city_name,r.name region_name,cl.name client_name
 FROM sites s JOIN customers c ON c.id=s.customer_id LEFT JOIN service_states st ON st.id=s.state_id LEFT JOIN service_cities ct ON ct.id=s.city_id
 LEFT JOIN fsm_masters r ON r.id=s.region_id LEFT JOIN fsm_masters cl ON cl.id=s.client_id`;
async function visibleBranches(user,c){
 const allowed=await permittedLocations(user,c);
 const rows=await query(branchSelect+" WHERE c.organization_type='BANK' ORDER BY c.name,s.name",[],c);
 return allowed?rows.filter(row=>allowed.includes(row.location_id)):rows;
}

fsmRouter.use((req,res,next)=>{ops(req.user);next();});
fsmRouter.get('/',async(req,res)=>{
 const branches=await visibleBranches(req.user);
 const allowed=await permittedLocations(req.user);
 const bankIds=new Set(branches.map(b=>b.customer_id));
 const customers=await query('SELECT * FROM customers ORDER BY name');
 const banks=customers.filter(row=>row.organization_type==='BANK'&&(!allowed||bankIds.has(row.id)));
 const ids=new Set(banks.map(b=>b.id));
 const terminals=(await query(`SELECT t.*,b.name bank_name,s.name branch_name,s.branch_code,s.pincode,a.serial,a.product_id
  FROM service_terminals t JOIN customers b ON b.id=t.customer_id JOIN sites s ON s.id=t.site_id LEFT JOIN assets a ON a.id=t.asset_id ORDER BY t.id DESC`)).filter(t=>!allowed||branches.some(b=>b.id===t.site_id));
 const references=(await query('SELECT * FROM fsm_masters ORDER BY kind,name')).filter(m=>!allowed||!m.customer_id||ids.has(m.customer_id));
 const batches=(await query(`SELECT i.*,c.name bank_name,u.name imported_by FROM bank_import_batches i JOIN customers c ON c.id=i.customer_id JOIN users u ON u.id=i.created_by ORDER BY i.id DESC`)).filter(i=>!allowed||ids.has(i.customer_id));
 const fse=(await query(`SELECT u.id,u.name,u.email,u.role,u.region,u.location_id,u.skills,p.locality,p.state_id,p.city_id,p.region_id,st.name state_name,ct.name city_name,l.name stock_location
  FROM users u LEFT JOIN fsm_fse_profiles p ON p.user_id=u.id LEFT JOIN service_states st ON st.id=p.state_id LEFT JOIN service_cities ct ON ct.id=p.city_id LEFT JOIN locations l ON l.id=u.location_id WHERE u.role IN ('engineer','FIELD_ENGINEER') ORDER BY u.name`)).filter(u=>!allowed||allowed.includes(u.location_id));
 res.json({banks,customers:allowed?customers.filter(c=>ids.has(c.id)):customers,states:await query('SELECT * FROM service_states ORDER BY name'),cities:await query("SELECT c.* FROM service_cities c JOIN (SELECT id FROM service_cities WHERE source IS NULL UNION SELECT city_id FROM sites WHERE city_id IS NOT NULL UNION SELECT city_id FROM fsm_masters WHERE city_id IS NOT NULL UNION SELECT city_id FROM fsm_fse_profiles) used ON used.id=c.id ORDER BY c.name"),branches,references,terminals,batches,fse,masterKinds,workflowStates,serviceTypes:workTypes,geography_counts:(await query('SELECT (SELECT COUNT(*) FROM service_cities) cities,(SELECT COUNT(*) FROM geography_countries) countries'))[0]});
});

async function fseProfile(user,b,id,c){
 const {state,city}=await geo(b,c),region=await reference(b.region_id,'REGION',c,true);
 if(region.state_id!==state.id)fail('FSE region must belong to selected state');
 let userId=id;
 if(id){
  const account=await one('users',id,'FSE',c,false);if(!['engineer','FIELD_ENGINEER'].includes(account.role))fail('Select a field engineer');
  if(!account.location_id){const stock=await query("INSERT INTO locations(code,name,type,region) VALUES (?,?,'ENGINEER',?)",[`FSE-${randomBytes(8).toString('hex')}`,`${account.name} / Field stock`,region.name],c);account.location_id=stock.insertId;await query('UPDATE users SET location_id=? WHERE id=?',[stock.insertId,id],c);}
  if((await one('locations',account.location_id,'FSE stock',c,false)).type!=='ENGINEER')fail('FSE account must use a dedicated engineer stock location');
  await query('UPDATE users SET region=?,skills=? WHERE id=?',[region.name,text(b.skills||account.skills,'Skills',255),id],c);
  if(account.location_id)await query('UPDATE locations SET region=? WHERE id=?',[region.name,account.location_id],c);
  await query("INSERT INTO security_audit(action,user_id,metadata) VALUES ('PERMISSION_CHANGED',?,?)",[user.id,JSON.stringify({target_user_id:id,region:region.name,location_id:account.location_id})],c);
 }else{
  const name=text(b.name,'FSE name',120,true),email=text(b.email,'Email',160,true).toLowerCase(),password=required(b.password,'Password');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Enter a valid email');
  if(password.length<12)fail('Password must have at least 12 characters');
  const location=await query("INSERT INTO locations(code,name,type,region) VALUES (?,?,'ENGINEER',?)",[`FSE-${randomBytes(8).toString('hex')}`,`${name} / Field stock`,region.name],c);
  const result=await query("INSERT INTO users(name,email,password_hash,role,location_id,region,skills) VALUES (?,?,?,'FIELD_ENGINEER',?,?,?)",[name,email,await bcrypt.hash(password,12),location.insertId,region.name,text(b.skills,'Skills',255)],c);userId=result.insertId;
  await query("INSERT INTO security_audit(action,user_id,metadata) VALUES ('ROLE_CHANGED',?,?)",[user.id,JSON.stringify({target_user_id:userId,role:'FIELD_ENGINEER'})],c);
 }
 await query('INSERT INTO fsm_fse_profiles(user_id,state_id,city_id,region_id) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE state_id=VALUES(state_id),city_id=VALUES(city_id),region_id=VALUES(region_id)',[userId,state.id,city.id,region.id],c);
 await saveLocality('fsm_fse_profiles',userId,'user_id',b,c);
 await audit(c,user,'user',userId,id?'FSE_PROFILE_UPDATED':'FSE_CREATED',`Field engineer linked to ${state.name} / ${city.name} / ${region.name}`);
 return (await query('SELECT id,name,email,role,location_id,region FROM users WHERE id=?',[userId],c))[0];
}
fsmRouter.post('/fse',async(req,res)=>{permit(req.user,'users.write');res.status(201).json(await transaction(c=>fseProfile(req.user,req.body,null,c)));});
fsmRouter.post('/fse/:id/profile',async(req,res)=>{permit(req.user,'users.write');res.json(await transaction(c=>fseProfile(req.user,req.body,int(req.params.id,'FSE'),c)));});

async function saveBank(user,b,id,c){
 const name=text(b.name,'Bank name',180,true),contact=text(b.contact_name,'Contact name',120,true),phone=normalizeOptionalPhone(b.phone);
 const email=text(b.email,'Email',160);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Enter a valid email');
 const bankCode=code(b.code,'Bank code',40),sla=int(b.sla_hours||48,'SLA hours');
 let bankId=id;
 if(id){await one('customers',id,'Customer',c,false);await query("UPDATE customers SET code=?,name=?,industry='Banking',organization_type='BANK',contact_name=?,email=?,phone=?,sla_hours=? WHERE id=?",[bankCode,name,contact,email,phone,sla,id],c);}
 else{const result=await query("INSERT INTO customers(code,name,industry,organization_type,contact_name,email,phone,sla_hours) VALUES (?,?,'Banking','BANK',?,?,?,?)",[bankCode,name,contact,email,phone,sla],c);bankId=result.insertId;}
 await audit(c,user,'customer',bankId,id?'BANK_UPDATED':'BANK_CREATED',`${bankCode} bank customer saved`);
 return one('customers',bankId,'Bank',c,false);
}
fsmRouter.post('/banks',async(req,res)=>{permit(req.user,'master.write');res.status(201).json(await transaction(c=>saveBank(req.user,req.body,optionalId(req.body.customer_id,'Customer'),c)));});
fsmRouter.post('/banks/:id',async(req,res)=>{permit(req.user,'master.write');res.json(await transaction(c=>saveBank(req.user,req.body,int(req.params.id,'Bank'),c)));});

mountStateImport(fsmRouter);
for(const type of ['states','cities']){
 const label=type==='states'?'State':'City';
 const save=(user,b,id,c)=>type==='states'?saveState(user,b,id,c):saveCity(user,b,id,c);
 fsmRouter.post('/'+type,async(req,res)=>{permit(req.user,'master.write');res.status(201).json(await transaction(c=>save(req.user,req.body,null,c)));});
 fsmRouter.post('/'+type+'/:id',async(req,res)=>{permit(req.user,'master.write');res.json(await transaction(c=>save(req.user,req.body,int(req.params.id,label),c)));});
}

async function saveBranch(user,b,id,c){
 const owner=await bank(b.customer_id,c),{state,city}=await geo(b,c);
 const branchCode=code(b.branch_code,'Branch code'),name=text(b.name,'Branch/address name',180,true),address=text(b.address,'Address',255,true);
 if(id&&!pin(b.pincode)&&(await query('SELECT id FROM service_terminals WHERE site_id=? AND active=1 LIMIT 1',[id],c)).length)fail('A branch with registered TIDs must keep its PIN code',409);
 const region=await reference(b.region_id,'REGION',c),client=await reference(b.client_id,'CLIENT',c);
 if(region&&region.state_id!==state.id)fail('Region does not belong to this state');
 if(client&&client.customer_id!==owner.id)fail('Client belongs to another bank');
 const regionName=region?.name||state.name;
 const latitude=b.latitude==null||b.latitude===''?null:Number(b.latitude),longitude=b.longitude==null||b.longitude===''?null:Number(b.longitude);
 if((latitude===null)!==(longitude===null)||latitude!==null&&(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude < -90||latitude>90||longitude < -180||longitude>180))fail('Enter a valid latitude and longitude pair');
 let rowId=id,location;
 if(id){const old=await one('sites',id,'Branch',c,false);await assertLocation(user,old.location_id,c);if(old.customer_id!==owner.id)fail('A branch cannot be moved to another bank',409);location=old.location_id;}
 else{const physical=await query("INSERT INTO locations(code,name,type,region) VALUES (?,?,'SITE',?)",[`BR-${owner.id}-${randomBytes(7).toString('hex')}`,name,regionName],c);location=physical.insertId;}
 const values=[name,owner.id,address,city.name,regionName,text(b.contact_name,'Contact name',120),normalizeOptionalPhone(b.contact_phone),latitude,longitude,location,state.id,city.id,branchCode,pin(b.pincode),region?.id||null,client?.id||null,active(b.active)];
 if(id)await query('UPDATE sites SET name=?,customer_id=?,address=?,city=?,region=?,contact_name=?,contact_phone=?,latitude=?,longitude=?,location_id=?,state_id=?,city_id=?,branch_code=?,pincode=?,region_id=?,client_id=?,active=? WHERE id=?',[...values,id],c);
 else{const r=await query('INSERT INTO sites(code,name,customer_id,address,city,region,contact_name,contact_phone,latitude,longitude,location_id,state_id,city_id,branch_code,pincode,region_id,client_id,active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[`BR-${owner.id}-${randomBytes(6).toString('hex')}`,...values],c);rowId=r.insertId;}
 await query('UPDATE locations SET name=?,region=? WHERE id=?',[`${owner.name} / ${name}`,regionName,location],c);
 await saveLocality('sites',rowId,'id',b,c);
 await audit(c,user,'site',rowId,id?'BRANCH_UPDATED':'BRANCH_CREATED',`${owner.code} / ${branchCode} ${state.name} / ${city.name}`);
 return (await query(branchSelect+' WHERE s.id=?',[rowId],c))[0];
}
fsmRouter.post('/branches',async(req,res)=>{permit(req.user,'master.write');res.status(201).json(await transaction(c=>saveBranch(req.user,req.body,null,c)));});
fsmRouter.post('/branches/:id',async(req,res)=>{permit(req.user,'master.write');res.json(await transaction(c=>saveBranch(req.user,req.body,int(req.params.id,'Branch'),c)));});

async function saveReference(user,b,id,c){
 const kind=required(b.kind,'Master kind');if(!masterKinds.includes(kind))fail('Unsupported service master');
 if(id){const old=await one('fsm_masters',id,'Master',c,false);if(old.kind!==kind)fail('Master kind cannot change');}
 const value=code(b.code,'Code'),name=text(b.name,'Name',180,true);
 if(kind==='STATUS'&&!workflowStates.includes(value))fail('Use an existing service-call workflow status code; its label can be customized');
 let state=null,city=null,parent=null,owner=null,product=null;
 if(b.state_id)state=await one('service_states',b.state_id,'State',c);
 if(b.city_id){city=await one('service_cities',b.city_id,'City',c);if(!state||city.state_id!==state.id)fail('City must belong to selected state');}
 if(kind==='REGION'&&!state)fail('Region requires a state');
 if(kind==='RE_LOCATION'){
  parent=await reference(b.parent_id,'REGION',c,true);
  if(!city||parent.state_id!==state?.id)fail('RE location city must belong to the region state');
 }
 if(kind==='MODEL')parent=await reference(b.parent_id,'MACHINE_TYPE',c,true);
 if(kind==='CLIENT')owner=await bank(b.customer_id,c);
 if(id&&kind==='MODEL'&&(await query('SELECT id FROM service_terminals WHERE model_id=? AND machine_type_id<>? LIMIT 1',[id,parent.id],c)).length)fail('A model used by a TID cannot move to another machine type',409);
 if(id&&kind==='REGION'&&(await query('SELECT id FROM sites WHERE region_id=? AND state_id<>? LIMIT 1',[id,state.id],c)).length)fail('A region used by branches cannot move to another state',409);
 if(id&&kind==='REGION'&&(await query('SELECT user_id FROM fsm_fse_profiles WHERE region_id=? AND state_id<>? LIMIT 1',[id,state.id],c)).length)fail('A region used by engineers cannot move to another state',409);
 if(id&&kind==='REGION'&&(await query("SELECT id FROM fsm_masters WHERE kind='RE_LOCATION' AND parent_id=? AND state_id<>? LIMIT 1",[id,state.id],c)).length)fail('A region used by RE locations cannot move to another state',409);
 if(id&&kind==='CLIENT'&&(await query('SELECT id FROM sites WHERE client_id=? AND customer_id<>? LIMIT 1',[id,owner.id],c)).length)fail('A client used by branches cannot move to another bank',409);
 if(b.product_id)product=await one('products',b.product_id,'Product',c,false);
 let location=null;
 if(kind==='REPAIR_CENTRE'){
  if(!state||!city||!text(b.address,'Address',255))fail('Repair centre requires state, city and address');
  const old=id?await one('fsm_masters',id,'Master',c,false):null;
  if(old?.location_id){location=old.location_id;await query('UPDATE locations SET name=?,region=? WHERE id=?',[name,state.name,location],c);}
  else{const r=await query("INSERT INTO locations(code,name,type,region) VALUES (?,?,'REPAIR',?)",[`REPAIR-${randomBytes(8).toString('hex')}`,name,state.name],c);location=r.insertId;}
 }
 if(kind==='RE_LOCATION'&&b.location_id){const stock=await one('locations',b.location_id,'Regional stock location',c,false);if(!['HUB','STAGING'].includes(stock.type))fail('Select a warehouse receiving location');location=stock.id;}
 const fields=[kind,value,name,state?.id||null,city?.id||null,owner?.id||null,parent?.id||null,product?.id||null,location,text(b.address,'Address',255),pin(b.pincode),text(b.contact_name,'Contact name',120),normalizeOptionalPhone(b.phone),active(b.active)];
 let rowId=id;
 if(id)await query('UPDATE fsm_masters SET kind=?,code=?,name=?,state_id=?,city_id=?,customer_id=?,parent_id=?,product_id=?,location_id=?,address=?,pincode=?,contact_name=?,phone=?,active=? WHERE id=?',[...fields,id],c);
 else{const r=await query('INSERT INTO fsm_masters(kind,code,name,state_id,city_id,customer_id,parent_id,product_id,location_id,address,pincode,contact_name,phone,active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',fields,c);rowId=r.insertId;}
 await saveLocality('fsm_masters',rowId,'id',b,c);
 await audit(c,user,'fsm_master',rowId,id?'UPDATED':'CREATED',`${kind} ${value} ${name}`);
 return one('fsm_masters',rowId,'Master',c,false);
}
fsmRouter.post('/references',async(req,res)=>{permit(req.user,'master.write');res.status(201).json(await transaction(c=>saveReference(req.user,req.body,null,c)));});
fsmRouter.post('/references/:id',async(req,res)=>{permit(req.user,'master.write');res.json(await transaction(c=>saveReference(req.user,req.body,int(req.params.id,'Master'),c)));});

async function saveTerminal(user,b,id,c){
 const owner=await bank(b.customer_id,c),site=await one('sites',b.site_id,'Branch',c);
 if(site.customer_id!==owner.id)fail('Branch belongs to another bank');
 if(!site.pincode)fail('Add a PIN code to the branch address before registering a TID');
 await assertLocation(user,site.location_id,c);
 const tid=code(b.tid,'TID',100),machine=await reference(b.machine_type_id,'MACHINE_TYPE',c),model=await reference(b.model_id,'MODEL',c),provider=await reference(b.service_provider_id,'SERVICE_PROVIDER',c);
 if(model&&(!machine||model.parent_id!==machine.id))fail('Model must belong to selected machine type');
 const asset=b.asset_id?await one('assets',b.asset_id,'Device',c,false):null;
 if(asset){
  await assertLocation(user,asset.location_id,c);
  if(asset.customer_id&&asset.customer_id!==owner.id)fail('Device belongs to another customer');
  if(model?.product_id&&model.product_id!==asset.product_id)fail('Device does not match the model product');
  if((await query('SELECT id FROM service_terminals WHERE asset_id=? AND customer_id<>? AND active=1',[asset.id,owner.id],c)).length)fail('Device is registered to another bank',409);
 }
 if(id){const old=await one('service_terminals',id,'TID',c,false);await assertLocation(user,(await one('sites',old.site_id,'Branch',c,false)).location_id,c);if(old.customer_id!==owner.id)fail('TID cannot move to another bank');if((old.site_id!==site.id||old.tid!==tid)&&(await query('SELECT work_order_id FROM fsm_ticket_links WHERE terminal_id=? LIMIT 1',[id],c)).length)fail('A TID used by service calls cannot change its branch or identifier',409);}
 const values=[owner.id,site.id,tid,asset?.id||null,machine?.id||null,model?.id||null,provider?.id||null,active(b.active)];let rowId=id;
 if(id)await query('UPDATE service_terminals SET customer_id=?,site_id=?,tid=?,asset_id=?,machine_type_id=?,model_id=?,service_provider_id=?,active=? WHERE id=?',[...values,id],c);
 else{const r=await query('INSERT INTO service_terminals(customer_id,site_id,tid,asset_id,machine_type_id,model_id,service_provider_id,active) VALUES (?,?,?,?,?,?,?,?)',values,c);rowId=r.insertId;}
 await audit(c,user,'terminal',rowId,id?'UPDATED':'CREATED',`${owner.code} TID ${tid} branch ${site.branch_code||site.code}`);
 return one('service_terminals',rowId,'TID',c,false);
}
fsmRouter.post('/terminals',async(req,res)=>{permit(req.user,'master.write');res.status(201).json(await transaction(c=>saveTerminal(req.user,req.body,null,c)));});
fsmRouter.post('/terminals/:id',async(req,res)=>{permit(req.user,'master.write');res.json(await transaction(c=>saveTerminal(req.user,req.body,int(req.params.id,'TID'),c)));});

async function importRows(user,b,c){
 const owner=await bank(b.customer_id,c);let rows=b.rows;
 const scope=await permittedLocations(user,c);
 if(scope){if(!scope.length||(await query(`SELECT id FROM sites WHERE customer_id=? AND location_id IN (${scope.map(()=>'?').join(',')}) LIMIT 1`,[owner.id,...scope],c)).length===0)fail('Bank is outside your authorized region or location scope',403);}
 if(typeof b.csv==='string'){
  if(Buffer.byteLength(b.csv)>5*1024*1024)fail('CSV exceeds 5 MB');
  try{rows=parse(b.csv,{columns:true,bom:true,trim:true,skip_empty_lines:true,max_record_size:10000});}catch{fail('Invalid CSV file');}
 }
 if(!Array.isArray(rows)||!rows.length||rows.length>1000)fail('Import 1-1,000 bank ticket rows');
 const seen=new Set(),result=[];
 for(let index=0;index<rows.length;index++){
  const row=rows[index],bankTicket=code(row.bank_ticket_no,`Row ${index+2} bank ticket number`,100);
  if(seen.has(bankTicket))fail(`Duplicate bank ticket number ${bankTicket} in this file`);seen.add(bankTicket);
  const rawType=text(row.service_type,'Service type',50,true),rawPriority=text(row.priority||'Medium','Priority',20);
  let rawSchedule=null;if(row.scheduled_at){const d=new Date(row.scheduled_at);if(!Number.isFinite(+d))fail('Invalid schedule');rawSchedule=d.toISOString();}
  const source={priority:rawPriority,docket_no:text(row.docket_no||bankTicket,'Docket no',100),region:text(row.region,'Region',100,true),sub_region:text(row.sub_region,'Sub region',100,true),city:text(row.city,'City',100,true),call_type:text(row.call_type||rawType,'Call type',100,true),pincode:text(row.pincode,'Pincode',10,true),fse_code:text(row.fse_code,'FSE code',100,true),merchant_name:text(row.merchant_name,'Merchant name',180,true),address:text(row.address,'Address',500,true),bank:text(row.bank,'Bank',180,true),problem_summary:text(row.problem_summary||row.summary,'Problem summary',200,true),problem_details:text(row.problem_details||row.description,'Problem details',4000,true),rev:text(row.rev,'REV',100,true),mid:text(row.mid,'MID',100,true),tid:text(row.tid,'TID',100).toUpperCase(),phone:text(row.phone,'Phone',40,true),ageing:text(row.ageing,'Ageing',40,true),target_date:text(row.target_date,'Target date',40,true),branch_code:text(row.branch_code,'Branch code',60).toUpperCase(),type:rawType,summary:text(row.summary||row.problem_summary,'Summary',200,true),description:text(row.description||row.problem_details,'Description',4000),product_code:text(row.product_code,'Product code',60,true).toUpperCase(),remark_code:text(row.remark_code,'Remark code',60,true).toUpperCase(),scheduled_at:rawSchedule};
  const hash=createHash('sha256').update(JSON.stringify(source)).digest('hex');
  const [prior]=await query('SELECT * FROM fsm_ticket_links WHERE customer_id=? AND bank_ticket_no=?',[owner.id,bankTicket],c);
  if(prior){
   if(prior.payload_hash!==hash)fail(`Bank ticket ${bankTicket} already exists with different data`,409);
   const work=await getWork(prior.work_order_id,user,c);
   result.push({bank_ticket_no:bankTicket,branch_name:work.site_name,tid:work.tid||'',status:'EXISTING',work_order_id:work.id,payload:null,hash});
   continue;
  }
  let terminal=null,site;
  if(row.tid){const [t]=await query('SELECT * FROM service_terminals WHERE customer_id=? AND tid=? AND active=1',[owner.id,String(row.tid).trim()],c);if(!t)fail(`Unknown TID ${row.tid} for this bank`);terminal=t;site=await one('sites',t.site_id,'Branch',c);}
  else{const [s]=await query('SELECT * FROM sites WHERE customer_id=? AND (branch_code=? OR code=?) AND active=1',[owner.id,String(row.branch_code||'').trim(),String(row.branch_code||'').trim()],c);if(!s)fail(`Unknown branch for ${bankTicket}; provide a registered TID or branch_code`);site=s;}
  if(row.branch_code&&![site.branch_code,site.code].includes(String(row.branch_code).trim()))fail(`TID and branch do not match for ${bankTicket}`);
  await assertLocation(user,site.location_id,c);
  const type=required(row.service_type,'Service type');if(!workTypes.includes(type))fail(`Invalid service_type for ${bankTicket}`);
  const priority=String(row.priority||'Medium').trim();if(!['Low','Medium','High','Critical'].includes(priority))fail('Invalid priority');
  let product=null;if(row.product_code){const [p]=await query('SELECT * FROM products WHERE sku=?',[String(row.product_code).trim()],c);if(!p)fail(`Unknown product_code ${row.product_code}`);product=p;}
  const registered=terminal?.asset_id?await one('assets',terminal.asset_id,'Registered device',c,false):null;
  const model=terminal?.model_id?await one('fsm_masters',terminal.model_id,'Model',c):null;
  if(type==='Installation'&&product&&model?.product_id&&product.id!==model.product_id)fail('Installation product does not match the TID model');
  const existingAsset=registered&&registered.site_id===site.id&&registered.status==='INSTALLED'&&['Service','Replacement','De-installation','Preventive Maintenance','Inspection'].includes(type)?registered:null;
  if(registered&&['Service','De-installation','Preventive Maintenance'].includes(type)&&!existingAsset)fail(`Registered device for ${bankTicket} is not installed at this branch`);
  if(existingAsset&&product&&type!=='Replacement'&&existingAsset.product_id!==product.id)fail('Service product does not match the installed device');
  const remark=row.remark_code?(await query("SELECT * FROM fsm_masters WHERE kind='REMARK' AND code=? AND active=1",[String(row.remark_code).trim()],c))[0]:null;
  if(row.remark_code&&!remark)fail('Unknown remark code');
  let schedule=null;if(row.scheduled_at){const d=new Date(row.scheduled_at);if(!Number.isFinite(+d))fail('Invalid schedule');schedule=d.toISOString();}
  const normalized={site_id:site.id,terminal_id:terminal?.id||null,type,priority,summary:text(row.summary,'Summary',200,true),description:text(row.description||remark?.name,'Description',4000),product_id:product?.id||registered?.product_id||model?.product_id||null,asset_id:existingAsset?.id||null,scheduled_at:schedule,remark_id:remark?.id||null,client_id:site.client_id||null};
  result.push({bank_ticket_no:bankTicket,branch_name:site.name,tid:terminal?.tid||'',status:'NEW',work_order_id:null,payload:normalized,hash});
 }
 return {owner,rows:result};
}
fsmRouter.post('/tickets/preview',async(req,res)=>{permit(req.user,'work.write');const result=await transaction(c=>importRows(req.user,req.body,c));res.json({rows:result.rows.map(({hash,payload,...row})=>row),new_count:result.rows.filter(r=>r.status==='NEW').length,existing_count:result.rows.filter(r=>r.status==='EXISTING').length});});
fsmRouter.post('/tickets/import',async(req,res)=>{
 permit(req.user,'work.write');res.status(201).json(await transaction(async c=>{
  const {owner,rows}=await importRows(req.user,req.body,c);
  const created=rows.filter(r=>r.status==='NEW').length,existing=rows.length-created;
  const batch=await query('INSERT INTO bank_import_batches(customer_id,filename,row_count,created_count,existing_count,created_by) VALUES (?,?,?,?,?,?)',[owner.id,text(req.body.filename,'Filename',180)||'API import',rows.length,created,existing,req.user.id],c);
  const output=[];
  for(const row of rows){
   if(row.status==='EXISTING'){output.push({bank_ticket_no:row.bank_ticket_no,work_order_id:row.work_order_id,status:'EXISTING'});continue;}
   const work=await createWork(c,req.user,row.payload);
   await query('INSERT INTO fsm_ticket_links(work_order_id,customer_id,terminal_id,import_batch_id,bank_ticket_no,payload_hash,remark_id,client_id,import_details) VALUES (?,?,?,?,?,?,?,?,?)',[work.id,owner.id,row.payload.terminal_id,batch.insertId,row.bank_ticket_no,row.hash,row.payload.remark_id,row.payload.client_id,JSON.stringify(row.payload)] ,c);
   output.push({bank_ticket_no:row.bank_ticket_no,work_order_id:work.id,code:work.code,status:'CREATED'});
  }
  await audit(c,req.user,'bank_import',batch.insertId,'IMPORTED',`${owner.code}: ${created} tickets created; ${existing} already present`);
  return {batch_id:batch.insertId,created_count:created,existing_count:existing,rows:output};
 }));
});
fsmRouter.post('/tickets/:id/assign',async(req,res)=>{
 permit(req.user,'work.assign');res.json(await transaction(async c=>{
  const id=int(req.params.id,'Ticket'),work=await getWork(id,req.user,c,true);
  const [link]=await query('SELECT * FROM fsm_ticket_links WHERE work_order_id=?',[id],c);
  if(!link)fail('Bank ticket not found',404);
  const engineer=await one('users',req.body.engineer_id,'FSE',c,false);await assertLocation(req.user,engineer.location_id,c);
  const assetId=optionalId(req.body.allocated_asset_id,'Device');
  if(assetId){
   const asset=await one('assets',assetId,'Device',c,false);
   if(asset.customer_id&&asset.customer_id!==work.customer_id)fail('Device belongs to another bank');
   const terminal=link.terminal_id?await one('service_terminals',link.terminal_id,'TID',c):null;
   if(work.type==='Installation'&&terminal?.asset_id&&terminal.asset_id!==asset.id)fail('Allocate the device serial registered for this TID');
   if((await query('SELECT id FROM service_terminals WHERE asset_id=? AND customer_id<>? AND active=1',[asset.id,work.customer_id],c)).length)fail('Device is mapped to another bank');
  }
  if(work.type==='Installation'&&!assetId)fail('Select an issued device serial for installation');
  return assignWork(c,req.user,id,{engineer_id:engineer.id,allocated_asset_id:assetId});
 }));
});
