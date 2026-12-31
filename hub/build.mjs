// Builds every game and puts them side by side with the game menu: node hub/build.mjs <output folder>
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] || path.join(root, 'hub/dist'));
const games = { mtb: 'mtb-cycle', bengaluru: 'namma-bengaluru', auto: 'auto-rickshaw', kart: 'appu-appi' }, twins = { atc: ['mtb-cycle', 'atc'], moto: ['mtb-cycle', 'moto'], adventure: ['appu-appi', 'adv'], udaan: ['appu-appi', 'fly'], duck: ['appu-appi', 'duck'] }; // twins: other games made from the same folder, [folder, VITE_GAME]
for (const dir of Object.values(games)) {
  if (!existsSync(path.join(root, dir, 'node_modules'))) execSync('npm ci --include=dev --no-audit --no-fund', { cwd: path.join(root, dir), stdio: 'inherit' });
  execSync('npx vite build --logLevel warn --outDir dist', { cwd: path.join(root, dir), stdio: 'inherit' });
}
for (const [dir, id] of Object.values(twins)) execSync(`npx vite build --logLevel warn --outDir dist-${id}`, { cwd: path.join(root, dir), stdio: 'inherit', env: { ...process.env, VITE_GAME: id } });
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'mtb.jpg', 'bengaluru.jpg', 'auto.jpg', 'atc.jpg', 'moto.jpg', 'kart.jpg', 'adventure.jpg', 'udaan.jpg', 'duck.jpg']) cpSync(path.join(root, 'hub', f), path.join(out, f));
for (const [name, dir] of Object.entries(games)) cpSync(path.join(root, dir, 'dist'), path.join(out, name), { recursive: true });
for (const [name, [dir, id]] of Object.entries(twins)) { cpSync(path.join(root, dir, `dist-${id}`), path.join(out, name), { recursive: true }); const page = path.join(out, name, `${id}.html`); if (existsSync(page)) renameSync(page, path.join(out, name, 'index.html')); }
if (process.env.VERCEL) cpSync(path.join(root, 'release'), path.join(out, 'app'), { recursive: true }); // only the website hands out the app
console.log('Built', out);
