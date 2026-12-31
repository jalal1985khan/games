import { defineConfig, loadEnv } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The same leaderboard code that runs on Vercel, for `npm run dev`. The database address stays on the server.
const scores = {
  name: 'scores-api',
  configureServer(server) {
    const env = loadEnv('development', process.cwd(), 'MONGODB_');
    for (const k in env) process.env[k] ??= env[k];
    server.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith('/api/scores')) return next();
      (await import('./server/scores.js')).default(req, res);
    });
  },
};

// Everything is inlined into one dist/index.html, so the build opens by double-click.
export default defineConfig({ base: './', publicDir: process.env.VITE_GAME ? false : 'public', // the story pictures belong to the cycle game only
  build: { target: 'chrome80', cssTarget: 'chrome80' }, plugins: [viteSingleFile(), scores] });
