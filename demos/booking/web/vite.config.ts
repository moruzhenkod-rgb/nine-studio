import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/demos/booking/',
  plugins: [react()],
  server: { proxy: { '/api/booking': { target: 'http://127.0.0.1:3001', ws: true } } },
  build: { outDir: '../../../public/demos/booking', emptyOutDir: true, assetsInlineLimit: 0 },
});
