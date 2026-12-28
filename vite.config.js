import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compactCatalog } from './scripts/compact-catalog.js';

const catalog = fileURLToPath(new URL('./shared/neetcode.json', import.meta.url));

export default defineConfig(({ mode }) => {
  const { API_PORT = '3001' } = loadEnv(mode, process.cwd(), 'API_');
  return {
    plugins: [react(), {
      name: 'compact-practice-catalog',
      enforce: 'pre',
      apply: 'build',
      resolveId(source, importer) {
        if (source === './neetcode.json' && importer?.replaceAll('\\', '/').endsWith('/shared/neetcode.js')) {
          return '\0practice-catalog';
        }
      },
      async load(id) {
        if (id !== '\0practice-catalog') return;
        this.addWatchFile(catalog);
        return compactCatalog(JSON.parse(await readFile(catalog, 'utf8')));
      },
    }],
    server: { proxy: { '/api': `http://127.0.0.1:${API_PORT}` } },
  };
});
