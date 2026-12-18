import { PLATFORMS, aabbOverlap } from './world.js';
import { WEAPONS } from './weapons.js';

export function initParasiteState(ninja) {
  ninja.shield = 80;
  ninja.maxShield = 80;
  ninja.shieldRegenTimer = 0;
  ninja.shieldRegenDelay = 3.2;
  ninja.shieldRegenRate = 26;
  ninja.absorbed = 0;
  ninja.maxAbsorbed = 220;
  ninja.imbueMode = false;
  ninja.imbueCostPerHit = 14;
  ninja.parasiteId = ninja.parasiteId || 'melee';
  ninja.grappleTendril = null;
  ninja.releaseBurstCooldown = 0;
}

// Called before shield/HP reduction — adds to absorbed pool
export function parasiteOnDamage(ninja, amount) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite') return;
  const cap = ninja.maxAbsorbed || 220;
  const room = Math.max(0, cap - (ninja.absorbed || 0));
  const toAbsorb = Math.min(amount * 0.65, room);
  if (toAbsorb > 0) ninja.absorbed = (ninja.absorbed || 0) + toAbsorb;
}

// Returns remaining damage after shield absorbs
export function parasiteDamageShield(ninja, amount) {
  if (!ninja || ninja.classId !== 'parasite') return amount;
  if ((ninja.shield || 0) <= 0) return amount;
  const absorbedByShield = Math.min(ninja.shield, amount);
  ninja.shield -= absorbedByShield;
  ninja.shieldRegenTimer = ninja.shieldRegenDelay || 3.2;
  return amount - absorbedByShield;
}

export function updateParasite(ninja, dt, gameState, hooks) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite') return;
  const { spawnParticle, addFloatingText, sfx } = hooks || {};

  // Shield regeneration
  if ((ninja.shield || 0) < (ninja.maxShield || 80)) {
    ninja.shieldRegenTimer = Math.max(0, (ninja.shieldRegenTimer || 0) - dt);
    if (ninja.shieldRegenTimer <= 0) {
      ninja.shield = Math.min(
        ninja.maxShield || 80,
        (ninja.shield || 0) + (ninja.shieldRegenRate || 26) * dt
      );
    }
  }

  if (ninja.releaseBurstCooldown > 0) {
    ninja.releaseBurstCooldown = Math.max(0, ninja.releaseBurstCooldown - dt);
  }

  // Grapple tendril
  const tr = ninja.grappleTendril;
  if (tr && tr.active) {
    const stepX = tr.vx * dt;
    const stepY = tr.vy * dt;
    tr.x += stepX;
    tr.y += stepY;
    tr.dist += Math.hypot(stepX, stepY);

    let hit = false;
    for (const ent of gameState.entities) {
      if (!ent.alive || ent.id === ninja.id) continue;
      if (aabbOverlap(tr.x - 12, tr.y - 12, 24, 24, ent.x, ent.y, ent.w, ent.h)) {
        const pcx = ninja.x + ninja.w / 2;
        const pcy = ninja.y + ninja.h / 2;
        const ex = ent.x + ent.w / 2;
        const ey = ent.y + ent.h / 2;
        const ang = Math.atan2(pcy - ey, pcx - ex);
        const pull = 1250;
        ent.vx = Math.cos(ang) * pull;
        ent.vy = Math.sin(ang) * pull - 120;
        ent.takeDamage(WEAPONS.parasite_grapple?.damage ?? 12, ninja.id);
        addFloatingText?.(ex, ent.y - 8, 'GRAPPLE!', '#a3e635');
        hit = true;
        for (let i = 0; i < 8; i++) {
          spawnParticle?.(
            tr.x, tr.y,
            (Math.random() - 0.5) * 300,
            (Math.random() - 0.5) * 300,
            '#a3e635', 0.3, 3.5
          );
        }
        break;
      }
    }

    if (!hit) {
      for (const p of PLATFORMS) {
        if (p.alive === false) continue;
        if (tr.x >= p.x && tr.x <= p.x + p.w && tr.y >= p.y && tr.y <= p.y + p.h) {
          const pcx = ninja.x + ninja.w / 2;
          const pcy = ninja.y + ninja.h / 2;
          const ang = Math.atan2(tr.y - pcy, tr.x - pcx);
          ninja.vx += Math.cos(ang) * 520;
          ninja.vy += Math.sin(ang) * 520 - 80;
          hit = true;
          break;
        }
      }
    }

    if (hit || tr.dist >= tr.maxRange) {
      tr.active = false;
    }
  }

  // Ambient absorbed aura particles
  if ((ninja.absorbed || 0) > 10 && Math.random() < 0.3) {
    spawnParticle?.(
      ninja.x + ninja.w / 2 + (Math.random() - 0.5) * 32,
      ninja.y + ninja.h / 2 + (Math.random() - 0.5) * 44,
      (Math.random() - 0.5) * 30,
      -20 - Math.random() * 40,
      ninja.imbueMode ? '#f0abfc' : '#a3e635',
      0.4, 3
    );
  }
}

