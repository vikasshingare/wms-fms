/**
 * Deployment-server acceptance probe. Requires local root mysql/mysqldump access,
 * /etc/service360/api.env loaded by Node, and transpiled mobile helper modules
 * /root/putaway-labels.cjs, /root/carton-scanning.cjs, /root/collection.cjs,
 * /root/core.cjs and the existing JsBarcode distribution as /root/JsBarcode.all.cjs.
 * Copies base tables to a fresh service360_scanqa_* database, creates a scoped
 * temporary SQL account, binds its API to loopback, and cleans both in finally.
 * All product serials in this test are software fixtures, never camera results.
 * Optional SCANNER_VERIFY_WMS_SOURCE patches ONLY the isolated API copy.
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import vm from 'node:vm';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
const require=createRequire('/opt/service360/current/server/package.json'),mysql=require('mysql2/promise'),bcrypt=require('bcryptjs');
const {resolvePendingMaster,automaticLabels}=require('/root/putaway-labels.cjs');
const {selectInnerBatch,selectProductBatch,putawayReadiness,eligiblePutawayBins}=require('/root/carton-scanning.cjs');
const {BarcodeCollection}=require('/root/collection.cjs');
const browserEncoder={window:{}};vm.runInNewContext(fs.readFileSync('/root/JsBarcode.all.cjs','utf8'),browserEncoder);const JsBarcode=browserEncoder.window.JsBarcode;
const tag=Date.now().toString(),db='service360_scanqa_'+tag,dbUser='scanqa_'+tag,dbPassword=randomBytes(24).toString('hex'),password=randomBytes(16).toString('hex');
const dir='/root/service360-scanner-verify-'+tag,serverDir=dir+'/server';fs.mkdirSync(serverDir,{recursive:true,mode:0o700});fs.chmodSync(dir,0o700);
const report={scope:'Authenticated real HTTP/MySQL workflow tests in disposable database copy; no physical camera tests',database:db,cases:[],issues:[],cleanup:false};
let dbCreated=false,userCreated=false,pool,apiProcess,logFd;
const adminSql=sql=>new Promise((resolve,reject)=>{const p=spawn('mysql',['--batch','--skip-column-names'],{stdio:['pipe','pipe','pipe']});let out='',err='';p.stdout.on('data',v=>out+=v);p.stderr.on('data',v=>err+=v);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()):reject(Error('MySQL administrative step failed: '+err.replaceAll(dbPassword,'[redacted]'))));p.stdin.end(sql);});
const record=(name,condition,detail)=>{report.cases.push({name,result:condition?'PASS':'FAIL',...(detail?{detail}:{})});if(!condition)report.issues.push(name);};
const countLive=()=>adminSql("SELECT (SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns),(SELECT COUNT(*) FROM service360.cartons),(SELECT COUNT(*) FROM service360.movements),(SELECT COUNT(*) FROM service360.putaway_tasks);");
let before;
try{
 if((process.env.DB_NAME||'service360')!=='service360'||!['127.0.0.1','localhost'].includes(process.env.DB_HOST||'127.0.0.1')||Number(process.env.DB_PORT||3306)!==3306)throw Error('Verification only supports the local MySQL source; no remote schema writes allowed');
 before=await countLive();report.liveCountsBefore=before;
 await adminSql('CREATE DATABASE `'+db+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;');dbCreated=true;
 await adminSql("CREATE USER '"+dbUser+"'@'127.0.0.1' IDENTIFIED BY '"+dbPassword+"';");userCreated=true;
 await adminSql("GRANT ALL PRIVILEGES ON `"+db+"`.* TO '"+dbUser+"'@'127.0.0.1';");
 const tables=(await adminSql("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='service360' AND TABLE_TYPE='BASE TABLE';")).split('\n');if(tables.some(t=>!/^\w+$/.test(t)))throw Error('Unsafe schema table name');
 await new Promise((resolve,reject)=>{const dump=spawn('mysqldump',['--single-transaction','--no-tablespaces','--skip-triggers','--skip-events','--skip-add-locks','service360',...tables],{stdio:['ignore','pipe','pipe']}),load=spawn('mysql',[db],{stdio:['pipe','ignore','pipe']});let errors='',dumpCode,loadCode;dump.stderr.on('data',v=>errors+=v);load.stderr.on('data',v=>errors+=v);dump.stdout.pipe(load.stdin);load.stdin.on('error',()=>{});const done=()=>{if(dumpCode===undefined||loadCode===undefined)return;if(dumpCode||loadCode)reject(Error('Database copy failed: '+errors));else resolve()};dump.on('error',reject);load.on('error',reject);dump.on('close',c=>{dumpCode=c;done()});load.on('close',c=>{loadCode=c;done()});});
 pool=mysql.createPool({host:'127.0.0.1',user:dbUser,password:dbPassword,database:db,connectionLimit:3,dateStrings:true,decimalNumbers:true});
 const q=async(sql,args=[])=>{const [rows]=await pool.execute(sql,args);return rows};
 assert.equal((await q('SELECT DATABASE() name'))[0].name,db);
 fs.cpSync('/opt/service360/current/server/src',serverDir+'/src',{recursive:true});fs.copyFileSync('/opt/service360/current/server/package.json',serverDir+'/package.json');fs.symlinkSync('/opt/service360/current/server/node_modules',serverDir+'/node_modules','dir');
 if(process.env.SCANNER_VERIFY_WMS_SOURCE){fs.copyFileSync(process.env.SCANNER_VERIFY_WMS_SOURCE,serverDir+'/src/wms.js');report.candidateWmsOverride=true;}
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})});
 logFd=fs.openSync(dir+'/api.log','w',0o600);
 apiProcess=spawn(process.execPath,[serverDir+'/src/index.js'],{cwd:serverDir,env:{...process.env,DB_HOST:'127.0.0.1',DB_PORT:'3306',DB_NAME:db,DB_USER:dbUser,DB_PASSWORD:dbPassword,JWT_SECRET:randomBytes(48).toString('hex'),HOST:'127.0.0.1',PORT:String(port)},stdio:['ignore',logFd,logFd]});
 const base='http://127.0.0.1:'+port+'/api/v1';
 let healthy=false;for(let i=0;i<50;i++){try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(1000)});if(r.ok){healthy=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}assert.equal(healthy,true,'isolated API startup');
 const api=async(method,route,body,token,expected)=>{const r=await fetch(base+route,{method,headers:{'Content-Type':'application/json','X-Service360-App':'wms',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});const data=await r.json();if(expected!==undefined&&r.status!==expected)throw Error(method+' '+route+' expected '+expected+', got '+r.status+' '+(data.error||''));return {status:r.status,data}};
 const hash=await bcrypt.hash(password,12),email='qa-admin-'+tag+'@example.invalid';await q('INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)',['Isolated scanner verification',email,hash,'SUPER_ADMIN']);
 const login=async(email)=>(await api('POST','/auth/login',{email,password},undefined,200)).data.access_token;
 const admin=await login(email);record('real bcrypt/JWT WMS login in isolated API',!!admin);
 const master=async(body)=>(await api('POST','/inbound/masters',body,admin,201)).data;
 const warehouse=async(suffix)=>{const wh=await master({kind:'WAREHOUSE',code:'Q'+tag+suffix,name:'Scanner QA '+suffix,region:'QA'}),zone=await master({kind:'ZONE',code:'Z'+tag+suffix,name:'QA Zone',warehouse_id:wh.id}),bin=await master({kind:'PALLET',code:'R1-P1-L0',name:'QA bin',warehouse_id:wh.id,parent_id:zone.id,capacity:100,location_type:'BIN'});return {wh,zone,bin}};
 const A=await warehouse('A'),B=await warehouse('B');record('same pallet code in two warehouses has distinct physical locations',A.bin.code===B.bin.code&&A.bin.location_id!==B.bin.location_id);
 const product=(await api('POST','/products',{sku:'QA-'+tag,name:'21-piece verification product',units_per_inner_carton:7,inner_cartons_per_master:3},admin,200)).data;
 const small=await master({kind:'PALLET',code:'SMALL',name:'Capacity 5',warehouse_id:A.wh.id,parent_id:A.zone.id,capacity:5});
 const inactive=await master({kind:'PALLET',code:'INACTIVE',name:'Inactive bin',warehouse_id:A.wh.id,parent_id:A.zone.id,capacity:100});await q('UPDATE inbound_masters SET active=0 WHERE id=?',[inactive.id]);
 const opEmail='qa-op-'+tag+'@example.invalid',otherEmail='qa-other-'+tag+'@example.invalid',auditEmail='qa-audit-'+tag+'@example.invalid';
 for(const [mail,role,location] of [[opEmail,'WAREHOUSE_OPERATOR',A.wh.location_id],[otherEmail,'WAREHOUSE_OPERATOR',B.wh.location_id],[auditEmail,'AUDITOR',A.wh.location_id]])await api('POST','/users',{name:'QA role verification',email:mail,password,role,location_id:location},admin,201);
 const op=await login(opEmail),other=await login(otherEmail),auditor=await login(auditEmail);
 const createAsn=async(suffix,qty=21)=>{const result=(await api('POST','/asns',{warehouse_id:A.wh.id,invoice_no:'QA-'+tag+'-'+suffix,vendor:'Isolated QA',lines:[{product_id:product.id,expected_qty:qty}]},admin,200)).data;return (await api('GET','/inbound/asns/'+result.id,undefined,admin,200)).data;};
 const asn=await createAsn('MAIN'),carton=asn.cartons.find(c=>c.type==='MASTER_CARTON'),line=asn.lines[0];assert.equal(carton.qty,21);
 const labelPayload=(await api('GET','/inbound/asns/'+asn.id+'/labels',undefined,admin,200)).data;
 const generatedLabel=labelPayload.labels.find(l=>l.carton_id===carton.id),[stored]=await q('SELECT barcode,asn_id,asn_line_id,product_id,location_id FROM cartons WHERE id=?',[carton.id]);
 record('ASN creation persists generated master against exact ASN line/product/receiving warehouse',stored.asn_id===asn.id&&stored.asn_line_id===line.id&&stored.product_id===product.id&&stored.location_id===A.wh.location_id);
 record('label API returns exact stored generated barcode and correct ASN reference',generatedLabel?.barcode===stored.barcode&&generatedLabel?.asn_no===asn.code&&generatedLabel?.type==='MASTER_CARTON');
 const printed={};JsBarcode(printed,generatedLabel.barcode,{format:'CODE128',displayValue:false,height:65,width:1.6,margin:14});
 record('actual label CODE128 encoder preserves complete generated barcode',printed.encodings.length>0&&printed.encodings.every(e=>e.text===stored.barcode&&e.options.format==='CODE128'&&e.data.length>0));
 const reprint=(await api('GET','/inbound/asns/'+asn.id+'/labels',undefined,admin,200)).data;record('label reprint does not regenerate or replace barcode',reprint.labels.find(l=>l.carton_id===carton.id)?.barcode===stored.barcode&&(await q('SELECT barcode FROM cartons WHERE id=?',[carton.id]))[0].barcode===stored.barcode);
 const collectedMaster=new BarcodeCollection();collectedMaster.add([{value:generatedLabel.barcode,format:'code-128'}]);collectedMaster.add([{value:generatedLabel.barcode,format:'code-128'}]);
 const scannedMasterValues=automaticLabels(collectedMaster.snapshot().map(r=>r.value));record('mobile collection retains full generated barcode once without suffix/numeric conversion',scannedMasterValues.length===1&&scannedMasterValues[0]===stored.barcode);
 const multi=await createAsn('MULTI',42),multiLabels=(await api('GET','/inbound/asns/'+multi.id+'/labels',undefined,admin,200)).data.labels;
 record('multiple cartons under one generated ASN receive distinct registered barcodes',multiLabels.length===2&&new Set(multiLabels.map(l=>l.barcode)).size===2&&multiLabels.every(l=>multi.cartons.some(c=>c.id===l.carton_id&&c.barcode===l.barcode&&c.asn_id===multi.id)));
 await api('POST','/inbound/asns/'+multi.id+'/entry/manifest',{lines:[{id:multi.lines[0].id,GOOD:2,BAD:0,DAMAGE:0}]},admin,200);
 const multiOptions=(await api('GET','/inbound/putaway-options',undefined,op,200)).data;
 record('each generated carton resolves independently to its correct identity under the same ASN',multiLabels.every(l=>{const r=resolvePendingMaster([l.barcode],multiOptions);return r.carton.id===l.carton_id&&r.asn.id===multi.id}));
 let asnNumberRejected=false;try{resolvePendingMaster([multi.code],multiOptions)}catch{asnNumberRejected=true}record('scanner does not confuse ASN number with master-carton barcode',asnNumberRejected);
 const inners=['QA-I1-'+tag,'QA-I2-'+tag,'QA-I3-'+tag],serials=Array.from({length:21},(_,i)=>'QA-S-'+tag+'-'+String(i).padStart(3,'0'));
 let rows=[];for(let i=0;i<3;i++)rows=selectProductBatch({...carton,units_per_inner:7},inners,rows,inners[i],automaticLabels([carton.barcode,inners[i],...serials.slice(i*7,(i+1)*7)],[],[carton.barcode,...inners]));
 const payload={destination_location_id:A.bin.location_id,rows:rows.map(row=>({...row,master_carton_barcode:carton.barcode,condition:'GOOD'}))},route='/inbound/asns/'+asn.id+'/entry/putaway-mapping';
 let options=(await api('GET','/inbound/putaway-options',undefined,op,200)).data;record('unsaved manifest excluded from options',!options.cartons.some(c=>c.id===carton.id));
 let r=await api('POST',route,payload,op);record('mapping without saved manifest rejected',r.status===409&&/manifest/i.test(r.data.error));
 record('missing-manifest rejection leaves no assets',Number((await q('SELECT COUNT(*) n FROM assets WHERE asn_id=?',[asn.id]))[0].n)===0);
 r=await api('POST','/inbound/asns/'+asn.id+'/entry/manifest',{lines:[{id:line.id,GOOD:2,BAD:0,DAMAGE:0}]},op);record('incorrect manifest box total rejected',r.status===400);
 await api('POST','/inbound/asns/'+asn.id+'/entry/manifest',{lines:[{id:line.id,GOOD:1,BAD:0,DAMAGE:0}]},op,200);
 options=(await api('GET','/inbound/putaway-options',undefined,op,200)).data;record('saved-manifest API exposes the unchanged generated/printed master barcode',options.cartons.some(c=>c.id===carton.id&&c.barcode===generatedLabel.barcode&&c.asn_id===asn.id));const generatedMatch=resolvePendingMaster(scannedMasterValues,options);record('scanner submission accepts the ASN-generated label with its exact parent linkage',generatedMatch.carton.id===carton.id&&generatedMatch.asn.id===asn.id);const resolved=resolvePendingMaster(['00078096437',...serials,carton.barcode],options);record('fresh authorized options resolve master despite product-first batch',resolved.carton.id===carton.id&&String(resolved.asn.id)===String(asn.id));
 record('reported barcode not registered in snapshot',!options.cartons.some(c=>c.barcode==='00078096437'));
 const otherOptions=(await api('GET','/inbound/putaway-options',undefined,other,200)).data;record('other warehouse operator cannot see pending master',!otherOptions.cartons.some(c=>c.id===carton.id));
 r=await api('POST',route,payload,other);record('other warehouse operator cannot process ASN',r.status===403);
 r=await api('POST',route,payload,auditor);record('auditor cannot submit putaway',r.status===403);
 const masters=(await api('GET','/inbound/masters',undefined,op,200)).data,snapshot=(await api('GET','/bootstrap',undefined,op,200)).data,bins=eligiblePutawayBins(masters,snapshot.locations,A.wh.id,product.id);
 record('mobile pallet options contain correct bin and exclude foreign/inactive bins',bins.some(b=>b.id===A.bin.location_id)&&!bins.some(b=>b.id===B.bin.location_id||b.id===inactive.location_id));
 const completed=selectInnerBatch(resolved.carton,[],[],inners),readiness=putawayReadiness(true,true,false);record('inner completion enables pallet before final product submission',completed.inners.length===3&&readiness.canSelectLocation&&!readiness.canSubmit);
 r=await api('POST',route,{...payload,destination_location_id:B.bin.location_id},op);record('wrong warehouse pallet rejected',r.status===403);
 r=await api('POST',route,{...payload,destination_location_id:small.location_id},op);record('insufficient bin capacity rejected',r.status===409&&r.data.code==='BIN_CAPACITY');
 record('failed destination submissions roll back receipt and assets',Number((await q('SELECT COUNT(*) n FROM assets WHERE asn_id=?',[asn.id]))[0].n)===0&&(await q('SELECT status FROM cartons WHERE id=?',[carton.id]))[0].status==='EXPECTED');
 const extra=await createAsn('INACTIVE'),extraCarton=extra.cartons.find(c=>c.type==='MASTER_CARTON');await api('POST','/inbound/asns/'+extra.id+'/entry/manifest',{lines:[{id:extra.lines[0].id,GOOD:1,BAD:0,DAMAGE:0}]},op,200);
 const extraRows=rows.map(row=>({...row,product_barcode:row.product_barcode+'X',inner_carton_barcode:row.inner_carton_barcode+'X',master_carton_barcode:extraCarton.barcode,condition:'GOOD'}));
 r=await api('POST','/inbound/asns/'+extra.id+'/entry/putaway-mapping',{destination_location_id:inactive.location_id,rows:extraRows},op);record('server rejects inactive pallet even for direct/stale submission',r.status>=400,{httpStatus:r.status});
 await api('POST',route,payload,op,200);
 const assets=await q('SELECT serial,status,location_id,master_carton_id,inner_carton_id FROM assets WHERE asn_id=?',[asn.id]);record('all 21 assets committed to selected pallet with original master/inner ownership',assets.length===21&&assets.every(a=>a.status==='AVAILABLE'&&a.location_id===A.bin.location_id&&a.master_carton_id===carton.id&&a.inner_carton_id));
 const children=await q("SELECT qty,status,location_id FROM cartons WHERE parent_id=? AND type='INNER_CARTON'",[carton.id]);record('three inner cartons stored together on selected pallet',children.length===3&&children.every(c=>c.qty===7&&c.status==='STORED'&&c.location_id===A.bin.location_id));
 const [task]=await q('SELECT id,status,actual_location_id,putaway_qty FROM putaway_tasks WHERE carton_id=?',[carton.id]);record('putaway task completed for exact destination and 21 pieces',task?.status==='COMPLETED'&&task.actual_location_id===A.bin.location_id&&task.putaway_qty===21);
 const movementBefore=Number((await q("SELECT COUNT(*) n FROM movements WHERE source_type='putaway' AND source_id=?",[task?.id||0]))[0].n);const assetCountBefore=Number((await q('SELECT COUNT(*) n FROM assets'))[0].n);await api('POST',route,payload,op,200);record('duplicate matching submission does not duplicate assets',Number((await q('SELECT COUNT(*) n FROM assets'))[0].n)===assetCountBefore);record('duplicate matching submission does not duplicate movements',Number((await q("SELECT COUNT(*) n FROM movements WHERE source_type='putaway' AND source_id=?",[task.id]))[0].n)===movementBefore);
 options=(await api('GET','/inbound/putaway-options',undefined,op,200)).data;record('completed master removed from pending options',!options.cartons.some(c=>c.id===carton.id));
 await q('UPDATE inbound_masters SET active=0 WHERE warehouse_id=? AND kind=?',[A.wh.id,'PALLET']);
 const noBinAsn=await createAsn('NOACTIVEBIN'),noBinCarton=noBinAsn.cartons.find(c=>c.type==='MASTER_CARTON');await api('POST','/inbound/asns/'+noBinAsn.id+'/entry/manifest',{lines:[{id:noBinAsn.lines[0].id,GOOD:1,BAD:0,DAMAGE:0}]},op,200);
 const noBinRows=rows.map(row=>({...row,product_barcode:row.product_barcode+'N',inner_carton_barcode:row.inner_carton_barcode+'N',master_carton_barcode:noBinCarton.barcode,condition:'GOOD'}));
 r=await api('POST','/inbound/asns/'+noBinAsn.id+'/entry/putaway-mapping',{rows:noBinRows},op);record('automatic recommendation rejects warehouses with no active bins',r.status>=400&&Number((await q('SELECT COUNT(*) n FROM assets WHERE asn_id=?',[noBinAsn.id]))[0].n)===0);
 report.summary={passed:report.cases.filter(c=>c.result==='PASS').length,failed:report.issues.length};
}catch(error){report.error=error.message.replaceAll(dbPassword,'[redacted]').replaceAll(password,'[redacted]');process.exitCode=1;}
finally{
 if(apiProcess){apiProcess.kill('SIGTERM');await Promise.race([new Promise(resolve=>apiProcess.once('exit',resolve)),new Promise(resolve=>setTimeout(()=>{apiProcess.kill('SIGKILL');resolve()},4000))]);}if(logFd!==undefined)fs.closeSync(logFd);if(pool)await pool.end();
 try{if(dbCreated)await adminSql('DROP DATABASE `'+db+'`;');if(userCreated)await adminSql("DROP USER '"+dbUser+"'@'127.0.0.1';");report.cleanup=true;report.liveCountsAfter=await countLive();report.liveCountsUnchanged=before===report.liveCountsAfter;}catch(error){report.cleanupError=error.message;process.exitCode=1;}
 if(report.issues.length)process.exitCode=1;
 fs.writeFileSync(dir+'/result.json',JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify({...report,evidencePath:dir+'/result.json'},null,2));
}
