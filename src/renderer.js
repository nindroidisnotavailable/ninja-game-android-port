import { ARENA, PLATFORMS, PICKUPS, SKYLINE_LAYERS } from './world.js';

export function drawNinja(ctx, ninja, weapons) {
  if (!ninja.alive) return;
  const blinkHide = ninja.invulnTimer > 0 && Math.floor(ninja.invulnTimer * 16) % 2 === 0;
  if (blinkHide) return;

  const cx = ninja.x + ninja.w / 2;
  const footY = ninja.y + ninja.h;
  const hipY = ninja.y + 34;
  const shoulderY = ninja.y + 18;
  
  if (DEV.enabled && DEV.showHitboxes) {
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    for (const ent of gameState.entities) {
      if (!ent.alive) continue;
      ctx.strokeRect(ent.x, ent.y, ent.w, ent.h);
    }
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    for (const p of PLATFORMS) {
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
    ctx.restore();
  }
  // Scarf trail
  ctx.save();
  ctx.strokeStyle = ninja.color;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ninja.scarfNodes.forEach((n, idx) => (idx === 0 ? ctx.moveTo(n.x, n.y) : ctx.lineTo(n.x, n.y)));
  ctx.stroke();
  ctx.restore();

  // Articulated legs
  const legSwing = ninja.grounded ? Math.sin(ninja.runCycle) * 11 : ninja.vy < 0 ? 7 : -6;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(cx, hipY);
  ctx.lineTo(cx - legSwing * 0.7, footY - 8);
  ctx.lineTo(cx - legSwing, footY);
  ctx.stroke();

  ctx.strokeStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(cx, hipY);
  ctx.lineTo(cx + legSwing * 0.7, footY - 8);
  ctx.lineTo(cx + legSwing, footY);
  ctx.stroke();

  // Jetpack pack
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  const packX = ninja.facing === 1 ? cx - 15 : cx + 7;
  ctx.fillRect(packX, shoulderY, 8, 16);
  ctx.strokeRect(packX, shoulderY, 8, 16);

  // Torso & Head
  ctx.save();
  ctx.translate(cx, hipY);
  ctx.rotate(ninja.bodyLean);

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-10, -24, 20, 24, 5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -30, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ninja.color;
  ctx.shadowColor = ninja.color;
  ctx.shadowBlur = 8;
  const visorX = ninja.facing === 1 ? -1 : -10;
  ctx.fillRect(visorX, -33, 11, 5);
  ctx.shadowBlur = 0;

  ctx.restore();

  // Weapon & Arm
  const weapon = weapons[ninja.weaponIndex];
  ctx.save();
  ctx.translate(cx, shoulderY + 4);
  ctx.rotate(ninja.aimAngle);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(12 - ninja.recoilOffset * 0.4, 2);
  ctx.stroke();

  ctx.translate(-ninja.recoilOffset, 0);
  if (weapon.id === 0) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(14, -5);
    ctx.lineTo(16, 0);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
  } else if (weapon.id === 1) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.fillRect(6, -4, 22, 8);
    ctx.strokeRect(6, -4, 22, 8);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.4;
    ctx.fillRect(4, -3.5, 32, 7);
    ctx.strokeRect(4, -3.5, 32, 7);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(520, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Nameplate & HP bar for bots
  if (!ninja.isPlayer) {
    ctx.font = 'bold 11px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(ninja.name, cx, ninja.y - 16);

    const bw = 36;
    const bh = 4;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(cx - bw / 2, ninja.y - 11, bw, bh);
    ctx.fillStyle = ninja.color;
    ctx.fillRect(cx - bw / 2, ninja.y - 11, bw * Math.max(0, ninja.hp / ninja.maxHp), bh);
  }
}

export function renderScene(ctx, width, height, gameState, weapons) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#070b14');
  grad.addColorStop(0.55, '#0f172a');
  grad.addColorStop(1, '#172554');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const camX = gameState.camera.x;
  const camY = gameState.camera.y;

  SKYLINE_LAYERS.forEach((layer, layerIdx) => {
    const parallax = layerIdx === 0 ? 0.18 : 0.35;
    ctx.fillStyle = layerIdx === 0 ? 'rgba(15, 23, 42, 0.65)' : 'rgba(10, 16, 32, 0.85)';
    for (const b of layer) {
      const bx = b.x - (camX - width / 2) * parallax;
      const by = height - b.h - (camY - height / 2) * (parallax * 0.35) + 40;
      ctx.fillRect(bx, by, b.w, b.h);
      if (layerIdx === 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        for (let wy = by + 20; wy < by + b.h - 30; wy += 28) {
          for (let wx = bx + 14; wx < bx + b.w - 18; wx += 22) {
            if (((wx + wy) | 0) % 5 === 0) ctx.fillRect(wx, wy, 8, 12);
          }
        }
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      }
    }
  });

  ctx.save();
  const shakeX = (Math.random() - 0.5) * gameState.camera.shake;
  const shakeY = (Math.random() - 0.5) * gameState.camera.shake;
  ctx.translate(width / 2 - camX + shakeX, height / 2 - camY + shakeY);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.04)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= ARENA.width; gx += 100) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, ARENA.height);
    ctx.stroke();
  }
  for (let gy = 0; gy <= ARENA.height; gy += 100) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(ARENA.width, gy);
    ctx.stroke();
  }

  for (const p of PLATFORMS) {
    ctx.fillStyle = p.type === 'crate' ? '#334155' : '#1e293b';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(p.x, p.y, p.w, p.h);

    ctx.fillStyle = p.type === 'crate' ? '#f59e0b' : '#38bdf8';
    ctx.fillRect(p.x, p.y, p.w, 3);
  }

  const pulse = Math.sin(performance.now() * 0.006) * 4;
  for (const pk of PICKUPS) {
    if (!pk.active) continue;
    const py = pk.y + pulse;
    ctx.save();
    ctx.translate(pk.x, py);
    ctx.fillStyle = pk.type === 'health' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pk.type === 'health' ? '#10b981' : '#f59e0b';
    ctx.font = 'bold 14px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pk.type === 'health' ? '+HP' : 'FRAG', 0, 1);
    ctx.restore();
  }

  for (const r of gameState.ragdolls) {
    ctx.globalAlpha = Math.max(0, r.life / 2.2);
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const ent of gameState.entities) {
    drawNinja(ctx, ent, weapons);
  }

  for (const p of gameState.projectiles) {
    ctx.save();
    if (p.weaponId === 2) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.prevX, p.prevY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (p.weaponId === 0) {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(3, -2);
      ctx.lineTo(7, 0);
      ctx.lineTo(3, 2);
      ctx.lineTo(0, 7);
      ctx.lineTo(-3, 2);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-3, -2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.015, p.y - p.vy * 0.015);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const g of gameState.grenades) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.rot);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of gameState.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  for (const ft of gameState.floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / 0.75);
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}