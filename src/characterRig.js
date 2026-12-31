// Rigged parts character — uses baseline_parts_2048.png (4×4 grid) + baseline_joints.json.

const CELL = 512;
const SHEET_URL = '/baseline_parts_2048.png';
const JOINTS_URL = '/baseline_joints.json';
const TINT = '#afafaf';

const FIGURE_HEIGHT_ART = 1335;
const HIP_ABOVE_SOLE_ART = 687;

// Walk cycle tuning
const SWING_AMP = 0.42;
const BEND_AMP  = 0.42;

// Leg offsets (already matches the model — keep!)
const BACK_LEG_OFFSET_X = 6;
const BACK_LEG_OFFSET_Y = 0;

// Far/back arm (gray): offset forward so its hand peeks out right/front of waist like the model
const FAR_ARM_SHOULDER_OFFSET_X = 9;
const FAR_ARM_SHOULDER_OFFSET_Y = 1.5;

// Rest pose angles (from vertical down, radians).
// Upper arm hangs nearly straight down; forearm bends forward ~60°.
const FAR_UPPER_REST_ROT   = 0.05;
const FAR_FOREARM_REST_ROT = -1.05;

// Near/front arm (light-blue): upper arm hangs down with slight lean toward aim,
// forearm bends all the way to point at the cursor.
const NEAR_UPPER_AIM_BLEND = 0.22;
const NEAR_UPPER_MIN_ROT   = -0.45;
const NEAR_UPPER_MAX_ROT   = 0.25;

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
  return c;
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

