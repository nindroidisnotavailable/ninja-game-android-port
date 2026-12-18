import {
  ARENA,
  PLATFORMS,
  PICKUPS,
  SPAWN_POINTS,
  aabbOverlap,
} from './world.js';
import { DEV } from './devConfig.js';
import { SoundFX } from './audio.js';
import { renderScene } from './renderer.js';

const styleEl = document.createElement('style');
styleEl.textContent = `
  *, *::before, *::after {
    box-sizing: border-box;
    user-select: none;
    -webkit-user-select: none;
  }
  html, body, #app {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: #090d16;
    font-family: 'Chakra Petch', system-ui, sans-serif;
    color: #e2e8f0;
  }
  #gameCanvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: crosshair;
  }
  .mono {
    font-family: 'JetBrains Mono', ui-monospace, monospace;
  }
  .tactical-panel {
    background: rgba(15, 23, 42, 0.84);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(56, 189, 248, 0.25);
    box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.7), inset 0 0 20px rgba(56, 189, 248, 0.05);
  }
  .btn-cyber {
    background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
    border: 1px solid #38bdf8;
    box-shadow: 0 0 15px rgba(56, 189, 248, 0.4);
    transition: all 0.15s ease;
  }
  .btn-cyber:hover {
    transform: translateY(-2px);
    box-shadow: 0 0 25px rgba(56, 189, 248, 0.75);
    background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
  }
  .btn-cyber:active {
    transform: translateY(1px);
  }
  .weapon-slot {
    transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
  }
  .weapon-slot.active {
    border-color: #38bdf8 !important;
    background: rgba(14, 165, 233, 0.22);
    transform: translateY(-4px);
    box-shadow: 0 4px 15px rgba(56, 189, 248, 0.3);
  }
  @keyframes pulse-red {
    0%, 100% { box-shadow: inset 0 0 0px rgba(239, 68, 68, 0); }
    50% { box-shadow: inset 0 0 65px rgba(239, 68, 68, 0.5); }
  }
  .low-health-vignette {
    animation: pulse-red 1.2s infinite;
  }
`;
document.head.appendChild(styleEl);

