import { createRoot } from 'react-dom/client';
import '@fontsource-variable/onest';
import '@fontsource-variable/unbounded';
import './style.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(<App />);
