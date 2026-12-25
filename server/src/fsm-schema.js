import {query} from './db.js';
import {migrateGeography} from './geography-schema.js';

export const fsmSchema=[
 `CREATE TABLE IF NOT EXISTS service_states (id INT PRIMARY KEY AUTO_INCREMENT,code VARCHAR(12) NOT NULL UNIQUE,name VARCHAR(100) NOT NULL UNIQUE,active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
 `CREATE TABLE IF NOT EXISTS service_cities (id INT PRIMARY KEY AUTO_INCREMENT,state_id INT NOT NULL,code VARCHAR(30) NOT NULL,name VARCHAR(100) NOT NULL,active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY city_state_code(state_id,code),UNIQUE KEY city_state_name(state_id,name),FOREIGN KEY(state_id) REFERENCES service_states(id))`,
 `CREATE TABLE IF NOT EXISTS fsm_masters (id INT PRIMARY KEY AUTO_INCREMENT,kind VARCHAR(30) NOT NULL,code VARCHAR(60) NOT NULL,name VARCHAR(180) NOT NULL,state_id INT NULL,city_id INT NULL,customer_id INT NULL,parent_id INT NULL,product_id INT NULL,location_id INT NULL,address VARCHAR(255),pincode VARCHAR(6),contact_name VARCHAR(120),phone VARCHAR(40),active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY fsm_kind_code(kind,code),FOREIGN KEY(state_id) REFERENCES service_states(id),FOREIGN KEY(city_id) REFERENCES service_cities(id),FOREIGN KEY(customer_id) REFERENCES customers(id),FOREIGN KEY(parent_id) REFERENCES fsm_masters(id),FOREIGN KEY(product_id) REFERENCES products(id),FOREIGN KEY(location_id) REFERENCES locations(id))`,
 `CREATE TABLE IF NOT EXISTS service_terminals (id INT PRIMARY KEY AUTO_INCREMENT,customer_id INT NOT NULL,site_id INT NOT NULL,tid VARCHAR(100) NOT NULL,asset_id INT NULL,machine_type_id INT NULL,model_id INT NULL,service_provider_id INT NULL,active BOOLEAN NOT NULL DEFAULT TRUE,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY bank_tid(customer_id,tid),FOREIGN KEY(customer_id) REFERENCES customers(id),FOREIGN KEY(site_id) REFERENCES sites(id),FOREIGN KEY(asset_id) REFERENCES assets(id),FOREIGN KEY(machine_type_id) REFERENCES fsm_masters(id),FOREIGN KEY(model_id) REFERENCES fsm_masters(id),FOREIGN KEY(service_provider_id) REFERENCES fsm_masters(id))`,
 `CREATE TABLE IF NOT EXISTS fsm_fse_profiles (user_id INT PRIMARY KEY,state_id INT NOT NULL,city_id INT NOT NULL,region_id INT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(state_id) REFERENCES service_states(id),FOREIGN KEY(city_id) REFERENCES service_cities(id),FOREIGN KEY(region_id) REFERENCES fsm_masters(id))`,
 `CREATE TABLE IF NOT EXISTS bank_import_batches (id INT PRIMARY KEY AUTO_INCREMENT,customer_id INT NOT NULL,filename VARCHAR(180),row_count INT NOT NULL,created_count INT NOT NULL DEFAULT 0,existing_count INT NOT NULL DEFAULT 0,created_by INT NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(customer_id) REFERENCES customers(id),FOREIGN KEY(created_by) REFERENCES users(id))`,
 `CREATE TABLE IF NOT EXISTS fsm_ticket_links (work_order_id INT PRIMARY KEY,customer_id INT NOT NULL,terminal_id INT NULL,import_batch_id INT NULL,bank_ticket_no VARCHAR(100) NOT NULL,payload_hash CHAR(64) NOT NULL,remark_id INT NULL,client_id INT NULL,UNIQUE KEY bank_ticket_reference(customer_id,bank_ticket_no),FOREIGN KEY(work_order_id) REFERENCES work_orders(id),FOREIGN KEY(customer_id) REFERENCES customers(id),FOREIGN KEY(terminal_id) REFERENCES service_terminals(id),FOREIGN KEY(import_batch_id) REFERENCES bank_import_batches(id),FOREIGN KEY(remark_id) REFERENCES fsm_masters(id),FOREIGN KEY(client_id) REFERENCES fsm_masters(id))`,
];

export async function migrateFsm(c){
 for(const sql of fsmSchema)await query(sql,[],c);
 const columns={service_states:{gst_code:'VARCHAR(2) NULL'},customers:{organization_type:"VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER'"},sites:{state_id:'INT NULL',city_id:'INT NULL',branch_code:'VARCHAR(60) NULL',pincode:'VARCHAR(6) NULL',region_id:'INT NULL',client_id:'INT NULL',active:'BOOLEAN NOT NULL DEFAULT TRUE'},fsm_ticket_links:{device_confirmed_at:'DATETIME NULL',device_confirmed_by:'INT NULL',confirmed_asset_id:'INT NULL',import_details:'JSON NULL'}};
 for(const [table,fields] of Object.entries(columns)){
  const existing=await query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?',[table],c);
  const names=new Set(existing.map(r=>r.COLUMN_NAME));
  for(const [name,type] of Object.entries(fields))if(!names.has(name))await query(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`,[],c);
 }
 const gstIndex=await query("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='service_states' AND INDEX_NAME='state_gst_code'",[],c);
 if(!gstIndex.length)await query('ALTER TABLE service_states ADD UNIQUE KEY state_gst_code(gst_code)',[],c);
 const indexes=await query("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='sites' AND INDEX_NAME='bank_branch_code'",[],c);
 if(!indexes.length)await query('ALTER TABLE sites ADD UNIQUE KEY bank_branch_code(customer_id,branch_code)',[],c);
 const constraints=await query("SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='sites'",[],c);
 for(const [column,table,name] of [['state_id','service_states','sites_state_fk'],['city_id','service_cities','sites_city_fk'],['region_id','fsm_masters','sites_region_fk'],['client_id','fsm_masters','sites_client_fk']]){
  if(!constraints.some(row=>row.CONSTRAINT_NAME===name))await query(`ALTER TABLE sites ADD CONSTRAINT ${name} FOREIGN KEY (${column}) REFERENCES ${table}(id)`,[],c);
 }
 await migrateGeography(c);
}