const app = document.querySelector('#app');
app.innerHTML = `
  <div class="relative w-full h-full overflow-hidden">
    <canvas id="gameCanvas"></canvas>
    <div id="damageOverlay" class="pointer-events-none fixed inset-0 z-10 transition-opacity duration-300 opacity-0"></div>

    <div id="hudLayer" class="pointer-events-none fixed inset-0 z-20 hidden flex-col justify-between p-4 sm:p-6">
      <div class="flex items-start justify-between gap-4">
        <div class="tactical-panel rounded-xl px-4 py-2.5 flex items-center gap-5">
          <button id="btnToggleTouch" type="button" class="pointer-events-auto tactical-panel rounded-xl px-3 py-2 text-xs font-bold uppercase tracking-wider text-sky-300 hover:border-sky-400 cursor-pointer">
            Touch HUD
          </button>
          <div>
            <div class="text-[10px] uppercase tracking-widest text-slate-400">Kills</div>
            <div id="hudKills" class="text-2xl font-bold text-sky-400 leading-none">0</div>
          </div>
          <div class="h-7 w-px bg-slate-700"></div>
          <div>
            <div class="text-[10px] uppercase tracking-widest text-slate-400">Deaths</div>
            <div id="hudDeaths" class="text-xl font-bold text-rose-400 leading-none">0</div>
          </div>
          <div class="h-7 w-px bg-slate-700"></div>
          <div>
            <div class="text-[10px] uppercase tracking-widest text-slate-400">Streak</div>
            <div id="hudStreak" class="text-xl font-bold text-amber-400 leading-none">0</div>
          </div>
        </div>

        <div class="hidden xl:flex tactical-panel rounded-xl px-4 py-2 text-xs text-slate-300 gap-3.5 items-center">
          <span><kbd class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-sky-300 mono">A/D</kbd> Move</span>
          <span><kbd class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-sky-300 mono">W/Space</kbd> Jump</span>
          <span><kbd class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-sky-300 mono">RMB/Shift</kbd> Jet</span>
          <span><kbd class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-sky-300 mono">LMB</kbd> Fire</span>
          <span><kbd class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-sky-300 mono">G/E</kbd> Frag</span>
          <span><kbd class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-sky-300 mono">1-3</kbd> Gun</span>
        </div>

        <div id="killFeed" class="flex flex-col items-end gap-1.5 w-64"></div>
      </div>

      <div id="reloadIndicator" class="self-center hidden">
        <div class="tactical-panel px-3 py-1 rounded-full text-xs font-bold tracking-wider text-amber-400 uppercase flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
          Reloading...
        </div>
      </div>

      <div class="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4">
        <div class="tactical-panel rounded-xl p-3.5 w-full sm:w-80 space-y-2.5">
          <div>
            <div class="flex justify-between text-xs font-bold uppercase tracking-wider mb-1">
              <span class="text-emerald-400">Armor / HP</span>
              <span id="hudHpText" class="mono text-white">100 / 100</span>
            </div>
            <div class="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
              <div id="hudHpBar" class="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-100" style="width: 100%"></div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-xs font-bold uppercase tracking-wider mb-1">
              <span class="text-sky-400">Jetpack Thrust</span>
              <span id="hudFuelText" class="mono text-sky-300">100%</span>
            </div>
            <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
              <div id="hudFuelBar" class="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-75" style="width: 100%"></div>
            </div>
          </div>
        </div>

        <div class="flex items-end gap-2.5 pointer-events-auto flex-wrap justify-center">
          <button id="slot-0" type="button" class="weapon-slot active tactical-panel rounded-xl px-3.5 py-2.5 text-left min-w-[100px] border border-slate-700 cursor-pointer">
            <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
              <span>[1] THROW</span>
              <span class="text-cyan-400">∞</span>
            </div>
            <div class="text-sm font-bold text-white mt-0.5">SHURIKEN</div>
            <div class="text-[11px] mono text-slate-300 mt-0.5">3-Burst</div>
          </button>

          <button id="slot-1" type="button" class="weapon-slot tactical-panel rounded-xl px-3.5 py-2.5 text-left min-w-[105px] border border-slate-700 cursor-pointer">
            <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
              <span>[2] AUTO</span>
              <span id="ammo-1" class="mono text-amber-400">30/30</span>
            </div>
            <div class="text-sm font-bold text-white mt-0.5">AR-76 PULSE</div>
            <div class="text-[11px] mono text-slate-300 mt-0.5">Rapid Fire</div>
          </button>

          <button id="slot-2" type="button" class="weapon-slot tactical-panel rounded-xl px-3.5 py-2.5 text-left min-w-[105px] border border-slate-700 cursor-pointer">
            <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
              <span>[3] HEAVY</span>
              <span id="ammo-2" class="mono text-rose-400">5/5</span>
            </div>
            <div class="text-sm font-bold text-white mt-0.5">RAIL SNIPER</div>
            <div class="text-[11px] mono text-slate-300 mt-0.5">High Velocity</div>
          </button>

          <button id="btnGrenadeHud" type="button" class="tactical-panel rounded-xl px-3 py-2.5 text-center border border-slate-700 hover:border-amber-400 transition cursor-pointer">
            <div class="text-[10px] text-slate-400 font-bold">[G] FRAG</div>
            <div id="hudGrenades" class="text-lg font-bold text-amber-400 leading-tight mt-0.5">3</div>
            <div class="text-[9px] text-slate-400 uppercase">Regen</div>
          </button>
        </div>
      </div>
    </div>

    <div id="touchControls" class="fixed inset-0 z-30 pointer-events-none hidden">
      <div id="joystickZone" class="pointer-events-auto absolute bottom-6 left-6 w-32 h-32 rounded-full bg-slate-900/50 border border-sky-500/30 flex items-center justify-center">
        <div id="joystickKnob" class="w-12 h-12 rounded-full bg-sky-400/50 border border-sky-300 shadow-lg"></div>
      </div>
      <div class="pointer-events-auto absolute bottom-6 right-6 flex flex-col gap-3 items-end">
        <div class="flex gap-3">
          <button id="btnTouchGrenade" type="button" class="w-14 h-14 rounded-full bg-amber-500/30 border border-amber-400 text-amber-200 font-bold text-xs active:scale-95">FRAG</button>
          <button id="btnTouchJet" type="button" class="w-16 h-16 rounded-full bg-sky-500/30 border border-sky-400 text-sky-200 font-bold text-xs active:scale-95">JET</button>
        </div>
        <button id="btnTouchFire" type="button" class="w-20 h-20 rounded-full bg-rose-500/40 border-2 border-rose-400 text-white font-bold text-sm active:scale-95">FIRE</button>
      </div>
    </div>

    <div id="startScreen" class="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div class="tactical-panel max-w-2xl w-full rounded-2xl p-6 sm:p-8 border border-sky-500/40 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
          <div>
            <div class="inline-block px-2.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-bold tracking-widest uppercase mb-1">
              Cyber-Shinobi Arena Combat
            </div>
            <h1 class="text-4xl sm:text-5xl font-bold tracking-tight text-white italic">
              NINJA<span class="text-sky-400">.IO</span>
            </h1>
          </div>
          <div class="text-right hidden sm:block">
            <div class="text-xs text-slate-400 uppercase tracking-wider">Arena Mode</div>
            <div class="text-sm font-bold text-emerald-400">FREE-FOR-ALL DEATHMATCH</div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Shinobi Callsign</label>
            <input id="playerNameInput" type="text" value="ShadowBlade" maxlength="14"
              class="w-full bg-slate-900/90 border border-slate-700 focus:border-sky-400 rounded-lg px-3.5 py-2.5 text-white font-bold outline-none transition">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Scarf &amp; Visor Energy</label>
            <div class="flex gap-2.5 items-center h-[42px]" id="colorPicker">
              <button type="button" data-color="#38bdf8" class="color-btn w-8 h-8 rounded-lg bg-sky-400 ring-2 ring-white scale-110 transition cursor-pointer"></button>
              <button type="button" data-color="#f43f5e" class="color-btn w-8 h-8 rounded-lg bg-rose-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
              <button type="button" data-color="#10b981" class="color-btn w-8 h-8 rounded-lg bg-emerald-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
              <button type="button" data-color="#f59e0b" class="color-btn w-8 h-8 rounded-lg bg-amber-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
              <button type="button" data-color="#a855f7" class="color-btn w-8 h-8 rounded-lg bg-purple-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
            </div>
          </div>
        </div>

        <div class="bg-slate-900/70 rounded-xl p-4 border border-slate-800 mb-6">
          <div class="text-xs font-bold uppercase tracking-wider text-sky-400 mb-3">Tactical Controls</div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div class="flex items-center gap-2">
              <span class="px-2 py-1 bg-slate-800 border border-slate-600 rounded mono text-sky-300 font-bold">A / D</span>
              <span class="text-slate-300">Run &amp; Air Strafe</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-1 bg-slate-800 border border-slate-600 rounded mono text-sky-300 font-bold">W / Space</span>
              <span class="text-slate-300">Jump &amp; Wall-Kick</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-1 bg-slate-800 border border-slate-600 rounded mono text-sky-300 font-bold">RMB / Shift</span>
              <span class="text-slate-300">Jetpack Thrusters</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-1 bg-slate-800 border border-slate-600 rounded mono text-sky-300 font-bold">Left Click</span>
              <span class="text-slate-300">Aim &amp; Fire Weapon</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-1 bg-slate-800 border border-slate-600 rounded mono text-sky-300 font-bold">1 - 3 / Wheel</span>
              <span class="text-slate-300">Switch Weapons</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-1 bg-slate-800 border border-slate-600 rounded mono text-sky-300 font-bold">G / E / R</span>
              <span class="text-slate-300">Grenade / Reload</span>
            </div>
          </div>
        </div>
        <div class="mb-6">
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Bot Difficulty</label>
          <div class="grid grid-cols-3 gap-2.5" id="difficultyPicker">
            <button type="button" data-diff="easy" class="diff-btn py-2 px-3 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider hover:border-emerald-400 transition cursor-pointer">
              Easy
            </button>
            <button type="button" data-diff="medium" class="diff-btn py-2 px-3 rounded-lg bg-sky-500/20 border border-sky-400 text-white font-bold text-xs uppercase tracking-wider ring-2 ring-sky-400/50 transition cursor-pointer">
              Medium
            </button>
            <button type="button" data-diff="hard" class="diff-btn py-2 px-3 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider hover:border-rose-400 transition cursor-pointer">
              Hard
            </button>
          </div>
        </div>
        <button id="deployBtn" type="button" class="btn-cyber w-full py-3.5 rounded-xl text-white font-bold text-lg tracking-wider uppercase cursor-pointer">
          Deploy Into Arena
        </button>
      </div>
    </div>
  </div>
`;

