export function segmentAABB(x1, y1, x2, y2, bx, by, bw, bh) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let tmin = 0, tmax = 1, nx = 0, ny = 0;
  
    if (Math.abs(dx) < 1e-8) {
      if (x1 < bx || x1 > bx + bw) return { hit: false };
    } else {
      let t1 = (bx - x1) / dx;
      let t2 = (bx + bw - x1) / dx;
      let n1 = -1, n2 = 1;
      if (t1 > t2) { [t1, t2] = [t2, t1]; [n1, n2] = [n2, n1]; }
      if (t1 > tmin) { tmin = t1; nx = n1; ny = 0; }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return { hit: false };
    }
  
    if (Math.abs(dy) < 1e-8) {
      if (y1 < by || y1 > by + bh) return { hit: false };
    } else {
      let t1 = (by - y1) / dy;
      let t2 = (by + bh - y1) / dy;
      let n1 = -1, n2 = 1;
      if (t1 > t2) { [t1, t2] = [t2, t1]; [n1, n2] = [n2, n1]; }
      if (t1 > tmin) { tmin = t1; nx = 0; ny = n1; }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return { hit: false };
    }
  
    if (tmin < 0 || tmin > 1) return { hit: false };
    return { hit: true, t: tmin, nx, ny };
  }
  
  // Raycast until first solid platform hit — used by Checkmate rays
  export function raycastEnd(x, y, angle, maxDist, platforms) {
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