import { initCrates } from './destructible.js';

export const ARENA = {
  width: 2800,
  height: 1600,
  gravity: 1900,
};

export const PLATFORMS = [
  // Main floor & boundaries
  { x: 0, y: 1500, w: 2800, h: 100, type: 'solid' },
  { x: -40, y: 0, w: 40, h: 1600, type: 'solid' },
  { x: 2800, y: 0, w: 40, h: 1600, type: 'solid' },
  { x: 0, y: -40, w: 2800, h: 40, type: 'solid' },

  // Lower left & right raised platforms
  { x: 120, y: 1260, w: 420, h: 24, type: 'solid' },
  { x: 120, y: 1220, w: 80, h: 40, type: 'solid' },
  { x: 2260, y: 1260, w: 420, h: 24, type: 'solid' },
  { x: 2620, y: 1220, w: 80, h: 40, type: 'solid' },

  // Mid center bridge & blocks
  { x: 900, y: 1160, w: 720, h: 24, type: 'solid' },
  { x: 1240, y: 1040, w: 100, h: 120, type: 'solid' },
  { x: 1100, y: 1120, w: 100, h: 16, type: 'solid' },
  { x: 1400, y: 1120, w: 100, h: 16, type: 'solid' },

  // Upper mid platforms
  { x: 380, y: 920, w: 440, h: 24, type: 'solid' },
  { x: 1120, y: 800, w: 560, h: 24, type: 'solid' },
  { x: 1980, y: 920, w: 440, h: 24, type: 'solid' },

  // High vertical pillars & upper ledges
  { x: 660, y: 300, w: 40, h: 520, type: 'solid' },
  { x: 2100, y: 260, w: 40, h: 560, type: 'solid' },
  { x: 1240, y: 160, w: 320, h: 24, type: 'solid' },
  { x: 240, y: 520, w: 260, h: 20, type: 'solid' },
  { x: 2300, y: 520, w: 260, h: 20, type: 'solid' },

  // Destructible crates
  { x: 600, y: 1460, w: 40, h: 40, type: 'crate' },
  { x: 640, y: 1460, w: 40, h: 40, type: 'crate' },
  { x: 620, y: 1420, w: 40, h: 40, type: 'crate' },
  { x: 2080, y: 1460, w: 40, h: 40, type: 'crate' },
  { x: 2120, y: 1460, w: 40, h: 40, type: 'crate' },
  { x: 2100, y: 1420, w: 40, h: 40, type: 'crate' },
  { x: 980, y: 1120, w: 40, h: 40, type: 'crate' },
  { x: 1780, y: 1120, w: 40, h: 40, type: 'crate' },
];

initCrates(PLATFORMS);

export const SPAWN_POINTS = [
  { x: 260, y: 1440 },
  { x: 2540, y: 1440 },
  { x: 520, y: 880 },
  { x: 2280, y: 880 },
  { x: 1400, y: 1160 },
  { x: 1400, y: 760 },
];

export const PICKUPS = [
  { type: 'health', x: 320, y: 1210, active: true, respawnTimer: 0 },
  { type: 'health', x: 2480, y: 1210, active: true, respawnTimer: 0 },
  { type: 'health', x: 1400, y: 750, active: true, respawnTimer: 0 },
  { type: 'fuel', x: 860, y: 1110, active: true, respawnTimer: 0 },
  { type: 'fuel', x: 1940, y: 1110, active: true, respawnTimer: 0 },
];

export const SKYLINE_LAYERS = [
  Array.from({ length: 24 }, (_, i) => ({
    x: i * 130 - 100,
    w: 80 + ((i * 37) % 45),
    h: 280 + ((i * 53) % 320),
  })),
  Array.from({ length: 18 }, (_, i) => ({
    x: i * 180 - 80,
    w: 110 + ((i * 29) % 60),
    h: 200 + ((i * 41) % 260),
  })),
];

export function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
} a