const WEAPONS = [
  {
    id: 0,
    name: 'SHURIKEN',
    type: 'projectile',
    fireRate: 0.28,
    burstCount: 3,
    burstDelay: 0.045,
    speed: 1450,
    damage: 16,
    spread: 0.07,
    magSize: Infinity,
    reloadTime: 0,
    color: '#38bdf8',
    gravity: 160,
  },
  {
    id: 1,
    name: 'AR-76 PULSE',
    type: 'bullet',
    fireRate: 0.105,
    burstCount: 1,
    burstDelay: 0,
    speed: 2100,
    damage: 14,
    spread: 0.045,
    magSize: 30,
    reloadTime: 1.35,
    color: '#fbbf24',
    gravity: 40,
  },
  {
    id: 2,
    name: 'RAIL SNIPER',
    type: 'rail',
    fireRate: 0.95,
    burstCount: 1,
    burstDelay: 0,
    speed: 3400,
    damage: 78,
    spread: 0.005,
    magSize: 5,
    reloadTime: 1.8,
    color: '#f43f5e',
    gravity: 0,
  },
];

const sfx = new SoundFX();
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let width = window.innerWidth || 1280;
let height = window.innerHeight || 720;

function resizeCanvas() {
  width = window.innerWidth || 1280;
  height = window.innerHeight || 720;
  canvas.width = width;
  canvas.height = height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const gameState = {
  started: false,
  difficulty: 'medium',
  playerName: 'ShadowBlade',
  playerColor: '#38bdf8',
  kills: 0,
  deaths: 0,
  streak: 0,
  camera: { x: 1500, y: 900, shake: 0 },
  mouse: {
    x: width / 2,
    y: height / 2,
    worldX: 1500,
    worldY: 900,
    leftDown: false,
    rightDown: false,
  },
  touch: { moveX: 0, moveY: 0, jet: false, fire: false, forceTouch: false },
  keys: {},
  entities: [],
  projectiles: [],
  grenades: [],
  particles: [],
  ragdolls: [],
  floatingTexts: [],
};

function botsEnabled() {
  return !(DEV?.enabled && DEV?.bots === false);
}

function spawnParticle(x, y, vx, vy, color, life = 0.35, size = 4) {
  gameState.particles.push({ x, y, vx, vy, color, life, maxLife: life, size });
}

function addFloatingText(x, y, text, color = '#facc15') {
  gameState.floatingTexts.push({ x, y, text, color, life: 0.75 });
}

function spawnRagdoll(ninja) {
  const cx = ninja.x + ninja.w / 2;
  const cy = ninja.y + ninja.h / 2;
  const parts = [
    { dx: 0, dy: -16, color: ninja.color, r: 9 },
    { dx: 0, dy: 0, color: '#0f172a', r: 10 },
    { dx: -8, dy: 14, color: '#1e293b', r: 6 },
    { dx: 8, dy: 14, color: '#334155', r: 6 },
  ];
  for (const p of parts) {
    gameState.ragdolls.push({
      x: cx + p.dx,
      y: cy + p.dy,
      vx: ninja.vx * 0.6 + (Math.random() - 0.5) * 340,
      vy: ninja.vy * 0.5 - 160 - Math.random() * 160,
      r: p.r,
      color: p.color,
      life: 2.2,
    });
  }
}

const DIFFICULTY_CONFIG = {
  easy: {
    hp: 65,
    decisionMin: 0.55,
    decisionRand: 0.55,
    moveScale: 0.62,
    jumpChance: 0.15,
    jetChance: 0.05,
    wallKickChance: 0.2,
    fireChance: 0.42,
    burstMin: 0.18,
    burstRand: 0.2,
    leadFactor: 0.0,
    aimJitter: 0.28,
    allowSniper: false,
  },
  medium: {
    hp: 85,
    decisionMin: 0.35,
    decisionRand: 0.4,
    moveScale: 0.82,
    jumpChance: 0.42,
    jetChance: 0.28,
    wallKickChance: 0.6,
    fireChance: 0.6,
    burstMin: 0.25,
    burstRand: 0.3,
    leadFactor: 0.06,
    aimJitter: 0.12,
    allowSniper: true,
  },
  hard: {
    hp: 100,
    decisionMin: 0.25,
    decisionRand: 0.35,
    moveScale: 1.0,
    jumpChance: 0.7,
    jetChance: 0.65,
    wallKickChance: 1.0,
    fireChance: 0.75,
    burstMin: 0.35,
    burstRand: 0.45,
    leadFactor: 0.14,
    aimJitter: 0.0,
    allowSniper: true,
  },
};

class Ninja {
  constructor(id, name, color, isPlayer = false) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.isPlayer = isPlayer;
    this.w = 28;
    this.h = 56;
    this.x = 1500;
    this.y = 900;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.onWall = 0;
    this.coyoteTimer = 0;
    this.wallCoyoteTimer = 0;
    this.lastWallDir = 0;

    this.hp = 100;
    this.maxHp = 100;
    this.fuel = 100;
    this.maxFuel = 100;
    this.jetActive = false;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 0;

    this.weaponIndex = 0;
    this.ammo = [Infinity, 30, 5];
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.burstQueue = 0;
    this.burstTimer = 0;
    this.grenades = 3;
    this.grenadeRegenTimer = 0;

    this.aimAngle = 0;
    this.facing = 1;
    this.runCycle = 0;
    this.bodyLean = 0;
    this.recoilOffset = 0;
    this.scarfNodes = Array.from({ length: 7 }, () => ({
      x: this.x,
      y: this.y - 16,
    }));

    this.ai = {
      targetId: null,
      decisionTimer: 0,
      moveDir: 0,
      wantJump: false,
      wantJet: false,
      burstFireTimer: 0,
      preferredRange: 380 + Math.random() * 250,
    };

    this.spawn();
  }

  spawn() {
    const pt = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
    this.x = pt.x + (Math.random() * 80 - 40);
    this.y = pt.y;
    this.vx = 0;
    this.vy = 0;
    this.hp = this.maxHp;
    this.fuel = this.maxFuel;
    this.ammo = [Infinity, 30, 5];
    this.reloadTimer = 0;
    this.burstQueue = 0;
    this.grenades = 3;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 1.5;
    this.scarfNodes = Array.from({ length: 7 }, () => ({
      x: this.x + this.w / 2,
      y: this.y + 14,
    }));
    for (let i = 0; i < 16; i++) {
      spawnParticle(
        this.x + this.w / 2,
        this.y + this.h / 2,
        (Math.random() - 0.5) * 320,
        (Math.random() - 0.5) * 320,
        this.color,
        0.45,
        5
      );
    }
  }

  selectWeapon(idx) {
    if (idx < 0 || idx >= WEAPONS.length || this.weaponIndex === idx) return;
    this.weaponIndex = idx;
    this.burstQueue = 0;
    this.reloadTimer = 0;
    if (this.isPlayer) updateWeaponHUD();
  }

  startReload() {
    const w = WEAPONS[this.weaponIndex];
    if (
      w.magSize === Infinity ||
      this.reloadTimer > 0 ||
      this.ammo[this.weaponIndex] >= w.magSize
    )
      return;
    this.reloadTimer = w.reloadTime;
  }

  throwGrenade() {
    if (!this.alive || this.grenades <= 0) return;
    this.grenades--;
    const cx = this.x + this.w / 2;
    const cy = this.y + 20;
    const speed = 780;
    gameState.grenades.push({
      ownerId: this.id,
      x: cx + Math.cos(this.aimAngle) * 18,
      y: cy + Math.sin(this.aimAngle) * 18,
      vx: Math.cos(this.aimAngle) * speed + this.vx * 0.35,
      vy: Math.sin(this.aimAngle) * speed - 140 + this.vy * 0.2,
      fuse: 1.45,
      radius: 8,
      rot: 0,
    });
    if (this.isPlayer) updateWeaponHUD();
  }

  tryFire() {
    if (!this.alive || this.reloadTimer > 0 || this.fireCooldown > 0) return;
    const w = WEAPONS[this.weaponIndex];
    if (w.magSize !== Infinity && this.ammo[this.weaponIndex] <= 0) {
      this.startReload();
      return;
    }
    this.fireCooldown = w.fireRate;
    this.burstQueue = w.burstCount;
    this.burstTimer = 0;
  }

  fireSingleShot() {
    const w = WEAPONS[this.weaponIndex];
    if (w.magSize !== Infinity) {
      if (this.ammo[this.weaponIndex] <= 0) {
        this.burstQueue = 0;
        this.startReload();
        return;
      }
      this.ammo[this.weaponIndex]--;
      if (this.isPlayer) updateWeaponHUD();
      if (this.ammo[this.weaponIndex] === 0) this.startReload();
    }

    const spreadAngle = this.aimAngle + (Math.random() - 0.5) * w.spread;
    const muzzleX = this.x + this.w / 2 + Math.cos(this.aimAngle) * 26;
    const muzzleY = this.y + 24 + Math.sin(this.aimAngle) * 26;

    this.recoilOffset = w.id === 2 ? 11 : 5;
    this.vx -= Math.cos(this.aimAngle) * (w.id === 2 ? 190 : 28);
    this.vy -= Math.sin(this.aimAngle) * (w.id === 2 ? 90 : 12);

    if (this.isPlayer) {
      gameState.camera.shake = Math.max(
        gameState.camera.shake,
        w.id === 2 ? 12 : w.id === 1 ? 3 : 2
      );
    }

    if (w.id === 0) sfx.playShuriken();
    else if (w.id === 1) sfx.playRifle();
    else sfx.playSniper();

    for (let i = 0; i < 4; i++) {
      spawnParticle(
        muzzleX,
        muzzleY,
        Math.cos(spreadAngle) * (200 + Math.random() * 250) +
          (Math.random() - 0.5) * 120,
        Math.sin(spreadAngle) * (200 + Math.random() * 250) +
          (Math.random() - 0.5) * 120,
        w.color,
        0.14,
        3.5
      );
    }

    gameState.projectiles.push({
      ownerId: this.id,
      weaponId: w.id,
      x: muzzleX,
      y: muzzleY,
      prevX: muzzleX,
      prevY: muzzleY,
      vx: Math.cos(spreadAngle) * w.speed,
      vy: Math.sin(spreadAngle) * w.speed,
      damage: w.damage,
      gravity: w.gravity,
      color: w.color,
      life: w.id === 2 ? 0.65 : 1.6,
      rot: spreadAngle,
    });
  }

  takeDamage(amount, attackerId) {
    if (!this.alive || this.invulnTimer > 0) return;
    if (this.isPlayer && DEV?.enabled && DEV?.invincible) return;
    this.hp -= amount;
    if (this.isPlayer) {
      gameState.camera.shake = Math.max(gameState.camera.shake, 7);
      flashDamageOverlay();
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.die(attackerId);
    }
  }

  die(attackerId) {
    if (!this.alive) return;
    this.alive = false;
    this.respawnTimer = 3.2;

    const attacker = gameState.entities.find((e) => e.id === attackerId);
    const killerName = attacker ? attacker.name : 'Arena Hazard';
    addKillFeed(
      killerName,
      this.name,
      attacker && attacker.isPlayer,
      this.isPlayer
    );

    if (attacker && attacker.isPlayer && !this.isPlayer) {
      gameState.kills++;
      gameState.streak++;
      updateScoreHUD();
    }
    if (this.isPlayer) {
      gameState.deaths++;
      gameState.streak = 0;
      updateScoreHUD();
    }

    spawnRagdoll(this);
    for (let i = 0; i < 24; i++) {
      spawnParticle(
        this.x + this.w / 2,
        this.y + this.h / 2,
        (Math.random() - 0.5) * 520,
        (Math.random() - 0.5) * 520 - 120,
        this.color,
        0.6,
        5
      );
    }
    sfx.playExplosion(0.22);
  }

  updateAI(dt) {
    const cfg =
      DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
    this.ai.decisionTimer -= dt;
    let nearest = null;
    let bestDist = Infinity;

    for (const other of gameState.entities) {
      if (other.id === this.id || !other.alive) continue;
      const d = Math.hypot(other.x - this.x, other.y - this.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = other;
      }
    }

    if (this.ai.decisionTimer <= 0) {
      this.ai.decisionTimer =
        cfg.decisionMin + Math.random() * cfg.decisionRand;
      if (nearest) {
        const dx = nearest.x - this.x;
        if (Math.abs(dx) > this.ai.preferredRange + 80)
          this.ai.moveDir = Math.sign(dx) * cfg.moveScale;
        else if (Math.abs(dx) < this.ai.preferredRange - 90)
          this.ai.moveDir = -Math.sign(dx) * cfg.moveScale;
        else this.ai.moveDir = (Math.random() < 0.5 ? -1 : 1) * cfg.moveScale;

        this.ai.wantJump =
          nearest.y < this.y - 70 && Math.random() < cfg.jumpChance;
        this.ai.wantJet =
          nearest.y < this.y - 140 &&
          this.fuel > 35 &&
          Math.random() < cfg.jetChance;
        if (bestDist < 850 && Math.random() < cfg.fireChance) {
          this.ai.burstFireTimer = cfg.burstMin + Math.random() * cfg.burstRand;
          if (cfg.allowSniper && bestDist > 620) this.selectWeapon(2);
          else if (bestDist > 260) this.selectWeapon(1);
          else this.selectWeapon(0);
        }
      } else {
        this.ai.moveDir = (Math.random() < 0.5 ? -1 : 1) * cfg.moveScale;
        this.ai.wantJump = Math.random() < 0.2;
        this.ai.wantJet = false;
      }
    }

    let moveX = this.ai.moveDir;
    let jumpPressed = this.ai.wantJump;
    this.ai.wantJump = false;
    const jetPressed = this.ai.wantJet && this.fuel > 15;

    if (
      this.onWall !== 0 &&
      !this.grounded &&
      this.vy > 40 &&
      Math.random() < cfg.wallKickChance
    ) {
      jumpPressed = true;
      moveX = -this.onWall * cfg.moveScale;
    }

    if (nearest) {
      const tx = nearest.x + nearest.w / 2 + nearest.vx * cfg.leadFactor;
      const ty = nearest.y + nearest.h * 0.45 + nearest.vy * cfg.leadFactor;
      const cx = this.x + this.w / 2;
      const cy = this.y + 24;
      const jitter = (Math.random() - 0.5) * cfg.aimJitter;
      this.aimAngle = Math.atan2(ty - cy, tx - cx) + jitter;
    }

    if (this.ai.burstFireTimer > 0) {
      this.ai.burstFireTimer -= dt;
      this.tryFire();
    }

    this.applyMovementAndPhysics(dt, moveX, jumpPressed, jetPressed);
  }

  updatePlayer(dt) {
    let moveX = 0;
    if (gameState.keys['KeyA'] || gameState.keys['ArrowLeft']) moveX -= 1;
    if (gameState.keys['KeyD'] || gameState.keys['ArrowRight']) moveX += 1;
    if (Math.abs(gameState.touch.moveX) > 0.15) moveX = gameState.touch.moveX;

    const jumpPressed = Boolean(
      gameState.keys['KeyW'] ||
        gameState.keys['ArrowUp'] ||
        gameState.keys['Space']
    );
    const jetPressed = Boolean(
      gameState.keys['ShiftLeft'] ||
        gameState.keys['ShiftRight'] ||
        gameState.mouse.rightDown ||
        gameState.touch.jet
    );

    const cx = this.x + this.w / 2;
    const cy = this.y + 24;
    this.aimAngle = Math.atan2(
      gameState.mouse.worldY - cy,
      gameState.mouse.worldX - cx
    );

    if (gameState.mouse.leftDown || gameState.touch.fire) {
      this.tryFire();
    }

    this.applyMovementAndPhysics(dt, moveX, jumpPressed, jetPressed);

    const hpPct = Math.max(0, (this.hp / this.maxHp) * 100);
    const hpBar = document.getElementById('hudHpBar');
    const hpText = document.getElementById('hudHpText');
    if (hpBar) hpBar.style.width = `${hpPct}%`;
    if (hpText) hpText.textContent = `${Math.ceil(this.hp)} / ${this.maxHp}`;

    const fuelPct = Math.max(0, (this.fuel / this.maxFuel) * 100);
    const fuelBar = document.getElementById('hudFuelBar');
    const fuelText = document.getElementById('hudFuelText');
    if (fuelBar) fuelBar.style.width = `${fuelPct}%`;
    if (fuelText) fuelText.textContent = `${Math.round(fuelPct)}%`;

    const reloadEl = document.getElementById('reloadIndicator');
    if (reloadEl) reloadEl.classList.toggle('hidden', this.reloadTimer <= 0);

    const overlay = document.getElementById('damageOverlay');
    if (overlay) {
      overlay.classList.toggle('low-health-vignette', this.hp < 35 && this.alive);
    }
  }

  applyMovementAndPhysics(dt, moveX, jumpPressed, jetPressed) {
    if (this.invulnTimer > 0)
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.recoilOffset = Math.max(0, this.recoilOffset - 35 * dt);

    if (this.grenades < 3) {
      this.grenadeRegenTimer += dt;
      if (this.grenadeRegenTimer >= 6) {
        this.grenadeRegenTimer = 0;
        this.grenades++;
        if (this.isPlayer) updateWeaponHUD();
      }
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const w = WEAPONS[this.weaponIndex];
        this.ammo[this.weaponIndex] = w.magSize;
        if (this.isPlayer) updateWeaponHUD();
      }
    }

    if (this.burstQueue > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.fireSingleShot();
        this.burstQueue--;
        this.burstTimer = WEAPONS[this.weaponIndex].burstDelay;
      }
    }

    this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;

    if (this.grounded) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.onWall !== 0) {
      this.wallCoyoteTimer = 0.12;
      this.lastWallDir = this.onWall;
    } else {
      this.wallCoyoteTimer = Math.max(0, this.wallCoyoteTimer - dt);
    }

    const accel = this.grounded ? 3400 : 2200;
    const maxSpeed = 490;
    if (Math.abs(moveX) > 0.05) {
      this.vx += moveX * accel * dt;
      if (
        Math.abs(this.vx) > maxSpeed &&
        Math.sign(this.vx) === Math.sign(moveX)
      ) {
        this.vx += (Math.sign(moveX) * maxSpeed - this.vx) * 8 * dt;
      }
    } else {
      const damping = this.grounded ? 0.0006 : 0.16;
      this.vx *= Math.pow(damping, dt);
    }

    if (jumpPressed) {
      if (this.coyoteTimer > 0) {
        this.vy = -660;
        this.grounded = false;
        this.coyoteTimer = 0;
        sfx.playJump();
        for (let i = 0; i < 6; i++) {
          spawnParticle(
            this.x + this.w / 2,
            this.y + this.h,
            (Math.random() - 0.5) * 180,
            -40 - Math.random() * 80,
            '#94a3b8',
            0.25,
            3.5
          );
        }
      } else if (this.wallCoyoteTimer > 0 && this.lastWallDir !== 0) {
        this.vy = -620;
        this.vx = -this.lastWallDir * 540;
        this.wallCoyoteTimer = 0;
        sfx.playJump();
        for (let i = 0; i < 7; i++) {
          spawnParticle(
            this.lastWallDir === 1 ? this.x + this.w : this.x,
            this.y + this.h * 0.5,
            -this.lastWallDir * (120 + Math.random() * 160),
            (Math.random() - 0.5) * 180,
            '#38bdf8',
            0.25,
            3.5
          );
        }
      }
    }

    this.jetActive = jetPressed && this.fuel > 0;
    if (this.jetActive) {
      this.vy -= 2550 * dt;
      this.vy = Math.max(-680, this.vy);
      this.fuel = Math.max(0, this.fuel - 36 * dt);
      if (Math.random() < 0.85) {
        spawnParticle(
          this.x + this.w / 2 - this.facing * 6,
          this.y + this.h - 10,
          -this.facing * 50 + (Math.random() - 0.5) * 110 - this.vx * 0.15,
          210 + Math.random() * 140,
          Math.random() > 0.35 ? '#38bdf8' : '#f97316',
          0.22,
          4.5
        );
      }
    } else {
      const regenRate = this.grounded ? 48 : 16;
      this.fuel = Math.min(this.maxFuel, this.fuel + regenRate * dt);
    }

    this.vy += ARENA.gravity * dt;
    if (
      this.onWall !== 0 &&
      !this.grounded &&
      this.vy > 150 &&
      !this.jetActive
    ) {
      this.vy = 150;
      if (Math.random() < 0.3) {
        spawnParticle(
          this.onWall === 1 ? this.x + this.w : this.x,
          this.y + this.h * 0.6,
          (Math.random() - 0.5) * 60,
          -40,
          '#64748b',
          0.2,
          3
        );
      }
    }

    this.x += this.vx * dt;
    this.onWall = 0;
    for (const p of PLATFORMS) {
      if (aabbOverlap(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) {
          this.x = p.x - this.w;
          this.onWall = 1;
        } else if (this.vx < 0) {
          this.x = p.x + p.w;
          this.onWall = -1;
        }
        this.vx = 0;
      }
    }

    this.y += this.vy * dt;
    this.grounded = false;
    for (const p of PLATFORMS) {
      if (aabbOverlap(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vy > 0) {
          this.y = p.y - this.h;
          this.grounded = true;
        } else if (this.vy < 0) {
          this.y = p.y + p.h;
        }
        this.vy = 0;
      }
    }

    if (this.grounded && Math.abs(this.vx) > 25) {
      this.runCycle += Math.abs(this.vx) * dt * 0.032;
    } else {
      this.runCycle = 0;
    }
    this.bodyLean += (this.vx * 0.00032 - this.bodyLean) * 14 * dt;

    const anchorX = this.x + this.w / 2 - this.facing * 5;
    const anchorY = this.y + 15;
    this.scarfNodes[0].x = anchorX;
    this.scarfNodes[0].y = anchorY;
    for (let i = 1; i < this.scarfNodes.length; i++) {
      const prev = this.scarfNodes[i - 1];
      const curr = this.scarfNodes[i];
      const windX = -this.facing * 9 - this.vx * 0.015;
      const waveY = Math.sin(performance.now() * 0.012 + i * 0.8) * 2.2 + 2.5;
      curr.x += (prev.x + windX - curr.x) * Math.min(1, 22 * dt);
      curr.y += (prev.y + waveY - curr.y) * Math.min(1, 22 * dt);
    }
  }

  update(dt) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.spawn();
      return;
    }
    if (this.isPlayer) this.updatePlayer(dt);
    else this.updateAI(dt);
  }
}

