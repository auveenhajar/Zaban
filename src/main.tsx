import { createRoot } from 'react-dom/client';
import { cloudEnabled } from './cloud';
import { App } from './App';
import { CloudApp } from './CloudApp';
import './style.css';

createRoot(document.getElementById('root')!).render(cloudEnabled ? <CloudApp /> : <App />);
