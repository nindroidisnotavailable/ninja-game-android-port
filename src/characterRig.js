// Rigged parts character — replaces the whole-body characterSprite.js.
// Uses baseline_parts_2048.png (4×4 grid of 512px cells) + baseline_joints.json.

const CELL = 512;
const SHEET_URL = '/baseline_parts_2048.png';
const JOINTS_URL = '/baseline_joints.json';
const TINT = '#afafaf';

// Standing figure art height (hip→sole = 687; total ≈ 1335).
const FIGURE_HEIGHT_ART = 1335;
const HIP_ABOVE_SOLE_ART = 687;

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeTintedSheet(img, color) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c; // canvas is a valid drawImage source
}

export const rigAssets = {
  sheet: null,
  sheetBack: null,
  joints: null,
  loaded: false,
  async load() {
    if (this.loaded) return;
    const [img, data] = await Promise.all([
      loadImage(SHEET_URL),
      fetch(JOINTS_URL).then((r) => r.json()).catch(() => null),
    ]);
    this.sheet = img;
    this.joints = data;
    this.sheetBack = img ? makeTintedSheet(img, TINT) : null;
    this.loaded = Boolean(img && data?.joints);
    window.dispatchEvent(new CustomEvent('sf:rig-updated'));
  },
};
rigAssets.load();

// Returns true if the rig drew, false if it fell back (so procedural can run).
export function drawCharacterRig(ctx, ninja, timeSec, opts = {}) {
  if (!rigAssets.loaded || !rigAssets.sheet || !rigAssets.joints) return false;

  const J = rigAssets.joints.joints;
  const cell = rigAssets.joints.cell || CELL;

  // Scale — anchored to current hitbox height so prone/crouch etc. shrink naturally.
  // (For prone you'll want a real crouch pose later — see notes.)
  const scale = ninja.h / FIGURE_HEIGHT_ART;
  const hipAboveSole = HIP_ABOVE_SOLE_ART * scale;

  const facing = ninja.facing || 1;
  const aimAngle = Number.isFinite(ninja.aimAngle) ? ninja.aimAngle : 0;
  const armAngle = facing * (aimAngle - Math.PI / 2);

  const hit = { x: ninja.x, y: ninja.y, w: ninja.w, h: ninja.h };
  const feetX = hit.x + hit.w / 2;
  const feetY = hit.y + hit.h;
  const rootX = feetX;
  const rootY = feetY - hipAboveSole;

  ctx.save();
  try {
    // Backflip / roll spin around the hitbox centre.
    if (ninja.sfSpin) {
      const cx = hit.x + hit.w / 2;
      const cy = hit.y + hit.h / 2;
      ctx.translate(cx, cy);
      ctx.rotate(ninja.sfSpin);
      ctx.translate(-cx, -cy);
    }

    ctx.translate(rootX, rootY);
    ctx.scale(facing, 1);

    // Draw a cell so its pivot lands at (0, 0) in the current local frame.
    const place = (img, col, row, pvx, pvy) => {
      ctx.drawImage(
        img,
        col * cell, row * cell, cell, cell,
        -pvx * scale, -pvy * scale, cell * scale, cell * scale
      );
    };

    // Joint positions in root-local coords (pelvis.hip = root = 0,0).
    const waistX = (J.pelvis.waist[0] - J.pelvis.hip[0]) * scale;
    const waistY = (J.pelvis.waist[1] - J.pelvis.hip[1]) * scale;

    const torsoNeckX = (J.torso.neck[0] - J.torso.waist[0]) * scale;
    const torsoNeckY = (J.torso.neck[1] - J.torso.waist[1]) * scale;
    const torsoShoulderX = (J.torso.shoulder[0] - J.torso.waist[0]) * scale;
    const torsoShoulderY = (J.torso.shoulder[1] - J.torso.waist[1]) * scale;

    const headX = waistX + torsoNeckX;
    const headY = waistY + torsoNeckY;
    const shoulderX = waistX + torsoShoulderX;
    const shoulderY = waistY + torsoShoulderY;

    // ─── BACK ARM (tinted, nudged back so it peeks) ───
    ctx.save();
    ctx.translate(shoulderX - 3, shoulderY - 1);
    ctx.rotate(armAngle);
    place(rigAssets.sheetBack, 0, 1, J.upperArm.shoulder[0], J.upperArm.shoulder[1]);
    ctx.translate(J.upperArm.elbow[0] * scale, J.upperArm.elbow[1] * scale);
    place(rigAssets.sheetBack, 1, 1, J.foreArm.elbow[0], J.foreArm.elbow[1]);
    ctx.restore();

    // ─── BACK LEG (tinted, nudged back) ───
    ctx.save();
    ctx.translate(-3, 0);
    place(rigAssets.sheetBack, 2, 1, J.thigh.hip[0], J.thigh.hip[1]);
    ctx.translate(J.thigh.knee[0] * scale, J.thigh.knee[1] * scale);
    place(rigAssets.sheetBack, 3, 1, J.shin.knee[0], J.shin.knee[1]);
    ctx.translate(J.shin.ankle[0] * scale, J.shin.ankle[1] * scale);
    place(rigAssets.sheetBack, 0, 2, J.foot.ankle[0], J.foot.ankle[1]);
    ctx.restore();

    // ─── PELVIS ───
    place(rigAssets.sheet, 2, 0, J.pelvis.hip[0], J.pelvis.hip[1]);

    // ─── FRONT LEG ───
    ctx.save();
    place(rigAssets.sheet, 2, 1, J.thigh.hip[0], J.thigh.hip[1]);
    ctx.translate(J.thigh.knee[0] * scale, J.thigh.knee[1] * scale);
    place(rigAssets.sheet, 3, 1, J.shin.knee[0], J.shin.knee[1]);
    ctx.translate(J.shin.ankle[0] * scale, J.shin.ankle[1] * scale);
    place(rigAssets.sheet, 0, 2, J.foot.ankle[0], J.foot.ankle[1]);
    ctx.restore();

    // ─── TORSO ───
    ctx.save();
    ctx.translate(waistX, waistY);
    place(rigAssets.sheet, 1, 0, J.torso.waist[0], J.torso.waist[1]);
    ctx.restore();

    // ─── HEAD ───
    ctx.save();
    ctx.translate(headX, headY);
    place(rigAssets.sheet, 0, 0, J.head.neck[0], J.head.neck[1]);
    ctx.restore();

    // ─── WEAPON (drawn at shoulder, aimed) ───
    if (opts.drawWeapon) {
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(armAngle);
      opts.drawWeapon(ctx, ninja);
      ctx.restore();
    }

    // ─── FRONT ARM (normal, aimed) ───
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(armAngle);
    place(rigAssets.sheet, 0, 1, J.upperArm.shoulder[0], J.upperArm.shoulder[1]);
    ctx.translate(J.upperArm.elbow[0] * scale, J.upperArm.elbow[1] * scale);
    place(rigAssets.sheet, 1, 1, J.foreArm.elbow[0], J.foreArm.elbow[1]);
    ctx.restore();
  } finally {
    ctx.restore();
  }
  return true;
}