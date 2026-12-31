// src/mapGen.js — symmetric, spacious arena made of rectangles + smooth ramps.
// No noise caves, no rasterised polygons: collision = the same rects you see.

function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  
  export function generateNoiseArena(seed = 1337) {
    const rand = mulberry32(seed);
    const j = (amt) => Math.round((rand() - 0.5) * 2 * amt);
  
    const W = 5760;
    const H = 3120;
    const cx = W / 2;
    const FLOOR = 2760;
    const WALL = 120;
    const platforms = [];
  
    const solid = (x, y, w, h) => platforms.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), type: 'solid' });
  
    // mirror helper: takes right-half rect (dx from centre), adds left copy
    const sym = (dx, y, w, h) => {
      const xR = cx + dx - w / 2;
      solid(xR, y, w, h);
      solid(W - xR - w, y, w, h);
    };
  
    // ── Frame ──
    solid(0, FLOOR, W, H - FLOOR);            // floor
    solid(0, 0, W, 160);                      // ceiling
    solid(0, 0, WALL, H);                     // left wall
    solid(W - WALL, 0, WALL, H);              // right wall
  
    // ── Base decks (CTF) with ramps up from the floor ──
    const deckY = 2240 + j(30);
    const deckW = 760;
    const deckDx = 2100;
    sym(deckDx, deckY, deckW, 60);
  
    // ramp on each side from floor up to deck edge
    const rampRun = 620;
    const rampR_x0 = cx + deckDx - deckW / 2 - rampRun; // floor end
    const rampR_x1 = cx + deckDx - deckW / 2;           // deck end
    const rampR = { type: 'ramp', x0: rampR_x0, y0: FLOOR, x1: rampR_x1, y1: deckY };
    const rampL = { type: 'ramp', x0: W - rampR_x1, y0: deckY, x1: W - rampR_x0, y1: FLOOR };
    platforms.push(rampR, rampL);
  
    // coarse step rects under ramps so bullets / pawns / grenades collide sensibly
    const addRampSteps = (r) => {
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const xa = r.x0 + ((r.x1 - r.x0) * i) / steps;
        const xb = r.x0 + ((r.x1 - r.x0) * (i + 1)) / steps;
        const t = (xb - r.x0) / (r.x1 - r.x0);
        const topY = r.y0 + (r.y1 - r.y0) * Math.max(0, Math.min(1, t));
        const x = Math.min(xa, xb);
        platforms.push({
          x: Math.round(x), y: Math.round(topY),
          w: Math.round(Math.abs(xb - xa)), h: Math.round(FLOOR - topY),
          type: 'rampStep',
        });
      }
    };
    addRampSteps(rampR);
    addRampSteps(rampL);
  
    // ── Central hub ──
    const hubY = 2020 + j(40);
    solid(cx - 640, hubY, 1280, 60);
    solid(cx - 70, hubY + 60, 140, FLOOR - hubY - 60); // pillar to floor
    solid(cx - 240, 2540 + j(20), 480, 40);            // low step near centre
  
    // ── Ceiling blocks ──
    solid(cx - 260, 160, 520, 260);
    sym(1150, 160, 520, 190);
    sym(2200, 160, 380, 150);
  
    // ── Mid / side platforms (mirrored, spacious) ──
    sym(1250, 1520 + j(50), 520, 50);
    sym(1800, 1080 + j(60), 560, 50);
    sym(2200, 620 + j(60), 460, 45);
    sym(760, 2360 + j(30), 360, 40);
  
    // ── Top centre perch ──
    solid(cx - 280, 900 + j(40), 560, 45);
  
    // ── Crates (seeded, on floor / hub) ──
    const crateAt = (x, y) => platforms.push({ x: Math.round(x), y: Math.round(y - 40), w: 40, h: 40, type: 'crate' });
    crateAt(cx - 900 + j(120), FLOOR);
    crateAt(cx - 860 + j(120), FLOOR);
    crateAt(cx + 820 + j(120), FLOOR);
    crateAt(cx - 200 + j(80), 2540 + j(20));
    crateAt(cx + 1800 + j(80), deckY);
    crateAt(W - (cx + 1800 + j(80)) - 40, deckY);
  
    // ── Spawn points ──
    const spawns = [
      { x: cx + deckDx, y: deckY },              // right deck
      { x: W - (cx + deckDx) - 52, y: deckY },   // left deck
      { x: cx + deckDx - 200, y: deckY },
      { x: W - (cx + deckDx - 200) - 52, y: deckY },
      { x: cx - 26, y: hubY },                   // hub
      { x: cx + 300, y: hubY },
      { x: cx - 352, y: hubY },
      { x: cx - 26, y: FLOOR },                  // floor centre
      { x: cx - 1200, y: FLOOR },
      { x: cx + 1200 - 52, y: FLOOR },
      { x: cx + 1250, y: 1520 + j(50) },
      { x: W - (cx + 1250) - 52, y: 1520 + j(50) },
    ];
  
    // ── Pickups ──
    const pickups = [
      { type: 'health', x: cx, y: hubY - 28 },
      { type: 'health', x: cx + deckDx, y: deckY - 28 },
      { type: 'health', x: W - (cx + deckDx) - 52, y: deckY - 28 },
      { type: 'fuel', x: cx + 1250, y: 1520 + j(50) - 28 },
      { type: 'fuel', x: W - (cx + 1250) - 52, y: 1520 + j(50) - 28 },
      { type: 'health', x: cx, y: 900 + j(40) - 28 },
      { type: 'fuel', x: cx - 1300, y: FLOOR - 28 },
      { type: 'health', x: cx + 1300, y: FLOOR - 28 },
      { type: 'health', x: cx + 1800, y: 1080 + j(60) - 28 },
      { type: 'fuel', x: W - (cx + 1800) - 52, y: 1080 + j(60) - 28 },
    ].map((p) => ({ ...p, active: true, respawnTimer: 0 }));
  
    // ── Stars + fog (kept from before) ──
    const stars = Array.from({ length: 160 }, (_, i) => ({
      x: (i * 977.13 + 53) % W,
      y: (i * 613.71 + 17) % H,
      s: 0.8 + ((i * 7) % 5) * 0.3,
      tw: 0.6 + ((i * 13) % 30) * 0.07,
    }));
    const fogLayers = [
      Array.from({ length: 12 }, (_, i) => ({ x: (i * 991) % W, y: (i * 577) % H, r: 380 + ((i * 47) % 260), a: 0.05 })),
      Array.from({ length: 8 }, (_, i) => ({ x: (i * 1493) % W, y: (i * 863) % H, r: 560 + ((i * 71) % 320), a: 0.035 })),
    ];
  
    return {
      name: `arena_${seed}`,
      width: W, height: H,
      platforms,
      rockPolys: [],          // rect renderer only — what you see is what you collide with
      spawns, pickups, stars, fogLayers,
    };
  }