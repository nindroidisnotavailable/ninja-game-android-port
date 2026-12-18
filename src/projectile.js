// Swept segment-vs-AABB projectile physics, variable speed support, and ricochets
export function segmentAABB(x1, y1, x2, y2, bx, by, bw, bh) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let tmin = 0;
    let tmax = 1;
    let nx = 0;
    let ny = 0;
  
    if (Math.abs(dx) < 1e-8) {
      if (x1 < bx || x1 > bx + bw) return { hit: false };
    } else {
      let t1 = (bx - x1) / dx;
      let t2 = (bx + bw - x1) / dx;
      let n1 = -1, n2 = 1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        [n1, n2] = [n2, n1];
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = n1;
        ny = 0;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return { hit: false };
    }
  
    if (Math.abs(dy) < 1e-8) {
      if (y1 < by || y1 > by + bh) return { hit: false };
    } else {
      let t1 = (by - y1) / dy;
      let t2 = (by + bh - y1) / dy;
      let n1 = -1, n2 = 1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        [n1, n2] = [n2, n1];
      }
      if (t1 > tmin) {
        tmin = t1;
        nx = 0;
        ny = n1;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return { hit: false };
    }
  
    if (tmin < 0 || tmin > 1) return { hit: false };
    return { hit: true, t: tmin, nx, ny };
  }
  
  export function updateProjectiles(projectiles, dt, platforms, entities, hooks) {
    const {
      damageCrate,
      explodeFirework,
      spawnParticle,
      sfx,
      addFloatingText,
    } = hooks;
  
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
  
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += 18 * dt;
      p.life -= dt;
  
      const isFirework = p.sfSpec?.id === 'firework' || p.weaponId === 99;
      if (isFirework) {
        if (p.fuse !== undefined && p.fuse > 0) p.fuse -= dt;
        if (Math.random() < 0.75) {
          spawnParticle(
            p.x, p.y,
            (Math.random() - 0.5) * 60,
            (Math.random() - 0.5) * 60 + 40,
            Math.random() > 0.5 ? '#facc15' : '#ff7a3d',
            0.25, 4
          );
        }
      }
  
      const speed = Math.hypot(p.vx, p.vy);
      const minRic = p.sfSpec?.minRicochetSpeed ?? 900;
      const currentRicochets = p.ricochets ?? p.sfSpec?.ricochets ?? 0;
      const canRicochet = !isFirework && currentRicochets > 0 && speed >= minRic;
  
      let bestHit = null;
  
      for (const plat of platforms) {
        if (plat.alive === false) continue;
        const hit = segmentAABB(
          p.prevX, p.prevY, p.x, p.y,
          plat.x, plat.y, plat.w, plat.h
        );
        if (hit.hit && (!bestHit || hit.t < bestHit.t)) {
          bestHit = { type: 'plat', t: hit.t, nx: hit.nx, ny: hit.ny, plat };
        }
      }
  
      for (const ent of entities) {
        if (!ent.alive || ent.id === p.ownerId) continue;
        const hit = segmentAABB(
          p.prevX, p.prevY, p.x, p.y,
          ent.x - 2, ent.y - 2, ent.w + 4, ent.h + 4
        );
        if (hit.hit && (!bestHit || hit.t < bestHit.t)) {
          bestHit = { type: 'ent', t: hit.t, nx: hit.nx, ny: hit.ny, ent };
        }
      }
  
      let consumed = false;
  
      if (bestHit) {
        const ix = p.prevX + (p.x - p.prevX) * bestHit.t;
        const iy = p.prevY + (p.y - p.prevY) * bestHit.t;
  
        if (bestHit.type === 'ent') {
          const ent = bestHit.ent;
          if (isFirework) {
            p.x = ix;
            p.y = iy;
            explodeFirework(p);
            consumed = true;
          } else {
            const relY = (iy - ent.y) / Math.max(1, ent.h);
            const isHeadshot = relY < 0.32;
            const finalDmg = isHeadshot ? Math.round(p.damage * 1.45) : p.damage;
            ent.takeDamage(finalDmg, p.ownerId);
            ent.vx += Math.sign(p.vx || 1) * (p.knockback || 95);
  
            const shooter = entities.find((e) => e.id === p.ownerId);
            if (shooter && shooter.isPlayer) sfx.playHit?.();
  
            addFloatingText?.(
              ent.x + ent.w / 2,
              ent.y - 8,
              isHeadshot ? `CRIT ${finalDmg}!` : `-${finalDmg}`,
              isHeadshot ? '#f43f5e' : '#facc15'
            );
            for (let k = 0; k < 8; k++) {
              spawnParticle(
                ix, iy,
                (Math.random() - 0.5) * 260,
                (Math.random() - 0.5) * 260,
                '#ef4444', 0.28, 3.5
              );
            }
            consumed = true;
          }
        } else if (bestHit.type === 'plat') {
          const plat = bestHit.plat;
          let damagedCrate = false;
  
          if (plat.type === 'crate') {
            if (damageCrate) {
              const broke = damageCrate(plat, p.damage || 20, (bx, by, n, opt) => {
                for (let k = 0; k < n; k++) {
                  spawnParticle(
                    bx + (Math.random() - 0.5) * 10,
                    by + (Math.random() - 0.5) * 10,
                    (Math.random() - 0.5) * (opt?.speed || 200) + p.vx * 0.08,
                    (Math.random() - 0.5) * (opt?.speed || 200) - 50,
                    opt?.color || '#a9824a',
                    0.35, 4
                  );
                }
              });
              damagedCrate = true;
              if (plat.alive !== false) {
                plat.vx = (plat.vx || 0) + p.vx * 0.03;
                plat.vy = (plat.vy || 0) - 40;
                plat.grounded = false;
              }
              if (broke) {
                addFloatingText?.(plat.x + plat.w / 2, plat.y, 'CRATE BROKEN', '#fbbf24');
              }
            }
            if (isFirework) {
              p.x = ix;
              p.y = iy;
              explodeFirework(p);
              consumed = true;
            }
          } else {
            for (let k = 0; k < 4; k++) {
              spawnParticle(
                ix, iy,
                (Math.random() - 0.5) * 180 + bestHit.nx * 80,
                (Math.random() - 0.5) * 180 + bestHit.ny * 80,
                p.color || '#38bdf8',
                0.2, 3
              );
            }
          }
  
          if (!consumed && canRicochet && (plat.type === 'solid' || plat.alive !== false)) {
            const nx = bestHit.nx;
            const ny = bestHit.ny;
            const dot = p.vx * nx + p.vy * ny;
            p.vx = (p.vx - 2 * dot * nx) * 0.86;
            p.vy = (p.vy - 2 * dot * ny) * 0.86;
            p.ricochets = currentRicochets - 1;
            p.x = ix + nx * 2.5;
            p.y = iy + ny * 2.5;
            p.prevX = p.x;
            p.prevY = p.y;
            p.rot = Math.atan2(p.vy, p.vx);
  
            for (let k = 0; k < 6; k++) {
              spawnParticle(
                ix, iy,
                nx * (80 + Math.random() * 160) + (Math.random() - 0.5) * 120,
                ny * (80 + Math.random() * 160) + (Math.random() - 0.5) * 120,
                '#facc15', 0.22, 3.5
              );
            }
          } else if (!consumed) {
            if (isFirework) {
              p.x = ix;
              p.y = iy;
              explodeFirework(p);
            }
            consumed = true;
          }
        }
      }
  
      if (isFirework && !consumed && ((p.fuse !== undefined && p.fuse <= 0) || p.life <= 0)) {
        explodeFirework(p);
        consumed = true;
      }
  
      if (consumed || p.life <= 0) {
        projectiles.splice(i, 1);
      }
    }
  }