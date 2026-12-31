// Small picture of each circuit for its card in the phone menu
const tree = (x, y, h, c) => `<path fill="${c}" d="M${x} ${y - h}l${h * 0.3} ${h * 0.55}h-${h * 0.12}l${h * 0.2} ${h * 0.45}h-${h * 0.76}l${h * 0.2}-${h * 0.45}h-${h * 0.12}z"/>`;
const home = (x, y, w, h, c) => `<path fill="${c}" d="M${x} ${y}v-${h}h${w}v${h}z"/><path fill="#b9502f" d="M${x - 2} ${y - h}l${w / 2 + 2}-9 ${w / 2 + 2} 9z"/><path fill="#27384a" d="M${x + w * 0.18} ${y - h * 0.75}h${w * 0.22}v7h-${w * 0.22}zM${x + w * 0.6} ${y - h * 0.75}h${w * 0.22}v7h-${w * 0.22}z"/>`;

export function trackArt({ id, pal }) {
  const trail = { ridge: 'M92 100Q104 74 96 60T104 44L107 44Q100 60 106 72T112 100Z', steep: 'M30 100 128 36 140 38 84 100Z' }[id] || 'M62 100Q108 78 88 64T108 46L114 46Q104 60 118 70T126 100Z';
  const ground = { steep: `M0 100V88L160 22V100Z`, ridge: 'M0 100Q60 92 88 48L118 44Q138 86 160 100Z' }[id] || 'M0 100V60Q46 44 84 52T160 44V100Z';
  const extra = id === 'town' ? home(8, 84, 30, 34, '#e8b98a') + home(38, 74, 20, 24, '#a9c9c4') + home(124, 86, 32, 38, '#f0cf6b')
    : id === 'steep' ? tree(142, 34, 22, pal.tree) + tree(20, 92, 18, pal.tree) : tree(18, 78, 34, pal.tree) + tree(38, 66, 22, pal.tree2) + tree(146, 74, 32, pal.tree);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${pal.skyTop}"/><stop offset=".7" stop-color="${pal.skyLow}"/></linearGradient></defs><path fill="url(#s)" d="M0 0h160v100H0z"/><path fill="#7f9cc4" d="M36 62 78 10 124 62z"/><path fill="#fff" d="M78 10 58 35l9-3 6 7 7-6 8 6 11-4z"/><path fill="${pal.snow ? '#eef4fb' : pal.grass}" d="${ground}"/><path fill="${id === 'town' ? '#a9a59c' : pal.dirt}" d="${trail}"/>${extra}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
