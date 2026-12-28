const STORAGE_KEY = 'sf_weapons_v13';

export const BASE = {
  id: 'custom', name: 'Custom', kind: 'projectile', slot: 'both',
  damage: 20, fireRate: 0.35, cooldown: 0.35, magSize: 20, reloadTime: 1.2,
  burstCount: 1, burstDelay: 0.08, spread: 0.04, speed: 980, gravity: 0,
  life: 1.4, fuse: 0, count: 1, range: 40, radius: 16, knockback: 260,
  dur: 0.5, invuln: 1.4, ricochets: 0, minRicochetSpeed: 900, stun: 0,
  semiAuto: false, chargeMin: 0, chargeMax: 0, parasiteOnly: false,
  recoil: 0, ultimate: false, mapWide: false, color: '#38bdf8',
};

function clone(obj) {
  return JSON.parse(
    JSON.stringify(obj, (_, v) => (v === Infinity ? '__INF__' : v)),
    (_, v) => (v === '__INF__' ? Infinity : v)
  );
}

const CODE_DEFAULTS = {
  shuriken: { ...BASE, id: 'shuriken', name: 'Shuriken', kind: 'projectile', slot: 'primary',
    damage: 18, fireRate: 0.28, cooldown: 0.28, magSize: Infinity, reloadTime: 0,
    burstCount: 3, burstDelay: 0.07, spread: 0.06, speed: 1050, gravity: 180, life: 1.3,
    ricochets: 1, minRicochetSpeed: 800, color: '#38bdf8' },
  rifle: { ...BASE, id: 'rifle', name: 'AR-76 Pulse', kind: 'projectile', slot: 'primary',
    damage: 14, fireRate: 0.11, cooldown: 0.11, magSize: 30, reloadTime: 1.35,
    burstCount: 1, spread: 0.055, speed: 1300, gravity: 0, life: 1.1,
    ricochets: 1, minRicochetSpeed: 950, color: '#fbbf24' },
  sniper: { ...BASE, id: 'sniper', name: 'Rail Sniper', kind: 'projectile', slot: 'secondary',
    damage: 100, fireRate: 0.95, cooldown: 0.95, magSize: 5, reloadTime: 1.9,
    burstCount: 1, spread: 0.005, speed: 2400, gravity: 0, life: 1.1,
    ricochets: 1, minRicochetSpeed: 1200, color: '#f43f5e' },
  firework: { ...BASE, id: 'firework', name: 'Firework Launcher', kind: 'projectile', slot: 'primary',
    damage: 46, fireRate: 0.72, cooldown: 0.72, magSize: 4, reloadTime: 1.65,
    burstCount: 1, spread: 0.025, speed: 860, gravity: 220, life: 1.5,
    fuse: 0.85, radius: 135, knockback: 520, ricochets: 0, color: '#ff7a3d' },
  bell: { ...BASE, id: 'bell', name: 'Resonance Bell', kind: 'wave', slot: 'secondary',
    damage: 28, fireRate: 0.48, cooldown: 0.48, magSize: Infinity, reloadTime: 0,
    speed: 560, range: 260, radius: 12, knockback: 520, color: '#f2d36b' },
  spear: { ...BASE, id: 'spear', name: 'Joust Spear', kind: 'joust', slot: 'both',
    damage: 42, fireRate: 4.5, cooldown: 4.5, magSize: Infinity, reloadTime: 0,
    speed: 2600, dur: 0.42, invuln: 0.55, knockback: 620,
    chargeMin: 1, chargeMax: 5, color: '#c084fc' },
  unarmed: { ...BASE, id: 'unarmed', name: 'Unarmed', kind: 'melee', slot: 'both',
    damage: 10, fireRate: 0.3, cooldown: 0.3, magSize: Infinity, reloadTime: 0,
    range: 38, knockback: 280, color: '#e2e8f0' },
  shotgun: { ...BASE, id: 'shotgun', name: 'Breach Shotgun', kind: 'projectile', slot: 'primary',
    damage: 9, fireRate: 0.85, cooldown: 0.85, magSize: 6, reloadTime: 1.7,
    count: 9, spread: 0.46, speed: 1150, gravity: 60, life: 0.48,
    knockback: 140, ricochets: 0, color: '#f97316' },
  revolver: { ...BASE, id: 'revolver', name: 'Six-Shooter', kind: 'projectile', slot: 'secondary',
    damage: 24, fireRate: 0.04, cooldown: 0.04, magSize: 6, reloadTime: 1.15,
    burstCount: 1, spread: 0.025, speed: 1650, gravity: 0, life: 1.2,
    knockback: 120, ricochets: 0, semiAuto: true, color: '#facc15' },
  shield: { ...BASE, id: 'shield', name: 'Shield Bash', kind: 'shield', slot: 'both',
    damage: 38, fireRate: 1.35, cooldown: 1.35, magSize: Infinity, reloadTime: 0,
    speed: 980, dur: 0.30, knockback: 720, stun: 2.2, invuln: 0.34, color: '#60a5fa' },
  ego: { ...BASE, id: 'ego', name: 'Ego Blade', kind: 'ego', slot: 'both',
    damage: 22, fireRate: 0.35, cooldown: 0.35, magSize: Infinity, reloadTime: 0,
    speed: 920, range: 460, knockback: 260, color: '#e879f9' },
  parasite_punch: { ...BASE, id: 'parasite_punch', name: 'Parasite Punch', kind: 'melee', slot: 'both',
    damage: 16, fireRate: 0.32, cooldown: 0.32, magSize: Infinity, reloadTime: 0,
    range: 42, knockback: 340, color: '#a3e635', parasiteOnly: true },
  parasite_grapple: { ...BASE, id: 'parasite_grapple', name: 'Tendril Grapple', kind: 'grapple', slot: 'both',
    damage: 12, fireRate: 0.8, cooldown: 0.8, magSize: Infinity, reloadTime: 0,
    speed: 1400, range: 420, knockback: 0, color: '#a3e635', parasiteOnly: true },
  parasite_release: { ...BASE, id: 'parasite_release', name: 'Unleash', kind: 'burst', slot: 'both',
    damage: 1, fireRate: 1.2, cooldown: 1.2, magSize: Infinity, reloadTime: 0,
    radius: 190, knockback: 780, color: '#f43f5e', parasiteOnly: true },
  gillie_sniper: { ...BASE, id: 'gillie_sniper', name: 'Gillie Rifle', kind: 'gillie_shot', slot: 'primary',
    damage: 0, fireRate: 1.0, cooldown: 1.0, magSize: 7, reloadTime: 2.2,
    speed: 2600, gravity: 0, life: 2.5, recoil: 1500, knockback: 200,
    color: '#ef4444', parasiteOnly: true },
  gillie_melee: { ...BASE, id: 'gillie_melee', name: 'Gillie Swing', kind: 'melee', slot: 'secondary',
    damage: 26, fireRate: 0.55, cooldown: 0.55, magSize: Infinity, reloadTime: 0,
    range: 52, knockback: 420, color: '#ef4444', parasiteOnly: true },
  gillie_ultimate: { ...BASE, id: 'gillie_ultimate', name: 'Maximum Maelstrom', kind: 'ultimate', slot: 'both',
    damage: 9999, fireRate: 1.2, cooldown: 1.2, magSize: Infinity, reloadTime: 0,
    speed: 4000, gravity: 0, life: 3.0, knockback: 300, radius: 40,
    color: '#dc2626', parasiteOnly: true, ultimate: true, mapWide: true },
  bishop: { ...BASE, id: 'bishop', name: 'Bishop', kind: 'bishop', slot: 'primary',
    damage: 24, fireRate: 0.8, cooldown: 0.8, magSize: 4, reloadTime: 1.7,
    speed: 1200, gravity: 0, life: 2.4, ricochets: 14, minRicochetSpeed: 0,
    knockback: 120, radius: 8, color: '#f8fafc', parasiteOnly: true },
  knight: { ...BASE, id: 'knight', name: "Knight's Gambit", kind: 'knight', slot: 'secondary',
    damage: 22, fireRate: 2.2, cooldown: 2.2, magSize: Infinity, reloadTime: 0,
    radius: 64, stun: 0.5, color: '#eab308', parasiteOnly: true },
  checkmate: { ...BASE, id: 'checkmate', name: 'Checkmate', kind: 'ultimate', slot: 'both',
    damage: 55, fireRate: 1.5, cooldown: 1.5, magSize: Infinity, reloadTime: 0,
    radius: 1400, stun: 2.0, color: '#f8fafc', parasiteOnly: true,
    ultimate: true, mapWide: true },
};

