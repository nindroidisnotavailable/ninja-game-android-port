import { PLATFORMS } from './world.js';
import { WEAPONS } from './weapons.js';

export function initGillieState(ninja) {
  ninja.gillieMeter = 0;
  ninja.gillieUltShots = 0;
  ninja.gillieLockTimer = 0;
  ninja.gillieActiveBullet = null;
  ninja.gillieVisionHold = 0;
}

export function updateGillie(ninja, dt, gameState, hooks) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite' || ninja.parasiteId !== 'gillie') return;

  if (ninja.gillieLockTimer > 0) {
    ninja.gillieLockTimer = Math.max(0, ninja.gillieLockTimer - dt);
  }
  if (ninja.gillieActiveBullet && !gameState.projectiles.includes(ninja.gillieActiveBullet)) {
    ninja.gillieActiveBullet = null;
    ninja.gillieLockTimer = 0;
  }

  const standingStill =
    Math.abs(ninja.vx) < 20 &&
    Math.abs(ninja.vy) < 40 &&
    ninja.grounded;
  ninja.gillieVisionHold = standingStill
    ? Math.min(1, (ninja.gillieVisionHold || 0) + dt * 2)
    : Math.max(0, (ninja.gillieVisionHold || 0) - dt * 3);
}

export function fireGillieWeapon(ninja, spec, gameState, hooks) {
  const { spawnParticle, addFloatingText, sfx, damageCratesAt } = hooks || {};
  const pcx = ninja.x + ninja.w / 2;
  const pcy = ninja.y + ninja.h / 2;

  if (spec.id === 'gillie_sniper') {
    if (ninja.gillieLockTimer > 0) {
      addFloatingText?.(pcx, ninja.y - 12, 'LOCKED', '#ef4444');
      return false;
    }

    // Symmetric recoil — horizontal and vertical both full strength
    const recoil = spec.recoil ?? 1500;
    ninja.vx -= Math.cos(ninja.aimAngle) * recoil;
    ninja.vy -= Math.sin(ninja.aimAngle) * recoil;

    const muzzleX = pcx + Math.cos(ninja.aimAngle) * 26;
    const muzzleY = pcy + Math.sin(ninja.aimAngle) * 26;

    const bullet = {
      ownerId: ninja.id,
      weaponId: spec.id,
      sfSpec: spec,
      gillieShot: true,
      originX: muzzleX,
      originY: muzzleY,
      x: muzzleX,
      y: muzzleY,
      prevX: muzzleX,
      prevY: muzzleY,
      vx: Math.cos(ninja.aimAngle) * (spec.speed ?? 2600),
      vy: Math.sin(ninja.aimAngle) * (spec.speed ?? 2600),
      damage: 0,
      gravity: 0,
      color: spec.color || '#ef4444',
      life: spec.life ?? 2.5,
      fuse: 0,
      radius: 10,
      knockback: 200,
      ricochets: 0,
      rot: ninja.aimAngle,
    };
    gameState.projectiles.push(bullet);
    ninja.gillieActiveBullet = bullet;
    ninja.gillieLockTimer = 3.0;

    sfx?.playSniper?.();
    for (let i = 0; i < 8; i++) {
      spawnParticle?.(
        muzzleX, muzzleY,
        Math.cos(ninja.aimAngle) * (100 + Math.random() * 260) + (Math.random() - 0.5) * 120,
        Math.sin(ninja.aimAngle) * (100 + Math.random() * 260) + (Math.random() - 0.5) * 120,
        '#ef4444', 0.25, 4
      );
    }
    return true;
  }

  if (spec.id === 'gillie_melee') {
    const reach = spec.range ?? 52;
    const hx = pcx + Math.cos(ninja.aimAngle) * reach;
    const hy = pcy + Math.sin(ninja.aimAngle) * reach;
    const dmg = spec.damage ?? 26;

    damageCratesAt?.(hx, hy, 30, dmg, ninja.id, 200);

    for (const ent of gameState.entities) {
      if (!ent.alive || ent.id === ninja.id) continue;
      if (Math.hypot(ent.x + ent.w / 2 - hx, ent.y + ent.h / 2 - hy) <= 48) {
        ent.takeDamage(dmg, ninja.id);
        ent.vx += Math.cos(ninja.aimAngle) * (spec.knockback ?? 420);
        ent.vy -= 80;
        addFloatingText?.(ent.x + ent.w / 2, ent.y - 8, `-${dmg}`, '#ef4444');
      }
    }
    sfx?.playHit?.();
    return true;
  }

  if (spec.id === 'gillie_ultimate') {
    if (ninja.gillieUltShots <= 0) {
      if ((ninja.gillieMeter || 0) < 100) {
        addFloatingText?.(pcx, ninja.y - 12, 'METER NOT FULL', '#ef4444');
        return false;
      }
      ninja.gillieMeter = 0;
      ninja.gillieUltShots = 3;
      addFloatingText?.(pcx, ninja.y - 20, 'MAXIMUM MAELSTROM!', '#dc2626');
      sfx?.playExplosion?.(0.3);
    }

    const shotAngle = ninja.aimAngle;
    const speed = spec.speed ?? 4000;
    const muzzleX = pcx + Math.cos(shotAngle) * 30;
    const muzzleY = pcy + Math.sin(shotAngle) * 30;

    const ultBullet = {
      ownerId: ninja.id,
      weaponId: spec.id,
      sfSpec: spec,
      gillieUltShot: true,
      x: muzzleX,
      y: muzzleY,
      prevX: muzzleX,
      prevY: muzzleY,
      vx: Math.cos(shotAngle) * speed,
      vy: Math.sin(shotAngle) * speed,
      damage: 9999,
      gravity: 0,
      color: '#dc2626',
      life: spec.life ?? 3.0,
      fuse: 0,
      radius: spec.radius ?? 40,
      knockback: 300,
      ricochets: 0,
      rot: shotAngle,
      hitEntities: new Set(),
    };
    gameState.projectiles.push(ultBullet);
    ninja.gillieUltShots -= 1;

    // Symmetric recoil — horizontal and vertical both full strength
    ninja.vx -= Math.cos(shotAngle) * 1800;
    ninja.vy -= Math.sin(shotAngle) * 1800;

    sfx?.playSniper?.();
    gameState.camera.shake = Math.max(gameState.camera.shake || 0, 18);
    for (let i = 0; i < 20; i++) {
      spawnParticle?.(
        muzzleX, muzzleY,
        Math.cos(shotAngle) * (200 + Math.random() * 500) + (Math.random() - 0.5) * 200,
        Math.sin(shotAngle) * (200 + Math.random() * 500) + (Math.random() - 0.5) * 200,
        '#dc2626', 0.35, 6
      );
    }
    return true;
  }

  return false;
}

export function drawGillieOverlay(ctx, ninja) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite' || ninja.parasiteId !== 'gillie') return;
  const cx = ninja.x + ninja.w / 2;
  const cy = ninja.y + ninja.h / 2;

  if ((ninja.gillieMeter || 0) >= 100 || (ninja.gillieUltShots || 0) > 0) {
    ctx.save();
    try {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7 + Math.sin(performance.now() * 0.008) * 0.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();
    } finally {
      ctx.restore();
    }
  }

  if ((ninja.gillieVisionHold || 0) > 0.2) {
    ctx.save();
    try {
      ctx.globalAlpha = 0.12 * (ninja.gillieVisionHold || 0);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 220, ninja.aimAngle - 0.5, ninja.aimAngle + 0.5);
      ctx.closePath();
      ctx.fill();
    } finally {
      ctx.restore();
    }
  }
}