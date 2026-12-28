import { createRoot } from 'react-dom/client';
import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './style.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(<App />);
