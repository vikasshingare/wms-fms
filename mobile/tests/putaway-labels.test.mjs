import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript');
function load(file){const module={exports:{}};vm.runInNewContext(ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module,exports:module.exports,Set,Map});return module.exports;}
const {resolvePendingMaster,automaticLabels}=load('../src/lib/putaway-labels.ts');
const {selectProductBatch,eligiblePutawayBins}=load('../src/lib/carton-scanning.ts');
const master={id:8,barcode:'000MASTER',asn_id:'7',warehouse_id:3,product_id:2,qty:21,units_per_inner:7,inners_per_master:3};
const options=()=>({asns:[{id:7,warehouse_id:3}],cartons:[{...master}]});
test('product serial decoded first does not mask the pending master in a full batch',()=>{
 const result=resolvePendingMaster(['000PRODUCT1','000PRODUCT2','000MASTER'],options());assert.equal(result.carton.barcode,'000MASTER');assert.equal(result.asn.id,7);
});
test('numeric and string ASN and warehouse identifiers resolve consistently',()=>{
 const data=options();data.cartons[0].warehouse_id='3';assert.equal(resolvePendingMaster(['000master'],data).carton.barcode,'000MASTER');
});
test('unknown product labels cannot create a master or bypass a missing manifest',()=>{
 assert.throws(()=>resolvePendingMaster(['000PRODUCT1'],options()),/Scan the outer master/);
 assert.throws(()=>resolvePendingMaster(['000MASTER'],{asns:[],cartons:[]}),/No pending master/);
});
test('two scanned pending masters are rejected rather than selecting an arbitrary parent',()=>{
 const data=options();data.cartons.push({...master,id:9,barcode:'SECOND'});assert.throws(()=>resolvePendingMaster(['SECOND','000MASTER'],data),/Multiple pending/);
});
test('inconsistent ASN/warehouse links and invalid packing configuration are blocked',()=>{
 let data=options();data.asns[0].warehouse_id=4;assert.throws(()=>resolvePendingMaster(['000MASTER'],data),/warehouse mapping/);
 data=options();data.cartons[0].units_per_inner=0;assert.throws(()=>resolvePendingMaster(['000MASTER'],data),/valid carton configuration/);
 data=options();data.cartons[0].asn_id=99;assert.throws(()=>resolvePendingMaster(['000MASTER'],data),/warehouse mapping/);
});
test('automatic capture keeps all 21 complete serials and excludes duplicates and parent labels',()=>{
 const labels=Array.from({length:21},(_,i)=>`000SERIAL-${i}`);
 const result=automaticLabels(['000MASTER','INNER',...labels,...labels],[],['000MASTER','INNER']);assert.deepEqual(Array.from(result),labels);
 assert.equal(automaticLabels(['000a','000A','000b'],['000B']).join(','),'000a');
});
test('21 automatically collected products retain their master/inner ownership and scoped pallet',()=>{
 const labels=Array.from({length:21},(_,i)=>`000SERIAL-${i}`),inners=['I1','I2','I3'];let rows=[];
 for(let i=0;i<3;i++)rows=selectProductBatch(master,inners,rows,inners[i],automaticLabels(['000MASTER',...labels.slice(i*7,(i+1)*7),inners[i]],[],['000MASTER',...inners]));
 assert.equal(rows.length,21);for(const inner of inners)assert.equal(rows.filter(r=>r.inner_carton_barcode===inner).length,7);
 const bins=eligiblePutawayBins([{kind:'PALLET',active:true,warehouse_id:3,location_id:40,code:'R1-P1-L0'},{kind:'PALLET',active:true,warehouse_id:4,location_id:41}], [{id:40,type:'BIN',product_id:2},{id:41,type:'BIN'}],3,2);
 assert.equal(bins.length,1);assert.equal(bins[0].id,40);
 const payload=rows.map(row=>({...row,master_carton_barcode:master.barcode}));assert.equal(payload.every(row=>row.master_carton_barcode==='000MASTER'),true);
});
