import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { refreshSession } from './api/refreshSession';
import { initErrorTracking } from './lib/errorTracking';

void initErrorTracking();
void refreshSession();

const container = document.getElementById('root');
if (!container) throw new Error('#root not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
