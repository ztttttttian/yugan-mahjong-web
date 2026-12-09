import { build } from 'esbuild';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const id = 'virtual:legacy-mahjong';
const entry = fileURLToPath(new URL('../src/adapters/legacy-entry.cjs', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));

export function legacyPlugin() {
  return {
    name: 'legacy-mahjong',
    resolveId(source) { if (source === id) return '\0' + id; },
    async load(source) {
      if (source !== '\0' + id) return;
      const result = await build({ entryPoints: [entry], bundle: true, platform: 'browser', format: 'esm',
        write: false, metafile: true, logLevel: 'silent', absWorkingDir: root });
      for (const input of Object.keys(result.metafile.inputs)) this.addWatchFile(resolve(root, input));
      return result.outputFiles[0].text;
    },
  };
}
