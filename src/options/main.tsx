import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './options.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('SafeBrowse options root element missing');
}
createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
