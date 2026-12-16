import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMappingCsv,mappingMatrix,validateDirectMapping} from '../src/direct-putaway.mjs';
const asn={cartons:[{barcode:'MASTER',type:'MASTER_CARTON',qty:2}]};
const csv='master_carton_barcode,product_barcode,condition,putaway_location\r\nMASTER,00001,GOOD,\r\nMASTER,00002,GOOD,\r\n';
test('direct CSV preview preserves leading zeros and validates exact master quantity',()=>{const result=validateDirectMapping(parseMappingCsv(csv),asn);assert.equal(result.products,2);assert.equal(result.masters,1);assert.equal(result.rows[0].product_barcode,'00001');assert.ok(result.rows.every(row=>!Object.hasOwn(row,'inner_carton_barcode')))});
test('quoted CSV, BOM, escaped quotes and CRLF parse correctly',()=>{assert.equal(parseMappingCsv('\uFEFFmaster_carton_barcode,product_barcode,condition\r\n"MASTER","00""01",GOOD')[0].product_barcode,'00"01');assert.throws(()=>parseMappingCsv('a,b\n"unclosed'),/quote/)});
test('incomplete, duplicate, wrong-master and grouped files cannot enable submission',()=>{const rows=parseMappingCsv(csv);assert.throws(()=>validateDirectMapping(rows.slice(0,1),asn),/exactly 2/);assert.throws(()=>validateDirectMapping([rows[0],rows[0]],asn),/Duplicate/);assert.throws(()=>validateDirectMapping(rows,{cartons:[]}),/selected ASN/);assert.throws(()=>validateDirectMapping(rows.map(r=>({...r,inner_carton_barcode:'OLD'})),asn),/current direct/)});
test('Excel barcode columns must remain text rather than losing leading zeros',()=>{const rows=mappingMatrix([['master_carton_barcode','product_barcode','condition'],['MASTER',1,'GOOD'],['MASTER',2,'GOOD']]);assert.throws(()=>validateDirectMapping(rows,asn),/as text/)});
