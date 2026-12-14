import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = path => JSON.parse(readFileSync(join(root, path), 'utf8'));

try {
  const manifest = readJson('package.json');
  const { packages } = readJson('package-lock.json');
  for (const key of ['dependencies', 'devDependencies']) {
    if (!isDeepStrictEqual(manifest[key], packages[''][key])) {
      throw new Error(`package.json and package-lock.json disagree on ${key}`);
    }
  }

  for (const [path, locked] of Object.entries(packages)) {
    if (!path) continue;
    const metadata = join(path, 'package.json');
    if (locked.optional && !statSync(join(root, metadata), { throwIfNoEntry: false })) continue;
    if (readJson(metadata).version !== locked.version) {
      throw new Error(`${path} must match the locked version ${locked.version}`);
    }
  }

  for (const path of ['node_modules/.bin/vite.cmd', 'node_modules/vite/bin/vite.js']) {
    if (!statSync(join(root, path), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing ${path}`);
    }
  }

  // Loading Vite checks its native Rollup dependency. A transform also checks esbuild's executable.
  const { transformWithEsbuild } = await import('vite');
  await transformWithEsbuild('export const ready = true', 'check.js');
} catch (error) {
  console.error(`Dependency check failed: ${error.message}`);
  process.exitCode = 1;
}
