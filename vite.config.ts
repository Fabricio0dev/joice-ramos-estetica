import { defineConfig } from 'vite';
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  build: { target: 'es2020', chunkSizeWarningLimit: 900, modulePreload: { polyfill: false } },
  server: { hmr: { overlay: false } },
});
