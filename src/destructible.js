export function initCrates(platforms, { hp = 40 } = {}) {
  for (const p of platforms) {
    if (p.type === 'crate') {
      p.hp ??= hp;
      p.maxHp = p.hp;
      p.alive = true;
      p.flash = 0;
      p.vx ??= 0;
      p.vy ??= 0;
      p.grounded ??= false;
    }
  }
}

export function damageCrate(p, dmg, burst, impulse = null) {
  if (p.type !== 'crate' || p.alive === false) return false;
  if (p.hp === undefined) { p.hp = 40; p.maxHp = 40; }
  p.hp -= dmg;
  p.flash = 0.1;

  if (impulse) {
    p.vx = (p.vx || 0) + (impulse.vx || 0);
    p.vy = (p.vy || 0) + (impulse.vy || 0);
    p.grounded = false;
  }

  burst?.(p.x + p.w / 2, p.y + p.h / 2, 4, { color: '#8a6a3a', speed: 160 });
  if (p.hp <= 0) {
    p.alive = false;
    burst?.(p.x + p.w / 2, p.y + p.h / 2, 18, { color: '#a9824a', speed: 320, grav: 900 });
    return true;
  }
  return false;
}

export function updateCratePhysics(platforms, dt, gravity = 1600) {
  const crates = platforms.filter((p) => p.type === 'crate' && p.alive !== false);
  const solids = platforms.filter((p) => p.type !== 'crate' && p.alive !== false);

  for (const c of crates) {
    if (!Number.isFinite(c.vx)) c.vx = 0;
    if (!Number.isFinite(c.vy)) c.vy = 0;

    c.vy += gravity * dt;

    // X movement + solid collision
    c.x += c.vx * dt;
    for (const s of solids) {
      if (c.x + c.w > s.x && c.x < s.x + s.w && c.y + c.h > s.y && c.y < s.y + s.h) {
        if (c.vx > 0) c.x = s.x - c.w;
        else if (c.vx < 0) c.x = s.x + s.w;
        c.vx *= -0.15;
      }
    }

    // Y movement + gravity settle
    c.y += c.vy * dt;
    c.grounded = false;

    for (const s of solids) {
      if (c.x + c.w > s.x && c.x < s.x + s.w && c.y + c.h > s.y && c.y < s.y + s.h) {
        if (c.vy >= 0) {
          c.y = s.y - c.h;
          c.vy = 0;
          c.grounded = true;
        } else if (c.vy < 0) {
          c.y = s.y + s.h;
          c.vy = 0;
        }
      }
    }

    for (const o of crates) {
      if (o === c) continue;
      if (c.x + c.w > o.x && c.x < o.x + o.w && c.y + c.h > o.y && c.y < o.y + o.h) {
        if (c.vy >= 0 && c.y + c.h - c.vy * dt <= o.y + 6) {
          c.y = o.y - c.h;
          c.vy = 0;
          c.grounded = true;
        } else if (c.vy < 0) {
          c.y = o.y + o.h;
          c.vy = 0;
        } else {
          if (c.x + c.w / 2 < o.x + o.w / 2) c.x = o.x - c.w;
          else c.x = o.x + o.w;
          c.vx *= -0.1;
        }
      }
    }

    if (c.grounded) {
      c.vx *= Math.pow(0.02, dt);
      if (Math.abs(c.vx) < 4) c.vx = 0;
    }
  }
}

export function updateCrates(platforms, dt) {
  updateCratePhysics(platforms, dt);
  for (let i = platforms.length - 1; i >= 0; i--) {
    const p = platforms[i];
    if (p.flash > 0) p.flash -= dt;
    if (p.alive === false) platforms.splice(i, 1);
  }
}

export function drawCrate(ctx, p) {
  ctx.fillStyle = p.flash > 0 ? '#fff' : '#9a7440';
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.strokeStyle = '#5b4220';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.w, p.y + p.h);
  ctx.moveTo(p.x + p.w, p.y);
  ctx.lineTo(p.x, p.y + p.h);
  ctx.stroke();
  if (p.maxHp && p.hp < p.maxHp) {
    const cracks = Math.ceil((1 - p.hp / p.maxHp) * 4);
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    for (let i = 0; i < cracks; i++) {
      const cx = p.x + p.w * (0.2 + 0.2 * i);
      ctx.beginPath();
      ctx.moveTo(cx, p.y + 2);
      ctx.lineTo(cx + 6, p.y + p.h * 0.5);
      ctx.lineTo(cx - 4, p.y + p.h - 2);
      ctx.stroke();
    }
  }
}