import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript'),module={exports:{}};
const {outputText}=ts.transpileModule(readFileSync(new URL('../src/lib/carton-scanning.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}});vm.runInNewContext(outputText,{module,exports:module.exports});
const {addMappedProduct,addPickScan,validateInnerCarton,editInnerCarton,removeInnerCarton,completedInnerMappings,putawayReadiness,eligiblePutawayBins}=module.exports;
const master={barcode:'MASTER',qty:4,units_per_inner:2};
const {selectInnerBatch,selectProductBatch}=module.exports;
test('inner selection validates the entire batch before changing warehouse draft',()=>{
 const inners=[],rows=[];assert.throws(()=>selectInnerBatch(master,inners,rows,['A','MASTER']),/differ/);assert.equal(inners.length,0);assert.equal(rows.length,0);
 const result=selectInnerBatch(master,inners,rows,['A','B']);assert.equal(result.inners.join(','),'A,B');assert.equal(inners.length,0);
});
test('product batch rejection leaves the original mapping unchanged',()=>{
 const rows=[];assert.throws(()=>selectProductBatch(master,['A','B'],rows,'A',['0001','0001']),/already captured/);assert.equal(rows.length,0);
 const result=selectProductBatch(master,['A','B'],rows,'A',['0001','0002']);assert.equal(result.length,2);assert.equal(rows.length,0);assert.equal(result[0].inner_carton_barcode,'A');
});
test('multiple products retain leading zeroes and map to separate inner cartons',()=>{let r=[];for(const [inner,serial] of [['A','0001'],['A','0002'],['B','0003'],['B','0004']])r=addMappedProduct(r,serial,inner,master);assert.equal(r.length,4);assert.equal(r[0].product_barcode,'0001');assert.equal(r[3].inner_carton_barcode,'B')});
test('products cannot be scanned before an inner carton',()=>assert.throws(()=>addMappedProduct([],'P','',master),/inner carton first/));
test('duplicate products are rejected across inner cartons regardless of case',()=>assert.throws(()=>addMappedProduct([{product_barcode:'Abc',inner_carton_barcode:'A'}],'abc','B',master),/already captured/));
test('a full inner carton rejects additional products',()=>assert.throws(()=>addMappedProduct([{product_barcode:'1',inner_carton_barcode:'A'},{product_barcode:'2',inner_carton_barcode:'A'}],'3','A',master),/inner carton is full/));
test('transfers keep their original inner-to-product mapping',()=>assert.throws(()=>addMappedProduct([],'P','WRONG',{...master,transfer:true,expected_serials:['P'],expected_inner_mapping:[{product_barcode:'P',inner_carton_barcode:'A'}]}),/another inner/));
const picks=[{master_barcode:'M',inner_barcode:'I',serial:'P'}];const proof=()=>({masters:[],inners:[],serials:[]});
test('outbound inner scanning requires the parent master',()=>assert.throws(()=>addPickScan(picks,proof(),'inner','I'),/parent master carton first/));
test('outbound product scanning requires both carton levels',()=>assert.throws(()=>addPickScan(picks,{masters:['M'],inners:[],serials:[]},'product','P'),/parent master and inner/));
test('outbound scan sequence accepts only the FIFO product',()=>{let p=proof();for(const [stage,code] of [['master','M'],['inner','I'],['product','P']])p=addPickScan(picks,p,stage,code);assert.equal(p.serials[0],'P');assert.throws(()=>addPickScan(picks,p,'product','UNKNOWN'),/not on this FIFO/) });
test('loose inventory does not require scanning historical empty cartons',()=>{const p=addPickScan([{...picks[0],master_intact:0,inner_intact:0}],proof(),'product','P');assert.equal(p.serials[0],'P')});

test('collect several inner cartons before product scans and reject duplicate numbers',()=>{let inners=[];for(const value of ['0001','0002'])inners.push(validateInnerCarton(value,inners,[],master));assert.equal(inners.length,2);assert.throws(()=>validateInnerCarton('0001',inners,[],master),/already scanned/);assert.throws(()=>validateInnerCarton('0003',inners,[],master),/configured/)});
test('inner carton correction retains products and blocks duplicate or parent labels',()=>{const rows=[{product_barcode:'P1',inner_carton_barcode:'A'}];const next=editInnerCarton(['A','B'],rows,master,'A','0009');assert.equal(next.rows[0].inner_carton_barcode,'0009');assert.equal(rows[0].inner_carton_barcode,'A');assert.throws(()=>editInnerCarton(['A','B'],rows,master,'A','b'),/already scanned/);assert.throws(()=>editInnerCarton(['A'],rows,master,'A','MASTER'),/must differ/);assert.throws(()=>editInnerCarton(['A'],rows,master,'A','P1'),/must differ/)});
test('removing an inner carton removes only its mapped products and allows rescanning',()=>{const next=removeInnerCarton(['A','B'],[{product_barcode:'1',inner_carton_barcode:'A'},{product_barcode:'2',inner_carton_barcode:'B'}],'A');assert.equal(next.inners.join(','),'B');assert.equal(next.rows.length,1);assert.equal(next.rows[0].product_barcode,'2');assert.equal(validateInnerCarton('A',next.inners,next.rows,master),'A')});
test('inner corrections preserve original transfer product ownership',()=>{const rows=[{product_barcode:'P',inner_carton_barcode:'A'}],transfer={...master,expected_inner_mapping:[...rows,{product_barcode:'Q',inner_carton_barcode:'B'}]};assert.throws(()=>editInnerCarton(['A'],rows,transfer,'A','B'),/original transfer/);assert.throws(()=>validateInnerCarton('C',[],[],transfer),/not on this transfer/)});

test('completing scans rejects missing inner cartons and duplicate labels',()=>{assert.throws(()=>completedInnerMappings(master,['A']),/Scan all/);assert.throws(()=>completedInnerMappings(master,['A','a']),/Scan all/)});
test('completed cartons reuse known product mappings without inventing serials',()=>{const known={...master,expected_inner_mapping:[{product_barcode:'0001',inner_carton_barcode:'A'},{product_barcode:'0002',inner_carton_barcode:'A'},{product_barcode:'0003',inner_carton_barcode:'B'},{product_barcode:'0004',inner_carton_barcode:'B'}]};const rows=completedInnerMappings(known,['B','A']);assert.equal(rows.length,4);assert.equal(rows[0].product_barcode,'0001');assert.equal(completedInnerMappings(master,['A','B']).length,0);assert.equal(completedInnerMappings({...known,expected_inner_mapping:known.expected_inner_mapping.slice(0,2)},['A','B']).length,0)});

test('pallet selection opens after inner Complete even when product mappings are missing',()=>{const state=putawayReadiness(true,true,false);assert.equal(state.canSelectLocation,true);assert.equal(state.canSubmit,false);assert.equal(putawayReadiness(true,true,true).canSubmit,true)});
test('incomplete scans or active corrections cannot advance to location or submission',()=>{for(const state of [putawayReadiness(true,false,true),putawayReadiness(true,true,true,false,true),putawayReadiness(false,true,true)]){assert.equal(state.canSelectLocation,false);assert.equal(state.canSubmit,false)}assert.equal(putawayReadiness(true,false,false,true).canSelectLocation,true)});
test('fresh pallet options retain warehouse, active, product and location scope with numeric IDs',()=>{const masters=[{kind:'PALLET',active:true,warehouse_id:'1',location_id:'10',code:'R1-P1-L0'},{kind:'PALLET',active:true,warehouse_id:2,location_id:11,code:'OTHER'},{kind:'PALLET',active:false,warehouse_id:1,location_id:12,code:'OFF'},{kind:'PALLET',active:true,warehouse_id:1,location_id:13,code:'DEDICATED'}];const rows=eligiblePutawayBins(masters,[{id:10,type:'BIN'},{id:11,type:'BIN'},{id:12,type:'BIN'},{id:13,type:'BIN',product_id:99},{id:14,type:'BIN'}],1,2);assert.equal(rows.length,1);assert.equal(rows[0].storage_code,'R1-P1-L0');assert.equal(rows[0].id,10)});
