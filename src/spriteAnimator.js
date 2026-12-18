import { DEV } from './devConfig.js';

const cache = new Map();

function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  cache.set(src, p);
  return p;
}

function stripCornerBackground(img, threshold = 32) {
  if (!img) return null;
  try {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    const w = c.width, h = c.height;
    const visited = new Uint8Array(w * h);
    const stack = [];

    const corner = (x, y) => {
      const p = (y * w + x) * 4;
      return [d[p], d[p + 1], d[p + 2]];
    };
    const seeds = [corner(0, 0), corner(w - 1, 0), corner(0, h - 1), corner(w - 1, h - 1)];
    const isBlack = (rgb) => rgb[0] < threshold && rgb[1] < threshold && rgb[2] < threshold;
    const isWhite = (rgb) => rgb[0] > 255 - threshold && rgb[1] > 255 - threshold && rgb[2] > 255 - threshold;
    const modeBlack = seeds.filter(isBlack).length >= 2;
    const modeWhite = seeds.filter(isWhite).length >= 2;
    if (!modeBlack && !modeWhite) return img;

    const isBg = (i) => {
      const p = i * 4;
      if (modeBlack) return d[p] < threshold && d[p + 1] < threshold && d[p + 2] < threshold;
      return d[p] > 255 - threshold && d[p + 1] > 255 - threshold && d[p + 2] > 255 - threshold;
    };
    const push = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = y * w + x;
      if (visited[i] || !isBg(i)) return;
      visited[i] = 1;
      stack.push(i);
    };

    push(0, 0);
    push(w - 1, 0);
    push(0, h - 1);
    push(w - 1, h - 1);

    while (stack.length) {
      const i = stack.pop();
      d[i * 4 + 3] = 0;
      const x = i % w;
      const y = (i / w) | 0;
      push(x + 1, y);
      push(x - 1, y);
      push(x, y + 1);
      push(x, y - 1);
    }

    ctx.putImageData(data, 0, 0);
    const out = new Image();
    out.src = c.toDataURL('image/png');
    return out;
  } catch (_) {
    return img;
  }
}

export const OliveAssets = {
  walk: null,
  idle: null,
  loaded: false,
  walkSheet: { cols: 5, rows: 3, frames: 14, fps: 12 },
  idleSheet: { cols: 5, rows: 5, frames: 23, fps: 8 },
  scale: 1.0,
  yOffset: 0.05,
  tiltStrength: 0.25,

  async autoLoad() {
    const candidates = [
      '/Olive-walk-trimmed.png',
      './Olive-walk-trimmed.png',
      '/src/Olive-walk-trimmed.png',
    ];
    for (const src of candidates) {
      const img = await loadImage(src);
      if (img) {
        OliveAssets.walk = img;
        break;
      }
    }

    const idleCandidates = [
      '/Olive-idle-trimmed.png',
      './Olive-idle-trimmed.png',
      '/Olive-idle-trimmed.jpg',
      './Olive-idle-trimmed.jpg',
      '/src/Olive-idle-trimmed.png',
    ];
    for (const src of idleCandidates) {
      const img = await loadImage(src);
      if (img) {
        OliveAssets.idle = stripCornerBackground(img);
        break;
      }
    }
    OliveAssets.loaded = true;
    window.dispatchEvent(new CustomEvent('sf:sprites-updated'));
  },

  async loadFromFile(kind, file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    if (!img) return;
    if (kind === 'walk') {
      OliveAssets.walk = stripCornerBackground(img);
    } else {
      OliveAssets.idle = stripCornerBackground(img);
    }
    OliveAssets.loaded = true;
    window.dispatchEvent(new CustomEvent('sf:sprites-updated'));
  },
};

OliveAssets.autoLoad();

export class SpriteAnimator {
  constructor() {
    this.walk = { cols: 5, rows: 3, frames: 14, fps: 12 };
    this.idle = { cols: 5, rows: 5, frames: 23, fps: 8 };
  }

