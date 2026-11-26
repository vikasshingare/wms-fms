import {APP_NAME} from './application';
import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './premium.css';
import './operations-dashboard.css';
import './work-orders.css';
import './dispatch.css';
import './field-engineers.css';
import './inbound-page.css';
import './inbound-manifest-page.css';
import './carton-putaway.css';
import './inventory-page.css';
import './transfers-page.css';
import './fifo-picklists.css';
import './gate-shipout.css';
import './returns-repair.css';
import './users-permissions.css';
import './warehouse-masters.css';
import './users-permissions.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);

document.title=APP_NAME+" | Operations workspace";
