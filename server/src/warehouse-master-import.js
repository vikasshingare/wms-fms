import {query,fail,int,required,decode} from './db.js';
import {globalRole,assertLocation} from './authorization.js';
import {audit} from './data.js';
import {masterRows,importMasters,importResponse} from './master-import.js';

export const warehouseColumns={
 WAREHOUSE:['code','name','region'],HUB:['code','name','region'],
 ZONE:['code','name','warehouse_code'],
 PALLET:['code','name','warehouse_code','warehouse_kind','zone_code','location_type','capacity'],
 PRODUCT:['sku','name','model','category','units_per_master'],
 PACK:['code','name','product_code','units_per_master'],COMBO:['code','name','product_codes','quantities'],
 PARTNER:['code','name','city','address'],MATERIAL_SOURCE:['code','name'],TRANSPORT:['code','name'],FACTORY:['code','name']
};
const same=(a,b)=>String(a??'')===String(b??'');
function bounded(value,label,max,mandatory=false){const v=mandatory?required(value,label):String(value||'');if(v.length>max)fail(`${label} must be at most ${max} characters`);return v;}
async function lookup(sql,params,label,c){const rows=await query(sql,params,c);if(rows.length!==1)fail(`${label} must identify one active master; check its code and type`);return rows[0];}
export function mountWarehouseImport(router,create,requireWrite){
 for(const action of ['preview','import'])router.post('/masters/'+action,async(req,res)=>{
  requireWrite(req.user);const kind=req.body.kind==='HUB'?'WAREHOUSE':req.body.kind;if(typeof kind!=='string'||!Object.hasOwn(warehouseColumns,kind))fail('Unsupported warehouse master');const columns=warehouseColumns[kind];
  if(['WAREHOUSE','HUB','PRODUCT'].includes(kind)&&!globalRole(req.user))fail('Central administration permission required',403);
  const rows=masterRows(req.body,['ZONE','PALLET'].includes(kind)?[...columns,'warehouse_kind']:columns);
  const result=await importMasters(rows,action==='preview',async(row,c)=>{
   const b={kind,code:bounded(row.code||row.sku,'Code',60,true),name:bounded(row.name,'Name',180,true)};
   if(kind==='PRODUCT'){
    if(!globalRole(req.user))fail('Central administration permission required',403);
    b.units_per_master=int(row.units_per_master,'Pieces per master carton');
    if(b.units_per_master>1000000)fail('Packing quantity exceeds 1,000,000');
    b.model=bounded(row.model,'Model',100);b.category=bounded(row.category,'Category',80);
    const [old]=await query('SELECT * FROM products WHERE sku=? FOR UPDATE',[b.code],c);
    if(old){if(!same(old.name,b.name)||!same(old.model,b.model)||!same(old.category,b.category)||old.units_per_inner_carton*old.inner_cartons_per_master!==b.units_per_master)fail('Existing product has different details; edit it separately',409);return {code:b.code,status:'EXISTING'};}
    const r=await query('INSERT INTO products(sku,name,model,category,units_per_inner_carton,inner_cartons_per_master) VALUES (?,?,?,?,?,1)',[b.code,b.name,b.model,b.category,b.units_per_master],c);
    await audit(c,req.user,'product',r.insertId,'IMPORTED',`Product ${b.code} imported`);return {code:b.code,status:'NEW'};
   }
   if(['WAREHOUSE','HUB'].includes(kind)){if(!globalRole(req.user))fail('Central administration permission required',403);b.region=bounded(row.region,'Region',80,true);}
   if(['ZONE','PALLET'].includes(kind)){
    const legacyKind=String(row.warehouse_kind||'').toUpperCase(),warehouseKind=legacyKind==='HUB'?'WAREHOUSE':legacyKind;if(warehouseKind&&!['WAREHOUSE','HUB'].includes(warehouseKind))fail('Use warehouse_kind WAREHOUSE');
    const wh=await lookup("SELECT * FROM inbound_masters WHERE code=? AND kind IN ('WAREHOUSE','HUB') AND active=1"+(warehouseKind?' AND kind=?':''),[required(row.warehouse_code,'Warehouse code'),...(warehouseKind?[warehouseKind]:[])],'Warehouse',c);
    await assertLocation(req.user,wh.location_id,c);b.warehouse_id=wh.id;
    if(kind==='PALLET'){
     const zone=await lookup("SELECT * FROM inbound_masters WHERE kind='ZONE' AND warehouse_id=? AND code=? AND active=1",[wh.id,required(row.zone_code,'Zone code')],'Zone',c);b.parent_id=zone.id;
     b.location_type=String(row.location_type||'BIN').toUpperCase();if(!['BIN','PALLET'].includes(b.location_type))fail('location_type must be BIN or PALLET');b.capacity=int(row.capacity,'Capacity');
    }
   }
   if(kind==='PACK'){const p=await lookup('SELECT * FROM products WHERE sku=?',[required(row.product_code,'Product code')],'Product',c);b.product_id=p.id;b.units_per_master=int(row.units_per_master,'Pieces per master carton');}
   if(kind==='PARTNER'){b.city=bounded(row.city,'City',100);b.address=bounded(row.address,'Address',255);}
   if(kind==='COMBO'){
    const codes=required(row.product_codes,'Product codes').split('|').map(v=>v.trim()),quantities=required(row.quantities,'Quantities').split('|');
    if(codes.length!==quantities.length)fail('Provide one quantity per product code, separated by |');
    b.items=[];for(let i=0;i<codes.length;i++){const p=await lookup('SELECT * FROM products WHERE sku=?',[codes[i]],'Combo product',c);if(b.items.some(v=>v.product_id===p.id))fail('Duplicate product in combo');b.items.push({product_id:p.id,qty:int(quantities[i],'Combo quantity')});}
   }
   const [old]=await query('SELECT * FROM inbound_masters WHERE kind=? AND code=?'+(['ZONE','PALLET'].includes(kind)?' AND warehouse_id=?':'')+' FOR UPDATE',[kind,b.code,...(['ZONE','PALLET'].includes(kind)?[b.warehouse_id]:[])],c);
   if(old){
    if(old.location_id)await assertLocation(req.user,old.location_id,c);
    let matches=!!old.active&&same(old.name,b.name);
    for(const field of ['region','warehouse_id','parent_id','location_type','capacity','product_id','city','address'])if(Object.hasOwn(b,field))matches=matches&&same(old[field],b[field]);
    if(kind==='PACK')matches=matches&&old.units_per_inner*old.inners_per_master===b.units_per_master;
    if(kind==='COMBO'){const previous=decode(old.items,[]);matches=matches&&previous.length===b.items.length&&b.items.every(item=>previous.some(p=>p.product_id===item.product_id&&p.qty===item.qty));}
    if(!matches)fail('Existing code has different details; edit it separately',409);
    return {code:b.code,status:'EXISTING'};
   }
   await create(c,req.user,b);return {code:b.code,status:'NEW'};
  });
  importResponse(res,result);
 });
}
