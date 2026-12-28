import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import tailwind from '@tailwindcss/vite';

// Собирается в public/demos/konfigurator — оттуда его отдаёт сервер Nine Studio
export default defineConfig({
  base: '/demos/konfigurator/',
  plugins: [vue(), tailwind()],
  build: { outDir: '../../public/demos/konfigurator', emptyOutDir: true, chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
});
