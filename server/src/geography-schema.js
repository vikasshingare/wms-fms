import {query} from './db.js';

export async function migrateGeography(c){
 await query(`CREATE TABLE IF NOT EXISTS geography_countries(id INT PRIMARY KEY AUTO_INCREMENT,code CHAR(2) NOT NULL UNIQUE,name VARCHAR(100) NOT NULL UNIQUE,active BOOLEAN NOT NULL DEFAULT TRUE)`,[],c);
 await query("INSERT INTO geography_countries(code,name) VALUES ('IN','India') ON DUPLICATE KEY UPDATE code=code",[],c);
 const additions={service_states:{country_id:'INT NULL'},service_cities:{district_name:"VARCHAR(100) NOT NULL DEFAULT ''",source:'VARCHAR(40) NULL'},inbound_masters:{country_id:'INT NULL',state_id:'INT NULL',city_id:'INT NULL',pincode:'VARCHAR(12) NULL',locality:'VARCHAR(180) NULL'},sites:{locality:'VARCHAR(180) NULL'},fsm_masters:{locality:'VARCHAR(180) NULL'},fsm_fse_profiles:{locality:'VARCHAR(180) NULL'}};
 for(const [table,columns] of Object.entries(additions)){
  const existing=await query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[table],c);
  for(const [column,type] of Object.entries(columns))if(!existing.some(r=>r.COLUMN_NAME===column))await query(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`,[],c);
 }
 await query("UPDATE service_states SET country_id=(SELECT id FROM geography_countries WHERE code='IN') WHERE country_id IS NULL",[],c);
 const [india]=await query("SELECT id FROM geography_countries WHERE code='IN'",[],c);
 await query(`ALTER TABLE service_states ALTER COLUMN country_id SET DEFAULT ${Number(india.id)}`,[],c);
 const cityIndex=await query("SELECT COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='service_cities' AND INDEX_NAME='city_state_name' ORDER BY SEQ_IN_INDEX",[],c);
 if(cityIndex.length===2)await query('ALTER TABLE service_cities DROP INDEX city_state_name, ADD UNIQUE KEY city_state_name(state_id,district_name,name)',[],c);
 const sourceIndex=await query("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='service_cities' AND INDEX_NAME='city_source'",[],c);
 if(!sourceIndex.length)await query('ALTER TABLE service_cities ADD KEY city_source(source)',[],c);
 const stateIndexes=await query("SELECT INDEX_NAME,COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='service_states' AND NON_UNIQUE=0 AND INDEX_NAME<>'PRIMARY'",[],c);
 for(const column of ['code','name']){const old=stateIndexes.find(r=>r.COLUMN_NAME===column&&stateIndexes.filter(v=>v.INDEX_NAME===r.INDEX_NAME).length===1);if(old)await query(`ALTER TABLE service_states DROP INDEX \`${old.INDEX_NAME}\`, ADD UNIQUE KEY state_country_${column}(country_id,${column})`,[],c)}
 await query(`CREATE TABLE IF NOT EXISTS geography_postcodes(city_id INT NOT NULL,pincode VARCHAR(12) NOT NULL,PRIMARY KEY(city_id,pincode),KEY postcode_lookup(pincode),FOREIGN KEY(city_id) REFERENCES service_cities(id))`,[],c);
 for(const [table,column,target,name] of [['service_states','country_id','geography_countries','states_country_fk'],['inbound_masters','country_id','geography_countries','warehouse_country_fk'],['inbound_masters','state_id','service_states','warehouse_state_fk'],['inbound_masters','city_id','service_cities','warehouse_city_fk']]){
  const found=await query('SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME=? AND CONSTRAINT_NAME=?',[table,name],c);
  if(!found.length)await query(`ALTER TABLE ${table} ADD CONSTRAINT ${name} FOREIGN KEY (${column}) REFERENCES ${target}(id)`,[],c);
 }
}