export function fireParasiteWeapon(ninja, gameState, hooks) {
  const { spawnParticle, addFloatingText, damageCratesAt, sfx } = hooks || {};
  const spec = WEAPONS[ninja.sfWeaponId];
  if (!spec || !spec.parasiteOnly) return false;

  const pcx = ninja.x + ninja.w / 2;
  const pcy = ninja.y + ninja.h / 2;

  if (spec.id === 'parasite_punch') {
    const reach = spec.range ?? 42;
    const hx = pcx + Math.cos(ninja.aimAngle) * reach;
    const hy = pcy + Math.sin(ninja.aimAngle) * reach;

    let bonus = 0;
    if (ninja.imbueMode && (ninja.absorbed || 0) >= (ninja.imbueCostPerHit || 14)) {
      ninja.absorbed -= ninja.imbueCostPerHit || 14;
      bonus = 28;
    }
    const dmg = (spec.damage ?? 16) + bonus;
    const kb = (spec.knockback ?? 340) + (bonus ? 260 : 0);

    damageCratesAt?.(hx, hy, 30, dmg, ninja.id, 200);

    for (const ent of gameState.entities) {
      if (!ent.alive || ent.id === ninja.id) continue;
      if (Math.hypot(ent.x + ent.w / 2 - hx, ent.y + ent.h / 2 - hy) <= 46) {
        ent.takeDamage(dmg, ninja.id);
        ent.vx += Math.cos(ninja.aimAngle) * kb;
        ent.vy -= 80;
        addFloatingText?.(
          ent.x + ent.w / 2,
          ent.y - 8,
          bonus ? `IMBUE -${dmg}` : `-${dmg}`,
          bonus ? '#f0abfc' : '#a3e635'
        );
      }
    }

    for (let i = 0; i < 8; i++) {
      spawnParticle?.(
        hx, hy,
        Math.cos(ninja.aimAngle) * (100 + Math.random() * 220) + (Math.random() - 0.5) * 120,
        Math.sin(ninja.aimAngle) * (100 + Math.random() * 220) + (Math.random() - 0.5) * 120,
        bonus ? '#f0abfc' : '#a3e635',
        0.28, 4
      );
    }
    sfx?.playHit?.();
    return true;
  }

  if (spec.id === 'parasite_grapple') {
    const ang = ninja.aimAngle;
    ninja.grappleTendril = {
      active: true,
      x: pcx + Math.cos(ang) * 22,
      y: pcy + Math.sin(ang) * 22,
      vx: Math.cos(ang) * (spec.speed ?? 1400),
      vy: Math.sin(ang) * (spec.speed ?? 1400),
      dist: 0,
      maxRange: spec.range ?? 420,
      angle: ang,
    };
    sfx?.playWhoosh?.();
    return true;
  }

  if (spec.id === 'parasite_release') {
    const radius = spec.radius ?? 190;
    const stored = ninja.absorbed || 0;
    const burstDmg = Math.round(24 + stored * 0.9);
    ninja.absorbed = 0;
    ninja.releaseBurstCooldown = spec.cooldown ?? 1.2;

    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 180 + Math.random() * 700;
      spawnParticle?.(
        pcx, pcy,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 80,
        ['#f43f5e', '#f0abfc', '#facc15'][i % 3],
        0.5 + Math.random() * 0.3,
        5 + Math.random() * 5
      );
    }

    damageCratesAt?.(pcx, pcy, radius, burstDmg, ninja.id, 900);

    for (const ent of gameState.entities) {
      if (!ent.alive || ent.id === ninja.id) continue;
      const ex = ent.x + ent.w / 2;
      const ey = ent.y + ent.h / 2;
      const d = Math.hypot(ex - pcx, ey - pcy);
      if (d < radius) {
        const falloff = 1 - d / radius;
        const dmg = Math.round(burstDmg * falloff);
        const pushA = Math.atan2(ey - pcy, ex - pcx);
        ent.vx += Math.cos(pushA) * 780 * falloff;
        ent.vy += Math.sin(pushA) * 780 * falloff - 180 * falloff;
        if (dmg > 4) {
          ent.takeDamage(dmg, ninja.id);
          addFloatingText?.(ex, ent.y - 10, `UNLEASH -${dmg}`, '#f43f5e');
        }
      }
    }

    sfx?.playExplosion?.(0.35);
    gameState.camera.shake = Math.max(gameState.camera.shake || 0, 16);
    return true;
  }

  return false;
}

export function drawParasiteOverlay(ctx, ninja) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite') return;
  const cx = ninja.x + ninja.w / 2;
  const cy = ninja.y + ninja.h / 2;

  if ((ninja.shield || 0) > 0) {
    const ratio = (ninja.shield || 0) / (ninja.maxShield || 80);
    ctx.save();
    try {
      ctx.strokeStyle = `rgba(163, 230, 53, ${0.35 + ratio * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(ninja.w, ninja.h) * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } finally {
      ctx.restore();
    }
  }

  if ((ninja.absorbed || 0) > 5) {
    const ratio = Math.min(1, (ninja.absorbed || 0) / (ninja.maxAbsorbed || 220));
    ctx.save();
    try {
      ctx.globalAlpha = 0.25 + ratio * 0.45;
      ctx.fillStyle = ninja.imbueMode ? '#f0abfc' : '#a3e635';
      ctx.beginPath();
      ctx.arc(cx, cy, 22 + ratio * 18, 0, Math.PI * 2);
      ctx.fill();
    } finally {
      ctx.restore();
    }
  }

  const tr = ninja.grappleTendril;
  if (tr && tr.active) {
    ctx.save();
    try {
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();

      ctx.fillStyle = '#d9f99d';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 7, 0, Math.PI * 2);
      ctx.fill();
    } finally {
      ctx.restore();
    }
  }
}