function explodeGrenade(g) {
  sfx.playExplosion(0.35);
  gameState.camera.shake = Math.max(gameState.camera.shake, 14);
  for (let i = 0; i < 36; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 120 + Math.random() * 520;
    spawnParticle(
      g.x,
      g.y,
      Math.cos(ang) * spd,
      Math.sin(ang) * spd - 80,
      i % 2 === 0 ? '#f97316' : '#facc15',
      0.45 + Math.random() * 0.25,
      6 + Math.random() * 5
    );
  }

  const blastRadius = 175;
  for (const ent of gameState.entities) {
    if (!ent.alive) continue;
    const cx = ent.x + ent.w / 2;
    const cy = ent.y + ent.h / 2;
    const dist = Math.hypot(cx - g.x, cy - g.y);
    if (dist < blastRadius) {
      const falloff = 1 - dist / blastRadius;
      const dmg = Math.round(115 * falloff);
      const pushAng = Math.atan2(cy - g.y, cx - g.x);
      ent.vx += Math.cos(pushAng) * 650 * falloff;
      ent.vy += Math.sin(pushAng) * 650 * falloff - 200 * falloff;
      if (dmg > 4) {
        ent.takeDamage(dmg, g.ownerId);
        addFloatingText(cx, ent.y - 10, `-${dmg}`, '#fb923c');
      }
    }
  }
}

