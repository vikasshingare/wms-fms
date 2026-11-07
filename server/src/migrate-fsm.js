import {pool} from './db.js';
import {migrateFsm} from './fsm-schema.js';
try{await migrateFsm();console.log('Bank, geography and FSM master schema ready; existing data preserved.');}finally{await pool.end();}
