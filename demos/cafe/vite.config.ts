import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Собирается в public/demos/cafe — оттуда его отдаёт сервер Nine Studio
export default defineConfig({
  base: '/demos/cafe/',
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:3200' } },
  build: { outDir: '../../public/demos/cafe', emptyOutDir: true, assetsInlineLimit: 0 },
});
