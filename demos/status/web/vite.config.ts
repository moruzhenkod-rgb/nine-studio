import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: '/demos/status/',
  plugins: [vue()],
  server: { proxy: { '/api/status': 'http://127.0.0.1:3003' } },
  build: { outDir: '../../../public/demos/status', emptyOutDir: true, assetsInlineLimit: 0 },
});
