import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { initVkApp } from './lib/vkBridge';
import '@vkontakte/vkui/dist/vkui.css';

const env = import.meta.env;
console.log('[app] init start');
console.log('[app] mode=', env?.MODE ?? '?', 'api url=', env?.VITE_API_URL ? 'configured' : '(runtime)', 'vk app id=', env?.VITE_VK_APP_ID ?? '?');
try {
  initVkApp();
  console.log('[app] vk init ok');
} catch (e) {
  console.warn('[app] vk init fail', e);
}

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('[app] #root not found');
ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
