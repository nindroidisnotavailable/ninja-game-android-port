import { ARENA, PLATFORMS, aabbOverlap } from './world.js';
import { WEAPONS } from './weapons.js';

export function initCastellanState(ninja) {
  ninja.parasiteId = 'castellan';
  ninja.gmMeter = 0;
  ninja.gmTempo = 0;
  ninja.gmCheckmatePhase = 0;
  ninja.gmCheckmateTimer = 0;
  ninja.gmCheckmateRays = [];
  ninja.gmCheckmateHit = new Set();
  ninja.gmKnightDash = null;
}

function raycastEnd(x, y, angle, maxDist, platforms) {
  const step = 12;
  let dist = 0;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  while (dist < maxDist) {
    const nx = x + dx * (dist + step);
    const ny = y + dy * (dist + step);
    let hit = false;
    for (const p of platforms) {
      if (p.alive === false) continue;
      if (nx >= p.x && nx <= p.x + p.w && ny >= p.y && ny <= p.y + p.h) { hit = true; break; }
    }
    if (hit) break;
    dist += step;
  }
  return { x: x + dx * dist, y: y + dy * dist };
}

export function updateCastellan(ninja, dt, gameState, hooks) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite') return;
  if (ninja.parasiteId !== 'castellan' && ninja.parasiteId !== 'grandmaster') return;
  const { spawnParticle, addFloatingText, sfx } = hooks || {};

  if (ninja.gmTempo > 0) {
    ninja.gmTempo = Math.max(0, ninja.gmTempo - dt);
    ninja.sfCooldown = Math.max(0, (ninja.sfCooldown || 0) - dt * 0.75);
  }

  if (ninja.gmCheckmatePhase === 1) {
    ninja.gmCheckmateTimer -= dt;
    if (ninja.gmCheckmateTimer <= 0) {
      ninja.gmCheckmatePhase = 2;
      ninja.gmCheckmateTimer = 0.5;
      applyCheckmateHits(ninja, gameState, hooks);
    }
  } else if (ninja.gmCheckmatePhase === 2) {
    ninja.gmCheckmateTimer -= dt;
    if (ninja.gmCheckmateTimer <= 0) {
      ninja.gmCheckmatePhase = 0;
      ninja.gmCheckmateRays = [];
    }
  }

  if (ninja.gmKnightDash) {
    const d = ninja.gmKnightDash;
    d.t += dt;
    const k = Math.min(1, d.t / d.dur);
    ninja.x = d.sx + (d.ex - d.sx) * k;
    ninja.y = d.sy + (d.ey - d.sy) * k;
    ninja.vx = 0;
    ninja.vy = 0;
    ninja.grounded = false;

    if (k >= 1) {
      const ex = d.ex + ninja.w / 2;
      const ey = d.ey + ninja.h / 2;
      const spec = WEAPONS.knight || { radius: 64, damage: 22, stun: 0.5 };
      const radius = spec.radius ?? 64;
      for (const ent of gameState.entities) {
        if (!ent.alive || ent.id === ninja.id) continue;
        const cx = ent.x + ent.w / 2;
        const cy = ent.y + ent.h / 2;
        if (Math.hypot(cx - ex, cy - ey) <= radius) {
          ent.takeDamage(spec.damage ?? 22, ninja.id);
          ent.stunTimer = Math.max(ent.stunTimer || 0, spec.stun ?? 0.5);
          ent.vx += Math.sign(cx - ex || 1) * 300;
          addFloatingText?.(cx, ent.y - 8, 'GAMBIT!', '#eab308');
        }
      }
      ninja.gmTempo = 2.0;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        spawnParticle?.(ex, ey, Math.cos(a) * 320, Math.sin(a) * 320, '#eab308', 0.35, 5);
      }
      sfx?.playHit?.();
      ninja.gmKnightDash = null;
    }
  }
}

