import {query,decode,fail} from './db.js';
import {marketplaceKind,merchantOwns} from './marketplace-domain.js';

// Customer is the Merchant identity. Optional marketplace rows only hold
// onboarding restrictions/overrides; an existing customer login needs no clone.
export async function participantAccount(user,c,lock=false){
 const kind=marketplaceKind(user);
 const [stored]=await query('SELECT * FROM marketplace_accounts WHERE user_id=?'+(lock?' FOR UPDATE':''),[user.id],c);
 if(stored&&stored.account_type!==kind)fail('Your account role and marketplace profile do not match. Contact operations.',403,'PROFILE_ROLE_MISMATCH');
 let customer=null;
 if(kind==='MERCHANT'&&Number(user.customer_id)>0)[customer]=await query('SELECT id,code,name,phone,contact_name,email FROM customers WHERE id=?',[user.customer_id],c);
 if(kind==='MERCHANT'&&!customer)fail('An administrator must map your user to a Customer / Merchant in Users & permissions.',403,'CUSTOMER_MAPPING_REQUIRED');
 if(!stored){
  if(!customer)return null;
  return {user_id:user.id,account_type:'MERCHANT',approval:'APPROVED',network:'INDEPENDENT',phone:customer.phone||'',business_name:customer.name,service_ids:[],pincodes:[],available:false,commission_bps:0,derived_from_customer:true,customer_id:customer.id,customer_code:customer.code,customer_name:customer.name};
 }
 return {...stored,service_ids:decode(stored.service_ids,[]),pincodes:decode(stored.pincodes,[]),derived_from_customer:false,...(customer?{customer_id:customer.id,customer_code:customer.code,customer_name:customer.name,business_name:customer.name,phone:customer.phone||stored.phone||''}:{})};
}

export const bookingSelect=`SELECT b.*,c.name customer_name,c.code customer_code,s.name site_name,s.code site_code,a.serial asset_serial,wo.code work_order_code,wo.status work_order_status,wo.engineer_id work_order_engineer_id FROM marketplace_bookings b LEFT JOIN customers c ON c.id=b.customer_id LEFT JOIN sites s ON s.id=b.site_id AND s.customer_id=b.customer_id LEFT JOIN assets a ON a.id=b.asset_id AND a.customer_id=b.customer_id LEFT JOIN work_orders wo ON wo.id=b.work_order_id`;
export function customerBookingWhere(user,alias='b'){return {sql:`(${alias}.customer_id=? OR (${alias}.customer_id IS NULL AND ${alias}.merchant_id=?))`,args:[user.customer_id,user.id]};}
export async function bookingResource(user,body,c){
 let site=null,asset=null;const customer=Number(user.customer_id);
 const id=(value,label)=>{if(!value||value==='0')return null;const n=Number(value);if(!Number.isSafeInteger(n)||n<1)fail(`Select a valid ${label}`);return n;};
 const siteId=id(body.site_id,'site'),assetId=id(body.asset_id,'asset');
 if(assetId){[asset]=await query('SELECT id,serial,site_id FROM assets WHERE id=? AND customer_id=? AND site_id IS NOT NULL',[assetId,customer],c);if(!asset)fail('Asset is outside your Customer / Merchant scope',403);if(siteId&&Number(asset.site_id)!==siteId)fail('The selected asset belongs to a different site',400);}
 if(siteId||asset){[site]=await query('SELECT id,code,name,address,city,pincode FROM sites WHERE id=? AND customer_id=? AND active=TRUE',[siteId||asset.site_id,customer],c);if(!site)fail('Site is outside your Customer / Merchant scope or is inactive',403);if(site.pincode&&String(site.pincode)!==String(body.pincode))fail('The PIN code must match the selected customer site');}
 return {customer_id:customer,site_id:site?.id||null,asset_id:asset?.id||null,address:site?.address||body.address,city:site?.city||body.city};
}
export {merchantOwns};
