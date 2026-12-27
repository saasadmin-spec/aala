import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { CrashScreen } from './shells/CrashScreen';
import { reloadOnMissingChunk } from './shells/reloadOnce';
import './styles/index.css';
import { initTheme } from './theme/theme';

initTheme();
reloadOnMissingChunk();
const root = document.getElementById('root');
if (!root) throw new Error('#root bulunamadı');
createRoot(root).render(
  <StrictMode>
    <CrashScreen>
      <App />
    </CrashScreen>
  </StrictMode>,
);