function updateCombatAndWorld(dt) {
  for (const pk of PICKUPS) {
    if (!pk.active) {
      pk.respawnTimer -= dt;
      if (pk.respawnTimer <= 0) pk.active = true;
      continue;
    }
    for (const ent of gameState.entities) {
      if (!ent.alive) continue;
      if (
        aabbOverlap(ent.x, ent.y, ent.w, ent.h, pk.x - 16, pk.y - 16, 32, 32)
      ) {
        if (pk.type === 'health' && ent.hp < ent.maxHp) {
          ent.hp = Math.min(ent.maxHp, ent.hp + 45);
          pk.active = false;
          pk.respawnTimer = 12;
          if (ent.isPlayer && typeof sfx.playPickup === 'function') sfx.playPickup();
          addFloatingText(ent.x + ent.w / 2, ent.y - 12, '+45 HP', '#34d399');
        } else if (pk.type === 'fuel' && ent.fuel < ent.maxFuel) {
          ent.fuel = ent.maxFuel;
          ent.grenades = Math.min(3, ent.grenades + 1);
          pk.active = false;
          pk.respawnTimer = 10;
          if (ent.isPlayer && typeof sfx.playPickup === 'function') {
            sfx.playPickup();
            updateWeaponHUD();
          }
          addFloatingText(
            ent.x + ent.w / 2,
            ent.y - 12,
            'FULL THRUST',
            '#38bdf8'
          );
        }
      }
    }
  }

  for (let i = gameState.projectiles.length - 1; i >= 0; i--) {
    const p = gameState.projectiles[i];
    p.prevX = p.x;
    p.prevY = p.y;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += 18 * dt;
    p.life -= dt;

    let hit = false;
    for (const plat of PLATFORMS) {
      if (
        p.x >= plat.x &&
        p.x <= plat.x + plat.w &&
        p.y >= plat.y &&
        p.y <= plat.y + plat.h
      ) {
        hit = true;
        for (let k = 0; k < 5; k++) {
          spawnParticle(
            p.x,
            p.y,
            (Math.random() - 0.5) * 200,
            (Math.random() - 0.5) * 200,
            p.color,
            0.2,
            3
          );
        }
        break;
      }
    }

    if (!hit) {
      for (const ent of gameState.entities) {
        if (!ent.alive || ent.id === p.ownerId) continue;
        if (
          p.x >= ent.x - 4 &&
          p.x <= ent.x + ent.w + 4 &&
          p.y >= ent.y &&
          p.y <= ent.y + ent.h
        ) {
          hit = true;
          const isHeadshot = p.y < ent.y + 18;
          const finalDmg = isHeadshot ? Math.round(p.damage * 1.45) : p.damage;
          ent.takeDamage(finalDmg, p.ownerId);
          ent.vx += Math.sign(p.vx) * 90;
          const shooter = gameState.entities.find((e) => e.id === p.ownerId);
          if (shooter && shooter.isPlayer) sfx.playHit();
          addFloatingText(
            ent.x + ent.w / 2,
            ent.y - 8,
            isHeadshot ? `CRIT ${finalDmg}!` : `-${finalDmg}`,
            isHeadshot ? '#f43f5e' : '#facc15'
          );
          for (let k = 0; k < 8; k++) {
            spawnParticle(
              p.x,
              p.y,
              (Math.random() - 0.5) * 260,
              (Math.random() - 0.5) * 260,
              '#ef4444',
              0.28,
              3.5
            );
          }
          break;
        }
      }
    }

    if (hit || p.life <= 0) {
      gameState.projectiles.splice(i, 1);
    }
  }

  for (let i = gameState.grenades.length - 1; i >= 0; i--) {
    const g = gameState.grenades[i];
    g.fuse -= dt;
    g.vy += ARENA.gravity * 0.85 * dt;
    g.rot += g.vx * 0.015 * dt;

    g.x += g.vx * dt;
    for (const p of PLATFORMS) {
      if (
        aabbOverlap(
          g.x - g.radius,
          g.y - g.radius,
          g.radius * 2,
          g.radius * 2,
          p.x,
          p.y,
          p.w,
          p.h
        )
      ) {
        g.x -= g.vx * dt;
        g.vx *= -0.58;
      }
    }

    g.y += g.vy * dt;
    for (const p of PLATFORMS) {
      if (
        aabbOverlap(
          g.x - g.radius,
          g.y - g.radius,
          g.radius * 2,
          g.radius * 2,
          p.x,
          p.y,
          p.w,
          p.h
        )
      ) {
        g.y -= g.vy * dt;
        g.vy *= -0.52;
        g.vx *= 0.82;
      }
    }

    if (Math.random() < 0.5) {
      spawnParticle(
        g.x,
        g.y,
        (Math.random() - 0.5) * 40,
        -30,
        '#f59e0b',
        0.22,
        3
      );
    }

    if (g.fuse <= 0) {
      explodeGrenade(g);
      gameState.grenades.splice(i, 1);
    }
  }

  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const pt = gameState.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.15, dt);
    pt.vy *= Math.pow(0.15, dt);
    pt.life -= dt;
    if (pt.life <= 0) gameState.particles.splice(i, 1);
  }

  for (let i = gameState.ragdolls.length - 1; i >= 0; i--) {
    const r = gameState.ragdolls[i];
    r.vy += ARENA.gravity * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    for (const p of PLATFORMS) {
      if (
        r.x + r.r > p.x &&
        r.x - r.r < p.x + p.w &&
        r.y + r.r > p.y &&
        r.y - r.r < p.y + p.h
      ) {
        r.y = p.y - r.r;
        r.vy *= -0.4;
        r.vx *= 0.75;
      }
    }
    r.life -= dt;
    if (r.life <= 0) gameState.ragdolls.splice(i, 1);
  }

  for (let i = gameState.floatingTexts.length - 1; i >= 0; i--) {
    const ft = gameState.floatingTexts[i];
    ft.y -= 42 * dt;
    ft.life -= dt;
    if (ft.life <= 0) gameState.floatingTexts.splice(i, 1);
  }
}

