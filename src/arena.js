import { initCrates } from './destructible.js';
// type: 'solid' (wall/floor), 'crate' (destructible). Match these to the types your world.js uses.
export const DEV_ARENA = {
  name: 'dev_arena', width: 1600, height: 900,
  platforms: [
    { x: 0, y: 820, w: 1600, h: 80, type: 'solid' },
    { x: -40, y: 0, w: 40, h: 900, type: 'solid' }, { x: 1600, y: 0, w: 40, h: 900, type: 'solid' },
    { x: 300, y: 650, w: 260, h: 20, type: 'solid' }, { x: 1040, y: 650, w: 260, h: 20, type: 'solid' },
    { x: 670, y: 500, w: 260, h: 20, type: 'solid' },
    { x: 600, y: 780, w: 40, h: 40, type: 'crate' }, { x: 640, y: 780, w: 40, h: 40, type: 'crate' }, { x: 620, y: 740, w: 40, h: 40, type: 'crate' },
    { x: 960, y: 780, w: 40, h: 40, type: 'crate' }, { x: 960, y: 740, w: 40, h: 40, type: 'crate' },
  ],
  spawns: [{ x: 200, y: 780 }, { x: 1400, y: 780 }],
};
export const snap = (v, g = 20) => Math.round(v / g) * g;
// Replaces contents IN PLACE so every module holding the same array sees the change.
export function applyArena(platforms, spawns, map) {
  platforms.length = 0; platforms.push(...map.platforms.map(p => ({ ...p })));
  if (spawns && map.spawns) { spawns.length = 0; spawns.push(...map.spawns.map(s => ({ ...s }))); }
  initCrates(platforms);
}
export const exportArena = (platforms, spawns = []) => JSON.stringify({
  platforms: platforms.filter(p => p.alive !== false).map(({ x, y, w, h, type }) => ({ x, y, w, h, type })), spawns,
}, null, 2);
export const saveArena = (name, platforms, spawns) => localStorage.setItem('sf_arena_' + name, exportArena(platforms, spawns));
export const loadArena = name => { const r = localStorage.getItem('sf_arena_' + name); return r ? JSON.parse(r) : null; };
