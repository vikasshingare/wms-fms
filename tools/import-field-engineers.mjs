import {readFile} from 'node:fs/promises';
import {pool,query} from '../server/src/db.js';
const rows=JSON.parse(await readFile(process.argv[2],'utf8'));const hash='$2y$10$TUifA2PEvPwgbTgwQutlce3RAV.1a76PT8Hd9XGpMEcjcrpAKbkki';let created=0,existing=0;
for(const r of rows){const email=`${r.phone}@billbox.local`;const [u]=await query('SELECT id FROM users WHERE email=?',[email]);if(u){existing++;continue;}await query('INSERT INTO users(name,email,password_hash,role,region,skills) VALUES (?,?,?,?,?,?)',[r.name,email,hash,'FIELD_ENGINEER',r.region,'Installation, Service, Replacement']);created++;}
console.log(JSON.stringify({rows:rows.length,created,existing,temporary_password:'ChangeMe@12345'}));await pool.end();
