const LOADOUT_KEY = 'sf_loadout_v3';

export function loadStoneFlowerLoadout() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOADOUT_KEY) || 'null');
    if (saved?.primary && saved?.secondary) {
      return {
        primary: saved.primary,
        secondary: saved.secondary,
        special: saved.special || 'spear',
        unarmed: 'unarmed',
      };
    }
  } catch (_) {}
  return { primary: 'shuriken', secondary: 'sniper', special: 'firework', unarmed: 'unarmed' };
}

export function saveStoneFlowerLoadout(loadout) {
  localStorage.setItem(LOADOUT_KEY, JSON.stringify(loadout));
}