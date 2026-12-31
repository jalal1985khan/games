// Builds every game and puts them side by side with the game menu: node hub/build.mjs <output folder>
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] || path.join(root, 'hub/dist'));
const games = { mtb: 'mtb-cycle', bengaluru: 'namma-bengaluru', auto: 'auto-rickshaw' };
for (const dir of Object.values(games)) {
  if (!existsSync(path.join(root, dir, 'node_modules'))) execSync('npm ci --include=dev --no-audit --no-fund', { cwd: path.join(root, dir), stdio: 'inherit' });
  execSync('npx vite build --logLevel warn --outDir dist', { cwd: path.join(root, dir), stdio: 'inherit' });
}
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'mtb.jpg', 'bengaluru.jpg', 'auto.jpg']) cpSync(path.join(root, 'hub', f), path.join(out, f));
for (const [name, dir] of Object.entries(games)) cpSync(path.join(root, dir, 'dist'), path.join(out, name), { recursive: true });
console.log('Built', out);
