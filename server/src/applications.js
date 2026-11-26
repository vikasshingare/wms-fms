import {fail} from './db.js';
import {canonicalRole} from './authorization.js';
import {calcStats} from './data.js';

const roles={service360:['SUPER_ADMIN','SYSTEM_ADMIN','HO_OPERATIONS','REGIONAL_MANAGER','COORDINATOR','FIELD_ENGINEER','CUSTOMER_ADMIN','CUSTOMER_USER','AUDITOR','REPAIR_TECHNICIAN'],wms:['SUPER_ADMIN','SYSTEM_ADMIN','HO_OPERATIONS','WAREHOUSE_MANAGER','WAREHOUSE_OPERATOR','REGIONAL_MANAGER','REGIONAL_STOCK_MANAGER','AUDITOR','REPAIR_TECHNICIAN']};
export function requestedApp(req){const value=req.get('X-Service360-App');if(value&&!Object.hasOwn(roles,value))fail('Unknown application',400);return value||null;}
export function allowApp(user,app){if(app&&!roles[app]?.includes(canonicalRole(user.authorization_role||user.role)))fail(`This account does not have access to ${app==='wms'?'WMS':'Service360'}. Use the correct application.`,403,'APP_ACCESS_DENIED');}
export function familyApp(family){return family?.startsWith('wms_')?'wms':family?.startsWith('service360_')?'service360':null;}
export function applicationRoutes(req,res,next){
 const app=req.application;if(!app)return next();
 const path=req.path;
 if(app==='wms'&&/^\/(work-orders|fsm|evidence|attendance|engineers)(\/|$)/.test(path))fail('Field service is available in Service360',403,'APP_SCOPE_DENIED');
 if(app==='wms'&&(/^\/mobile\/(tasks|sync|location|attendance)(\/|$)/.test(path)||(path==='/assets/validate-scan'&&req.body?.work_order_id)))fail('Field service is available in Service360',403,'APP_SCOPE_DENIED');
 if(app==='service360'&&req.method==='POST'&&['/products','/locations'].includes(path))fail('Warehouse masters are maintained in WMS',403,'APP_SCOPE_DENIED');
 if(app==='service360'&&/^\/(inbound|inbound-entries|outbound|asns|cartons|putaway|transfers|returns)(\/|$)/.test(path)){
  const handover=req.user.role==='engineer'&&((req.method==='POST'&&/^\/transfers\/\d+\/receive$/.test(path))||(req.method==='POST'&&path==='/returns')||(req.method==='GET'&&/^\/(transfers|returns)(\/|$)/.test(path)));
  if(!handover)fail('Warehouse operations are available in WMS',403,'APP_SCOPE_DENIED');
 }
 next();
}
export function applicationData(data,app){
 if(!app)return data;
 const result={...data,application:app};
 if(app==='wms'){result.work_orders=[];result.checklist_templates=[];result.attendance=null;result.activities=data.activities.filter(a=>!['work_order','evidence','bank_import','fsm_master'].includes(a.entity_type));}
 else{result.asns=[];result.cartons=[];result.putaway_tasks=[];if(data.user.role!=='FIELD_ENGINEER'){result.transfers=[];result.returns=[];}result.activities=data.activities.filter(a=>['work_order','evidence','bank_import','fsm_master','auth','user','customer','site'].includes(a.entity_type));}
 result.stats=calcStats(result.work_orders,result.assets);return result;
}
