import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript'),module={exports:{}};
const code=ts.transpileModule(readFileSync(new URL('../src/scanning/core.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
vm.runInNewContext(code,{module,exports:module.exports,Promise,Date,Map,Set});
const {ScanQueue,BarcodeTracker,clampRect,addCount,sessionCsv}=module.exports;
const scan=value=>({value,format:'code-128'});
test('camera, paste and manual submissions validate in one ordered lane',async()=>{
 let active=0,max=0;const calls=[],accepted=[];const q=new ScanQueue(async value=>{max=Math.max(max,++active);calls.push(value);await new Promise(r=>setTimeout(r,5));active--;return true},c=>accepted.push(c.value));
 await Promise.all(['001','002','003'].map(value=>q.enqueue(scan(value))));assert.equal(max,1);assert.deepEqual(calls,['001','002','003']);assert.deepEqual(accepted,calls);
});
test('concurrent and later duplicate observations count once, preserving label spelling',async()=>{
 const accepted=[];const q=new ScanQueue(async()=>true,c=>accepted.push(c.value));const result=await Promise.all(['000Ab','000ab','000Ab'].map(v=>q.enqueue(scan(v))));assert.equal(accepted.length,1);assert.equal(accepted[0],'000Ab');assert.equal(result.filter(r=>r.status==='accepted').length,1);assert.equal((await q.enqueue(scan('000AB'))).status,'duplicate');
});
test('rejected validation is never accepted and can be retried after correction',async()=>{
 let allowed=false;const accepted=[];const q=new ScanQueue(()=>allowed,c=>accepted.push(c.value));assert.equal((await q.enqueue(scan('P1'))).status,'rejected');allowed=true;assert.equal((await q.enqueue(scan('P1'))).status,'accepted');assert.deepEqual(accepted,['P1']);
});
test('stopping drains an in-flight validation and prevents queued callbacks',async()=>{
 let release;const seen=[];const q=new ScanQueue(value=>{seen.push(value);return new Promise(r=>{release=r})},()=>{});const first=q.enqueue(scan('P1'));await Promise.resolve();const second=q.enqueue(scan('P2'));q.stop();release(true);await first;assert.equal((await second).status,'rejected');await q.drain();assert.deepEqual(seen,['P1']);assert.equal((await q.enqueue(scan('P3'))).status,'rejected');
});
test('session quota blocks extra labels before warehouse callbacks',async()=>{let calls=0;const q=new ScanQueue(()=>{calls++;return true},()=>{},1);await q.enqueue(scan('A'));assert.equal((await q.enqueue(scan('B'))).status,'rejected');assert.equal(calls,1)});
test('control characters are rejected before business validation',async()=>{let called=false;const q=new ScanQueue(()=>{called=true},()=>{});assert.equal((await q.enqueue(scan('AB\u0000CD'))).status,'rejected');assert.equal(called,false)});
test('tracker keeps two identical-valued labels spatially distinct',()=>{
 const tracker=new BarcodeTracker();const a={...scan('EAN'),rect:{x:10,y:10,width:40,height:20}},b={...scan('EAN'),rect:{x:120,y:10,width:40,height:20}};
 const first=tracker.update([a,b],100),next=tracker.update([b,a],200);assert.notEqual(first[0].trackId,first[1].trackId);assert.equal(next[0].trackId,first[1].trackId);assert.equal(next[1].hits,2);
});
test('tracker tolerates a temporary missed decode and expires old observations',()=>{const t=new BarcodeTracker(),a={...scan('P'),rect:{x:5,y:5,width:40,height:20}};const id=t.update([a],100)[0].trackId;t.update([],200);assert.equal(t.update([a],300)[0].trackId,id);assert.notEqual(t.update([a],1500)[0].trackId,id)});
test('ROI padding clamps every edge and out-of-frame coordinates',()=>{assert.deepEqual(JSON.parse(JSON.stringify(clampRect({x:-4,y:-5,width:50,height:30},100,100,5))),{x:0,y:0,width:51,height:30});const r=clampRect({x:200,y:200,width:20,height:20},100,100,5);assert.equal(r.x,100);assert.equal(r.width,0)});
test('counting repeated item codes requires explicit count calls; unique mode stays one',()=>{let rows=addCount([],scan('00123'),'t1');rows=addCount(rows,scan('00123'),'t2');assert.equal(rows[0].quantity,1);rows=addCount(rows,scan('00123'),'t3',false);assert.equal(rows[0].quantity,2);assert.equal(rows[0].value,'00123')});
test('CSV quotes barcode values, timestamps and dangerous spreadsheet cells',()=>{const csv=sessionCsv('=unsafe',addCount([],scan('00123'),'2026-11-29'));assert.ok(csv.includes('"00123"'));assert.ok(csv.includes('"\'=unsafe"'));assert.ok(csv.includes('"code-128","1","2026-11-29"'))});
test('physical batches cannot exceed the unique session cap and CSV guards whitespace formulas',()=>{const rows=Array.from({length:1000},(_,i)=>({value:String(i),format:'manual',quantity:1,firstRead:'t',lastRead:'t'}));assert.throws(()=>addCount(rows,scan('NEW'),'t',false),/Session limit/);assert.equal(addCount(rows,scan('0'),'t',false)[0].quantity,2);const csv=sessionCsv('  =SUM(A1)',[rows[0]]);assert.ok(csv.includes('"\'  =SUM(A1)"'))});