export const WEAPON_ORDER = [
  'shuriken', 'rifle', 'sniper', 'firework', 'bell', 'spear',
  'unarmed', 'shotgun', 'revolver', 'shield', 'ego',
];
export const PARASITE_ORDER = ['parasite_punch', 'parasite_grapple', 'parasite_release'];
export const GILLIE_ORDER = ['gillie_sniper', 'gillie_melee', 'gillie_ultimate'];
export const CASTELLAN_ORDER = ['bishop', 'knight', 'checkmate'];
export const GRANDMASTER_ORDER = CASTELLAN_ORDER; // legacy alias
export const WEAPONS = clone(CODE_DEFAULTS);
export const LEGACY_WEAPONS = [WEAPONS.shuriken, WEAPONS.rifle, WEAPONS.sniper];

function normalizeWeapon(spec) {
  const w = { ...BASE, ...spec };
  if (!w.id) w.id = 'custom_' + Math.random().toString(36).slice(2, 6);
  if (w.magSize >= 999999 || w.magSize === Infinity || w.magSize === null) w.magSize = Infinity;
  else if (typeof w.magSize === 'string') w.magSize = parseFloat(w.magSize) || 0;
  if (typeof w.fireRate !== 'number' || !Number.isFinite(w.fireRate)) w.fireRate = 0.35;
  if (typeof w.cooldown !== 'number' || !Number.isFinite(w.cooldown)) w.cooldown = w.fireRate;
  return w;
}

