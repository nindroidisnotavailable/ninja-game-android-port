const KEY = 'sf_weapons_v1';

export const BASE = {
  id: 'new_weapon',
  name: 'New Weapon',
  slot: 'primary',
  kind: 'projectile',
  desc: '',
  cooldown: 0.4,
  fireRate: 0.4,
  burstCount: 1,
  burstDelay: 0,
  damage: 10,
  knockback: 150,
  speed: 700,
  life: 1.2,
  gravity: 0,
  spread: 0,
  count: 1,
  radius: 4,
  magSize: Infinity,
  reloadTime: 0,
  splash: 0,
  fuse: 0,
  explodeOnHit: false,
  range: 0,
  deflect: false,
  dur: 0,
  invuln: 0,
  color: '#e8d9b0',
  sound: '',
};

export const WEAPONS = {};

export function defineWeapon(def) {
  const merged = { ...BASE, ...def };
  merged.fireRate = def.fireRate ?? merged.cooldown;
  WEAPONS[merged.id] = merged;
  return merged;
}

const DEFAULTS = [
  {
    id: 'shuriken',
    name: 'SHURIKEN',
    slot: 'secondary',
    kind: 'projectile',
    type: 'projectile',
    cooldown: 0.28,
    burstCount: 3,
    burstDelay: 0.045,
    speed: 1450,
    damage: 16,
    spread: 0.07,
    magSize: Infinity,
    reloadTime: 0,
    color: '#38bdf8',
    gravity: 160,
    sound: 'playShuriken',
  },
  {
    id: 'rifle',
    name: 'AR-76 PULSE',
    slot: 'primary',
    kind: 'projectile',
    type: 'bullet',
    cooldown: 0.105,
    burstCount: 1,
    speed: 2100,
    damage: 14,
    spread: 0.045,
    magSize: 30,
    reloadTime: 1.35,
    color: '#fbbf24',
    gravity: 40,
    sound: 'playRifle',
  },
  {
    id: 'sniper',
    name: 'RAIL SNIPER',
    slot: 'primary',
    kind: 'projectile',
    type: 'rail',
    cooldown: 0.95,
    speed: 3400,
    damage: 78,
    spread: 0.005,
    magSize: 5,
    reloadTime: 1.8,
    knockback: 380,
    color: '#f43f5e',
    gravity: 0,
    sound: 'playSniper',
  },
  {
    id: 'firework',
    name: 'FIREWORK LAUNCHER',
    slot: 'primary',
    kind: 'projectile',
    type: 'projectile',
    cooldown: 1.1,
    speed: 560,
    life: 1.4,
    gravity: 160,
    radius: 6,
    damage: 28,
    splash: 95,
    fuse: 1.1,
    explodeOnHit: true,
    knockback: 520,
    magSize: 4,
    reloadTime: 1.6,
    color: '#ff7a3d',
    sound: 'playFirework',
  },
  {
    id: 'bell',
    name: 'STONE BELL',
    slot: 'secondary',
    kind: 'wave',
    type: 'wave',
    cooldown: 0.8,
    speed: 520,
    range: 230,
    radius: 14,
    damage: 22,
    knockback: 460,
    deflect: true,
    magSize: Infinity,
    color: '#f2d36b',
    sound: 'playBell',
  },
  {
    id: 'spear',
    name: 'JOUSTING SPEAR',
    slot: 'primary',
    kind: 'joust',
    type: 'joust',
    cooldown: 3.0,
    speed: 950,
    dur: 0.55,
    invuln: 2.0,
    damage: 42,
    knockback: 600,
    magSize: Infinity,
    color: '#c9d3dc',
    sound: 'playWhoosh',
  },
  {
    id: 'unarmed',
    name: 'UNARMED',
    slot: 'both',
    kind: 'melee',
    type: 'melee',
    cooldown: 0.32,
    range: 40,
    damage: 8,
    knockback: 240,
    magSize: Infinity,
    color: '#e8d9b0',
    sound: 'playHit',
  },
];

DEFAULTS.forEach(defineWeapon);

const BUILTIN = Object.fromEntries(
  Object.entries(WEAPONS).map(([id, w]) => [id, JSON.stringify(w)])
);

export function saveWeapons() {
  if (typeof localStorage === 'undefined') return;
  const out = {};
  for (const [id, w] of Object.entries(WEAPONS)) {
    if (BUILTIN[id] !== JSON.stringify(w)) out[id] = w;
  }
  localStorage.setItem(KEY, JSON.stringify(out));
}

export function loadWeapons() {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const w of Object.values(raw)) defineWeapon(w);
  } catch (err) {
    console.warn('weapons load failed', err);
  }
}

export function resetWeapons() {
  if (typeof localStorage !== 'undefined') localStorage.removeItem(KEY);
  if (typeof location !== 'undefined') location.reload();
}

export const exportWeapons = () => JSON.stringify(WEAPONS, null, 2);

export function importWeapons(json) {
  const data = JSON.parse(json);
  for (const w of Object.values(data)) defineWeapon(w);
  saveWeapons();
}

export const weaponsForSlot = (slot) =>
  Object.values(WEAPONS).filter((w) => w.slot === slot || w.slot === 'both');

export const LEGACY_WEAPONS = ['shuriken', 'rifle', 'sniper'].map((id, idx) => ({
  ...WEAPONS[id],
  id: idx,
  keyId: id,
}));

export function getWeaponByIndex(idx) {
  return LEGACY_WEAPONS[idx] || LEGACY_WEAPONS[0];
}

loadWeapons();