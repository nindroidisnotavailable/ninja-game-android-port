import { ARENA, PLATFORMS, aabbOverlap } from './world.js';
import { WEAPONS } from './weapons.js';

const TRACK_SPEED = 2400;
const LUNGE_SPEED = 2350;
const RETURN_SPEED = 2900;
const TETHER_RANGE = 480;
const HIT_RADIUS = 20;
const NEAR_RADIUS = 140;
const FIGURE8_DURATION = 0.85;
const FIGURE8_A = 118;
const FIGURE8_B = 76;
const FIGURE8_COOLDOWN = 0.30;
const IDLE_HIT_COOLDOWN = 0.42;
const CRATE_COOLDOWN = 0.22;
const TURN_RATE = 9.0;

export function ensureEgoSword(ninja) {
  if (!ninja.egoSword) {
    ninja.egoSword = {
      active: false,
      x: ninja.x + ninja.w / 2,
      y: ninja.y + ninja.h / 2,
      vx: 0,
      vy: 0,
      angle: 0,
      hitCooldowns: new Map(),
      hitOutbound: new Set(),
      hitReturn: new Set(),
      phase: 'idle', // idle | outbound | return | figure8
      wasHeld: false,
      figure8T: 0,
      figure8BaseAngle: 0,
      figure8Dir: 1,
      crateCooldown: 0,
    };
  }
  return ninja.egoSword;
}

export function triggerEgoLunge(ninja, aimAngle = 0) {
  const sword = ensureEgoSword(ninja);
  if (sword.phase === 'outbound' || sword.phase === 'figure8') return;
  startLunge(ninja, sword, aimAngle);
}

export function triggerEgoFigure8(ninja, aimAngle = 0, dir = 1) {
  const sword = ensureEgoSword(ninja);
  startFigure8(ninja, sword, aimAngle, dir);
}

function startLunge(ninja, sword, aim) {
  sword.phase = 'outbound';
  sword.hitOutbound.clear();
  sword.hitReturn.clear();
  const a = Number.isFinite(aim) ? aim : (ninja.aimAngle || 0);
  sword.vx = Math.cos(a) * LUNGE_SPEED;
  sword.vy = Math.sin(a) * LUNGE_SPEED;
  sword.angle = a;
}

function startFigure8(ninja, sword, aim, dir = 1) {
  sword.phase = 'figure8';
  sword.hitOutbound.clear();
  sword.hitReturn.clear();
  sword.figure8T = 0;
  sword.figure8Dir = dir >= 0 ? 1 : -1;
  const a = Number.isFinite(aim) ? aim : (ninja.aimAngle || 0);
  sword.figure8BaseAngle = a;
}

function startReturn(sword) {
  if (sword.phase === 'outbound' || sword.phase === 'figure8') {
    sword.phase = 'return';
  }
}

