// Run as root on the existing Linux deployment. Runtime credentials stay DML-only.
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../server/package.json',import.meta.url));
const dotenv=require('dotenv');
const config=dotenv.parse(readFileSync('/etc/service360/api.env'));
if(config.DB_NAME!=='service360')throw new Error('Unexpected database; no migration performed');
const username='s360_mig_'+randomBytes(6).toString('hex');
const password=randomBytes(32).toString('hex');
function sql(input){
 const result=spawnSync('mysql',['--batch','--skip-column-names'],{input,encoding:'utf8'});
 if(result.status!==0)throw new Error('Administrative database command failed');
}
let pool;
try{
 sql(`CREATE USER '${username}'@'localhost' IDENTIFIED BY '${password}'; GRANT ALL ON service360.* TO '${username}'@'localhost';`);
 Object.assign(process.env,config,{DB_USER:username,DB_PASSWORD:password});
 ({pool}=await import('../server/src/db.js'));
 const {migrateInbound}=await import('../server/src/inbound-schema.js');
 await migrateInbound();
 const {migrateFsm}=await import('../server/src/fsm-schema.js');
 await migrateFsm();
 if(process.env.SERVICE360_IMPORT_GEOGRAPHY==='1'){
  const {query,transaction}=await import('../server/src/db.js');
  const {importGeography}=await import('../server/src/geography-import.js');
  const [user]=await query("SELECT id FROM users WHERE role IN ('admin','SUPER_ADMIN','SYSTEM_ADMIN','HO_OPERATIONS') ORDER BY id LIMIT 1");
  if(!user)throw new Error('No operations account for geography audit');
  const csv=readFileSync(new URL('../database/geography/Cities_in_India_with_pincodes.csv',import.meta.url),'utf8');
  console.log(JSON.stringify(await transaction(c=>importGeography(c,user,csv)),null,2));
 }
 console.log('Existing database migrated without replacing application data.');
}finally{
 if(pool)await pool.end();
 sql(`DROP USER IF EXISTS '${username}'@'localhost';`);
}
