// One engine, three games. The build picks one with VITE_GAME; everything that differs between them is listed here.
export const GAMES = {
  mtb: {
    id: 'mtb', name: 'MTB Cycle Game', save: 'mtb-save', back: 'MTB RIDE', logo: ['MTB', 'CYCLE', 'GAME'], energy: 'energy',
    top: 27, pull: 11, turn: 1, hop: 5.4, size: 0.28, gapX: 0.75, gapZ: 1.5, lean: 1, camBack: 0, camUp: 0, blob: 1, fastest: 34, restart: 32,
  },
  atc: { // three fat tyres: heavy, wide, made for mud
    id: 'atc', name: 'ATC Mud Racer', save: 'atc-save', back: 'MUD KING', logo: ['ATC', 'MUD', 'RACER'], energy: 'fuel', engine: 46,
    top: 25, pull: 10, turn: 0.92, hop: 4.4, size: 0.45, gapX: 1.35, gapZ: 1.9, lean: -0.12, camBack: 0.9, camUp: 0.15, blob: 1.7, fastest: 34, restart: 32,
  },
  moto: { // fast, with enough speed to fly from one mountain to the next
    id: 'moto', name: 'Dirt Bike Jump', save: 'moto-save', back: 'BIG AIR', logo: ['DIRT', 'BIKE', 'JUMP'], energy: 'fuel', engine: 62,
    top: 33, pull: 14, turn: 0.95, hop: 5, size: 0.3, gapX: 0.85, gapZ: 1.9, lean: 1, camBack: 0.6, camUp: 0.1, blob: 1.1, fastest: 45, restart: 74,
  },
};
export const GAME = GAMES[import.meta.env?.VITE_GAME] || GAMES.mtb;
