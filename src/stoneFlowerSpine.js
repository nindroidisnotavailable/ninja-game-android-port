import { DEV } from './devConfig.js';
import { PLATFORMS, SPAWN_POINTS, aabbOverlap } from './world.js';
import { WEAPONS, weaponsForSlot } from './weapons.js';
import { DevPanel } from './devPanel.js';
import { damageCrate, updateCrates, initCrates } from './destructible.js';
import { ensureEgoSword, updateEgoSword, drawEgoSword } from './egoSword.js';
import { initParasiteState, updateParasite, fireParasiteWeapon, drawParasiteOverlay } from './parasite.js';
import { initGillieState, updateGillie, fireGillieWeapon, drawGillieOverlay } from './gillie.js';
import {
  initCastellanState, updateCastellan, fireCastellanWeapon,
  drawCastellanOverlay, drawPawns, spawnPawn,
} from './castellan.js';

const LOADOUT_KEY = 'sf_loadout_v3';

export function installAudioBridge(sfx) {
  if (!sfx) return;
  if (!sfx.playFirework) sfx.playFirework = (vol = 0.28) => sfx.playExplosion?.(vol);
  if (!sfx.playBell) sfx.playBell = (vol = 0.22) => sfx.playHit?.(vol);
  if (!sfx.playWhoosh) sfx.playWhoosh = (vol = 0.16) => sfx.playJump?.(vol);
  if (!sfx.playPickup) sfx.playPickup = () => sfx.playHit?.(0.12);
  if (!sfx.playShield) sfx.playShield = (vol = 0.22) => sfx.playRifle?.(vol);
}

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

function normalizeParaId(pid) {
  return pid === 'grandmaster' ? 'castellan' : (pid || 'melee');
}

