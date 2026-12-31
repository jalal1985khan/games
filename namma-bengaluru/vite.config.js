import path from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One index.html with everything inside, plus data/city.json next to it.
export default defineConfig({
  base: './',
  resolve: { alias: { '@': path.resolve('src') } },
  oxc: { jsx: { runtime: 'automatic' } },
  build: { target: 'chrome80', cssTarget: 'chrome80' },
  plugins: [viteSingleFile()],
});