export function defineWeapon(spec) {
  const base = normalizeWeapon(spec);
  WEAPONS[base.id] = base;
  syncLegacy();
  return base;
}
export function syncLegacy() {
  LEGACY_WEAPONS[0] = WEAPONS.shuriken || LEGACY_WEAPONS[0];
  LEGACY_WEAPONS[1] = WEAPONS.rifle || LEGACY_WEAPONS[1];
  LEGACY_WEAPONS[2] = WEAPONS.sniper || LEGACY_WEAPONS[2];
}
export function getWeaponByIndex(idx) {
  return LEGACY_WEAPONS[idx] || LEGACY_WEAPONS[0] || WEAPONS.shuriken;
}
export function getWeaponById(id) {
  return WEAPONS[id] || WEAPONS.unarmed || getWeaponByIndex(0);
}
export function weaponsForSlot(slot) {
  return Object.values(WEAPONS).filter((w) => w.slot === slot || w.slot === 'both');
}
export function saveWeapons() {
  try {
    const out = {};
    for (const [k, v] of Object.entries(WEAPONS)) {
      const def = CODE_DEFAULTS[k];
      if (def && JSON.stringify(v) === JSON.stringify(def)) continue;
      out[k] = v;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(out, (_, v) => (v === Infinity ? '__INF__' : v)));
  } catch (_) {}
}
export function loadWeapons() {
  try {
    for (const old of [
      'sf_weapons_v2', 'sf_weapons_v3', 'sf_weapons_v4', 'sf_weapons_v5',
      'sf_weapons_v6', 'sf_weapons_v7', 'sf_weapons_v8', 'sf_weapons_v9',
      'sf_weapons_v10', 'sf_weapons_v11', 'sf_weapons_v12',
    ]) {
      try { localStorage.removeItem(old); } catch (_) {}
    }
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null', (_, v) => (v === '__INF__' ? Infinity : v));
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) WEAPONS[k] = normalizeWeapon({ ...v, id: v.id || k });
      for (const id of [...WEAPON_ORDER, ...PARASITE_ORDER, ...GILLIE_ORDER, ...CASTELLAN_ORDER]) {
        if (!WEAPONS[id]) WEAPONS[id] = clone(CODE_DEFAULTS[id]);
      }
      syncLegacy();
    }
  } catch (_) {}
}
export function exportWeapons() {
  return JSON.stringify(WEAPONS, (_, v) => (v === Infinity ? 999999 : v), 2);
}
export function importWeapons(json) {
  const data = JSON.parse(json);
  for (const [k, v] of Object.entries(data)) WEAPONS[k] = normalizeWeapon({ ...v, id: v.id || k });
  syncLegacy();
  saveWeapons();
}
export function resetWeapons() {
  for (const k of Object.keys(WEAPONS)) delete WEAPONS[k];
  Object.assign(WEAPONS, clone(CODE_DEFAULTS));
  syncLegacy();
  saveWeapons();
}

// Returns the string to display in the HUD ammo slot for the active weapon.
// Pulls the if/else chain out of main.js's updateWeaponHUD.
export function getAmmoDisplay(ninja, w) {
  if (!w) return '∞';
  if (w.magSize !== Infinity) {
    return `${ninja.ammo[w.id] ?? w.magSize}/${w.magSize}`;
  }
  switch (w.id) {
    case 'parasite_grapple': return 'GRAPPLE';
    case 'parasite_release': return `${Math.round(ninja.absorbed || 0)}`;
    case 'parasite_punch': return ninja.imbueMode ? 'IMBUE' : '∞';
    case 'gillie_ultimate': return `${ninja.gillieUltShots || 0}`;
    case 'checkmate': return `${Math.floor(ninja.gmMeter || 0)}%`;
    case 'knight': return 'L-JUMP';
  }
  if (w.kind === 'joust') return 'CHARGE';
  return '∞';
}

loadWeapons();
syncLegacy();