import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppContent } from './App';
import { ToastProvider } from './components/Toast';
import './index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  </React.StrictMode>
);
