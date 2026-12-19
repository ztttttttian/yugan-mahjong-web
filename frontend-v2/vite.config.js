import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { legacyPlugin } from './scripts/legacy-plugin.mjs';
import { multiplayerPlugin } from './server/vite-plugin.mjs';

export default defineConfig({
  base: './',
  plugins: [vue(), legacyPlugin(), multiplayerPlugin()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/data/**', '**/accounts.json', ...(process.env.MAHJONG_DATA_DIR ? [process.env.MAHJONG_DATA_DIR.replaceAll('\\','/') + '/**'] : [])] }, watch: { ignored: ['**/evidence/**', '**/server/data/**'] } },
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
