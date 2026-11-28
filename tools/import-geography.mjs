import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire(new URL('../server/package.json',import.meta.url));
require('dotenv').config({path:new URL('../server/.env',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),quiet:true});
const {pool,query,transaction}=await import('../server/src/db.js');
const {migrateFsm}=await import('../server/src/fsm-schema.js');
const {importGeography}=await import('../server/src/geography-import.js');
try{
 if(!/^service360(?:_[a-z0-9_]+)?$/.test(process.env.DB_NAME||'service360'))throw Error('Unexpected database');
 const file=process.argv[2];if(!file)throw Error('Usage: node tools/import-geography.mjs <CSV path>');
 const csv=await readFile(file,'utf8');
 await migrateFsm();
 const [user]=await query("SELECT id FROM users WHERE role IN ('admin','SUPER_ADMIN','SYSTEM_ADMIN','HO_OPERATIONS') ORDER BY id LIMIT 1");if(!user)throw Error('No operations account for import audit');
 console.log(JSON.stringify(await transaction(c=>importGeography(c,user,csv,file.split(/[\\/]/).pop())),null,2));
}finally{await pool.end()}
