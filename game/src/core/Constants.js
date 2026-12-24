// Sunny Isles Courier — every balance number and world coordinate in one place.
export const WORLD = {
  islandRx: 98, islandRz: 78,          // main island ellipse radii
  isle2: { x: 178, z: 66, r: 40 },     // second island
  waterY: 0,
  bounds: { minX: -130, maxX: 235, minZ: -115, maxZ: 130 },
  dayLengthSec: 300,
};
export const PLAYER = { walk: 9, run: 15, jump: 8.5, gravity: 24, radius: 0.55, turnLerp: 14 };
export const VEHICLE = {
  car: { speed: 30, accel: 26, turn: 1.9 },
  boat: { speed: 24, accel: 18, turn: 1.5 },
  enterRadius: 4.2,
};
export const CAMERA = { dist: 15, height: 7.5, lerp: 5.5, fov: 58 };
// Landmarks: name, position, minimap colour + glyph.
export const LANDMARKS = {
  market:     { name: 'Sunny Market',    x: 0,   z: 46,  color: '#ff9f43', glyph: 'M' },
  lighthouse: { name: 'Coral Lighthouse', x: -74, z: 8,  color: '#ee5253', glyph: 'L' },
  windmill:   { name: 'Breeze Windmill', x: 60,  z: -16, color: '#f7e731', glyph: 'W' },
  volcano:    { name: 'Ember Volcano',   x: 8,   z: -52, color: '#ff6b6b', glyph: 'V' },
  dock:       { name: 'Palm Dock',       x: 62,  z: 58,  color: '#48dbfb', glyph: 'D' },
  isle2:      { name: 'Turtle Isle',     x: 178, z: 66,  color: '#1dd1a1', glyph: 'T' },
};
// Five deliveries. par = seconds for 3 stars; hint teaches the new verb each time.
export const QUESTS = [
  { from: 'market', to: 'lighthouse', parcel: 'a crate of oranges', par: 55,
    title: 'First Delivery', hint: 'Walk with WASD, hold Shift to run. Follow the light beam!' },
  { from: 'lighthouse', to: 'windmill', parcel: 'a bag of flour', par: 60,
    title: 'Wheels Unlocked', hint: 'The red car by the market is yours now — press E to drive.' },
  { from: 'windmill', to: 'volcano', parcel: 'a telescope lens', par: 65,
    title: 'Up the Mountain', hint: 'Climb to the volcano lookout. Space jumps; grab coins on the way.' },
  { from: 'volcano', to: 'isle2', parcel: 'a birthday cake', par: 95,
    title: 'Across the Sea', hint: 'Take the boat at Palm Dock (south-east shore) and sail to Turtle Isle.' },
  { from: 'isle2', to: 'market', parcel: 'the Golden Parcel', par: 110,
    title: 'The Golden Parcel', hint: 'One last run home — boat, car, feet, whatever it takes!' },
];
export const COIN_COUNT = 50;
// Saturated tropical palette (2026-12-24 colour pass at Brian's request:
// "色彩不够丰富，海边的遮阳伞通常都是五颜六色的"). Still rounded and
// cozy, but every hue is pushed vivid — turquoise sea, emerald meadows,
// candy roofs, and a rainbow set for beach umbrellas / bunting / balloons.
export const COLORS = {
  sky: 0x8fd8f7, sea: 0x14b8cc, sand: 0xf9df9e, grass: 0x46bd5c, grassDry: 0x8fd94f,
  rock: 0x9d8fb0, trunk: 0x9a6538, leaf: 0x2fae5f,
  roof: [0xff4757, 0xff8c1a, 0x00b8d4, 0xff4fa3, 0x2ed573, 0xffc312, 0x9b5de5, 0x3867ff],
  wall: [0xfff3d6, 0xffe3ec, 0xdff4ff, 0xe2ffd9, 0xfff0d9, 0xf3e8ff],
  // Rainbow set: beach umbrellas, towels, bunting flags, balloons, sail stripes.
  vivid: [0xff3b30, 0xff9500, 0xffd21f, 0x2ed573, 0x00b8d4, 0x3867ff, 0x9b5de5, 0xff4fa3],
};