export function createStoneFlowerSpine({
  canvas, gameState, sfx, initMatch, getWidth, getHeight,
  spawnParticle, addFloatingText, openDesigner, openWeaponSelect,
  setClass, setDifficulty,
}) {
  installAudioBridge(sfx);
  initCrates(PLATFORMS);

  const screenToWorld = (px, py) => ({
    x: px - getWidth() / 2 + gameState.camera.x,
    y: py - getHeight() / 2 + gameState.camera.y,
  });

  const devPanel = DEV?.enabled
    ? new DevPanel({
        canvas,
        screenToWorld,
        platforms: () => PLATFORMS,
        spawns: () => SPAWN_POINTS,
        ninjas: () => gameState.entities,
        player: () => gameState.entities[0],
        gameState: () => gameState,
        openDesigner: () => openDesigner?.(),
        openWeaponSelect: () => openWeaponSelect?.(),
        setLoadout: (primary, secondary) => {
          const cur = loadStoneFlowerLoadout();
          const next = {
            ...cur,
            primary: primary || cur.primary,
            secondary: secondary || cur.secondary,
          };
          saveStoneFlowerLoadout(next);
          const p = gameState.entities[0];
          if (p && p.classId !== 'parasite') {
            p.sfLoadout = next;
            p.sfWeaponId = primary || secondary || p.sfWeaponId;
          }
          window.dispatchEvent(new CustomEvent('sf:loadout-updated'));
        },
        setClass: (cls, pid) => setClass?.(cls, pid),
        setDifficulty: (d) => setDifficulty?.(d),
        spawnPawn: () => {
          const p = gameState.entities[0];
          if (p && gameState.pawns) spawnPawn(p, gameState, { spawnParticle });
        },
        restart: () => initMatch(),
        setBots: (on) => {
          DEV.bots = Boolean(on);
          initMatch();
        },
      })
    : null;

  function attachNinja(ninja) {
    if (ninja.classId === 'parasite') {
      const pid = normalizeParaId(ninja.parasiteId);
      ninja.parasiteId = pid;
      if (pid === 'gillie') {
        ninja.sfLoadout = {
          primary: 'gillie_sniper', secondary: 'gillie_melee',
          special: 'gillie_ultimate', unarmed: 'unarmed',
        };
        ninja.sfWeaponId = 'gillie_sniper';
        initGillieState(ninja);
      } else if (pid === 'castellan') {
        ninja.sfLoadout = {
          primary: 'bishop', secondary: 'knight',
          special: 'checkmate', unarmed: 'unarmed',
        };
        ninja.sfWeaponId = 'bishop';
        initCastellanState(ninja);
      } else {
        ninja.sfLoadout = {
          primary: 'parasite_punch', secondary: 'parasite_grapple',
          special: 'parasite_release', unarmed: 'unarmed',
        };
        ninja.sfWeaponId = 'parasite_punch';
        initParasiteState(ninja);
      }
    } else {
      ninja.sfLoadout = loadStoneFlowerLoadout();
      ninja.sfWeaponId = ninja.sfLoadout.primary;
    }

    ninja.sfCooldown = 0;
    ninja.sfInvuln = 0;
    ninja.sfJoustTimer = 0;
    ninja.sfJoustAngle = 0;
    ninja.sfJoustHits = new Set();
    ninja.sfJoustDamage = 0;
    ninja.sfJoustKnockback = 0;
    ninja.sfJoustSpeed = 0;
    ninja.sfShieldTimer = 0;
    ninja.sfShieldTotal = 0;
    ninja.sfShieldAngle = 0;
    ninja.sfShieldHits = new Set();
    ninja.sfFlipTimer = 0;
    ninja.sfFlipDir = 1;
    ninja.sfSpin = 0;
    ninja.sfWaves = [];
    ninja.stunTimer = 0;
    ninja.sfCharging = false;
    ninja.sfChargeTime = 0;
    ninja.sfChargeTarget = 0;

    ensureEgoSword(ninja);
  }

  function selectSlot(ninja, slotNum) {
    const l = ninja.sfLoadout || loadStoneFlowerLoadout();
    if (slotNum === 1) ninja.sfWeaponId = l.primary;
    if (slotNum === 2) ninja.sfWeaponId = l.secondary;
    if (slotNum === 3) ninja.sfWeaponId = l.special || 'spear';
    if (slotNum === 4) ninja.sfWeaponId = 'unarmed';
  }

  function triggerFrontflip(ninja, dir = 1) {
    if (!ninja?.alive || ninja.sfFlipTimer > 0 || ninja.sfCharging) return;
    const d = dir !== 0 ? Math.sign(dir) : ninja.facing || 1;
    ninja.sfFlipTimer = 0.36;
    ninja.sfFlipDir = d;
    ninja.sfInvuln = Math.max(ninja.sfInvuln || 0, 0.28);
    ninja.vx = d * 520;
    ninja.vy = -420;
    sfx.playWhoosh?.();
    for (let i = 0; i < 8; i++) {
      spawnParticle(
        ninja.x + ninja.w / 2, ninja.y + ninja.h / 2,
        d * (80 + Math.random() * 180), (Math.random() - 0.5) * 160,
        '#38bdf8', 0.28, 4
      );
    }
  }

  function triggerBackflip(ninja, moveDir = 0) {
    if (!ninja?.alive || ninja.sfFlipTimer > 0 || ninja.sfCharging) return;
    const dir = moveDir !== 0 ? Math.sign(moveDir) : -(ninja.facing || 1);
    ninja.sfFlipTimer = 0.36;
    ninja.sfFlipDir = dir > 0 ? -1 : 1;
    ninja.sfInvuln = Math.max(ninja.sfInvuln || 0, 0.28);
    ninja.vx = dir * 480;
    ninja.vy = -560;
    sfx.playWhoosh?.();
    for (let i = 0; i < 8; i++) {
      spawnParticle(
        ninja.x + ninja.w / 2, ninja.y + ninja.h / 2,
        dir * (80 + Math.random() * 180), (Math.random() - 0.5) * 160,
        '#c084fc', 0.28, 4
      );
    }
  }

  function triggerRoll(ninja, moveDir = 0) {
    if (!ninja?.alive || ninja.sfFlipTimer > 0 || ninja.sfCharging) return;
    const dir = moveDir !== 0 ? Math.sign(moveDir) : ninja.facing;
    ninja.sfFlipTimer = 0.28;
    ninja.sfFlipDir = dir;
    ninja.sfInvuln = Math.max(ninja.sfInvuln || 0, 0.24);
    ninja.vx = dir * 680;
    sfx.playWhoosh?.();
  }

  function fireStoneFlowerWeapon(ninja, chargeStrength = 1) {
    if (!ninja?.alive || ninja.sfCooldown > 0 || (ninja.stunTimer || 0) > 0) return false;
    const spec = WEAPONS[ninja.sfWeaponId] || WEAPONS.shuriken || WEAPONS.unarmed;
    const pid = normalizeParaId(ninja.parasiteId);

    // Castellan (Chess Parasite)
    if (spec.parasiteOnly && pid === 'castellan') {
      const fired = fireCastellanWeapon(ninja, spec, gameState, {
        spawnParticle, addFloatingText, damageCratesAt, sfx,
      });
      ninja.sfCooldown = fired ? (spec.cooldown ?? spec.fireRate ?? 0.8) : 0.25;
      return fired;
    }

    // Gillie
    if (spec.parasiteOnly && pid === 'gillie' && spec.id.startsWith('gillie_')) {
      const fired = fireGillieWeapon(ninja, spec, gameState, {
        spawnParticle, addFloatingText, damageCratesAt, sfx,
      });
      ninja.sfCooldown = fired ? (spec.cooldown ?? spec.fireRate ?? 0.35) : 0.3;
      return fired;
    }

    // Vice
    if (spec.parasiteOnly && pid !== 'gillie' && pid !== 'castellan') {
      ninja.sfCooldown = spec.cooldown ?? spec.fireRate ?? 0.35;
      return fireParasiteWeapon(ninja, gameState, {
        spawnParticle, addFloatingText, damageCratesAt, sfx,
      });
    }

    ninja.sfCooldown = spec.cooldown ?? spec.fireRate ?? 0.35;

    if (spec.kind === 'ego') return true;

    if (spec.kind === 'joust') {
      const s = Math.max(0.2, Math.min(1, chargeStrength));
      const dmg = Math.round(18 + s * 92);
      const spd = Math.round(1400 + s * 1800);
      const dur = 0.18 + s * 0.35;
      const kb = Math.round(400 + s * 600);
      const inv = 0.25 + s * 0.45;

      ninja.sfJoustTimer = dur;
      ninja.sfJoustAngle = ninja.aimAngle;
      ninja.sfJoustHits = new Set();
      ninja.sfJoustDamage = dmg;
      ninja.sfJoustKnockback = kb;
      ninja.sfJoustSpeed = spd;
      ninja.sfInvuln = Math.max(ninja.sfInvuln || 0, inv);
      ninja.vx = Math.cos(ninja.aimAngle) * spd;
      ninja.vy = Math.sin(ninja.aimAngle) * spd;
      ninja.facing = Math.cos(ninja.aimAngle) >= 0 ? 1 : -1;
      sfx.playWhoosh?.();
      addFloatingText(ninja.x + ninja.w / 2, ninja.y - 10, `JOUST ${Math.round(s * 100)}%`, '#c084fc');
      return true;
    }

    if (spec.kind === 'shield') {
      ninja.sfShieldTimer = spec.dur ?? 0.30;
      ninja.sfShieldTotal = ninja.sfShieldTimer;
      ninja.sfShieldAngle = ninja.aimAngle;
      ninja.sfShieldHits = new Set();
      ninja.sfInvuln = Math.max(ninja.sfInvuln || 0, spec.invuln ?? 0.34);
      ninja.vx = Math.cos(ninja.aimAngle) * (spec.speed ?? 980);
      ninja.vy = Math.sin(ninja.aimAngle) * (spec.speed ?? 980) * 0.25;
      ninja.facing = Math.cos(ninja.aimAngle) >= 0 ? 1 : -1;
      sfx.playShield?.();
      addFloatingText(ninja.x + ninja.w / 2, ninja.y - 10, 'BASH!', '#60a5fa');
      return true;
    }

    if (spec.kind === 'wave') {
      const cx = ninja.x + ninja.w / 2;
      const cy = ninja.y + Math.min(24, ninja.h * 0.5);
      const ang = ninja.aimAngle;
      ninja.sfWaves.push({
        ownerId: ninja.id,
        x: cx + Math.cos(ang) * 24,
        y: cy + Math.sin(ang) * 24,
        vx: Math.cos(ang) * (spec.speed ?? 560),
        vy: Math.sin(ang) * (spec.speed ?? 560),
        angle: ang,
        dist: 0,
        maxRange: spec.range ?? 260,
        radius: spec.radius ?? 12,
        maxRadius: 56,
        damage: spec.damage ?? 28,
        knockback: spec.knockback ?? 520,
        color: spec.color ?? '#f2d36b',
        hitIds: new Set(),
      });
      sfx.playBell?.();
      return true;
    }

    if (spec.kind === 'melee') {
      const reach = spec.range ?? 38;
      const hx = ninja.x + ninja.w / 2 + Math.cos(ninja.aimAngle) * reach;
      const hy = ninja.y + ninja.h * 0.45 + Math.sin(ninja.aimAngle) * reach;
      damageCratesAt(hx, hy, 28, spec.damage ?? 10, ninja.id, 120);
      for (const ent of gameState.entities) {
        if (!ent.alive || ent.id === ninja.id) continue;
        if (Math.hypot(ent.x + ent.w / 2 - hx, ent.y + ent.h / 2 - hy) <= 42) {
          ent.takeDamage(spec.damage ?? 10, ninja.id);
          ent.vx += Math.cos(ninja.aimAngle) * (spec.knockback ?? 260);
        }
      }
      sfx.playHit?.();
      return true;
    }

    const muzzleY = ninja.y + ninja.h * 0.42;
    const muzzleX = ninja.x + ninja.w / 2 + Math.cos(ninja.aimAngle) * 26;
    const muzzleY2 = muzzleY + Math.sin(ninja.aimAngle) * 26;
    const count = spec.count ?? 1;

    for (let i = 0; i < count; i++) {
      const ang = ninja.aimAngle + (Math.random() - 0.5) * (spec.spread ?? 0);
      gameState.projectiles.push({
        ownerId: ninja.id,
        weaponId: spec.id === 'firework' ? 99 : ninja.weaponIndex,
        sfSpec: spec,
        x: muzzleX, y: muzzleY2,
        prevX: muzzleX, prevY: muzzleY2,
        vx: Math.cos(ang) * (spec.speed ?? 900),
        vy: Math.sin(ang) * (spec.speed ?? 900),
        damage: spec.damage ?? 16,
        gravity: spec.gravity ?? 0,
        color: spec.color ?? '#ff7a3d',
        life: spec.life ?? 1.2,
        fuse: spec.fuse ?? 0,
        radius: spec.radius ?? 120,
        knockback: spec.knockback ?? 95,
        ricochets: spec.ricochets ?? 0,
        rot: ang,
      });
    }
    if (spec.id === 'firework') sfx.playFirework?.();
    else if (spec.id === 'sniper') sfx.playSniper?.();
    else if (spec.id === 'rifle' || spec.id === 'shotgun') sfx.playRifle?.();
    else if (spec.id === 'revolver') sfx.playRifle?.();
    else sfx.playShuriken?.();
    return true;
  }

  function damageCratesAt(x, y, radius, amount, attackerId, impulsePower = 0) {
    for (let i = PLATFORMS.length - 1; i >= 0; i--) {
      const p = PLATFORMS[i];
      if (p.type !== 'crate' || p.alive === false) continue;
      if (!aabbOverlap(x - radius, y - radius, radius * 2, radius * 2, p.x, p.y, p.w, p.h)) continue;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const dist = Math.hypot(cx - x, cy - y) || 1;
      const falloff = Math.max(0, 1 - dist / radius);
      const imp = impulsePower > 0 ? {
        vx: ((cx - x) / dist) * impulsePower * falloff,
        vy: ((cy - y) / dist) * impulsePower * falloff - impulsePower * 0.4 * falloff,
      } : null;

      const broke = damageCrate(p, amount, (bx, by, n, opt) => {
        for (let k = 0; k < n; k++) {
          spawnParticle(
            bx + (Math.random() - 0.5) * 12,
            by + (Math.random() - 0.5) * 12,
            (Math.random() - 0.5) * (opt?.speed || 220),
            (Math.random() - 0.5) * (opt?.speed || 220) - 60,
            opt?.color || '#a9824a', 0.4, 4.5
          );
        }
      }, imp);
      if (broke) addFloatingText(p.x + p.w / 2, p.y, 'CRATE BROKEN', '#fbbf24');
    }
  }

  function update(dt) {
    updateCrates(PLATFORMS, dt);

    for (const ent of gameState.entities) {
      if (!ent.alive) continue;

      if (ent.stunTimer > 0) ent.stunTimer = Math.max(0, ent.stunTimer - dt);
      ent.sfCooldown = Math.max(0, (ent.sfCooldown || 0) - dt);
      ent.sfInvuln = Math.max(0, (ent.sfInvuln || 0) - dt);
      ent.invulnTimer = Math.max(ent.invulnTimer || 0, ent.sfInvuln);

      if (ent.classId === 'parasite') {
        const pid = normalizeParaId(ent.parasiteId);
        if (pid === 'gillie') {
          updateGillie(ent, dt, gameState, { addFloatingText });
        } else if (pid === 'castellan') {
          updateCastellan(ent, dt, gameState, { spawnParticle, addFloatingText, sfx });
        } else {
          updateParasite(ent, dt, gameState, { spawnParticle, addFloatingText, sfx });
        }
      }

      if (ent.sfWeaponId === 'ego') {
        updateEgoSword(ent, dt, gameState, { spawnParticle, damageCratesAt, addFloatingText, sfx });
      }

      if (ent.sfCharging) {
        const specC = WEAPONS[ent.sfWeaponId] || WEAPONS.spear;
        const maxC = specC.chargeMax && specC.chargeMax > 0 ? specC.chargeMax : 5;
        const ratio = Math.max(0, Math.min(1, (ent.sfChargeTime || 0) / maxC));
        if (Math.random() < 0.35 + ratio * 0.5) {
          const a = Math.random() * Math.PI * 2;
          const r = 22 + Math.random() * 12 + ratio * 8;
          spawnParticle(
            ent.x + ent.w / 2 + Math.cos(a) * r,
            ent.y + ent.h / 2 + Math.sin(a) * r,
            -Math.cos(a) * (60 + ratio * 60),
            -Math.sin(a) * (60 + ratio * 60),
            ratio > 0.85 ? '#f0abfc' : '#c084fc',
            0.3, 3.5
          );
        }
      }

      if ((ent.sfFlipTimer || 0) > 0) {
        ent.sfFlipTimer = Math.max(0, ent.sfFlipTimer - dt);
        ent.sfSpin += (ent.sfFlipDir || 1) * Math.PI * 2 * (dt / 0.32);
      } else {
        ent.sfSpin = 0;
      }

      if ((ent.sfJoustTimer || 0) > 0) {
        const spec = WEAPONS[ent.sfWeaponId] || WEAPONS.spear;
        ent.sfJoustTimer = Math.max(0, ent.sfJoustTimer - dt);
        if (ent.onWall !== 0) ent.sfJoustTimer = 0;

        damageCratesAt(ent.x + ent.w / 2, ent.y + ent.h / 2, 30, 60 * dt, ent.id, 0);
        for (const other of gameState.entities) {
          if (!other.alive || other.id === ent.id) continue;
          if (ent.sfJoustHits?.has(other.id)) continue;
          if (aabbOverlap(ent.x - 10, ent.y - 4, ent.w + 20, ent.h + 8, other.x, other.y, other.w, other.h)) {
            ent.sfJoustHits?.add(other.id);
            const dmg = ent.sfJoustDamage || spec.damage || 42;
            const kb = ent.sfJoustKnockback || spec.knockback || 620;
            other.takeDamage(dmg, ent.id);
            other.vx += Math.sign(ent.vx || ent.facing) * kb;
            other.vy -= 140;
          }
        }
      }

      if ((ent.sfShieldTimer || 0) > 0) {
        const spec = WEAPONS[ent.sfWeaponId] || WEAPONS.shield;
        ent.sfShieldTimer = Math.max(0, ent.sfShieldTimer - dt);
        const progress = 1 - ent.sfShieldTimer / Math.max(0.001, ent.sfShieldTotal || spec.dur || 0.3);
        const strength = Math.max(0.25, 1 - progress * 0.8);

        if (ent.onWall !== 0) ent.sfShieldTimer = 0;

        damageCratesAt(ent.x + ent.w / 2, ent.y + ent.h / 2, 34, 30 * dt * strength, ent.id, 260 * strength);

        for (const other of gameState.entities) {
          if (!other.alive || other.id === ent.id) continue;
          if (ent.sfShieldHits?.has(other.id)) continue;
          if (aabbOverlap(ent.x - 12, ent.y - 6, ent.w + 24, ent.h + 12, other.x, other.y, other.w, other.h)) {
            ent.sfShieldHits?.add(other.id);
            const dmg = Math.round((spec.damage ?? 38) * strength);
            const kb = (spec.knockback ?? 720) * strength;
            const stun = (spec.stun ?? 2.2) * strength;
            other.takeDamage(dmg, ent.id);
            const dir = Math.sign(other.x + other.w / 2 - (ent.x + ent.w / 2)) || Math.sign(ent.vx || ent.facing) || 1;
            other.vx += dir * kb;
            other.vy -= 180 * strength;
            other.stunTimer = Math.max(other.stunTimer || 0, stun);
            other.burstQueue = 0;
            addFloatingText(other.x + other.w / 2, other.y - 16, `STUNNED (${dmg})`, '#60a5fa');
          }
        }
      }

      for (let i = (ent.sfWaves || []).length - 1; i >= 0; i--) {
        const w = ent.sfWaves[i];
        const stepX = w.vx * dt;
        const stepY = w.vy * dt;
        w.x += stepX;
        w.y += stepY;
        w.dist += Math.hypot(stepX, stepY);
        w.angle = Math.atan2(w.vy, w.vx);

        const growth = Math.min(1, w.dist / Math.max(1, w.maxRange * 0.75));
        const currentRadius = (w.radius || 12) + growth * ((w.maxRadius || 56) - (w.radius || 12));

        damageCratesAt(w.x, w.y, currentRadius, 22, ent.id, 260);
        for (const other of gameState.entities) {
          if (!other.alive || other.id === ent.id) continue;
          if (w.hitIds?.has(other.id)) continue;
          if (Math.hypot(other.x + other.w / 2 - w.x, other.y + other.h / 2 - w.y) <= currentRadius + 22) {
            w.hitIds?.add(other.id);
            other.takeDamage(w.damage, ent.id);
            other.vx += Math.sign(w.vx || 1) * w.knockback;
          }
        }
        if (w.dist >= w.maxRange) ent.sfWaves.splice(i, 1);
      }
    }
  }

  function drawOverlay(ctx) {
    for (const ent of gameState.entities) {
      if (ent.classId === 'parasite') {
        const pid = normalizeParaId(ent.parasiteId);
        if (pid === 'gillie') drawGillieOverlay(ctx, ent);
        else if (pid === 'castellan') drawCastellanOverlay(ctx, ent);
        else drawParasiteOverlay(ctx, ent);
      }
      if (ent.sfWeaponId === 'ego') drawEgoSword(ctx, ent);

      if (ent.sfCharging) {
        const spec = WEAPONS[ent.sfWeaponId] || WEAPONS.spear;
        const maxC = spec.chargeMax && spec.chargeMax > 0 ? spec.chargeMax : 5;
        const minC = spec.chargeMin && spec.chargeMin > 0 ? spec.chargeMin : 1;
        const t = ent.sfChargeTime || 0;
        const ratio = Math.max(0, Math.min(1, t / maxC));
        const ready = t >= minC;
        const cx = ent.x + ent.w / 2;
        const cy = ent.y + ent.h / 2;
        const ang = ent.aimAngle || 0;

        ctx.save();
        try {
          const lineLen = 60 + ratio * 200;
          ctx.strokeStyle = ready
            ? `rgba(192, 132, 252, ${0.4 + ratio * 0.55})`
            : `rgba(148, 163, 184, ${0.3 + ratio * 0.4})`;
          ctx.lineWidth = 2 + ratio * 3;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 22, cy + Math.sin(ang) * 22);
          ctx.lineTo(cx + Math.cos(ang) * lineLen, cy + Math.sin(ang) * lineLen);
          ctx.stroke();
          ctx.setLineDash([]);

          const ringR = 26 + ratio * 10;
          ctx.strokeStyle = ready ? '#c084fc' : '#94a3b8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(192, 132, 252, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(192, 132, 252, ${0.15 + ratio * 0.35})`;
          ctx.beginPath();
          ctx.arc(cx, cy, 10 + ratio * 8, 0, Math.PI * 2);
          ctx.fill();
        } finally {
          ctx.restore();
        }
      }

      for (const w of ent.sfWaves || []) {
        ctx.save();
        try {
          const alpha = Math.max(0.15, 1 - w.dist / w.maxRange);
          const growth = Math.min(1, w.dist / Math.max(1, w.maxRange * 0.75));
          const rad = (w.radius || 12) + growth * ((w.maxRadius || 56) - (w.radius || 12));

          ctx.translate(w.x, w.y);
          ctx.rotate(w.angle || 0);
          ctx.globalAlpha = alpha;

          ctx.strokeStyle = w.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, rad, -0.85, 0.85);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, rad + 8, -0.65, 0.65);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, Math.max(4, rad - 10), -0.55, 0.55);
          ctx.stroke();
        } finally {
          ctx.restore();
        }
      }

      if ((ent.sfJoustTimer || 0) > 0) {
        ctx.save();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 4 + Math.min(4, (ent.sfJoustDamage || 42) / 30);
        ctx.globalAlpha = 0.8;
        const ang = ent.sfJoustAngle || 0;
        ctx.beginPath();
        ctx.moveTo(ent.x + ent.w / 2 - Math.cos(ang) * 30, ent.y + ent.h / 2 - Math.sin(ang) * 30);
        ctx.lineTo(ent.x + ent.w / 2 + Math.cos(ang) * 110, ent.y + ent.h / 2 + Math.sin(ang) * 110);
        ctx.stroke();
        ctx.restore();
      }

      if ((ent.sfShieldTimer || 0) > 0) {
        ctx.save();
        const ang = ent.sfShieldAngle || 0;
        ctx.translate(ent.x + ent.w / 2 + Math.cos(ang) * 24, ent.y + ent.h / 2 + Math.sin(ang) * 24);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.85)';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-8, -20, 16, 40, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    drawPawns(ctx, gameState);
    devPanel?.drawOverlay?.(ctx, getWidth(), getHeight());
  }

  function dispose(rafId) {
    if (rafId) cancelAnimationFrame(rafId);
    devPanel?.el?.remove();
  }

  return {
    attachNinja, selectSlot, triggerFrontflip, triggerBackflip, triggerRoll,
    fireStoneFlowerWeapon, damageCratesAt, update, drawOverlay, dispose,
    weaponsForSlot, getDevPanel: () => devPanel,
  };
}