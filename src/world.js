import { initCrates } from './destructible.js';
import { generateNoiseArena } from './mapGen.js';

export const ARENA = {
  width: 5760,
  height: 3120,
  gravity: 1900,
  generation: 0,
};

export const PLATFORMS = [];
export const ROCK_POLYS = [];   // always empty now — rects/ramps are drawn directly
export const STARS = [];
export const FOG_LAYERS = [];
export const SPAWN_POINTS = [];
export const PICKUPS = [];

export function applyGeneratedArena(seed = 1337) {
  const map = generateNoiseArena(seed);
  ARENA.width = map.width;
  ARENA.height = map.height;
  ARENA.generation = (ARENA.generation || 0) + 1;

  PLATFORMS.length = 0;    PLATFORMS.push(...map.platforms);
  ROCK_POLYS.length = 0;   ROCK_POLYS.push(...(map.rockPolys || []));
  STARS.length = 0;        STARS.push(...map.stars);
  FOG_LAYERS.length = 0;   FOG_LAYERS.push(...map.fogLayers);
  SPAWN_POINTS.length = 0; SPAWN_POINTS.push(...map.spawns);
  PICKUPS.length = 0;      PICKUPS.push(...map.pickups);

  initCrates(PLATFORMS);
  return map;
}

export function clearRockPolys() {
  ROCK_POLYS.length = 0;
  ARENA.generation = (ARENA.generation || 0) + 1;
}

// Ramp top surface Y at world x, or null if x is outside the ramp.
export function rampSurfaceY(p, x) {
  if (!p || p.type !== 'ramp') return null;
  const x0 = Math.min(p.x0, p.x1);
  const x1 = Math.max(p.x0, p.x1);
  if (x < x0 || x > x1) return null;
  if (p.x0 === p.x1) return Math.min(p.y0, p.y1);
  const t = Math.max(0, Math.min(1, (x - p.x0) / (p.x1 - p.x0)));
  return p.y0 + (p.y1 - p.y0) * t;
}

applyGeneratedArena(1337);

export function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}