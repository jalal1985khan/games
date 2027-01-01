import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The code that brings two players together, for `npm run dev`; here the rooms are only kept in memory
const rooms = { name: 'rooms-api', async configureServer(server) { const { handle, memory } = await import('../mtb-cycle/server/room.js'), m = memory(), f = handle(() => m); server.middlewares.use((req, res, next) => (req.url.startsWith('/api/room') ? f(req, res) : next())); } };

// One page with everything inside. VITE_GAME picks the game: none = kart, adv = Adventure, fly = Udaan.
const page = process.env.VITE_GAME ? `${process.env.VITE_GAME}.html` : 'index.html';
export default defineConfig({ base: './', build: { target: 'chrome80', cssTarget: 'chrome80', rollupOptions: { input: page } }, plugins: [viteSingleFile(), rooms] });
