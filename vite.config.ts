import { defineConfig, type Plugin } from 'vite';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Erzeugt beim Build einen Service Worker (sw.js), der alle Dateien des Builds vorab cacht.
 * So läuft das Spiel nach dem ersten Besuch komplett offline (PWA).
 */
function serviceWorker(): Plugin {
  return {
    name: 'habit-dorf-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = new Set<string>(Object.keys(bundle));
      // Dateien aus public/ (Icons, Manifest, Audio)
      const walk = (dir: string) => {
        for (const f of readdirSync(dir)) {
          const p = join(dir, f);
          if (statSync(p).isDirectory()) walk(p);
          else files.add(relative('public', p).split('\\').join('/'));
        }
      };
      walk('public');
      files.delete('sw.js');
      const list = ['./', ...[...files].sort().map((f) => `./${f}`)];
      const version = Date.now().toString(36);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `// Automatisch erzeugt (vite.config.ts)
const CACHE = 'habit-dorf-${version}';
const FILES = ${JSON.stringify(list, null, 0)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`,
      });
    },
  };
}

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  plugins: [serviceWorker()],
});
