// Leaderboard rules and storage. One document per player and board, holding their best time.
import { MongoClient } from 'mongodb';
import { GAMES } from '../src/game.js';
import { ALL_TRACKS, LEVELS } from '../src/track.js';

const fastest = (t) => GAMES[t.game || 'mtb'].fastest; // m/s average that nobody can reach; anything quicker is a made-up score
export const cleanName = (s) => (typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '');

export function checkBoard(track, level) {
  const t = ALL_TRACKS.find((q) => q.id === track);
  return t && typeof level === 'string' && Object.hasOwn(LEVELS, level) ? t : null;
}
export function checkScore(b) {
  const t = checkBoard(b?.track, b?.level), name = cleanName(b?.name);
  if (!t) return { error: 'Unknown track' };
  if (!name) return { error: 'Enter a name' };
  if (typeof b.player !== 'string' || !/^[a-f0-9]{32}$/.test(b.player)) return { error: 'Bad player' };
  if (typeof b.time !== 'number' || !Number.isFinite(b.time) || b.time < t.length / fastest(t) || b.time > 3600) return { error: 'Bad time' };
  return { board: `${b.track}-${b.level}`, player: b.player, name, time: Math.round(b.time * 1000) / 1000 };
}

let ready;
export async function database() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  return (await new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000, maxPoolSize: 5 }).connect()).db(process.env.MONGODB_DB || 'mtb-games');
}
function scores() {
  ready ||= (async () => {
    const c = (await database()).collection('scores');
    await c.createIndex({ board: 1, player: 1 }, { unique: true }); await c.createIndex({ board: 1, time: 1 });
    return c;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export async function readBoard(board, player) {
  const c = await scores();
  const [top, total, mine] = await Promise.all([
    c.find({ board }).sort({ time: 1, at: 1 }).limit(10).toArray(), c.countDocuments({ board }), player ? c.findOne({ board, player }) : null,
  ]);
  const rank = mine ? 1 + (await c.countDocuments({ board, $or: [{ time: { $lt: mine.time } }, { time: mine.time, at: { $lt: mine.at } }] })) : null;
  // The player id works like a password for its scores, so it never leaves the server
  return { top: top.map((s) => ({ name: s.name, time: s.time, me: s.player === player })), total, rank, time: mine?.time ?? null };
}
export async function saveScore({ board, player, name, time }) {
  const c = await scores(), old = await c.findOne({ board, player });
  if (!old || time < old.time) await c.updateOne({ board, player }, { $set: { name, time, at: new Date() } }, { upsert: true });
  if (old && old.name !== name) await c.updateMany({ player }, { $set: { name } });
}

const hits = new Map(); // simple brake on floods, per server instance
export function tooMany(ip, max = 60) {
  const now = Date.now(), h = hits.get(ip);
  if (hits.size > 5000) hits.clear();
  if (!h || now - h.t > 60000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > max;
}
export async function body(req, max = 2000) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  let s = '';
  for await (const part of req) { s += part; if (s.length > max) throw new SyntaxError('Too long'); }
  return JSON.parse(s);
}
const PLAYER = /^[a-f0-9]{32}$/;

// Plain Node request handler: runs on Vercel and inside the dev server
export default async function handler(req, res) {
  const send = (code, data) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)); };
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Player');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  try {
    if (tooMany(String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0])) return send(429, { error: 'Too many requests' });
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams, track = q.get('track'), level = q.get('level'), p = req.headers['x-player'];
      if (!checkBoard(track, level)) return send(400, { error: 'Unknown track' });
      return send(200, await readBoard(`${track}-${level}`, PLAYER.test(p || '') ? p : null));
    }
    if (req.method === 'POST') {
      const s = checkScore(await body(req));
      if (s.error) return send(400, s);
      await saveScore(s);
      return send(200, await readBoard(s.board, s.player));
    }
    send(405, { error: 'Not allowed' });
  } catch (e) {
    if (e instanceof SyntaxError) return send(400, { error: 'Bad request' });
    console.error('scores:', e.name); // never log the message: it can contain the connection string
    send(503, { error: 'Leaderboard is not available' });
  }
}