function updateWeaponHUD() {
  const player = gameState.entities[0];
  if (!player) return;
  for (let i = 0; i < 3; i++) {
    const el = document.getElementById(`slot-${i}`);
    if (el) el.classList.toggle('active', player.weaponIndex === i);
  }
  const ammo1 = document.getElementById('ammo-1');
  const ammo2 = document.getElementById('ammo-2');
  const gren = document.getElementById('hudGrenades');
  if (ammo1) ammo1.textContent = `${player.ammo[1]}/30`;
  if (ammo2) ammo2.textContent = `${player.ammo[2]}/5`;
  if (gren) gren.textContent = `${player.grenades}`;
}

function updateScoreHUD() {
  const killsEl = document.getElementById('hudKills');
  const deathsEl = document.getElementById('hudDeaths');
  const streakEl = document.getElementById('hudStreak');
  if (killsEl) killsEl.textContent = String(gameState.kills);
  if (deathsEl) deathsEl.textContent = String(gameState.deaths);
  if (streakEl) streakEl.textContent = String(gameState.streak);
}

function flashDamageOverlay() {
  const el = document.getElementById('damageOverlay');
  if (!el) return;
  el.style.boxShadow = 'inset 0 0 85px rgba(244, 63, 94, 0.65)';
  el.style.opacity = '1';
  setTimeout(() => {
    el.style.opacity = '0';
  }, 180);
}

