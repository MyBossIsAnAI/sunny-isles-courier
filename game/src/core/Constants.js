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
export const COLORS = {
  sky: 0x87ceeb, sea: 0x1e9bb8, sand: 0xf6e3a1, grass: 0x58b368, grassDry: 0x8fce62,
  rock: 0x8d8d9e, trunk: 0x8a5a33, leaf: 0x2e9e5b, roof: [0xee5253, 0xff9f43, 0x48dbfb, 0xf368e0, 0x1dd1a1, 0xf7e731],
  wall: [0xfff6e5, 0xffe8d6, 0xe8f6ff, 0xfff0f6],
};
