import {Router} from 'express';
import {query,transaction,int,required,fail} from './db.js';
import {hasPermission} from './authorization.js';
import {audit} from './data.js';
import {saveState} from './state-master.js';
import {parseGeography,importGeography} from './geography-import.js';

export const geographyRouter=Router();
const citySelect=`SELECT c.*,s.name state_name,s.country_id,k.name country_name,k.code country_code,(SELECT GROUP_CONCAT(p.pincode ORDER BY p.pincode SEPARATOR ', ') FROM geography_postcodes p WHERE p.city_id=c.id) pincodes FROM service_cities c JOIN service_states s ON s.id=c.state_id JOIN geography_countries k ON k.id=s.country_id`;
const bounded=(v,label,max)=>{const s=required(v,label).trim();if(s.length>max)fail(`${label} exceeds ${max} characters`);return s};
function write(user){if(!hasPermission(user,'master.write'))fail('Master permission required',403)}
export async function validateGeography(b,c){
 if(!b.country_id&&!b.state_id&&!b.city_id)return null;
 const [state]=await query('SELECT s.*,k.code country_code,k.active country_active FROM service_states s JOIN geography_countries k ON k.id=s.country_id WHERE s.id=?',[int(b.state_id,'State')],c);
 if(!state||!state.active||!state.country_active||Number(b.country_id||state.country_id)!==state.country_id)fail('State must belong to the selected active country');
 const [city]=await query('SELECT * FROM service_cities WHERE id=? AND state_id=? AND active=1',[int(b.city_id,'City / locality'),state.id],c);if(!city)fail('City / locality must belong to the selected state');
 const postal=String(b.pincode||'').trim();
 if(postal){if(state.country_code==='IN'&&!/^\d{6}$/.test(postal))fail('India PIN code must contain six digits');const pins=await query('SELECT pincode FROM geography_postcodes WHERE city_id=?',[city.id],c);if(pins.length&&!pins.some(p=>p.pincode===postal))fail('PIN code does not belong to the selected city / locality')}
 return {country_id:state.country_id,state_id:state.id,city_id:city.id,city:city.name,pincode:postal||null};
}
export async function saveCity(user,b,id,c){
 const stateId=int(b.state_id,'State'),[state]=await query('SELECT s.id,k.code country_code FROM service_states s JOIN geography_countries k ON k.id=s.country_id WHERE s.id=? AND s.active=1 AND k.active=1',[stateId],c);if(!state)fail('Select an active state');
 const [old]=id?await query('SELECT * FROM service_cities WHERE id=?',[id],c):[];if(id&&!old)fail('City not found',404);
 const name=bounded(b.name,'City / locality name',100),code=bounded(b.code,'City code',30).toUpperCase(),district=String(b.district_name??old?.district_name??'').trim();if(district.length>100)fail('District exceeds 100 characters');
 if(old&&old.state_id!==stateId){for(const table of ['sites','fsm_masters','fsm_fse_profiles','inbound_masters'])if((await query(`SELECT city_id FROM ${table} WHERE city_id=? LIMIT 1`,[id],c)).length)fail('A mapped city cannot move to another state',409)}
 const active=b.active===false||b.active===0?0:1;
 if(id)await query('UPDATE service_cities SET state_id=?,code=?,name=?,district_name=?,active=? WHERE id=?',[stateId,code,name,district,active,id],c);
 else{id=(await query('INSERT INTO service_cities(state_id,code,name,district_name,active) VALUES (?,?,?,?,?)',[stateId,code,name,district,active],c)).insertId}
 if(Object.hasOwn(b,'pincodes')){const pins=[...new Set(String(b.pincodes||'').split(/[,;]+/).map(p=>p.trim()).filter(Boolean))];if(pins.some(p=>state.country_code==='IN'?!/^\d{6}$/.test(p):!/^[A-Za-z0-9][A-Za-z0-9 -]{1,11}$/.test(p)))fail('Enter valid postal codes separated by commas; India PIN codes require six digits');await query('DELETE FROM geography_postcodes WHERE city_id=?',[id],c);for(const pin of pins)await query('INSERT INTO geography_postcodes(city_id,pincode) VALUES (?,?)',[id,pin],c)}
 await query('UPDATE sites SET city=? WHERE city_id=?',[name,id],c);
 await audit(c,user,'fsm_master',id,'CITY_SAVED',`${code} ${name}`);return (await query(`${citySelect} WHERE c.id=?`,[id],c))[0];
}
geographyRouter.get('/summary',async(req,res)=>res.json((await query('SELECT (SELECT COUNT(*) FROM geography_countries) countries,(SELECT COUNT(*) FROM service_states) states,(SELECT COUNT(*) FROM service_cities) cities,(SELECT COUNT(*) FROM geography_postcodes) postcode_links'))[0]));
geographyRouter.get('/districts',async(req,res)=>res.json(await query("SELECT DISTINCT district_name name FROM service_cities WHERE state_id=? AND district_name<>'' AND active=1 ORDER BY district_name",[int(req.query.state_id,'State')])));
geographyRouter.get('/cities/:id',async(req,res)=>{const [city]=await query(`${citySelect} WHERE c.id=?`,[int(req.params.id,'City')]);if(!city)fail('City not found',404);res.json(city)});
for(const type of ['countries','states','cities']){
 geographyRouter.get('/'+type,async(req,res)=>{
  const page=Number(req.query.page||1),size=Number(req.query.page_size||25);if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(size)||![10,25,50,100,500].includes(size))fail('Invalid pagination');
  const q=String(req.query.search||'').trim().slice(0,100),where=['1=1'],args=[];
  const from=type==='countries'?'FROM geography_countries c':type==='states'?'FROM service_states c JOIN geography_countries k ON k.id=c.country_id':'FROM service_cities c JOIN service_states s ON s.id=c.state_id JOIN geography_countries k ON k.id=s.country_id';
  if(req.query.active==='1'){where.push('c.active=1');if(type!=='countries')where.push('k.active=1');if(type==='cities')where.push('s.active=1')}
  if(req.query.country_id&&type!=='countries'){where.push(`${type==='cities'?'s':'c'}.country_id=?`);args.push(int(req.query.country_id,'Country'))}
  if(type==='cities'&&req.query.state_id){where.push('c.state_id=?');args.push(int(req.query.state_id,'State'))}
  if(type==='cities'&&req.query.district){where.push('c.district_name=?');args.push(String(req.query.district))}
  if(q&&type==='cities'&&/^\d{6}$/.test(q)){where.push('c.id IN (SELECT city_id FROM geography_postcodes WHERE pincode=?)');args.push(q)}
  else if(q){where.push(`(LOCATE(?,c.name)>0 OR LOCATE(?,c.code)>0${type==='cities'?" OR LOCATE(?,c.district_name)>0 OR EXISTS(SELECT 1 FROM geography_postcodes p WHERE p.city_id=c.id AND p.pincode=?)":''})`);args.push(q,q,...(type==='cities'?[q,q]:[]))}
  const clause='WHERE '+where.join(' AND '),[count]=await query(`SELECT COUNT(*) total ${from} ${clause}`,args),total=Number(count.total),current=Math.min(page,Math.max(1,Math.ceil(total/size)));
  const select=type==='cities'?`SELECT c.*,s.name state_name,s.country_id,k.name country_name,(SELECT GROUP_CONCAT(p.pincode ORDER BY p.pincode SEPARATOR ', ') FROM geography_postcodes p WHERE p.city_id=c.id) pincodes`:type==='states'?'SELECT c.*,k.name country_name':'SELECT c.*';
  const rows=await query(`${select} ${from} ${clause} ORDER BY c.name,c.id LIMIT ? OFFSET ?`,[...args,size,(current-1)*size]);res.json({rows,total,page:current,page_size:size});
 });
 for(const suffix of ['', '/:id'])geographyRouter.post('/'+type+suffix,async(req,res)=>{
  write(req.user);const id=req.params.id?int(req.params.id,'Master'):null,b=req.body;
  const result=await transaction(async c=>{
   if(type==='states')return saveState(req.user,b,id,c);
   if(type==='cities')return saveCity(req.user,b,id,c);
   const code=bounded(b.code,'Country code',2).toUpperCase(),name=bounded(b.name,'Country name',100);if(!/^[A-Z]{2}$/.test(code))fail('Use a two-letter country code');
   const active=b.active===false||b.active===0?0:1;if(id&&!active&&(await query('SELECT id FROM service_states WHERE country_id=? AND active=1 LIMIT 1',[id],c)).length)fail('Deactivate mapped states before deactivating their country',409);
   let countryId=id;if(id){if(!(await query('SELECT id FROM geography_countries WHERE id=?',[id],c)).length)fail('Country not found',404);await query('UPDATE geography_countries SET code=?,name=?,active=? WHERE id=?',[code,name,active,id],c)}else countryId=(await query('INSERT INTO geography_countries(code,name,active) VALUES (?,?,?)',[code,name,active],c)).insertId;
   await audit(c,req.user,'fsm_master',countryId,'COUNTRY_SAVED',`${code} ${name}`);return (await query('SELECT * FROM geography_countries WHERE id=?',[countryId],c))[0];
  });res.status(id?200:201).json(result);
 });
}
for(const action of ['preview','import'])geographyRouter.post('/'+action,async(req,res)=>{write(req.user);const csv=required(req.body.csv,'CSV content');if(action==='preview')return res.json(parseGeography(csv).report);res.json(await transaction(c=>importGeography(c,req.user,csv,String(req.body.filename||'Cities_in_India_with_pincodes.csv').slice(0,180))))});
