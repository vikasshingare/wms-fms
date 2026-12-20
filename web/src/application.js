export const IS_WMS=import.meta.env.VITE_APP_ID==='wms';
export const APP_ID=IS_WMS?'wms':'service360';
export const APP_NAME=IS_WMS?'WMS':'Service360';
export const APP_SUBTITLE=IS_WMS?'WAREHOUSE MANAGEMENT':'FIELD SERVICE';
export const TOKEN_KEY=`${APP_ID}.web.token`;
export const REFRESH_KEY=`${APP_ID}.web.refresh`;
export const APP_HEADERS={'X-Service360-App':APP_ID};
export const OTHER_APP_URL=import.meta.env.PROD?(IS_WMS?'/service360/':'/wms/'):`http://${location.hostname}:${IS_WMS?'5174':'5176'}/`;
const shared=['geography','dashboard','reports','audit','users','settings'];
export const APP_PAGES=new Set([...shared,...(IS_WMS?['inbound','inbound-entry','putaway','putaway-mapping','inventory','transfers','pick-lists','gate-ship-out','returns','inbound-masters']:['marketplace','orders','requests','dispatch','engineers','assets','sites','masters','bank-masters'])]);
export function initialPage(){const hash=location.hash.slice(1);return APP_PAGES.has(hash)?hash:'dashboard';}

export function pageUrl(page){return APP_PAGES.has(page)?location.pathname+location.search+'#'+page:null;}
