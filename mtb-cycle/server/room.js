// Brings two devices together for an online race. One makes a room and gets a four digit code, the other one types it.
// Only the two "how to reach me" texts of WebRTC pass through here; the race itself goes straight from device to device.
import { randomBytes, randomInt } from 'node:crypto';
import { body, database, tooMany } from './scores.js';

const MINUTES = 10, text = (s) => typeof s === 'string' && s.startsWith('v=0') && s.length < 12000, isCode = (c) => typeof c === 'string' && /^\d{4}$/.test(c);

// Where rooms are kept: in the database, or in memory for the dev server and the tests
export function memory() {
  const m = new Map(), live = (c) => { const r = m.get(c); return r && r.until > new Date() ? r : null; };
  return { add: async (r) => !live(r._id) && !!m.set(r._id, { ...r }), get: async (c) => live(c), answer: async (c, answer) => { const r = live(c); if (!r || r.answer) return false; r.answer = answer; return true; }, drop: async (c, key) => { if (m.get(c)?.key === key) m.delete(c); } };
}
let ready;
function mongo() {
  ready ||= (async () => {
    const c = (await database()).collection('rooms'), now = () => ({ $gt: new Date() }); await c.createIndex({ until: 1 }, { expireAfterSeconds: 0 }); // rooms vanish by themselves
    return {
      add: async (r) => { await c.deleteOne({ _id: r._id, until: { $lte: new Date() } }); try { await c.insertOne(r); return true; } catch (e) { if (e.code === 11000) return false; throw e; } },
      get: (code) => c.findOne({ _id: code, until: now() }),
      answer: async (code, answer) => (await c.updateOne({ _id: code, until: now(), answer: null }, { $set: { answer } })).modifiedCount === 1,
      drop: (code, key) => c.deleteOne({ _id: code, key }),
    };
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export async function room(b, store) {
  if (b?.a === 'make') {
    if (!text(b.offer) || !Number.isInteger(b.v)) return [400, { error: 'Bad request' }];
    for (let i = 0; i < 12; i++) { const code = String(randomInt(1000, 10000)), key = randomBytes(12).toString('hex'); if (await store.add({ _id: code, key, v: b.v, offer: b.offer, answer: null, until: new Date(Date.now() + MINUTES * 60000) })) return [200, { code, key }]; }
    return [503, { error: 'No free room' }];
  }
  if (!isCode(b?.code)) return [400, { error: 'Bad request' }];
  if (b.a === 'join') { const r = await store.get(b.code); return !r ? [404, { error: 'none' }] : r.answer ? [409, { error: 'full' }] : r.v !== b.v ? [409, { error: 'version' }] : [200, { offer: r.offer }]; }
  if (b.a === 'answer') return !text(b.answer) ? [400, { error: 'Bad request' }] : (await store.answer(b.code, b.answer)) ? [200, {}] : [409, { error: 'full' }];
  if (b.a === 'wait' || b.a === 'drop') {
    const r = await store.get(b.code); if (!r || typeof b.key !== 'string' || r.key !== b.key) return [404, { error: 'none' }];
    if (b.a === 'drop' || r.answer) await store.drop(b.code, b.key); return [200, { answer: r.answer }];
  }
  return [400, { error: 'Bad request' }];
}

export const handle = (store) => async (req, res) => {
  const send = (code, data) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)); };
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  try {
    if (req.method !== 'POST') return send(405, { error: 'Not allowed' });
    if (tooMany(String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0], 120)) return send(429, { error: 'Too many requests' });
    send(...await room(await body(req, 14000), await store()));
  } catch (e) {
    if (e instanceof SyntaxError) return send(400, { error: 'Bad request' });
    console.error('room:', e.name); send(503, { error: 'Online play is not available' }); // never log the message: it can contain the connection string
  }
};
export default handle(mongo);
