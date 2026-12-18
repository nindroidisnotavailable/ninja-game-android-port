import { DEV } from './devConfig.js';
import { PLATFORMS, SPAWN_POINTS, aabbOverlap } from './world.js';
import { WEAPONS, weaponsForSlot } from './weapons.js';
import { DevPanel } from './devPanel.js';

const LOADOUT_KEY = 'sf_loadout_v1';

export function installAudioBridge(sfx) {
  if (!sfx) return;
  if (!sfx.playFirework) {
    sfx.playFirework = (vol = 0.28) => sfx.playExplosion?.(vol);
  }
  if (!sfx.playBell) {
    sfx.playBell = (vol = 0.22) => sfx.playHit?.(vol);
  }
  if (!sfx.playWhoosh) {
    sfx.playWhoosh = (vol = 0.16) => sfx.playJump?.(vol);
  }
}

export function loadStoneFlowerLoadout() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOADOUT_KEY) || 'null');
    if (saved?.primary && saved?.secondary) return saved;
  } catch (_) {}
  return { primary: 'firework', secondary: 'bell', unarmed: 'unarmed' };
}

export function saveStoneFlowerLoadout(loadout) {
  localStorage.setItem(LOADOUT_KEY, JSON.stringify(loadout));
}

export function createStoneFlowerSpine({
  canvas,
  gameState,
  sfx,
  initMatch,
  getWidth,
  getHeight,
  spawnParticle,
  addFloatingText,
}) {
  installAudioBridge(sfx);

  const crateHp = new WeakMap();
  const syncCrates = () => {
    for (const p of PLATFORMS) {
      if (p.type === 'crate' && !crateHp.has(p)) {
        crateHp.set(p, { hp: p.hp ?? 60, flash: 0 });
      }
    }
  };
  syncCrates();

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
        setLoadout: (primary, secondary) => {
          const cur = loadStoneFlowerLoadout();
          const next = {
            ...cur,
            primary: primary || cur.primary,
            secondary: secondary || cur.secondary,
          };
          saveStoneFlowerLoadout(next);
          const p = gameState.entities[0];
          if (p) {
            p.sfLoadout = next;
            p.sfWeaponId = primary || secondary || p.sfWeaponId;
          }
        },
        restart: () => initMatch(),
        setBots: (on) => {
          DEV.bots = Boolean(on);
          initMatch();
        },
      })
    : null;

  function attachNinja(ninja) {
    ninja.sfLoadout = loadStoneFlowerLoadout();
    ninja.sfWeaponId = ninja.sfLoadout.primary;
    ninja.sfCooldown = 0;
    ninja.sfInvuln = 0;
    ninja.sfJoustTimer = 0;
    ninja.sfFlipTimer = 0;
    ninja.sfFlipDir = 1;
    ninja.sfSpin = 0;
    ninja.sfWaves = [];
  }

  function selectSlot(ninja, slotNum) {
    const l = ninja.sfLoadout || loadStoneFlowerLoadout();
    if (slotNum === 1) ninja.sfWeaponId = l.primary;
    if (slotNum === 2) ninja.sfWeaponId = l.secondary;
    if (slotNum === 3) ninja.sfWeaponId = 'unarmed';
  }

  function triggerBackflip(ninja, moveDir = 0) {
    if (!ninja?.alive || ninja.sfFlipTimer > 0) return;
    const dir = moveDir !== 0 ? Math.sign(moveDir) : -ninja.facing;
    ninja.sfFlipTimer = 0.36;
    ninja.sfFlipDir = dir;
    ninja.sfInvuln = Math.max(ninja.sfInvuln, 0.25);
    ninja.vx = dir * 460;
    ninja.vy = -560;
    sfx.playWhoosh();
  }

  function triggerRoll(ninja, moveDir = 0) {
    if (!ninja?.alive || ninja.sfFlipTimer > 0) return;
    const dir = moveDir !== 0 ? Math.sign(moveDir) : ninja.facing;
    ninja.sfFlipTimer = 0.28;
    ninja.sfFlipDir = dir;
    ninja.sfInvuln = Math.max(ninja.sfInvuln, 0.22);
    ninja.vx = dir * 640;
    sfx.playWhoosh();
  }

  function fireStoneFlowerWeapon(ninja) {
    if (!ninja?.alive || ninja.sfCooldown > 0) return false;
    const spec = WEAPONS[ninja.sfWeaponId] || WEAPONS.unarmed;
    ninja.sfCooldown = spec.cooldown ?? 0.35;

    if (spec.kind === 'joust') {
      ninja.sfJoustTimer = spec.dur ?? 0.55;
      ninja.sfInvuln = Math.max(ninja.sfInvuln, spec.invuln ?? 2.0);
      ninja.vx = Math.cos(ninja.aimAngle) * (spec.speed ?? 950);
      ninja.vy = Math.sin(ninja.aimAngle) * (spec.speed ?? 950) * 0.45;
      sfx.playWhoosh();
      return true;
    }

    if (spec.kind === 'wave') {
      const cx = ninja.x + ninja.w / 2;
      const cy = ninja.y + 24;
      ninja.sfWaves.push({
        ownerId: ninja.id,
        x: cx + Math.cos(ninja.aimAngle) * 24,
        y: cy + Math.sin(ninja.aimAngle) * 24,
        vx: Math.cos(ninja.aimAngle) * (spec.speed ?? 520),
        vy: Math.sin(ninja.aimAngle) * (spec.speed ?? 520),
        dist: 0,
        maxRange: spec.range ?? 230,
        radius: spec.radius ?? 14,
        damage: spec.damage ?? 22,
        knockback: spec.knockback ?? 460,
        color: spec.color ?? '#f2d36b',
      });
      sfx.playBell();
      return true;
    }

    if (spec.kind === 'melee') {
      const reach = spec.range ?? 40;
      const hx = ninja.x + ninja.w / 2 + Math.cos(ninja.aimAngle) * reach;
      const hy = ninja.y + 24 + Math.sin(ninja.aimAngle) * reach;
      damageCratesAt(hx, hy, 28, spec.damage ?? 8, ninja.id);
      for (const ent of gameState.entities) {
        if (!ent.alive || ent.id === ninja.id) continue;
        if (Math.hypot(ent.x + ent.w / 2 - hx, ent.y + ent.h / 2 - hy) <= 42) {
          ent.takeDamage(spec.damage ?? 8, ninja.id);
          ent.vx += Math.cos(ninja.aimAngle) * (spec.knockback ?? 240);
        }
      }
      sfx.playHit();
      return true;
    }

    const muzzleX = ninja.x + ninja.w / 2 + Math.cos(ninja.aimAngle) * 26;
    const muzzleY = ninja.y + 24 + Math.sin(ninja.aimAngle) * 26;
    const count = spec.count ?? 1;
    for (let i = 0; i < count; i++) {
      const ang = ninja.aimAngle + (Math.random() - 0.5) * (spec.spread ?? 0);
      gameState.projectiles.push({
        ownerId: ninja.id,
        weaponId: spec.id === 'firework' ? 99 : ninja.weaponIndex,
        sfSpec: spec,
        x: muzzleX,
        y: muzzleY,
        prevX: muzzleX,
        prevY: muzzleY,
        vx: Math.cos(ang) * (spec.speed ?? 900),
        vy: Math.sin(ang) * (spec.speed ?? 900),
        damage: spec.damage ?? 16,
        gravity: spec.gravity ?? 0,
        color: spec.color ?? '#ff7a3d',
        life: spec.life ?? 1.2,
        fuse: spec.fuse ?? 0,
        rot: ang,
      });
    }
    if (spec.id === 'firework') sfx.playFirework();
    else sfx.playShuriken();
    return true;
  }

  function damageCratesAt(x, y, radius, amount, attackerId) {
    syncCrates();
    for (let i = PLATFORMS.length - 1; i >= 0; i--) {
      const p = PLATFORMS[i];
      if (p.type !== 'crate') continue;
      if (!aabbOverlap(x - radius, y - radius, radius * 2, radius * 2, p.x, p.y, p.w, p.h)) {
        continue;
      }
      const state = crateHp.get(p);
      state.hp -= amount;
      state.flash = 0.12;
      if (state.hp <= 0) {
        for (let k = 0; k < 14; k++) {
          spawnParticle(
            p.x + p.w / 2,
            p.y + p.h / 2,
            (Math.random() - 0.5) * 360,
            (Math.random() - 0.5) * 360 - 80,
            '#f59e0b',
            0.45,
            5
          );
        }
        addFloatingText(p.x + p.w / 2, p.y, 'CRATE BROKEN', '#fbbf24');
        PLATFORMS.splice(i, 1);
      }
    }
  }

  function update(dt) {
    syncCrates();
    for (const p of PLATFORMS) {
      if (p.type !== 'crate') continue;
      const st = crateHp.get(p);
      if (st?.flash > 0) st.flash = Math.max(0, st.flash - dt);
    }

    for (const ent of gameState.entities) {
      if (!ent.alive) continue;
      ent.sfCooldown = Math.max(0, (ent.sfCooldown || 0) - dt);
      ent.sfInvuln = Math.max(0, (ent.sfInvuln || 0) - dt);
      ent.invulnTimer = Math.max(ent.invulnTimer || 0, ent.sfInvuln);

      if ((ent.sfFlipTimer || 0) > 0) {
        ent.sfFlipTimer = Math.max(0, ent.sfFlipTimer - dt);
        ent.sfSpin += (ent.sfFlipDir || 1) * Math.PI * 2 * (dt / 0.32);
      } else {
        ent.sfSpin = 0;
      }

      if ((ent.sfJoustTimer || 0) > 0) {
        ent.sfJoustTimer = Math.max(0, ent.sfJoustTimer - dt);
        damageCratesAt(ent.x + ent.w / 2, ent.y + ent.h / 2, 26, 40 * dt, ent.id);
        for (const other of gameState.entities) {
          if (!other.alive || other.id === ent.id) continue;
          if (aabbOverlap(ent.x - 8, ent.y, ent.w + 16, ent.h, other.x, other.y, other.w, other.h)) {
            other.takeDamage(18, ent.id);
            other.vx += Math.sign(ent.vx || ent.facing) * 420;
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
        damageCratesAt(w.x, w.y, w.radius, 18, ent.id);
        for (const other of gameState.entities) {
          if (!other.alive || other.id === ent.id) continue;
          if (Math.hypot(other.x + other.w / 2 - w.x, other.y + other.h / 2 - w.y) <= w.radius + 20) {
            other.takeDamage(w.damage, ent.id);
            other.vx += Math.sign(w.vx || 1) * w.knockback;
          }
        }
        if (w.dist >= w.maxRange) ent.sfWaves.splice(i, 1);
      }
    }
  }

  function drawOverlay(ctx) {
    for (const p of PLATFORMS) {
      if (p.type !== 'crate') continue;
      const st = crateHp.get(p);
      if (st?.flash > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.restore();
      }
    }
    for (const ent of gameState.entities) {
      for (const w of ent.sfWaves || []) {
        ctx.save();
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, -0.8, 0.8);
        ctx.stroke();
        ctx.restore();
      }
    }
    devPanel?.drawOverlay?.(ctx, getWidth(), getHeight());
  }

  function dispose(rafId) {
    if (rafId) cancelAnimationFrame(rafId);
    devPanel?.el?.remove();
  }

  return {
    attachNinja,
    selectSlot,
    triggerBackflip,
    triggerRoll,
    fireStoneFlowerWeapon,
    damageCratesAt,
    update,
    drawOverlay,
    dispose,
    weaponsForSlot,
  };
}