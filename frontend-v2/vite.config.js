import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { legacyPlugin } from './scripts/legacy-plugin.mjs';

export default defineConfig({
  base: './',
  plugins: [vue(), legacyPlugin()],
  worker: { plugins: () => [legacyPlugin()] },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core';
          if (id.includes('/three/build/three.module.js')) return 'three-renderer';
        },
      },
    },
  },
});
