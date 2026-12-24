import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>({base:process.env.VITE_BASE_PATH||(mode==='wms'||process.env.VITE_APP_ID==='wms'?'/wms/':'/service360/'),plugins:[react()],define:{'import.meta.env.VITE_APP_ID':JSON.stringify(mode==='wms'||process.env.VITE_APP_ID==='wms'?'wms':'service360')},server:{host:'0.0.0.0',port:5174,strictPort:true,proxy:{'/api':process.env.SERVICE360_API_PROXY||'http://127.0.0.1:4000','/uploads':process.env.SERVICE360_API_PROXY||'http://127.0.0.1:4000'}}}));
