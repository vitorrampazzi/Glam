import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { clearLegacyDemoData } from './lib/storage';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado.');

clearLegacyDemoData();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
