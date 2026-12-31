import { createTerrainBody, createCrateBody } from './physics.js';

export const ARENA = { width: 5760, height: 3120 };
const W = ARENA.width;
const H = ARENA.height;
const cx = W / 2;

const terrainDefs = [];
const addRect = (x, y, w, h) => terrainDefs.push({ type: 'rect', x, y, w, h });
const addPoly = (x, y, vertices) => terrainDefs.push({ type: 'poly', x, y, vertices });

function addMirrorRect(dx, y, w, h) {
  addRect(cx + dx - w / 2, y, w, h);
  addRect(cx - dx - w / 2, y, w, h);
}

function addTriangleRamp(x0, y0, x1, y1) {
  const verts = [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
    { x: x1, y: y0 },
  ];
  const gx = (x0 + x1 + x1) / 3;
  const gy = (y0 + y1 + y0) / 3;
  const local = verts.map((v) => ({ x: v.x - gx, y: v.y - gy }));
  addPoly(gx, gy, local);
}

// Frame
addRect(0, 2760, W, H - 2760);
addRect(0, 0, W, 160);
addRect(0, 0, 120, H);
addRect(W - 120, 0, 120, H);

// Base decks + ramps (mirrored for CTF)
const deckY = 2240;
const deckDx = 2100;
const deckW = 760;
const rampRun = 620;
addMirrorRect(deckDx, deckY, deckW, 60);

const rX0 = cx + deckDx - deckW / 2 - rampRun;
const rX1 = cx + deckDx - deckW / 2;
addTriangleRamp(rX0, 2760, rX1, deckY);
addTriangleRamp(W - rX0, 2760, W - rX1, deckY);

// Central hub
addMirrorRect(0, 2020, 1280, 60);
addRect(cx - 70, 2080, 140, 680);

// Mid platforms
addMirrorRect(1250, 1520, 520, 50);
addMirrorRect(1800, 1080, 560, 50);
addMirrorRect(2200, 620, 460, 45);
addMirrorRect(760, 2360, 360, 40);
addRect(cx - 280, 900, 560, 45);

// Ceiling blocks
addMirrorRect(1150, 160, 520, 190);
addMirrorRect(2200, 160, 380, 150);

export const terrainBodies = terrainDefs.map(createTerrainBody);

export const crateDefs = [
  { x: cx - 900, y: 2760 - 20 },
  { x: cx + 900, y: 2760 - 20 },
  { x: cx + 1800, y: deckY - 20 },
  { x: cx - 1800, y: deckY - 20 },
];

export const pickupDefs = [
  { type: 'health', x: cx, y: 2020 - 28, active: true, respawnTimer: 0 },
  { type: 'fuel', x: cx + 1250, y: 1520 - 28, active: true, respawnTimer: 0 },
  { type: 'fuel', x: cx - 1250, y: 1520 - 28, active: true, respawnTimer: 0 },
];

export const spawnCenters = [
  { x: cx + deckDx, y: deckY - 60 },
  { x: cx - deckDx, y: deckY - 60 },
  { x: cx, y: 2020 - 60 },
  { x: cx, y: 2760 - 60 },
  { x: cx + 1250, y: 1520 - 60 },
  { x: cx - 1250, y: 1520 - 60 },
];

export function createCrateBodies() {
  return crateDefs.map((d) => createCrateBody(d.x, d.y));
}