function applyCheckmateHits(ninja, gameState, hooks) {
  const { addFloatingText, spawnParticle, sfx } = hooks || {};
  const spec = WEAPONS.checkmate || { damage: 55, stun: 2.0 };
  for (const ray of ninja.gmCheckmateRays || []) {
    const { x1, y1, x2, y2 } = ray;
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    for (const ent of gameState.entities) {
      if (!ent.alive || ent.id === ninja.id) continue;
      if (ninja.gmCheckmateHit.has(ent.id)) continue;
      const cx = ent.x + ent.w / 2;
      const cy = ent.y + ent.h / 2;
      let t = ((cx - x1) * dx + (cy - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      if (Math.hypot(cx - px, cy - py) <= 30) {
        ninja.gmCheckmateHit.add(ent.id);
        ent.takeDamage(spec.damage ?? 55, ninja.id);
        ent.stunTimer = Math.max(ent.stunTimer || 0, spec.stun ?? 2.0);
        addFloatingText?.(cx, ent.y - 12, 'CHECKMATE', '#f8fafc');
        for (let k = 0; k < 10; k++) {
          spawnParticle?.(cx, cy, (Math.random() - 0.5) * 360, (Math.random() - 0.5) * 360, '#f8fafc', 0.35, 4.5);
        }
      }
    }
  }
  sfx?.playExplosion?.(0.3);
  gameState.camera.shake = Math.max(gameState.camera.shake || 0, 16);
}

export function fireCastellanWeapon(ninja, spec, gameState, hooks) {
  const { spawnParticle, addFloatingText, sfx } = hooks || {};
  const pcx = ninja.x + ninja.w / 2;
  const pcy = ninja.y + ninja.h / 2;

  if (spec.id === 'bishop') {
    const step = Math.PI / 2;
    const base = Math.PI / 4;
    const a = Math.round(((ninja.aimAngle || 0) - base) / step) * step + base;
    const muzzleX = pcx + Math.cos(a) * 26;
    const muzzleY = pcy + Math.sin(a) * 26;
    gameState.projectiles.push({
      ownerId: ninja.id,
      weaponId: spec.id,
      sfSpec: spec,
      bishopShot: true,
      x: muzzleX, y: muzzleY,
      prevX: muzzleX, prevY: muzzleY,
      vx: Math.cos(a) * (spec.speed ?? 1200),
      vy: Math.sin(a) * (spec.speed ?? 1200),
      damage: spec.damage ?? 24,
      gravity: 0,
      color: spec.color || '#f8fafc',
      life: spec.life ?? 2.4,
      fuse: 0,
      radius: 8,
      knockback: 120,
      ricochets: spec.ricochets ?? 14,
      minRicochetSpeed: 0,
      rot: a,
      pierceCooldowns: new Map(),
    });
    sfx?.playSniper?.();
    for (let i = 0; i < 6; i++) {
      spawnParticle?.(muzzleX, muzzleY,
        Math.cos(a) * (120 + Math.random() * 200) + (Math.random() - 0.5) * 120,
        Math.sin(a) * (120 + Math.random() * 200) + (Math.random() - 0.5) * 120,
        '#f8fafc', 0.22, 3.5);
    }
    return true;
  }

  if (spec.id === 'knight') {
    const cost = Math.max(1, Math.floor(ninja.maxHp * 0.05));
    if (ninja.hp - cost < 1) {
      addFloatingText?.(pcx, ninja.y - 12, 'NO HP', '#f43f5e');
      return false;
    }
    const dir = Math.cos(ninja.aimAngle || 0) >= 0 ? 1 : -1;
    const vertDir = gameState.mouse.worldY < pcy ? -1 : 1;
    const tries = [
      { hx: 150, hy: 100 },
      { hx: 110, hy: 70 },
    ];
    let ex = null, ey = null;
    for (const t of tries) {
      const tx = pcx + dir * t.hx;
      const ty = pcy + vertDir * t.hy;
      const rectX = tx - ninja.w / 2;
      const rectY = ty - ninja.h / 2;
      let blocked = false;
      for (const p of PLATFORMS) {
        if (p.alive === false) continue;
        if (aabbOverlap(rectX, rectY, ninja.w, ninja.h, p.x, p.y, p.w, p.h)) { blocked = true; break; }
      }
      if (!blocked) { ex = rectX; ey = rectY; break; }
    }
    if (ex === null) {
      addFloatingText?.(pcx, ninja.y - 12, 'BLOCKED', '#eab308');
      return false;
    }
    ninja.hp -= cost;
    ninja.sfInvuln = Math.max(ninja.sfInvuln || 0, 0.3);
    ninja.gmKnightDash = { t: 0, dur: 0.15, sx: ninja.x, sy: ninja.y, ex, ey };
    sfx?.playWhoosh?.();
    for (let i = 0; i < 10; i++) {
      spawnParticle?.(pcx, pcy, (Math.random() - 0.5) * 260, (Math.random() - 0.5) * 260, '#eab308', 0.3, 4);
    }
    return true;
  }

  if (spec.id === 'checkmate') {
    if (ninja.gmCheckmatePhase > 0) return false;
    if ((ninja.gmMeter || 0) < 100) {
      addFloatingText?.(pcx, ninja.y - 12, 'NEED CAPTURES', '#f8fafc');
      return false;
    }
    ninja.gmMeter = 0;
    const rays = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      const end = raycastEnd(pcx, pcy, a, 1400, PLATFORMS);
      rays.push({ x1: pcx, y1: pcy, x2: end.x, y2: end.y, angle: a });
    }
    ninja.gmCheckmateRays = rays;
    ninja.gmCheckmateHit = new Set();
    ninja.gmCheckmatePhase = 1;
    ninja.gmCheckmateTimer = 0.35;
    addFloatingText?.(pcx, ninja.y - 20, 'CHECKMATE!', '#f8fafc');
    sfx?.playWhoosh?.();
    return true;
  }
  return false;
}

export function spawnPawn(owner, gameState, hooks) {
  const { spawnParticle } = hooks || {};
  const pcx = owner.x + owner.w / 2;
  const pcy = owner.y + owner.h / 2;
  const dir = Math.cos(owner.aimAngle || 0) >= 0 ? 1 : -1;
  const id = 'pawn_' + Math.random().toString(36).slice(2, 8);
  gameState.pawns.push({
    id,
    ownerId: owner.id,
    x: pcx - 14,
    y: pcy - 14,
    w: 28, h: 28,
    vx: Math.cos(owner.aimAngle || 0) * 440 + owner.vx * 0.3,
    vy: Math.sin(owner.aimAngle || 0) * 440 - 200,
    dir,
    hp: 40, maxHp: 40,
    alive: true, grounded: false,
    marching: false, marchTimer: 0, explodeAfter: 4.0,
    hitCooldowns: new Map(), flash: 0,
  });
  for (let i = 0; i < 6; i++) {
    spawnParticle?.(pcx, pcy, (Math.random() - 0.5) * 200, (Math.random() - 0.5) * 200, '#f8fafc', 0.25, 3.5);
  }
}

export function updatePawns(gameState, dt, hooks) {
  const { spawnParticle, sfx } = hooks || {};
  const pawns = gameState.pawns || [];
  for (let i = pawns.length - 1; i >= 0; i--) {
    const p = pawns[i];
    if (!p.alive) { pawns.splice(i, 1); continue; }
    if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
    for (const [k, v] of p.hitCooldowns) {
      if (v - dt <= 0) p.hitCooldowns.delete(k);
      else p.hitCooldowns.set(k, v - dt);
    }

    if (!p.marching) {
      p.vy += 1500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      for (const plat of PLATFORMS) {
        if (plat.alive === false) continue;
        if (aabbOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
          if (p.vy > 0) { p.y = plat.y - p.h; p.vy = 0; p.vx = 0; p.marching = true; p.grounded = true; }
          else if (p.vy < 0) { p.y = plat.y + plat.h; p.vy = 0; }
          else if (Math.abs(p.vx) > 0) {
            if (p.vx > 0) p.x = plat.x - p.w; else p.x = plat.x + plat.w;
            p.vx *= -0.3;
          }
        }
      }
      if (p.y > ARENA.height + 200) { p.alive = false; pawns.splice(i, 1); }
      continue;
    }

    p.x += p.dir * 95 * dt;
    p.vy += 1500 * dt;
    p.y += p.vy * dt;
    for (const plat of PLATFORMS) {
      if (plat.alive === false) continue;
      if (aabbOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
        if (p.vy > 0) { p.y = plat.y - p.h; p.vy = 0; }
        else if (p.vy < 0) { p.y = plat.y + plat.h; p.vy = 0; }
      }
    }
    if (p.y > ARENA.height + 200) { p.alive = false; pawns.splice(i, 1); continue; }

    p.marchTimer += dt;

    for (const ent of gameState.entities) {
      if (!ent.alive || ent.id === p.ownerId) continue;
      if ((p.hitCooldowns.get(ent.id) || 0) > 0) continue;
      if (aabbOverlap(p.x, p.y, p.w, p.h, ent.x, ent.y, ent.w, ent.h)) {
        ent.takeDamage(10, p.ownerId);
        ent.vx += p.dir * 180;
        p.hitCooldowns.set(ent.id, 0.4);
        for (let k = 0; k < 4; k++) {
          spawnParticle?.(p.x + p.w / 2, p.y + p.h / 2,
            (Math.random() - 0.5) * 180, (Math.random() - 0.5) * 180, '#f8fafc', 0.2, 3);
        }
      }
    }

    if (p.marchTimer >= p.explodeAfter) {
      let target = null, best = 260;
      const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;
      for (const ent of gameState.entities) {
        if (!ent.alive || ent.id === p.ownerId) continue;
        const d = Math.hypot(ent.x + ent.w / 2 - pcx, ent.y + ent.h / 2 - pcy);
        if (d < best) { best = d; target = ent; }
      }
      let tx, ty;
      if (target) { tx = target.x + target.w / 2; ty = target.y + target.h / 2; }
      else { tx = pcx + p.dir * 90; ty = pcy; }
      const dx = tx - pcx, dy = ty - pcy;
      const dist = Math.hypot(dx, dy) || 1;
      const leap = Math.min(90, dist);
      const lx = pcx + (dx / dist) * leap;
      const ly = pcy + (dy / dist) * leap;

      const radius = 70;
      for (const ent of gameState.entities) {
        if (!ent.alive || ent.id === p.ownerId) continue;
        const cx = ent.x + ent.w / 2, cy = ent.y + ent.h / 2;
        if (Math.hypot(cx - lx, cy - ly) <= radius) {
          ent.takeDamage(25, p.ownerId);
          ent.vx += Math.sign(cx - lx || 1) * 260;
          ent.vy -= 80;
        }
      }
      for (let k = 0; k < 24; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 380;
        spawnParticle?.(lx, ly, Math.cos(a) * spd, Math.sin(a) * spd, '#f8fafc', 0.4, 5);
      }
      sfx?.playExplosion?.(0.25);
      p.alive = false;
      pawns.splice(i, 1);
    }
  }
}

export function damagePawn(p, amount) {
  if (!p || !p.alive) return;
  p.hp -= amount;
  p.flash = 0.12;
  if (p.hp <= 0) p.alive = false;
}

export function drawCastellanOverlay(ctx, ninja) {
  if (!ninja || !ninja.alive || ninja.classId !== 'parasite') return;
  if (ninja.parasiteId !== 'castellan' && ninja.parasiteId !== 'grandmaster') return;
  const cx = ninja.x + ninja.w / 2;
  const cy = ninja.y + ninja.h / 2;

  if (ninja.gmCheckmatePhase === 1 || ninja.gmCheckmatePhase === 2) {
    const active = ninja.gmCheckmatePhase === 2;
    ctx.save();
    ctx.lineWidth = active ? 8 : 2;
    ctx.strokeStyle = active ? '#f8fafc' : 'rgba(248,250,252,0.45)';
    ctx.globalAlpha = active ? 0.9 : 0.5;
    for (const ray of ninja.gmCheckmateRays || []) {
      ctx.beginPath();
      ctx.moveTo(ray.x1, ray.y1);
      ctx.lineTo(ray.x2, ray.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if ((ninja.gmMeter || 0) >= 100) {
    ctx.save();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.7 + Math.sin(performance.now() * 0.008) * 0.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPawns(ctx, gameState) {
  for (const p of gameState.pawns || []) {
    if (!p.alive) continue;
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    ctx.fillStyle = p.flash > 0 ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, -8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-9, 12);
    ctx.lineTo(-5, -2);
    ctx.lineTo(5, -2);
    ctx.lineTo(9, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const pct = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(-14, -22, 28, 4);
    ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-14, -22, 28 * pct, 4);

    if (p.marching) {
      const remaining = Math.max(0, p.explodeAfter - p.marchTimer);
      ctx.strokeStyle = 'rgba(234,179,8,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (remaining / p.explodeAfter));
      ctx.stroke();
    }
    ctx.restore();
  }
}