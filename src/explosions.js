// Shared radial blast — used by firework, grenade, and any future AoE.
export function applyRadialDamage(x, y, opts, ctx) {
    const { gameState, spine, addFloatingText, damagePawn } = ctx;
    const {
      radius, damage, ownerId,
      knockback = 520, launch = 160,
      pawnDamage = 30, crateDamage = 70, crateImpulse = 620,
    } = opts;
  
    spine.damageCratesAt(x, y, radius, crateDamage, ownerId, crateImpulse);
  
    for (const pw of gameState.pawns || []) {
      if (!pw.alive || pw.ownerId === ownerId) continue;
      if (Math.hypot(pw.x + pw.w / 2 - x, pw.y + pw.h / 2 - y) <= radius) {
        damagePawn?.(pw, pawnDamage);
      }
    }
  
    for (const ent of gameState.entities) {
      if (!ent.alive) continue;
      const cx = ent.x + ent.w / 2;
      const cy = ent.y + ent.h / 2;
      const dist = Math.hypot(cx - x, cy - y);
      if (dist < radius) {
        const falloff = 1 - dist / radius;
        const dmg = Math.round(damage * falloff);
        const pushAng = Math.atan2(cy - y, cx - x);
        ent.vx += Math.cos(pushAng) * knockback * falloff;
        ent.vy += Math.sin(pushAng) * knockback * falloff - launch * falloff;
        if (dmg > 4) {
          ent.takeDamage(dmg, ownerId);
          addFloatingText?.(cx, ent.y - 10, `-${dmg}`, '#fb923c');
        }
      }
    }
  }
  
  export function explodeFirework(p, ctx) {
    const { spawnParticle, sfx, gameState } = ctx;
    const radius = p.radius || 135;
    sfx?.playFirework?.();
    gameState.camera.shake = Math.max(gameState.camera.shake, 10);
  
    for (let i = 0; i < 42; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 100 + Math.random() * 520;
      spawnParticle(
        p.x, p.y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 60,
        ['#ff7a3d', '#facc15', '#f43f5e', '#c084fc'][i % 4],
        0.45 + Math.random() * 0.3,
        5 + Math.random() * 5
      );
    }
  
    applyRadialDamage(p.x, p.y, {
      radius,
      damage: p.damage || 46,
      ownerId: p.ownerId,
      knockback: 520,
      launch: 160,
      pawnDamage: 30,
      crateDamage: 70,
      crateImpulse: 620,
    }, ctx);
  }
  
  export function explodeGrenade(g, ctx) {
    const { spawnParticle, sfx, gameState } = ctx;
    sfx?.playExplosion?.(0.35);
    gameState.camera.shake = Math.max(gameState.camera.shake, 14);
  
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 520;
      spawnParticle(
        g.x, g.y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 80,
        i % 2 === 0 ? '#f97316' : '#facc15',
        0.45 + Math.random() * 0.25,
        6 + Math.random() * 5
      );
    }
  
    applyRadialDamage(g.x, g.y, {
      radius: 175,
      damage: 115,
      ownerId: g.ownerId,
      knockback: 650,
      launch: 200,
      pawnDamage: 40,
      crateDamage: 90,
      crateImpulse: 720,
    }, ctx);
  }