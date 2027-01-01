import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One index.html with everything inside
// The code that brings two players together, for `npm run dev`; here the rooms are only kept in memory
const rooms = { name: 'rooms-api', async configureServer(server) { const { handle, memory } = await import('../mtb-cycle/server/room.js'), m = memory(), f = handle(() => m); server.middlewares.use((req, res, next) => (req.url.startsWith('/api/room') ? f(req, res) : next())); } };

export default defineConfig({ base: './', build: { target: 'chrome80', cssTarget: 'chrome80' }, server: { fs: { allow: ['..'] } }, plugins: [viteSingleFile(), rooms] });
