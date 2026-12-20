export const IS_WMS = process.env.EXPO_PUBLIC_APP_ID === 'wms';
export const APP_ID = IS_WMS ? 'wms' : 'service360';
export const APP_NAME = IS_WMS ? 'WMS' : 'Service360';
export const APP_DESCRIPTION = IS_WMS ? 'WAREHOUSE OPERATIONS' : 'FIELD SERVICE';
export const supportsMobileAccount = (user?: {role?:string;permissions?:string[]} | null) =>
  IS_WMS ? Boolean(user?.permissions?.some(p=>p==='*'||p==='warehouse.write')) : ['engineer','FIELD_ENGINEER','CUSTOMER_ADMIN','CUSTOMER_USER'].includes(user?.role||'');
