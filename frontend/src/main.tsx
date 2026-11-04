import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './api/client';
import { App } from './app/App';
import { initErrorTracking } from './lib/errorTracking';

void initErrorTracking();

const container = document.getElementById('root');
if (!container) throw new Error('#root not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
