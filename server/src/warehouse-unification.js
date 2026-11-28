import {query,transaction} from './db.js';

// Retain IDs used by inventory, permissions, zones, ASNs and transfers.
export async function unifyWarehouses(c){
 if(!c)return transaction(connection=>unifyWarehouses(connection));
 const hubs=await query("SELECT * FROM inbound_masters WHERE kind='HUB' ORDER BY id",[],c),converted=[],created=[];
 for(const hub of hubs){
  let code=hub.code;
  if((await query("SELECT id FROM inbound_masters WHERE kind='WAREHOUSE' AND code=?",[code],c)).length)code=code.slice(0,42)+'-WH-'+hub.id;
  await query("UPDATE inbound_masters SET kind='WAREHOUSE',location_type='WAREHOUSE',code=? WHERE id=?",[code,hub.id],c);converted.push(hub.id);
 }
 const physical=await query("SELECT * FROM locations WHERE type='HUB' ORDER BY id",[],c);
 for(const location of physical){
  if(!(await query("SELECT id FROM inbound_masters WHERE kind='WAREHOUSE' AND location_id=?",[location.id],c)).length){
   let code=location.code;
   if((await query("SELECT id FROM inbound_masters WHERE kind='WAREHOUSE' AND code=?",[code],c)).length)code=code.slice(0,42)+'-WH-'+location.id;
   const result=await query("INSERT INTO inbound_masters(kind,code,name,location_id,region,location_type) VALUES ('WAREHOUSE',?,?,?,?,'WAREHOUSE')",[code,location.name,location.id,location.region||''],c);created.push(result.insertId);
  }
  await query("UPDATE locations SET type='STAGING' WHERE id=?",[location.id],c);
 }
 if(converted.length||created.length||physical.length){
  const [actor]=await query('SELECT id FROM users ORDER BY id LIMIT 1',[],c);
  if(actor)await query("INSERT INTO activities(entity_type,entity_id,action,description,actor_id,metadata) VALUES ('inbound_master',0,'WAREHOUSE_UNIFIED','Hubs converted to warehouse masters; existing location and stock IDs preserved',?,?)",[actor.id,JSON.stringify({converted,created,physical:physical.map(l=>l.id)})],c);
 }
 return {converted,created,physical:physical.map(l=>l.id)};
}
