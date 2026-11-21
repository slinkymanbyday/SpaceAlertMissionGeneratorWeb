import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Writes dist/sw.js with every built file in its precache list. */
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path);
          else files.push(path);
        }
      };
      walk(outDir);
      const hash = createHash('sha256');
      const urls = ['./'];
      for (const file of files.sort()) {
        const url = relative(outDir, file).split(sep).join('/');
        if (url === 'sw.js' || url === 'index.html') continue;
        hash.update(url).update(readFileSync(file));
        urls.push(`./${url}`);
      }
      hash.update(readFileSync(join(outDir, 'index.html')));
      const sw = readFileSync('src/sw-template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__PRECACHE__', JSON.stringify(urls, null, 2));
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [svelte(), serviceWorker()],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
