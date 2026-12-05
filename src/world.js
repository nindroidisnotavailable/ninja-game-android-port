export const ARENA = { width: 3000, height: 1650, gravity: 1550 };

export const PLATFORMS = [
  { x: 0, y: ARENA.height - 60, w: ARENA.width, h: 60, type: 'ground' },
  { x: 0, y: 0, w: ARENA.width, h: 40, type: 'wall' },
  { x: 0, y: 0, w: 50, h: ARENA.height, type: 'wall' },
  { x: ARENA.width - 50, y: 0, w: 50, h: ARENA.height, type: 'wall' },

  { x: 1150, y: 1120, w: 700, h: 32, type: 'platform' },
  { x: 1320, y: 760, w: 360, h: 28, type: 'platform' },
  { x: 1465, y: 1152, w: 70, h: 240, type: 'pillar' },

  { x: 220, y: 1320, w: 460, h: 30, type: 'platform' },
  { x: 580, y: 980, w: 440, h: 28, type: 'platform' },
  { x: 180, y: 680, w: 420, h: 28, type: 'platform' },
  { x: 760, y: 460, w: 340, h: 26, type: 'platform' },
  { x: 860, y: 1008, w: 42, h: 330, type: 'pillar' },

  { x: 2320, y: 1320, w: 460, h: 30, type: 'platform' },
  { x: 1980, y: 980, w: 440, h: 28, type: 'platform' },
  { x: 2400, y: 680, w: 420, h: 28, type: 'platform' },
  { x: 1900, y: 460, w: 340, h: 26, type: 'platform' },
  { x: 2098, y: 1008, w: 42, h: 330, type: 'pillar' },

  { x: 1250, y: 340, w: 500, h: 24, type: 'platform' },

  { x: 480, y: ARENA.height - 140, w: 120, h: 80, type: 'crate' },
  { x: 1120, y: ARENA.height - 150, w: 90, h: 90, type: 'crate' },
  { x: 1790, y: ARENA.height - 150, w: 90, h: 90, type: 'crate' },
  { x: 2400, y: ARENA.height - 140, w: 120, h: 80, type: 'crate' },
];

export const PICKUPS = [
  { x: 1500, y: 710, type: 'health', active: true, respawnTimer: 0 },
  { x: 380, y: 630, type: 'health', active: true, respawnTimer: 0 },
  { x: 2620, y: 630, type: 'health', active: true, respawnTimer: 0 },
  { x: 1500, y: 1530, type: 'grenade', active: true, respawnTimer: 0 },
  { x: 1500, y: 290, type: 'health', active: true, respawnTimer: 0 },
];

export const SPAWN_POINTS = [
  { x: 300, y: 1200 },
  { x: 2700, y: 1200 },
  { x: 1500, y: 650 },
  { x: 750, y: 880 },
  { x: 2250, y: 880 },
  { x: 1500, y: 240 },
  { x: 1050, y: 1480 },
  { x: 1950, y: 1480 },
];

export const SKYLINE_LAYERS = [
  Array.from({ length: 24 }, (_, i) => ({
    x: i * 180 - 200,
    w: 110 + ((i * 37) % 90),
    h: 350 + ((i * 93) % 450),
    windows: (i % 3) + 1,
  })),
  Array.from({ length: 20 }, (_, i) => ({
    x: i * 220 - 150,
    w: 130 + ((i * 53) % 100),
    h: 220 + ((i * 71) % 340),
    antenna: i % 2 === 0,
  })),
];

export function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
