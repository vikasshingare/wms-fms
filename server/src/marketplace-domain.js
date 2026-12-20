import {fail} from './db.js';
import {canonicalRole} from './authorization.js';
export function marketplaceKind(user){const role=canonicalRole(user.authorization_role||user.role);return ['CUSTOMER_ADMIN','CUSTOMER_USER'].includes(role)?'MERCHANT':role==='FIELD_ENGINEER'?'SERVICE_MAN':null;}
export function merchantOwns(user,booking){return marketplaceKind(user)==='MERCHANT'&&Number(user.customer_id)>0&&(booking.customer_id!=null?Number(booking.customer_id)===Number(user.customer_id):Number(booking.merchant_id)===Number(user.id));}
export const ADMIN_ROLES=['SUPER_ADMIN','SYSTEM_ADMIN','HO_OPERATIONS'];
export const transitions={ASSIGNED:['EN_ROUTE'],EN_ROUTE:['ARRIVED'],ARRIVED:['IN_PROGRESS'],IN_PROGRESS:['ON_HOLD','COMPLETION_PENDING_OTP'],ON_HOLD:['IN_PROGRESS']};
export function positiveMoney(value,label='Amount'){if(!Number.isSafeInteger(value)||value<0||value>100000000)fail(`${label} must be a valid amount in paise`);return value;}
export function pin(value){if(!/^[1-9]\d{5}$/.test(String(value||'')))fail('Enter a valid six-digit PIN code');return String(value);}
export function quote(service){const base=positiveMoney(service.price_paise),tax=Math.round(base*service.tax_bps/10000);return {base_paise:base,tax_paise:tax,total_paise:base+tax,currency:'INR'};}
export function canTransition(from,to){return Boolean(transitions[from]?.includes(to));}
export function publicOffer(row){return {id:row.id,offer_id:row.offer_id,expires_at:row.expires_at,reference:row.reference,service_id:row.service_id,service_name:row.service_name,city:row.city,pincode:row.pincode,scheduled_at:row.scheduled_at,total_paise:row.total_paise};}
