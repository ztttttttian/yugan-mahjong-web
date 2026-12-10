import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { legacyPlugin } from './scripts/legacy-plugin.mjs';

export default defineConfig({
  base: './',
  plugins: [vue(), legacyPlugin()],
  server: { watch: { ignored: ['**/evidence/**'] } },
  worker: { plugins: () => [legacyPlugin()] },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core';
          if (id.includes('/three/build/three.module.js')) return 'three-renderer';
          if (id.includes('/node_modules/zrender/')) return 'chart-renderer';
        },
      },
    },
  },
});
