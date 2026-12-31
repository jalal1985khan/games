// Talks to the online leaderboard. The game works without it: unsent times wait in the save file.
import { LEVELS, TRACKS } from './track.js';

const URL_ = `${import.meta.env.VITE_API_BASE || ''}/api/scores`; // a packaged app sets VITE_API_BASE to the website
export const newPlayer = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function call(path, opt = {}) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 9000); // AbortSignal.timeout is missing on older TVs
  let r, d;
  try { r = await fetch(URL_ + path, { ...opt, signal: stop.signal }); d = await r.json(); } finally { clearTimeout(timer); }
  if (!r.ok) throw Object.assign(new Error(d.error || 'Failed'), { refused: r.status === 400 });
  return d;
}
export const load = (save, track, level) => call(`?track=${track}&level=${level}`, { headers: { 'X-Player': save.player } });

// Sends every best race time the server has not seen yet
export async function sync(save, persist, keyOf) {
  if (!save.name) return;
  for (const t of TRACKS) for (const level of Object.keys(LEVELS)) {
    const key = keyOf(t.id, level), time = save.best[key], stamp = `${time}|${save.name}`;
    if (!time || save.sent[key] === stamp) continue;
    try { await call('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ track: t.id, level, player: save.player, name: save.name, time }) }); } catch (e) { if (!e.refused) throw e; if (e.message === 'Unknown track') continue; } // the website is older than this app: send it later
    save.sent[key] = stamp; persist();
  }
}
