// Who is ahead and who is behind. Kept the same in mtb-cycle/src and namma-bengaluru/src/game.
// me and each rival: metres ridden since the start line. Rivals may also carry name, color and done.
export function standings(me, rivals, length) {
  const at = (d) => Math.max(0, Math.min(1, d / length)); let ahead = null, behind = null;
  const list = rivals.map((r) => { const q = { ...r, at: at(r.d), gap: r.d - me }; if (r.done || q.gap > 0) { if (!ahead || q.gap < ahead.gap) ahead = q; } else if (!behind || q.gap > behind.gap) behind = q; return q; });
  return { me: at(me), list, ahead, behind };
}
// 0 to 20 m exactly, then in steps of 5, so the number can be read at speed
export const metres = (gap) => { const g = Math.abs(gap); return `${g < 20 ? Math.round(g) : Math.round(g / 5) * 5} m`; };
// Place on a strip with me in the middle: 0 is 400 m or more behind, 1 is 400 m or more ahead. Small gaps get more room.
export const relative = (gap) => 0.5 + (Math.sign(gap) * Math.sqrt(Math.min(400, Math.abs(gap)) / 400)) / 2;
