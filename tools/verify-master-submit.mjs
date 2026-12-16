import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {query,pool} from '/opt/service360/current/server/src/db.js';
import {adaptUser} from '/opt/service360/current/server/src/authorization.js';
import {inboundRouter,inboundMasters} from '/opt/service360/current/server/src/inbound.js';
import {bootstrap} from '/opt/service360/current/server/src/data.js';
const require=createRequire(import.meta.url),{resolvePendingMaster,nextMasterScanner}=require('/root/putaway-labels.cjs'),{eligiblePutawayBins}=require('/root/carton-scanning.cjs'),{BarcodeCollection}=require('/root/collection.cjs'),{submitScanSession}=require('/root/submit-session.cjs');
const code='FG024M45547257799019',report={barcode:code,scope:'Live read-only data and actual mobile submission/handoff helpers; no phone UI/camera test',cases:[]};
try{
 const [record]=await query('SELECT id,role,location_id,region FROM users WHERE email=?',['admin@gmail.com']);const user=adaptUser(record),handler=inboundRouter.stack.find(l=>l.route?.path==='/putaway-options').route.stack[0].handle;
 async function options(){let result;await handler({user},{json:v=>result=v});return result;}
 let draftMaster=null,nextScanner=null,acceptedCount=0,binCount=0;
 const accept=async values=>{const fresh=await options();const {carton,asn}=resolvePendingMaster(values,fresh);const masters=await inboundMasters(user),data=await bootstrap(user);const bins=eligiblePutawayBins(masters,data.locations,asn.warehouse_id,carton.product_id);assert.ok(bins.length);draftMaster=carton;binCount=bins.length;report.asn=asn.code;};
 const accepted=()=>{acceptedCount++;nextScanner=nextMasterScanner(draftMaster);};
 const session=new BarcodeCollection();session.add([{value:'00078096437',format:'code-128'}]);const olderRender=session.snapshot().map(r=>r.value);session.add([{value:code,format:'code-128'}]);
 const fresh=await options();assert.throws(()=>resolvePendingMaster(olderRender,fresh),/No pending master/);report.cases.push({name:'old rendered values reproduce no-pending error despite newer valid session value',result:'PASS'});
 await submitScanSession(session,'',[],[],undefined,accept,accepted);assert.equal(draftMaster.barcode,code);assert.equal(nextScanner,'product');assert.equal(acceptedCount,1);assert.equal(session.snapshot().length,0);report.cases.push({name:'latest live generated master accepted and success handoff is Product S/N scanning',result:'PASS'});
 session.add([{value:'00078096437',format:'code-128'}]);draftMaster=null;nextScanner=null;acceptedCount=0;await submitScanSession(session,code,[],[],undefined,accept,accepted);assert.equal(draftMaster.barcode,code);assert.equal(nextScanner,'product');assert.equal(acceptedCount,1);report.cases.push({name:'pending manual registered barcode included without separate collect tap',result:'PASS'});
 session.add([{value:'00078096437',format:'code-128'}]);nextScanner=null;acceptedCount=0;await assert.rejects(()=>submitScanSession(session,'',[],[],undefined,accept,accepted),/No pending master/);assert.equal(nextScanner,null);assert.equal(acceptedCount,0);assert.equal(session.snapshot().length,1);report.cases.push({name:'unknown label remains blocked and retained without transitioning or inventing parent',result:'PASS'});
 session.clear();session.add([{value:code,format:'code-128'},{value:'00078096437',format:'code-128'}]);session.toggle('00078096437');await submitScanSession(session,'',[],[],undefined,accept,accepted,true);assert.equal(draftMaster.barcode,code);report.cases.push({name:'selected registered master accepted using fresh authorized manifest data',result:'PASS'});
 session.add([{value:code,format:'code-128'}]);session.deselectAll();await assert.rejects(()=>submitScanSession(session,'',[],[],undefined,accept,accepted,true),/Scan or enter/);assert.equal(session.snapshot().length,1);report.cases.push({name:'unselected registered master is not submitted or silently accepted',result:'PASS'});
 report.eligibleBins=binCount;report.result='PASS';
}catch(error){report.result='FAIL';report.error=error.message;process.exitCode=1;}finally{await pool.end();fs.writeFileSync('/root/verify-master-submit-result.json',JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify(report,null,2));}