export function drawCharacterRig(ctx, ninja, timeSec, opts = {}) {
  if (!rigAssets.loaded || !rigAssets.sheet || !rigAssets.joints) return false;

  const J = rigAssets.joints.joints;
  const cell = rigAssets.joints.cell || CELL;
  const imgCellW = rigAssets.sheet.width / 4;
  const imgCellH = rigAssets.sheet.height / 4;

  const scale = ninja.h / FIGURE_HEIGHT_ART;
  const hipAboveSole = HIP_ABOVE_SOLE_ART * scale;

  const facing = ninja.facing || 1;
  const aimAngle = Number.isFinite(ninja.aimAngle) ? ninja.aimAngle : 0;

  // Local aim angle in body space (after facing flip): 0=right(forward), -π/2=up, +π/2=down
  const localAimAngle = Math.atan2(Math.sin(aimAngle), Math.cos(aimAngle) * facing);
  // Rotation from vertical-down (+y) to point along local aim
  const armAngle = localAimAngle - Math.PI / 2;

  const hit = { x: ninja.x, y: ninja.y, w: ninja.w, h: ninja.h };
  const feetX = hit.x + hit.w / 2;
  const feetY = hit.y + hit.h;

  // ─── Walk cycle ───
  const moving = ninja.grounded && Math.abs(ninja.vx) > 30;
  const rawPhase = Number.isFinite(ninja.runCycle) ? ninja.runCycle : 0;
  const phase = moving ? rawPhase : 0;
  const swing = Math.sin(phase);
  const absSwing = Math.abs(swing);

  const thighF = -swing * SWING_AMP;
  const shinF  = Math.max(0, -swing) * BEND_AMP;
  const thighB = swing * SWING_AMP;
  const shinB  = Math.max(0, swing) * BEND_AMP;

  const bobY = moving ? (1 - Math.cos(absSwing * SWING_AMP)) * hipAboveSole : 0;

  const rootX = feetX;
  const rootY = feetY - hipAboveSole + bobY;

  ctx.save();
  try {
    if (ninja.sfSpin) {
      const cx = hit.x + hit.w / 2;
      const cy = hit.y + hit.h / 2;
      ctx.translate(cx, cy);
      ctx.rotate(ninja.sfSpin);
      ctx.translate(-cx, -cy);
    }

    ctx.translate(rootX, rootY);
    ctx.scale(facing, 1);

    const place = (img, col, row, pvx, pvy) => {
      ctx.drawImage(
        img,
        col * imgCellW, row * imgCellH, imgCellW, imgCellH,
        -pvx * scale, -pvy * scale, cell * scale, cell * scale
      );
    };

    // Joint positions relative to root (pelvis.hip = origin).
    const waistX = (J.pelvis.waist[0] - J.pelvis.hip[0]) * scale;
    const waistY = (J.pelvis.waist[1] - J.pelvis.hip[1]) * scale;
    const torsoNeckX = (J.torso.neck[0] - J.torso.waist[0]) * scale;
    const torsoNeckY = (J.torso.neck[1] - J.torso.waist[1]) * scale;
    const torsoShoulderX = (J.torso.shoulder[0] - J.torso.waist[0]) * scale;
    const torsoShoulderY = (J.torso.shoulder[1] - J.torso.waist[1]) * scale;

    const headX = waistX + torsoNeckX;
    const headY = waistY + torsoNeckY;
    const shoulderJointX = waistX + torsoShoulderX;
    const shoulderJointY = waistY + torsoShoulderY;

    // Segment deltas.
    const upperElbowDX = (J.upperArm.elbow[0] - J.upperArm.shoulder[0]) * scale;
    const upperElbowDY = (J.upperArm.elbow[1] - J.upperArm.shoulder[1]) * scale;
    const thighKneeDX  = (J.thigh.knee[0] - J.thigh.hip[0]) * scale;
    const thighKneeDY  = (J.thigh.knee[1] - J.thigh.hip[1]) * scale;
    const shinAnkleDX  = (J.shin.ankle[0] - J.shin.knee[0]) * scale;
    const shinAnkleDY  = (J.shin.ankle[1] - J.shin.knee[1]) * scale;
    const gripDX = (J.foreArm.grip[0] - J.foreArm.elbow[0]) * scale;
    const gripDY = (J.foreArm.grip[1] - J.foreArm.elbow[1]) * scale;

    // Helper: draw a 2-bone bent arm.
    // upperRot / forearmRot are rotations from vertical-down (+y) in body space.
    const drawBentArm = (sheetImg, sx, sy, upperRot, forearmRot, drawWeaponCb) => {
      const rel = forearmRot - upperRot;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(upperRot);
      place(sheetImg, 0, 1, J.upperArm.shoulder[0], J.upperArm.shoulder[1]);
      ctx.translate(upperElbowDX, upperElbowDY);
      ctx.rotate(rel);
      place(sheetImg, 1, 1, J.foreArm.elbow[0], J.foreArm.elbow[1]);
      if (drawWeaponCb) {
        ctx.translate(gripDX, gripDY);
        // Frame's +y now points along localAimAngle; weapon shape extends +x,
        // so rotate +π/2 to make +x point along +y (aim).
        ctx.rotate(Math.PI / 2);
        drawWeaponCb(ctx);
      }
      ctx.restore();
    };

    // ─── FAR/BACK ARM (gray, behind torso, offset forward so hand peeks right/front) ───
    drawBentArm(
      rigAssets.sheetBack,
      shoulderJointX + FAR_ARM_SHOULDER_OFFSET_X,
      shoulderJointY + FAR_ARM_SHOULDER_OFFSET_Y,
      FAR_UPPER_REST_ROT,
      FAR_FOREARM_REST_ROT,
      null
    );

    // ─── BACK LEG (gray, offset forward so it peeks beside white leg) ───
    ctx.save();
    ctx.translate(BACK_LEG_OFFSET_X, BACK_LEG_OFFSET_Y);
    ctx.rotate(thighB);
    place(rigAssets.sheetBack, 2, 1, J.thigh.hip[0], J.thigh.hip[1]);
    ctx.translate(thighKneeDX, thighKneeDY);
    ctx.rotate(shinB);
    place(rigAssets.sheetBack, 3, 1, J.shin.knee[0], J.shin.knee[1]);
    ctx.translate(shinAnkleDX, shinAnkleDY);
    ctx.rotate(-thighB);
    place(rigAssets.sheetBack, 0, 2, J.foot.ankle[0], J.foot.ankle[1]);
    ctx.restore();

    // ─── FRONT LEG (white) ───
    ctx.save();
    ctx.rotate(thighF);
    place(rigAssets.sheet, 2, 1, J.thigh.hip[0], J.thigh.hip[1]);
    ctx.translate(thighKneeDX, thighKneeDY);
    ctx.rotate(shinF);
    place(rigAssets.sheet, 3, 1, J.shin.knee[0], J.shin.knee[1]);
    ctx.translate(shinAnkleDX, shinAnkleDY);
    ctx.rotate(-thighF);
    place(rigAssets.sheet, 0, 2, J.foot.ankle[0], J.foot.ankle[1]);
    ctx.restore();

    // ─── PELVIS ───
    place(rigAssets.sheet, 2, 0, J.pelvis.hip[0], J.pelvis.hip[1]);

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

    // ─── NEAR/FRONT ARM (light-blue, in front of torso, holding weapon) ───
    // Upper arm hangs down / slight lean toward aim; forearm aims at cursor.
    const nearUpperRot = Math.max(
      NEAR_UPPER_MIN_ROT,
      Math.min(NEAR_UPPER_MAX_ROT, armAngle * NEAR_UPPER_AIM_BLEND)
    );
    const nearForearmRot = armAngle;

    drawBentArm(
      rigAssets.sheet,
      shoulderJointX,
      shoulderJointY,
      nearUpperRot,
      nearForearmRot,
      opts.drawWeapon ? (c) => opts.drawWeapon(c, ninja) : null
    );
  } finally {
    ctx.restore();
  }
  return true;
}