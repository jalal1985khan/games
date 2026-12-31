import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One page with everything inside. VITE_GAME picks the game: none = kart, adv = Adventure, fly = Udaan.
const page = process.env.VITE_GAME ? `${process.env.VITE_GAME}.html` : 'index.html';
export default defineConfig({ base: './', build: { target: 'chrome80', cssTarget: 'chrome80', rollupOptions: { input: page } }, plugins: [viteSingleFile()] });
