import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { LanguageProvider } from './context/LanguageProvider';
import { AppProvider } from './context/AppProvider';
import { AssistantProvider } from './context/AssistantProvider';
import './index.css';

// Vercel/Netlify use "/". GitHub Pages serves the repo at /NUTRICARE/.
const routerBasename = import.meta.env.BASE_URL === '/'
  ? undefined
  : import.meta.env.BASE_URL.replace(/\/$/, '');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter basename={routerBasename} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AssistantProvider>
            <App />
          </AssistantProvider>
        </BrowserRouter>
      </AppProvider>
    </LanguageProvider>
  </React.StrictMode>,
);
