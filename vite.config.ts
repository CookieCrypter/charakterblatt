import { defineConfig, type Plugin } from 'vitest/config';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '/charakterblatt/';
const DATA_FILE = resolve(dirname(fileURLToPath(import.meta.url)), 'data/characters.json');

/** Serves data/characters.json in dev and emits it to dist/data/characters.json. */
function charactersData(): Plugin {
  return {
    name: 'characters-data',
    configureServer(server) {
      server.middlewares.use(`${BASE}data/characters.json`, (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(readFileSync(DATA_FILE));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'data/characters.json', source: readFileSync(DATA_FILE) });
    },
  };
}

export default defineConfig({
  base: BASE,
  build: { rollupOptions: { input: { main: resolve(dirname(fileURLToPath(import.meta.url)), 'index.html'), background: resolve(dirname(fileURLToPath(import.meta.url)), 'background.html'), dice: resolve(dirname(fileURLToPath(import.meta.url)), 'dice.html') } } },
  plugins: [charactersData()],
  test: { include: ['src/**/*.test.ts'] },
});
