import {parse} from 'csv-parse/sync';
import {createHash} from 'node:crypto';
import {query,fail} from './db.js';
import {audit} from './data.js';

const clean=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ');
export const geoKey=v=>clean(v).toLowerCase().replace(/&/g,'and');
const aliases={'orissa':'odisha','pondicherry':'puducherry','nct of delhi':'delhi','jammu and kashmir':'jammu and kashmir','andaman and nicobar islands':'andaman and nicobar islands'};
export const stateKey=v=>aliases[geoKey(v)]||geoKey(v);
export function parseGeography(csv){
 let input;try{input=parse(csv,{bom:true,columns:true,skip_empty_lines:true,trim:true})}catch{fail('Invalid CSV. Use State,District,Location,Pincode headers.')}
 if(!input.length||input.length>150000)fail('Import 1–150,000 rows per file');
 if(!['State','District','Location','Pincode'].every(k=>Object.hasOwn(input[0],k)))fail('CSV headers must be State,District,Location,Pincode');
 const rows=[],seen=new Set(),report={source_rows:input.length,duplicate_rows:0,blank_rows:0,repeated_headers:0};
 for(const [i,r] of input.entries()){
  const row={state:clean(r.State),district:clean(r.District),name:clean(r.Location),pincode:clean(r.Pincode)};
  if(Object.values(row).every(v=>!v)){report.blank_rows++;continue}
  if(row.state==='State'&&row.district==='District'&&row.name==='Location'&&row.pincode==='Pincode'){report.repeated_headers++;continue}
  if(!row.state||!row.district||!row.name||row.state.length>100||row.district.length>100||row.name.length>100||!/^\d{6}$/.test(row.pincode))fail(`Invalid geography at CSV row ${i+2}; require state, district, location and a six-digit PIN code`);
  const key=JSON.stringify([stateKey(row.state),geoKey(row.district),geoKey(row.name),row.pincode]);
  if(seen.has(key)){report.duplicate_rows++;continue}seen.add(key);rows.push(row);
 }
 return {rows,report:{...report,valid_records:rows.length,states:new Set(rows.map(r=>stateKey(r.state))).size,districts:new Set(rows.map(r=>JSON.stringify([stateKey(r.state),geoKey(r.district)]))).size,localities:new Set(rows.map(r=>JSON.stringify([stateKey(r.state),geoKey(r.district),geoKey(r.name)]))).size,country:'India',country_code:'IN'}};
}
async function batches(c,sql,rows){for(let i=0;i<rows.length;i+=500){const chunk=rows.slice(i,i+500);await query(sql.replace('VALUES ?',`VALUES ${chunk.map(r=>'('+r.map(()=>'?').join(',')+')').join(',')}`),chunk.flat(),c)}}
export async function importGeography(c,user,csv,filename='Cities_in_India_with_pincodes.csv'){
 const {rows,report}=parseGeography(csv);
 const [india]=await query("SELECT id FROM geography_countries WHERE code='IN' AND active=1",[],c);if(!india)fail('Activate India in Country master first');
 const [before]=await query('SELECT (SELECT COUNT(*) FROM service_states) states,(SELECT COUNT(*) FROM service_cities) cities,(SELECT COUNT(*) FROM geography_postcodes) postcodes',[],c);
 const existing=await query('SELECT * FROM service_states WHERE country_id=?',[india.id],c),states=new Map(existing.map(s=>[stateKey(s.name),s]));
 for(const row of rows){const key=stateKey(row.state);if(states.has(key))continue;const code='IN'+createHash('sha256').update(key).digest('hex').slice(0,9).toUpperCase();const name=key==='odisha'?'Odisha':row.state;const r=await query('INSERT INTO service_states(country_id,code,name) VALUES (?,?,?)',[india.id,code,name],c);states.set(key,{id:r.insertId,name})}
 const locations=new Map();
 for(const r of rows){const state=states.get(stateKey(r.state)),key=JSON.stringify([state.id,geoKey(r.district),geoKey(r.name)]);if(!locations.has(key))locations.set(key,[state.id,'G'+createHash('sha256').update(key).digest('hex').slice(0,24).toUpperCase(),r.name,r.district,'INDIA_POSTAL_CSV']);}
 await batches(c,'INSERT INTO service_cities(state_id,code,name,district_name,source) VALUES ? ON DUPLICATE KEY UPDATE id=id',[...locations.values()]);
 const cities=await query('SELECT c.id,c.state_id,c.name,c.district_name FROM service_cities c JOIN service_states s ON s.id=c.state_id WHERE s.country_id=?',[india.id],c);
 const cityIds=new Map(cities.map(r=>[JSON.stringify([r.state_id,geoKey(r.district_name),geoKey(r.name)]),r.id]));
 const postcodes=rows.map(r=>{const id=cityIds.get(JSON.stringify([states.get(stateKey(r.state)).id,geoKey(r.district),geoKey(r.name)]));if(!id)fail('Locality mapping could not be resolved');return [id,r.pincode]});
 await batches(c,'INSERT INTO geography_postcodes(city_id,pincode) VALUES ? ON DUPLICATE KEY UPDATE city_id=city_id',postcodes);
 const [after]=await query('SELECT (SELECT COUNT(*) FROM service_states) states,(SELECT COUNT(*) FROM service_cities) cities,(SELECT COUNT(*) FROM geography_postcodes) postcodes',[],c);
 const result={...report,states_created:Number(after.states)-Number(before.states),cities_created:Number(after.cities)-Number(before.cities),postcode_links_created:Number(after.postcodes)-Number(before.postcodes),filename,sha256:createHash('sha256').update(csv).digest('hex')};
 await audit(c,user,'geography_import',india.id,'IMPORTED',`${filename}: ${report.valid_records} shared India geography records`,result);return result;
}
