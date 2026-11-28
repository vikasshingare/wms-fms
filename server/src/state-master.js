import {query,fail,required} from './db.js';
import {audit} from './data.js';
import {hasPermission} from './authorization.js';
import {masterRows,importMasters,importResponse} from './master-import.js';

export function gstCode(value){const raw=String(value??'').trim();if(!raw)return null;if(!/^\d{1,2}$/.test(raw))fail('GST code must contain one or two digits');return raw.padStart(2,'0');}
export async function saveState(user,b,id,c){
 const code=required(b.code,'State code').toUpperCase(),name=required(b.name,'State name');
 if(code.length>12||!/^[A-Z0-9][A-Z0-9._/-]*$/.test(code))fail('Invalid state code');if(name.length>100)fail('State name exceeds 100 characters');
 const enabled=b.active===false||b.active===0?0:1;
 const [oldState]=id?await query('SELECT * FROM service_states WHERE id=?',[id],c):[];
 const [country]=await query('SELECT * FROM geography_countries WHERE '+(b.country_id||oldState?.country_id?'id=?':"code='IN'")+' AND active=1',b.country_id||oldState?.country_id?[Number(b.country_id||oldState.country_id)]:[],c);if(!country)fail('Select an active country');
 if(oldState&&oldState.country_id!==country.id&&(await query('SELECT id FROM service_cities WHERE state_id=? LIMIT 1',[id],c)).length)fail('A state with mapped cities cannot move to another country',409);
 let gst;
 if(id){const old=oldState;if(!old)fail('State not found',404);gst=Object.hasOwn(b,'gst_code')?gstCode(b.gst_code):old.gst_code;await query('UPDATE service_states SET code=?,name=?,gst_code=?,active=?,country_id=? WHERE id=?',[code,name,gst,enabled,country.id,id],c);}
 else{gst=gstCode(b.gst_code);const r=await query('INSERT INTO service_states(code,name,gst_code,active,country_id) VALUES (?,?,?,?,?)',[code,name,gst,enabled,country.id],c);id=r.insertId;}
 await audit(c,user,'fsm_master',id,'STATE_SAVED',`${code} ${name}`);return (await query('SELECT * FROM service_states WHERE id=?',[id],c))[0];
}
export function mountStateImport(router){
 for(const action of ['preview','import'])router.post('/states/'+action,async(req,res)=>{
  if(!hasPermission(req.user,'master.write'))fail('Permission denied',403);
  const rows=masterRows(req.body,['state_code','state_name','gst_code'],{code:'state_code',name:'state_name',tin_number:'gst_code'});
  const result=await importMasters(rows,action==='preview',async(row,c)=>{
   const code=required(row.state_code,'State code').toUpperCase(),name=required(row.state_name,'State name'),gst=gstCode(row.gst_code);
   const existing=await query("SELECT * FROM service_states WHERE country_id=(SELECT id FROM geography_countries WHERE code='IN') AND (code=? OR name=?) FOR UPDATE",[code,name],c);
   if(existing.length){
    const old=existing[0];if(existing.length!==1||old.code.toUpperCase()!==code||old.name!==name||!old.active||(gst&&old.gst_code&&old.gst_code!==gst))fail('Existing state code/name/GST differs; edit the state separately',409);
    if(gst&&!old.gst_code){await saveState(req.user,{code,name,gst_code:gst},old.id,c);return {code,status:'UPDATED'};}
    return {code,status:'EXISTING'};
   }
   await saveState(req.user,{code,name,gst_code:gst},null,c);return {code,status:'NEW'};
  });importResponse(res,result);
 });
}
