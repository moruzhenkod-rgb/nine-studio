import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/demos/sales/',
  plugins: [react()],
  server: { proxy: { '/api/sales': 'http://127.0.0.1:3002' } },
  build: { outDir: '../../../public/demos/sales', emptyOutDir: true, assetsInlineLimit: 0 },
});