export function updateEgoSword(ninja, dt, gameState, hooks) {
  const { spawnParticle, damageCratesAt, addFloatingText, sfx } = hooks || {};
  const sword = ensureEgoSword(ninja);
  const spec = WEAPONS.ego || { damage: 22, color: '#e879f9' };
  const active = ninja.alive && ninja.sfWeaponId === 'ego';

  for (const [k, v] of sword.hitCooldowns) {
    if (v - dt <= 0) sword.hitCooldowns.delete(k);
    else sword.hitCooldowns.set(k, v - dt);
  }
  if (sword.crateCooldown > 0) sword.crateCooldown = Math.max(0, sword.crateCooldown - dt);

  if (!active) {
    sword.active = false;
    sword.phase = 'idle';
    sword.wasHeld = false;
    return;
  }

  const pcx = ninja.x + ninja.w / 2;
  const pcy = ninja.y + ninja.h / 2;

  if (!sword.active) {
    sword.active = true;
    sword.x = pcx + (ninja.facing || 1) * 30;
    sword.y = pcy - 6;
    sword.vx = 0;
    sword.vy = 0;
    sword.phase = 'idle';
    for (let i = 0; i < 10; i++) {
      spawnParticle?.(
        sword.x, sword.y,
        (Math.random() - 0.5) * 220,
        (Math.random() - 0.5) * 220,
        spec.color || '#e879f9', 0.3, 4
      );
    }
  }

  const held = ninja.isPlayer && Boolean(gameState.mouse.leftDown || gameState.touch.fire);
  const prevHeld = sword.wasHeld;
  sword.wasHeld = held;

  if (ninja.isPlayer) {
    if (held && !prevHeld && (sword.phase === 'idle' || sword.phase === 'return')) {
      const mx = gameState.mouse.worldX;
      const my = gameState.mouse.worldY;
      const distP = Math.hypot(mx - pcx, my - pcy);
      if (distP <= NEAR_RADIUS) {
        startFigure8(ninja, sword, Math.atan2(my - pcy, mx - pcx), 1);
        sfx?.playWhoosh?.();
      } else {
        startLunge(ninja, sword, Math.atan2(my - pcy, mx - pcx));
        sfx?.playWhoosh?.();
      }
    }
    if (!held && prevHeld && (sword.phase === 'outbound' || sword.phase === 'figure8')) {
      startReturn(sword);
    }
  }

  if (sword.phase === 'idle') {
    let tx = gameState.mouse.worldX;
    let ty = gameState.mouse.worldY;
    if (!ninja.isPlayer) { tx = pcx; ty = pcy; }

    const dx = tx - pcx;
    const dy = ty - pcy;
    const distP = Math.hypot(dx, dy) || 1;
    if (distP > TETHER_RANGE) {
      tx = pcx + (dx / distP) * TETHER_RANGE;
      ty = pcy + (dy / distP) * TETHER_RANGE;
    }

    const ddx = tx - sword.x;
    const ddy = ty - sword.y;
    const dist = Math.hypot(ddx, ddy) || 1;
    const spd = Math.min(TRACK_SPEED, dist * 26 + 240);
    const dvx = (ddx / dist) * spd;
    const dvy = (ddy / dist) * spd;
    const k = Math.min(1, 28 * dt);
    sword.vx += (dvx - sword.vx) * k;
    sword.vy += (dvy - sword.vy) * k;
  } else if (sword.phase === 'outbound') {
    if (held) {
      const curAng = Math.atan2(sword.vy, sword.vx);
      const targetAng = Math.atan2(
        gameState.mouse.worldY - sword.y,
        gameState.mouse.worldX - sword.x
      );
      let diff = targetAng - curAng;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = TURN_RATE * dt;
      const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
      const newAng = curAng + turn;
      const spd = Math.max(LUNGE_SPEED, Math.hypot(sword.vx, sword.vy));
      sword.vx = Math.cos(newAng) * spd;
      sword.vy = Math.sin(newAng) * spd;
    } else {
      startReturn(sword);
    }
  } else if (sword.phase === 'figure8') {
    if (held) {
      sword.figure8T += dt;
      const t = (sword.figure8T / FIGURE8_DURATION) * Math.PI * 2 * sword.figure8Dir;
      const lx = FIGURE8_A * Math.cos(t);
      const ly = FIGURE8_B * Math.sin(2 * t);
      const ca = Math.cos(sword.figure8BaseAngle);
      const sa = Math.sin(sword.figure8BaseAngle);
      const tx = pcx + lx * ca - ly * sa;
      const ty = pcy + lx * sa + ly * ca;

      const ddx = tx - sword.x;
      const ddy = ty - sword.y;
      const dist = Math.hypot(ddx, ddy) || 1;
      const spd = Math.min(3000, dist * 34 + 400);
      const dvx = (ddx / dist) * spd;
      const dvy = (ddy / dist) * spd;
      const k = Math.min(1, 34 * dt);
      sword.vx += (dvx - sword.vx) * k;
      sword.vy += (dvy - sword.vy) * k;
    } else {
      startReturn(sword);
    }
  } else if (sword.phase === 'return') {
    const ddx = pcx - sword.x;
    const ddy = pcy - sword.y;
    const dist = Math.hypot(ddx, ddy) || 1;
    const dvx = (ddx / dist) * RETURN_SPEED;
    const dvy = (ddy / dist) * RETURN_SPEED;
    const k = Math.min(1, 26 * dt);
    sword.vx += (dvx - sword.vx) * k;
    sword.vy += (dvy - sword.vy) * k;
  }

  sword.x += sword.vx * dt;
  sword.y += sword.vy * dt;

  // Arena bounds
  if (sword.x < 8) { sword.x = 8; sword.vx = Math.abs(sword.vx) * 0.3; if (sword.phase === 'outbound') startReturn(sword); }
  if (sword.x > ARENA.width - 8) { sword.x = ARENA.width - 8; sword.vx = -Math.abs(sword.vx) * 0.3; if (sword.phase === 'outbound') startReturn(sword); }
  if (sword.y < 8) { sword.y = 8; sword.vy = Math.abs(sword.vy) * 0.3; if (sword.phase === 'outbound') startReturn(sword); }
  if (sword.y > ARENA.height - 8) { sword.y = ARENA.height - 8; sword.vy = -Math.abs(sword.vy) * 0.3; if (sword.phase === 'outbound') startReturn(sword); }

  // Platform collisions (return & figure8 phase through)
  if (sword.phase === 'idle' || sword.phase === 'outbound') {
    for (const p of PLATFORMS) {
      if (p.alive === false) continue;
      if (!aabbOverlap(sword.x - HIT_RADIUS, sword.y - HIT_RADIUS, HIT_RADIUS * 2, HIT_RADIUS * 2, p.x, p.y, p.w, p.h)) continue;

      if (p.type === 'crate') {
        if (sword.crateCooldown <= 0) {
          sword.crateCooldown = CRATE_COOLDOWN;
          damageCratesAt?.(sword.x, sword.y, HIT_RADIUS + 10, 30, ninja.id, 180);
        }
      } else {
        const overlapLeft = sword.x + HIT_RADIUS - p.x;
        const overlapRight = p.x + p.w - (sword.x - HIT_RADIUS);
        const overlapTop = sword.y + HIT_RADIUS - p.y;
        const overlapBottom = p.y + p.h - (sword.y - HIT_RADIUS);
        const minX = Math.min(overlapLeft, overlapRight);
        const minY = Math.min(overlapTop, overlapBottom);
        if (minX < minY) {
          if (overlapLeft < overlapRight) {
            sword.x = p.x - HIT_RADIUS;
            sword.vx = -Math.abs(sword.vx) * 0.3;
          } else {
            sword.x = p.x + p.w + HIT_RADIUS;
            sword.vx = Math.abs(sword.vx) * 0.3;
          }
        } else {
          if (overlapTop < overlapBottom) {
            sword.y = p.y - HIT_RADIUS;
            sword.vy = -Math.abs(sword.vy) * 0.3;
          } else {
            sword.y = p.y + p.h + HIT_RADIUS;
            sword.vy = Math.abs(sword.vy) * 0.3;
          }
        }
        if (sword.phase === 'outbound') startReturn(sword);
      }
    }
  }

  if (sword.phase === 'return') {
    const distP = Math.hypot(sword.x - pcx, sword.y - pcy);
    if (distP < 26) {
      sword.phase = 'idle';
      sword.x = pcx + (ninja.facing || 1) * 18;
      sword.y = pcy - 6;
    }
  }

  const spdNow = Math.hypot(sword.vx, sword.vy);
  if (spdNow > 70) {
    sword.angle = Math.atan2(sword.vy, sword.vx);
  } else {
    sword.angle += dt * 3;
  }

  const dmg = spec.damage ?? 22;
  const phase = sword.phase;

  const applyHit = (ent) => {
    ent.takeDamage(dmg, ninja.id);
    ent.vx += Math.sign(sword.vx || 1) * 240;
    ent.vy -= 60;
    addFloatingText?.(ent.x + ent.w / 2, ent.y - 8, `-${dmg}`, '#e879f9');
    for (let i = 0; i < 6; i++) {
      spawnParticle?.(
        sword.x, sword.y,
        (Math.random() - 0.5) * 320,
        (Math.random() - 0.5) * 320,
        '#e879f9', 0.25, 3.5
      );
    }
  };

  for (const ent of gameState.entities) {
    if (!ent.alive || ent.id === ninja.id) continue;
    if (!aabbOverlap(
      sword.x - HIT_RADIUS, sword.y - HIT_RADIUS, HIT_RADIUS * 2, HIT_RADIUS * 2,
      ent.x, ent.y, ent.w, ent.h
    )) continue;

    if (phase === 'outbound') {
      if (sword.hitOutbound.has(ent.id)) continue;
      sword.hitOutbound.add(ent.id);
      applyHit(ent);
    } else if (phase === 'return') {
      if (sword.hitReturn.has(ent.id)) continue;
      sword.hitReturn.add(ent.id);
      applyHit(ent);
    } else if (phase === 'idle') {
      if ((sword.hitCooldowns.get(ent.id) || 0) > 0) continue;
      sword.hitCooldowns.set(ent.id, IDLE_HIT_COOLDOWN);
      applyHit(ent);
    } else if (phase === 'figure8') {
      if ((sword.hitCooldowns.get(ent.id) || 0) > 0) continue;
      sword.hitCooldowns.set(ent.id, FIGURE8_COOLDOWN);
      applyHit(ent);
    }
  }

  if (spdNow > 500 && Math.random() < 0.75) {
    spawnParticle?.(
      sword.x, sword.y,
      -sword.vx * 0.04 + (Math.random() - 0.5) * 40,
      -sword.vy * 0.04 + (Math.random() - 0.5) * 40,
      spec.color || '#e879f9', 0.2, 3
    );
  }
}

