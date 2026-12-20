import {pool} from './db.js';
import {migrateMarketplace} from './marketplace.js';
try{await migrateMarketplace();console.log('Additive marketplace schema ready. Existing WMS/FSM records preserved.');}finally{await pool.end();}