function addKillFeed(killer, victim, killerIsPlayer, victimIsPlayer) {
  const feed = document.getElementById('killFeed');
  if (!feed) return;
  const row = document.createElement('div');
  row.className =
    'tactical-panel px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 border border-slate-700/80';
  row.innerHTML = `
    <span class="${
      killerIsPlayer ? 'text-sky-400' : 'text-slate-200'
    }">${killer}</span>
    <span class="text-rose-400">⚔</span>
    <span class="${
      victimIsPlayer ? 'text-rose-400' : 'text-slate-300'
    }">${victim}</span>
  `;
  feed.prepend(row);
  while (feed.children.length > 4) feed.lastChild.remove();
  setTimeout(() => row.remove(), 4500);
}

function initMatch() {
  gameState.entities = [];
  gameState.projectiles = [];
  gameState.grenades = [];
  gameState.particles = [];
  gameState.ragdolls = [];
  gameState.floatingTexts = [];
  gameState.kills = 0;
  gameState.deaths = 0;
  gameState.streak = 0;

  const player = new Ninja(
    'player',
    gameState.playerName,
    gameState.playerColor,
    true
  );
  gameState.entities.push(player);

  if (botsEnabled()) {
    const botProfiles = [
      { name: 'Kurogane', color: '#f43f5e' },
      { name: 'Viper-X', color: '#10b981' },
      { name: 'ZeroPulse', color: '#f59e0b' },
      { name: 'NyxBlade', color: '#a855f7' },
      { name: 'Ronin-7', color: '#fb7185' },
    ];
    botProfiles.forEach((b, idx) => {
      gameState.entities.push(new Ninja(`bot-${idx}`, b.name, b.color, false));
    });
  }

  gameState.camera.x = player.x + player.w / 2;
  gameState.camera.y = player.y + player.h / 2;
  updateScoreHUD();
  updateWeaponHUD();
}

function enterArenaUI() {
  const nameVal = document.getElementById('playerNameInput')?.value.trim();
  gameState.playerName = nameVal || 'ShadowBlade';
  gameState.started = true;

  sfx.init();
  initMatch();

  document.getElementById('startScreen')?.classList.add('hidden');
  const hud = document.getElementById('hudLayer');
  hud?.classList.remove('hidden');
  hud?.classList.add('flex');
  refreshTouchVisibility();
}

