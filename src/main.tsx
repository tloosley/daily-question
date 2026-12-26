import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { UpdatePrompt } from './components/UpdatePrompt.tsx';
import { createFirebaseBackend } from './data/firebase.ts';
import { firebaseConfig } from './firebaseConfig.ts';
import './index.css';
import { followSystemTheme } from './lib/theme.ts';

// `npm run dev:emulators` runs the app against local emulators, with no Firebase project.
const useEmulators = import.meta.env.VITE_EMULATORS === 'yes';
const config = useEmulators
  ? { apiKey: 'demo', projectId: 'demo-daily-question', appId: 'demo' }
  : firebaseConfig;
const isConfigured = Boolean(config.apiKey && config.projectId && config.appId);

followSystemTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App backend={isConfigured ? createFirebaseBackend(config, useEmulators) : null} />
    <UpdatePrompt />
  </StrictMode>,
);
