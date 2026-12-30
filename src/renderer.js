import { ARENA, PLATFORMS, PICKUPS, SKYLINE_LAYERS } from './world.js';
import { DEV } from './devConfig.js';
import { LEGACY_WEAPONS, getWeaponByIndex, getWeaponById } from './weapons.js';
import { drawCrate } from './destructible.js';
import { drawCharacterRig } from './characterRig.js';

function resolveWeapon(weapons, ninja) {
  if (ninja?.sfWeaponId && getWeaponById(ninja.sfWeaponId)) {
    return getWeaponById(ninja.sfWeaponId);
  }
  const idx = Number.isFinite(ninja?.weaponIndex) ? ninja.weaponIndex : 0;
  if (Array.isArray(weapons) && weapons[idx]) return weapons[idx];
  if (Array.isArray(LEGACY_WEAPONS) && LEGACY_WEAPONS[idx]) return LEGACY_WEAPONS[idx];
  return getWeaponByIndex(idx) || { id: 0 };
}

function drawWeaponShape(ctx, weapon) {
  const wid = weapon?.id ?? 0;

  if (wid === 'gillie_sniper' || wid === 'gillie_ultimate') {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.fillRect(4, -5, 34, 10);
    ctx.strokeRect(4, -5, 34, 10);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(40, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (wid === 'gillie_melee') {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.fillRect(6, -3, 30, 6);
    ctx.strokeRect(6, -3, 30, 6);
  } else if (wid === 'firework' || wid === 99) {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#ff7a3d';
    ctx.lineWidth = 1.6;
    ctx.fillRect(4, -5, 28, 10);
    ctx.strokeRect(4, -5, 28, 10);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(34, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (wid === 'bell') {
    ctx.fillStyle = '#f2d36b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(18, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (wid === 'spear') {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(54, 0);
    ctx.stroke();
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(48, -6);
    ctx.lineTo(52, 0);
    ctx.lineTo(48, 6);
    ctx.closePath();
    ctx.fill();
  } else if (wid === 'shotgun') {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, -2, 10, 10);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.2;
    ctx.fillRect(8, -5, 30, 9);
    ctx.strokeRect(8, -5, 30, 9);
  } else if (wid === 'revolver') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.2;
    ctx.fillRect(6, -4, 20, 8);
    ctx.strokeRect(6, -4, 20, 8);
    ctx.beginPath();
    ctx.arc(14, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#78350f';
    ctx.fill();
  } else if (wid === 'shield') {
    ctx.fillStyle = '#1e3a8a';
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(10, -14, 10, 28, 4);
    ctx.fill();
    ctx.stroke();
  } else if (wid === 0 || wid === 'shuriken') {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(14, -5);
    ctx.lineTo(16, 0);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
  } else if (wid === 1 || wid === 'rifle') {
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
  }
}

export function drawNinja(ctx, ninja, weapons, timeSec = 0, gameState = null) {
  if (!ninja || !ninja.alive) return;
  if (!Number.isFinite(ninja.x) || !Number.isFinite(ninja.y)) return;

  const blinkHide =
    ninja.invulnTimer > 0 && Math.floor(ninja.invulnTimer * 16) % 2 === 0;
  if (blinkHide) return;

  const mode = gameState?.characterMode || DEV?.characterMode || 'hybrid';
  const usedSprite =
    DEV?.useSprites === true && mode !== 'procedural'
      ? drawCharacterRig(ctx, ninja, timeSec, {
          drawWeapon: (c, n) => {
            const recoil = Number.isFinite(n.recoilOffset) ? n.recoilOffset : 0;
            c.translate(-recoil, 0);
            drawWeaponShape(c, resolveWeapon(weapons, n));
          },
        })
      : false;

  if (!usedSprite) {
    drawProceduralNinja(ctx, ninja, weapons);
  }

  if ((ninja.stunTimer || 0) > 0) {
    ctx.save();
    try {
      const cx = ninja.x + ninja.w / 2;
      const cy = ninja.y - 6;
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 12px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ STUNNED ✦', cx, cy);
      const t = timeSec * 8;
      for (let i = 0; i < 3; i++) {
        const a = t + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#bfdbfe';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 16, cy - 8 + Math.sin(a) * 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } finally {
      ctx.restore();
    }
  }

  if (!ninja.isPlayer) drawBotPlate(ctx, ninja);
}

function drawProceduralNinja(ctx, ninja, weapons) {
  const cx = ninja.x + ninja.w / 2;
  const footY = ninja.y + ninja.h;
  const hipY = ninja.prone ? ninja.y + ninja.h * 0.65 : ninja.y + 34;
  const shoulderY = ninja.prone ? ninja.y + ninja.h * 0.45 : ninja.y + 18;

  ctx.save();
  try {
    ctx.translate(cx, ninja.y + ninja.h / 2);
    if (ninja.sfSpin) ctx.rotate(ninja.sfSpin);
    ctx.translate(-cx, -(ninja.y + ninja.h / 2));

    if (Array.isArray(ninja.scarfNodes) && ninja.scarfNodes.length > 0 && !ninja.prone) {
      ctx.save();
      try {
        ctx.strokeStyle = ninja.color;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ninja.scarfNodes.forEach((n, idx) =>
          idx === 0 ? ctx.moveTo(n.x, n.y) : ctx.lineTo(n.x, n.y)
        );
        ctx.stroke();
      } finally {
        ctx.restore();
      }
    }

    if (ninja.prone) {
      const dir = ninja.facing || 1;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - dir * 14, footY - 4);
      ctx.lineTo(cx, hipY + 4);
      ctx.lineTo(cx + dir * 14, footY - 4);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 14, ninja.y + 4, 22, 14, 5);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + dir * 12, ninja.y + 10, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ninja.color;
      ctx.fillRect(cx + dir * 8 - (dir < 0 ? 7 : 0), ninja.y + 7, 8, 4);
    } else {
      const legSwing = ninja.grounded
        ? Math.sin(ninja.runCycle) * 11
        : ninja.vy < 0
        ? 7
        : -6;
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

      ctx.save();
      try {
        ctx.translate(cx, hipY);
        const lean = Number.isFinite(ninja.bodyLean) ? ninja.bodyLean : 0;
        ctx.rotate(lean);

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
      } finally {
        ctx.restore();
      }
    }

    const weapon = resolveWeapon(weapons, ninja);
    ctx.save();
    try {
      ctx.translate(cx, shoulderY);
      const aim = Number.isFinite(ninja.aimAngle) ? ninja.aimAngle : 0;
      ctx.rotate(aim);
      const recoil = Number.isFinite(ninja.recoilOffset) ? ninja.recoilOffset : 0;

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(12 - recoil * 0.4, 2);
      ctx.stroke();

      ctx.translate(-recoil, 0);
      const wid = weapon?.id ?? 0;

      if (wid === 'gillie_sniper' || wid === 'gillie_ultimate') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.fillRect(4, -5, 34, 10);
        ctx.strokeRect(4, -5, 34, 10);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(40, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (wid === 'gillie_melee') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.fillRect(6, -3, 30, 6);
        ctx.strokeRect(6, -3, 30, 6);
      } else if (wid === 'firework' || wid === 99) {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#ff7a3d';
        ctx.lineWidth = 1.6;
        ctx.fillRect(4, -5, 28, 10);
        ctx.strokeRect(4, -5, 28, 10);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(34, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (wid === 'bell') {
        ctx.fillStyle = '#f2d36b';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(18, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (wid === 'spear') {
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(54, 0);
        ctx.stroke();
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath();
        ctx.moveTo(64, 0);
        ctx.lineTo(48, -6);
        ctx.lineTo(52, 0);
        ctx.lineTo(48, 6);
        ctx.closePath();
        ctx.fill();
      } else if (wid === 'shotgun') {
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(0, -2, 10, 10);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.2;
        ctx.fillRect(8, -5, 30, 9);
        ctx.strokeRect(8, -5, 30, 9);
      } else if (wid === 'revolver') {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.2;
        ctx.fillRect(6, -4, 20, 8);
        ctx.strokeRect(6, -4, 20, 8);
        ctx.beginPath();
        ctx.arc(14, 0, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#78350f';
        ctx.fill();
      } else if (wid === 'shield') {
        ctx.fillStyle = '#1e3a8a';
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(10, -14, 10, 28, 4);
        ctx.fill();
        ctx.stroke();
      } else if (wid === 0 || wid === 'shuriken') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(14, -5);
        ctx.lineTo(16, 0);
        ctx.lineTo(14, 5);
        ctx.closePath();
        ctx.fill();
      } else if (wid === 1 || wid === 'rifle') {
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
      }
    } finally {
      ctx.restore();
    }
  } finally {
    ctx.restore();
  }
}

function drawBotPlate(ctx, ninja) {
  const cx = ninja.x + ninja.w / 2;
  ctx.save();
  try {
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
  } finally {
    ctx.restore();
  }
}

export function renderScene(ctx, width, height, gameState, weapons, spine = null) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0b0714');
  grad.addColorStop(0.52, '#151126');
  grad.addColorStop(1, '#241b35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const camX = Number.isFinite(gameState.camera.x) ? gameState.camera.x : 1400;
  const camY = Number.isFinite(gameState.camera.y) ? gameState.camera.y : 1100;

  SKYLINE_LAYERS.forEach((layer, layerIdx) => {
    const parallax = layerIdx === 0 ? 0.18 : 0.35;
    ctx.fillStyle = layerIdx === 0 ? 'rgba(24, 18, 42, 0.72)' : 'rgba(12, 10, 24, 0.9)';
    for (const b of layer) {
      const bx = b.x - (camX - width / 2) * parallax;
      const by = height - b.h - (camY - height / 2) * (parallax * 0.35) + 40;
      ctx.fillRect(bx, by, b.w, b.h);
      if (layerIdx === 0) {
        ctx.fillStyle = 'rgba(216, 180, 254, 0.07)';
        for (let wy = by + 20; wy < by + b.h - 30; wy += 28) {
          for (let wx = bx + 14; wx < bx + b.w - 18; wx += 22) {
            if (((wx + wy) | 0) % 5 === 0) ctx.fillRect(wx, wy, 8, 12);
          }
        }
        ctx.fillStyle = 'rgba(24, 18, 42, 0.72)';
      }
    }
  });

  ctx.save();
  try {
    const shakeX = (Math.random() - 0.5) * gameState.camera.shake;
    const shakeY = (Math.random() - 0.5) * gameState.camera.shake;

    const zoom = Number.isFinite(gameState.camera.zoom) ? gameState.camera.zoom : 1;
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX + shakeX, -camY + shakeY);

    ctx.strokeStyle = 'rgba(192, 132, 252, 0.045)';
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
      if (p.alive === false) continue;
      if (p.type === 'crate') {
        drawCrate(ctx, p);
      } else {
        ctx.fillStyle = '#1b1728';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = '#3b3352';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);

        ctx.fillStyle = '#d8b4fe';
        ctx.fillRect(p.x, p.y, p.w, 3);
      }
    }

    if (DEV?.enabled && DEV?.showHitboxes) {
      ctx.save();
      try {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        for (const p of PLATFORMS) {
          if (p.alive === false) continue;
          ctx.strokeRect(p.x, p.y, p.w, p.h);
        }
        ctx.strokeStyle = '#22d3ee';
        for (const ent of gameState.entities) {
          if (!ent.alive) continue;
          ctx.strokeRect(ent.x, ent.y, ent.w, ent.h);
        }
      } finally {
        ctx.restore();
      }
    }

    const pulse = Math.sin(performance.now() * 0.006) * 4;
    for (const pk of PICKUPS) {
      if (!pk.active) continue;
      const py = pk.y + pulse;
      ctx.save();
      try {
        ctx.translate(pk.x, py);
        ctx.fillStyle =
          pk.type === 'health' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pk.type === 'health' ? '#34d399' : '#fbbf24';
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pk.type === 'health' ? '+HP' : 'FRAG', 0, 1);
      } finally {
        ctx.restore();
      }
    }

    for (const r of gameState.ragdolls) {
      ctx.globalAlpha = Math.max(0, r.life / 2.2);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const timeSec = performance.now() / 1000;
    for (const ent of gameState.entities) {
      drawNinja(ctx, ent, weapons, timeSec, gameState);
    }

    for (const p of gameState.projectiles) {
      ctx.save();
      try {
        if (p.gillieUltShot) {
          const beamW = (p.radius || 40) * 2;
          // Outer glow
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.4)';
          ctx.lineWidth = beamW;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        
          // Mid body
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = beamW * 0.62;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        
          // Bright core
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = beamW * 0.26;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        
          // Leading tip orb
          ctx.fillStyle = '#fff5f5';
          ctx.beginPath();
          ctx.arc(p.x, p.y, beamW * 0.35, 0, Math.PI * 2);
          ctx.fill();
        
        } else if (p.gillieShot) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.sfSpec?.id === 'firework' || p.weaponId === 99) {
          ctx.strokeStyle = p.color || '#ff7a3d';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          ctx.fillStyle = Math.floor(timeSec * 20) % 2 === 0 ? '#facc15' : '#fb923c';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.weaponId === 2 || p.sfSpec?.id === 'sniper') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.sfSpec?.id === 'shotgun') {
          ctx.fillStyle = p.color || '#f97316';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.sfSpec?.id === 'revolver') {
          ctx.strokeStyle = p.color || '#facc15';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 0.012, p.y - p.vy * 0.012);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        } else if (p.weaponId === 0 || p.sfSpec?.id === 'shuriken') {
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
      } finally {
        ctx.restore();
      }
    }

    for (const g of gameState.grenades) {
      ctx.save();
      try {
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } finally {
        ctx.restore();
      }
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

    spine?.drawOverlay?.(ctx);
  } finally {
    ctx.restore();
  }
}