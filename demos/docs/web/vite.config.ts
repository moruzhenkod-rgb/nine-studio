import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  base: '/demos/docs/',
  plugins: [svelte()],
  server: { proxy: { '/api/docs': 'http://127.0.0.1:3004' } },
  build: { outDir: '../../../public/demos/docs', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 700 },
});
