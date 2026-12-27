import {
    WEAPON_ORDER, PARASITE_ORDER, GILLIE_ORDER, CASTELLAN_ORDER,
  } from './weapons.js';
  import { loadStoneFlowerLoadout } from './loadout.js';
  import {
    initParasiteState, updateParasite, fireParasiteWeapon, drawParasiteOverlay,
    parasiteOnDamage, parasiteDamageShield,
  } from './parasite.js';
  import { initGillieState, updateGillie, fireGillieWeapon, drawGillieOverlay } from './gillie.js';
  import {
    initCastellanState, updateCastellan, fireCastellanWeapon,
    drawCastellanOverlay, spawnPawn,
  } from './castellan.js';
  
  function setText(id, txt) {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  }
  
  export function normalizeParasiteId(pid) {
    if (pid === 'grandmaster') return 'castellan';
    return pid || 'melee';
  }
  
  const PID_TO_CLASS = {
    melee: 'vice',
    gillie: 'gillie',
    castellan: 'castellan',
    grandmaster: 'castellan',
  };
  
  export const CLASSES = {
    human: {
      id: 'human',
      label: 'Normal Human',
      isParasite: false,
      maxHp: 100,
      parasiteId: null,
      weaponOrder: WEAPON_ORDER,
      loadout: () => loadStoneFlowerLoadout(),
      primaryWeapon: (l) => l.primary || 'shuriken',
      init: null,
      update: null,
      drawOverlay: null,
      fire: null,
      absorbDamage: null,
      onDamageDealt: null,
      onKill: null,
      onGrenade: null,
      updateHud: null,
      debugActions: [],
      description: 'Full arsenal + Ego Blade (T/F)',
      borderClass: 'border-sky-400',
      bgClass: 'bg-sky-500/15',
    },
  
    vice: {
      id: 'vice',
      label: 'Vice',
      isParasite: true,
      maxHp: 130,
      parasiteId: 'melee',
      weaponOrder: PARASITE_ORDER,
      loadout: () => ({
        primary: 'parasite_punch', secondary: 'parasite_grapple',
        special: 'parasite_release', unarmed: 'unarmed',
      }),
      primaryWeapon: () => 'parasite_punch',
      init: initParasiteState,
      update: (n, dt, gs, h) => updateParasite(n, dt, gs, h),
      drawOverlay: (ctx, n) => drawParasiteOverlay(ctx, n),
      fire: (n, spec, gs, h) => fireParasiteWeapon(n, gs, h),
      absorbDamage: (ninja, amount) => {
        parasiteOnDamage(ninja, amount);
        return parasiteDamageShield(ninja, amount);
      },
      onDamageDealt: null,
      onKill: null,
      onGrenade: null,
      updateHud: (ninja) => {
        const sh = Math.max(0, Math.round(ninja.shield || 0));
        const msh = ninja.maxShield || 80;
        const ab = Math.max(0, Math.round(ninja.absorbed || 0));
        const mab = ninja.maxAbsorbed || 220;
        setText('hudShieldText', `${sh} / ${msh}`);
        setText('hudAbsorbText', `${ab} / ${mab}`);
        setText('hudImbueState', ninja.imbueMode ? 'ON (F)' : 'OFF (F)');
        const sbar = document.getElementById('hudShieldBar');
        if (sbar) sbar.style.width = `${Math.min(100, (sh / msh) * 100)}%`;
        const abar = document.getElementById('hudAbsorbBar');
        if (abar) abar.style.width = `${Math.min(100, (ab / mab) * 100)}%`;
      },
      debugActions: [
        { label: 'Fill Shield', fn: (p) => { if (p) { p.shield = p.maxShield || 80; p.shieldRegenTimer = 0; } } },
        { label: 'Fill Absorbed', fn: (p) => { if (p) p.absorbed = p.maxAbsorbed || 220; } },
        { label: 'Toggle Imbue', fn: (p) => { if (p) p.imbueMode = !p.imbueMode; } },
      ],
      description: 'Melee Parasite: Absorb, Punch, Grapple, Unleash',
      borderClass: 'border-lime-400',
      bgClass: 'bg-lime-500/15',
    },
  
    gillie: {
      id: 'gillie',
      label: 'Gillie',
      isParasite: true,
      maxHp: 130,
      parasiteId: 'gillie',
      weaponOrder: GILLIE_ORDER,
      loadout: () => ({
        primary: 'gillie_sniper', secondary: 'gillie_melee',
        special: 'gillie_ultimate', unarmed: 'unarmed',
      }),
      primaryWeapon: () => 'gillie_sniper',
      init: initGillieState,
      update: (n, dt, gs, h) => updateGillie(n, dt, gs, h),
      drawOverlay: (ctx, n) => drawGillieOverlay(ctx, n),
      fire: (n, spec, gs, h) => fireGillieWeapon(n, spec, gs, h),
      absorbDamage: null,
      onDamageDealt: (attacker, amount) => {
        attacker.gillieMeter = Math.min(100, (attacker.gillieMeter || 0) + amount * 0.12);
      },
      onKill: (killer) => {
        killer.gillieMeter = Math.min(100, (killer.gillieMeter || 0) + 15);
      },
      onGrenade: null,
      updateHud: (ninja) => {
        setText('hudMeterText', `${Math.floor(ninja.gillieMeter || 0)} / 100`);
        setText('hudUltShots', String(ninja.gillieUltShots || 0));
        const bar = document.getElementById('hudMeterBar');
        if (bar) bar.style.width = `${Math.min(100, ninja.gillieMeter || 0)}%`;
      },
      debugActions: [
        { label: 'Fill Maelstrom', fn: (p) => { if (p) p.gillieMeter = 100; } },
        { label: '+1 Ult Shot', fn: (p) => { if (p) p.gillieUltShots = (p.gillieUltShots || 0) + 1; } },
      ],
      description: 'Artillery: Recoil Rifle, Bullet View, Maximum Maelstrom',
      borderClass: 'border-red-400',
      bgClass: 'bg-red-500/15',
    },
  
    castellan: {
      id: 'castellan',
      label: 'Castellan',
      isParasite: true,
      maxHp: 130,
      parasiteId: 'castellan',
      weaponOrder: CASTELLAN_ORDER,
      loadout: () => ({
        primary: 'bishop', secondary: 'knight',
        special: 'checkmate', unarmed: 'unarmed',
      }),
      primaryWeapon: () => 'bishop',
      init: initCastellanState,
      update: (n, dt, gs, h) => updateCastellan(n, dt, gs, h),
      drawOverlay: (ctx, n) => drawCastellanOverlay(ctx, n),
      fire: (n, spec, gs, h) => fireCastellanWeapon(n, spec, gs, h),
      absorbDamage: null,
      onDamageDealt: null,
      onKill: (killer, victim, hooks) => {
        killer.gmMeter = Math.min(100, (killer.gmMeter || 0) + 34);
        hooks?.addFloatingText?.(killer.x + killer.w / 2, killer.y - 20, 'CAPTURE!', '#eab308');
      },
      onGrenade: (ninja, gameState, hooks) => {
        spawnPawn(ninja, gameState, hooks);
      },
      updateHud: (ninja) => {
        const meter = Math.min(100, ninja.gmMeter || 0);
        setText('hudGmMeterText', `${Math.floor(meter)} / 100`);
        const bar = document.getElementById('hudGmMeterBar');
        if (bar) bar.style.width = `${meter}%`;
        const pawnsEl = document.getElementById('hudGmPawns');
        if (pawnsEl) {
          const filled = Math.floor(meter / 12.5);
          pawnsEl.textContent = '♟'.repeat(Math.min(8, filled)) + '♙'.repeat(Math.max(0, 8 - filled));
        }
      },
      debugActions: [
        { label: 'Fill Material', fn: (p) => { if (p) p.gmMeter = 100; } },
        { label: 'Spawn Pawn', fn: (p, hooks) => { hooks?.spawnPawn?.(); } },
      ],
      description: "Chess Parasite: Bishop, Knight's Gambit, Checkmate, Pawn March",
      borderClass: 'border-amber-400',
      bgClass: 'bg-amber-500/15',
    },
  };
  
  export function getClassDef(classId, parasiteId) {
    if (classId !== 'parasite') return CLASSES.human;
    const pid = normalizeParasiteId(parasiteId);
    return CLASSES[PID_TO_CLASS[pid] || 'vice'];
  }
  
  export function getWeaponOrderFor(ninja) {
    if (!ninja) return WEAPON_ORDER;
    return getClassDef(ninja.classId, ninja.parasiteId).weaponOrder;
  }