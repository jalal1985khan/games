import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One index.html with everything inside
export default defineConfig({ base: './', build: { target: 'chrome80', cssTarget: 'chrome80' }, plugins: [viteSingleFile()] });
