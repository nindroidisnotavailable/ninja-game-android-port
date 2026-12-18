// WHY crates weren't breaking: bullets only asked "is this a platform?" and stopped. Nothing ever
// lowered a crate's HP or removed it. This module adds HP, damage, breaking and removal.
export function initCrates(platforms, { hp = 40 } = {}) {
  for (const p of platforms) {
    if (p.type === 'crate') { p.hp ??= hp; p.maxHp = p.hp; p.alive = true; p.flash = 0; }
  }
}
export function damageCrate(p, dmg, burst) {
  if (p.type !== 'crate' || p.alive === false) return false;
  if (p.hp === undefined) { p.hp = 40; p.maxHp = 40; }
  p.hp -= dmg; p.flash = 0.1;
  burst?.(p.x + p.w / 2, p.y + p.h / 2, 4, { color: '#8a6a3a', speed: 160 });
  if (p.hp <= 0) {
    p.alive = false;
    burst?.(p.x + p.w / 2, p.y + p.h / 2, 18, { color: '#a9824a', speed: 320, grav: 900 });
    return true;
  }
  return false;
}
// Call once per frame. Removes broken crates from the SAME array the physics uses.
export function updateCrates(platforms, dt) {
  for (let i = platforms.length - 1; i >= 0; i--) {
    const p = platforms[i];
    if (p.flash > 0) p.flash -= dt;
    if (p.alive === false) platforms.splice(i, 1);
  }
}
export function drawCrate(ctx, p) {
  ctx.fillStyle = p.flash > 0 ? '#fff' : '#9a7440';
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.strokeStyle = '#5b4220'; ctx.lineWidth = 2;
  ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.w, p.y + p.h);
  ctx.moveTo(p.x + p.w, p.y); ctx.lineTo(p.x, p.y + p.h); ctx.stroke();
  if (p.maxHp && p.hp < p.maxHp) {   // simple cracks as it gets damaged
    const cracks = Math.ceil((1 - p.hp / p.maxHp) * 4);
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    for (let i = 0; i < cracks; i++) {
      const cx = p.x + p.w * (0.2 + 0.2 * i);
      ctx.beginPath(); ctx.moveTo(cx, p.y + 2); ctx.lineTo(cx + 6, p.y + p.h * 0.5); ctx.lineTo(cx - 4, p.y + p.h - 2); ctx.stroke();
    }
  }
}
