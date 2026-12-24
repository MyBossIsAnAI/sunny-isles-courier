// Analytic island height field — the single source of truth for ground level,
// used by the mesh, the player, vehicles, props and coin placement alike.
import { WORLD, LANDMARKS } from '../core/Constants.js';

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
// Deterministic pseudo-noise so the island is identical on every load.
function noise(x, z) {
  return Math.sin(x * 0.11 + z * 0.07) * 0.7 + Math.sin(x * 0.031 - z * 0.053) * 1.1
       + Math.cos((x + z) * 0.021) * 0.9;
}
export function groundHeight(x, z) {
  // Main island: elliptical dome falling below the sea at the rim.
  const d = Math.hypot(x / WORLD.islandRx, z / WORLD.islandRz);
  let h = 7.5 * (1 - d * d) - 2.2 + noise(x, z) * smoothstep(1.0, 0.55, d);
  // Ember Volcano cone in the north.
  const v = LANDMARKS.volcano;
  const dv = Math.hypot(x - v.x, z - v.z);
  h += 26 * Math.max(0, 1 - dv / 34) ** 1.6;
  // Windmill hill in the east.
  const w = LANDMARKS.windmill;
  const dw = Math.hypot(x - w.x, z - w.z);
  h += 7 * Math.max(0, 1 - dw / 30) ** 2;
  // Flatten pads under the town and landmarks so buildings sit level.
  for (const key of ['market', 'lighthouse', 'windmill', 'dock']) {
    const p = LANDMARKS[key];
    const dp = Math.hypot(x - p.x, z - p.z);
    const pad = key === 'market' ? 2.6 : 3.4;
    h = h * smoothstep(9, 20, dp) + pad * (1 - smoothstep(9, 20, dp));
  }
  // Turtle Isle across the water.
  const i2 = WORLD.isle2;
  const d2 = Math.hypot(x - i2.x, z - i2.z) / i2.r;
  const h2 = 6.5 * (1 - d2 * d2) - 2.0 + noise(x + 40, z) * 0.5;
  const village = Math.hypot(x - i2.x, z - i2.z);
  const h2flat = h2 * smoothstep(10, 22, village) + 2.8 * (1 - smoothstep(10, 22, village));
  return Math.max(h, h2flat);
}
export function isWater(x, z) { return groundHeight(x, z) < 0.15; }
// Seeded RNG for prop scatter (same island every run — screenshots stay honest).
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