  getSheetRect(img, sheet, timeSec, offsetSeed = 0) {
    if (!img) return null;
    const fps = sheet.fps || 10;
    const frame = Math.floor((timeSec + offsetSeed) * fps) % (sheet.frames || 1);
    const fw = img.width / (sheet.cols || 5);
    const fh = img.height / (sheet.rows || 3);
    const sx = (frame % (sheet.cols || 5)) * fw;
    const sy = Math.floor(frame / (sheet.cols || 5)) * fh;
    return { sx, sy, sw: fw, sh: fh };
  }

  draw(ctx, ninja, timeSec, mode = 'hybrid') {
    if (!ninja.alive) return false;
    if (mode === 'procedural') return false;

    const walkImg = OliveAssets.walk;
    const idleImg = OliveAssets.idle || OliveAssets.walk;
    if (!walkImg && !idleImg) return false;

    const moving = ninja.grounded && Math.abs(ninja.vx) > 30;
    const img = moving ? (walkImg || idleImg) : (idleImg || walkImg);
    const walkSheet = {
      ...this.walk,
      fps: OliveAssets.walkSheet?.fps ?? 12,
      frames: OliveAssets.walkSheet?.frames ?? 14,
    };
    const idleSheet = {
      ...this.idle,
      fps: OliveAssets.idleSheet?.fps ?? 8,
      frames: OliveAssets.idleSheet?.frames ?? 23,
    };
    const sheet = moving ? walkSheet : idleSheet;
    const seed = (ninja.id?.length || 0) * 0.13;
    const rect = this.getSheetRect(img, sheet, timeSec, seed);
    if (!rect) return false;

    const cx = ninja.x + ninja.w / 2;
    const cy = ninja.y + ninja.h / 2;

    // Preserve source frame aspect ratio so Olive is never stretched
    const frameAspect = rect.sw / rect.sh;
    const targetH = ninja.h * 1.85 * (OliveAssets.scale || 1);
    const targetW = targetH * frameAspect;

    ctx.save();
    try {
      ctx.translate(cx, cy);

      const spin = ninja.sfSpin || 0;
      if (spin) ctx.rotate(spin);

      const aimTilt = Math.max(
        -0.28,
        Math.min(
          0.28,
          Math.sin(ninja.aimAngle || 0) *
            (OliveAssets.tiltStrength || 0.25) *
            (ninja.facing || 1)
        )
      );
      if (!spin) {
        const airTilt = !ninja.grounded
          ? Math.max(-0.18, Math.min(0.18, ninja.vy * 0.00025))
          : 0;
        ctx.rotate(aimTilt + airTilt);
      }

      ctx.scale(ninja.facing || 1, 1);

      if (ninja.invulnTimer > 0 && Math.floor(ninja.invulnTimer * 16) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      const offY = (OliveAssets.yOffset || 0.05) * ninja.h;
      ctx.drawImage(
        img,
        rect.sx, rect.sy, rect.sw, rect.sh,
        -targetW / 2, -targetH / 2 + offY,
        targetW, targetH
      );

      if (mode === 'hybrid') {
        ctx.scale(ninja.facing || 1, 1);
        ctx.translate(0, -ninja.h * 0.05);
        ctx.rotate(ninja.aimAngle || 0);

        ctx.strokeStyle = '#f4c7a8';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();

        ctx.fillStyle = ninja.color || '#c084fc';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        if (ninja.sfWeaponId === 'firework') {
          ctx.fillRect(14, -5, 26, 10);
          ctx.strokeRect(14, -5, 26, 10);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(42, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (ninja.sfWeaponId === 'bell') {
          ctx.fillStyle = '#f2d36b';
          ctx.beginPath();
          ctx.arc(22, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (ninja.sfWeaponId === 'spear') {
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(64, 0);
          ctx.stroke();
          ctx.fillStyle = '#e9d5ff';
          ctx.beginPath();
          ctx.moveTo(76, 0);
          ctx.lineTo(60, -6);
          ctx.lineTo(64, 0);
          ctx.lineTo(60, 6);
          ctx.closePath();
          ctx.fill();
        } else if (ninja.sfWeaponId === 'unarmed') {
          ctx.fillStyle = '#f4c7a8';
          ctx.beginPath();
          ctx.arc(20, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(12, -4, 22, 8);
          ctx.strokeRect(12, -4, 22, 8);
        }
      }
    } finally {
      ctx.restore();
    }
    return true;
  }
}

export const spriteAnimator = new SpriteAnimator(); w