export function drawEgoSword(ctx, ninja) {
  const sword = ninja.egoSword;
  if (!sword || !sword.active) return;
  const spec = WEAPONS.ego || { color: '#e879f9' };
  const speed = Math.hypot(sword.vx, sword.vy);
  const scale =
    sword.phase === 'outbound' ? 1.28 :
    sword.phase === 'return' ? 1.14 :
    sword.phase === 'figure8' ? 1.18 : 1;

  ctx.save();
  try {
    ctx.translate(sword.x, sword.y);
    ctx.rotate(sword.angle || 0);
    ctx.scale(scale, scale);

    if (speed > 400) {
      const streak = Math.min(70, speed * 0.03);
      const grad = ctx.createLinearGradient(-streak, 0, 0, 0);
      grad.addColorStop(0, 'rgba(232,121,249,0)');
      grad.addColorStop(1, 'rgba(232,121,249,0.55)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-streak - 14, 0);
      ctx.lineTo(-14, 0);
      ctx.stroke();
    }

    ctx.shadowColor = spec.color || '#e879f9';
    ctx.shadowBlur = sword.phase === 'outbound' ? 24 : 16;

    ctx.fillStyle = '#f5d0fe';
    ctx.strokeStyle = spec.color || '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(4, -5);
    ctx.lineTo(-14, -3);
    ctx.lineTo(-14, 3);
    ctx.lineTo(4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-20, -3, 8, 6);

    ctx.strokeStyle = 'rgba(232,121,249,0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(-14, 0);
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}