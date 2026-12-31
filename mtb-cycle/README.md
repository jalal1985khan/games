# MTB Cycle Game

3D downhill mountain-bike game for desktop and mobile browsers. Built with Three.js; every model, texture and sound is generated in code.

    npm install
    npm run dev      # play at http://localhost:5173 (also on your phone over the same Wi-Fi)
    npm run build    # one self-contained file: dist/index.html
    npm test         # physics checks on every track

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | ◀ ▶ |
| Jump, backflip in the air | Space or ↑ | Ramp button |
| Brake | ↓ or S | Disc button |
| Pause | P or Esc | Pause button |

Six circuits (forest, canyon, snow, steep slope, village alleys, narrow ridge), each on Easy, Medium or Hard.

Power-ups: bolt = 3 s nitro, cog = one gear up (lost in a crash), tyre = 14 s of grip, battery = +45 energy. Pedalling drains energy; at zero you slow down.

Controls: phones support touch and gamepads; computers use the keyboard; TVs use a controller or remote (stick or D-pad steers, A jumps, B brakes, START pauses). A controller also works on a computer. Add `?tv` to the address to try the TV mode.

Graphics adapt to the device: `src/device.js` picks a starting level, watches the frame rate while riding, and lowers or raises the detail. Race speed never changes with it. Weaker phones and TVs start in a light mode with simpler shaders and models (no PBR).

- `src/pad.js`: controllers, remotes and menu focus
- `src/track.js`: circuits, difficulty levels, jumps, obstacles, coins, power-up placement
- `src/rider.js`: bike physics, power-up effects, rival autopilot
- `src/bike.js`: bike and rider model, colours and prices
- `src/world.js`: terrain, trees, ramps, sky
- `src/town.js`: houses and streets
- `src/flora.js`, `src/pickups.js`: detailed plants, rocks, trail props, power-up models
- `src/pbr.js`: procedural PBR textures and materials
- `src/grade.js`: colour grading
- `src/main.js`: game loop, camera, input, menus
- `server/scores.js`, `api/scores.js`: online leaderboard (MongoDB), a Vercel function and also part of `npm run dev`
- `src/board.js`: the game's side of the leaderboard

Leaderboard: best race time per track and difficulty. Needs `MONGODB_URI` (and `MONGODB_DB`) in `.env.local` for development and in the Vercel project settings when deployed. Only the server reads them. Times that could not be sent wait on the device. The server refuses impossible times, but it cannot prove that a possible time was really ridden.

Android app (phone and TV): `android/build.sh 6` makes `MTB-Cycle-Game-v1.6.apk` with both games and the menu (`../hub`, built by `hub/build.mjs`). Use a higher number each time, so it installs over the old one. Settings has the phone control (Buttons, Steer stick or One hand), controller buttons, steering feel and TV graphics. The app uses the leaderboard at https://mtb-cycle.vercel.app; set `VITE_API_BASE` to build for another site.

In MTB Settings, choose Steer stick to drag left or right anywhere on the track using touch or a mouse. Release to centre. Jump and Brake remain on the right. One hand adds vertical gestures for jumping and braking. TV remotes use left/right, OK to jump, down to brake and Back to pause.
