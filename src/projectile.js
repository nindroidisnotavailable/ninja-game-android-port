import { getWeaponBehavior } from './weaponBehaviors.js';

// Re-export for anything still importing segmentAABB from here.
export { segmentAABB } from './collision.js';

export function updateProjectiles(projectiles, dt, platforms, entities, hooks) {
  const ctx = { ...hooks, platforms, entities };

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];

    p.prevX = p.x;
    p.prevY = p.y;
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += 18 * dt;
    p.life -= dt;

    const behavior = getWeaponBehavior(p);
    const consumed = behavior.step(p, dt, ctx);

    if (consumed) projectiles.splice(i, 1);
  }
}