// Color swatch selection on Start Screen
document.querySelectorAll('.color-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach((b) => {
      b.classList.remove('ring-2', 'ring-white', 'scale-110');
      b.classList.add('opacity-75');
    });
    btn.classList.remove('opacity-75');
    btn.classList.add('ring-2', 'ring-white', 'scale-110');
    gameState.playerColor = btn.dataset.color || '#38bdf8';
  });
});

// Difficulty selection on Start Screen
document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach((b) => {
      b.classList.remove(
        'bg-sky-500/20',
        'border-sky-400',
        'text-white',
        'ring-2',
        'ring-sky-400/50'
      );
      b.classList.add('bg-slate-900/90', 'border-slate-700', 'text-slate-300');
    });
    btn.classList.remove(
      'bg-slate-900/90',
      'border-slate-700',
      'text-slate-300'
    );
    btn.classList.add(
      'bg-sky-500/20',
      'border-sky-400',
      'text-white',
      'ring-2',
      'ring-sky-400/50'
    );
    gameState.difficulty = btn.dataset.diff || 'medium';
  });
});

// Deploy button
document.getElementById('deployBtn')?.addEventListener('click', enterArenaUI);

// HUD weapon slot clicks
[0, 1, 2].forEach((idx) => {
  const el = document.getElementById(`slot-${idx}`);
  if (el) {
    el.addEventListener('click', () => {
      const p = gameState.entities[0];
      if (p) p.selectWeapon(idx);
    });
  }
});

document.getElementById('btnGrenadeHud')?.addEventListener('click', () => {
  const p = gameState.entities[0];
  if (p) p.throwGrenade();
});

// Keyboard & Mouse controls
window.addEventListener('keydown', (e) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT')
    return;
  gameState.keys[e.code] = true;
  if (!gameState.started) return;

  const player = gameState.entities[0];
  if (!player) return;
  if (e.code === 'Digit1') player.selectWeapon(0);
  if (e.code === 'Digit2') player.selectWeapon(1);
  if (e.code === 'Digit3') player.selectWeapon(2);
  if (e.code === 'KeyR') player.startReload();
  if (e.code === 'KeyG' || e.code === 'KeyE') player.throwGrenade();
});

window.addEventListener('keyup', (e) => {
  gameState.keys[e.code] = false;
});

window.addEventListener('mousemove', (e) => {
  gameState.mouse.x = e.clientX;
  gameState.mouse.y = e.clientY;
});

window.addEventListener('mousedown', (e) => {
  if (!gameState.started) return;
  if (e.button === 0) gameState.mouse.leftDown = true;
  if (e.button === 2) gameState.mouse.rightDown = true;
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) gameState.mouse.leftDown = false;
  if (e.button === 2) gameState.mouse.rightDown = false;
});

window.addEventListener('contextmenu', (e) => {
  if (gameState.started) e.preventDefault();
});

window.addEventListener('wheel', (e) => {
  if (!gameState.started) return;
  const player = gameState.entities[0];
  if (!player) return;
  const dir = e.deltaY > 0 ? 1 : -1;
  const next = (player.weaponIndex + dir + WEAPONS.length) % WEAPONS.length;
  player.selectWeapon(next);
});

// Touch controls
const joyZone = document.getElementById('joystickZone');
const joyKnob = document.getElementById('joystickKnob');
if (joyZone && joyKnob) {
  joyZone.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = joyZone.getBoundingClientRect();
      const dx = touch.clientX - (rect.left + rect.width / 2);
      const dy = touch.clientY - (rect.top + rect.height / 2);
      const dist = Math.min(40, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      joyKnob.style.transform = `translate(${Math.cos(ang) * dist}px, ${
        Math.sin(ang) * dist
      }px)`;
      gameState.touch.moveX = (Math.cos(ang) * dist) / 40;
    },
    { passive: false }
  );

  joyZone.addEventListener('touchend', () => {
    joyKnob.style.transform = 'translate(0px, 0px)';
    gameState.touch.moveX = 0;
  });
}

const bindHoldTouch = (id, key) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      gameState.touch[key] = true;
    },
    { passive: false }
  );
  el.addEventListener('touchend', () => {
    gameState.touch[key] = false;
  });
};
bindHoldTouch('btnTouchFire', 'fire');
bindHoldTouch('btnTouchJet', 'jet');

const btnTouchFrag = document.getElementById('btnTouchGrenade');
if (btnTouchFrag) {
  btnTouchFrag.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      const p = gameState.entities[0];
      if (p) p.throwGrenade();
    },
    { passive: false }
  );
}

function refreshTouchVisibility() {
  const autoTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const show = gameState.started && (autoTouch || gameState.touch.forceTouch);
  document.getElementById('touchControls')?.classList.toggle('hidden', !show);
}

document.getElementById('btnToggleTouch')?.addEventListener('click', () => {
  gameState.touch.forceTouch = !gameState.touch.forceTouch;
  refreshTouchVisibility();
});

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!gameState.started) return;
    for (const t of e.touches) {
      if (t.clientX > width * 0.35) {
        gameState.mouse.x = t.clientX;
        gameState.mouse.y = t.clientY;
        break;
      }
    }
  },
  { passive: true }
);

if (DEV?.enabled && DEV?.autoStart) {
  enterArenaUI();
} else {
  initMatch();
}

let lastTime = performance.now();
function gameLoop(now) {
  try {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Number.isFinite(rawDt)
      ? Math.min(0.05, Math.max(0, rawDt))
      : 0.016;

    const allowBots = botsEnabled();
    for (const ent of gameState.entities) {
      if (!gameState.started && ent.isPlayer) continue;
      if (!ent.isPlayer && !allowBots) continue;
      ent.update(dt);
    }
    updateCombatAndWorld(dt);

    const player = gameState.entities[0];
    const camTargetX =
      gameState.started && player && Number.isFinite(player.x)
        ? player.x + player.w / 2
        : 1500;
    const camTargetY =
      gameState.started && player && Number.isFinite(player.y)
        ? player.y + player.h / 2
        : 850;

    if (!Number.isFinite(gameState.camera.x)) gameState.camera.x = camTargetX;
    if (!Number.isFinite(gameState.camera.y)) gameState.camera.y = camTargetY;

    gameState.camera.x +=
      (camTargetX - gameState.camera.x) * Math.min(1, 8 * dt);
    gameState.camera.y +=
      (camTargetY - gameState.camera.y) * Math.min(1, 8 * dt);
    gameState.camera.shake = Math.max(0, gameState.camera.shake - 45 * dt);

    gameState.mouse.worldX = gameState.mouse.x - width / 2 + gameState.camera.x;
    gameState.mouse.worldY =
      gameState.mouse.y - height / 2 + gameState.camera.y;

    renderScene(ctx, width, height, gameState, WEAPONS);
  } catch (err) {
    console.error('Game loop error:', err);
  }
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop); 