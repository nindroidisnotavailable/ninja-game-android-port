import {
  ARENA, PLATFORMS, PICKUPS, SPAWN_POINTS, aabbOverlap,
} from './world.js';
import { DEV } from './devConfig.js';
import { SoundFX } from './audio.js';
import { renderScene } from './renderer.js';
import {
  WEAPONS, WEAPON_ORDER, PARASITE_ORDER, GILLIE_ORDER, CASTELLAN_ORDER,
  LEGACY_WEAPONS, getWeaponByIndex, getWeaponById, weaponsForSlot,
} from './weapons.js';
import {
  createStoneFlowerSpine, loadStoneFlowerLoadout, saveStoneFlowerLoadout,
} from './stoneFlowerSpine.js';
import { damageCrate, updateCrates, initCrates } from './destructible.js';
import { updateProjectiles } from './projectile.js';
import { applyArena, DEV_ARENA, exportArena } from './arena.js';
import { OliveAssets } from './spriteAnimator.js';
import {
  initParasiteState, parasiteOnDamage, parasiteDamageShield,
} from './parasite.js';
import { initGillieState } from './gillie.js';
import {
  initCastellanState, updatePawns, spawnPawn, damagePawn,
} from './castellan.js';

const styleEl = document.createElement('style');
styleEl.textContent = `
  *, *::before, *::after { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
  html, body, #app {
    margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
    background-color: #0b0714; font-family: 'Chakra Petch', system-ui, sans-serif; color: #e2e8f0;
  }
  #gameCanvas { display: block; width: 100%; height: 100%; cursor: crosshair; }
  .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
  .tactical-panel {
    background: rgba(18, 14, 32, 0.86); backdrop-filter: blur(10px);
    border: 1px solid rgba(192, 132, 252, 0.28);
    box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.75), inset 0 0 20px rgba(192, 132, 252, 0.06);
  }
  .btn-cyber {
    background: linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%);
    border: 1px solid #c084fc; box-shadow: 0 0 15px rgba(192, 132, 252, 0.4); transition: all 0.15s ease;
  }
  .btn-cyber:hover {
    transform: translateY(-2px); box-shadow: 0 0 25px rgba(192, 132, 252, 0.75);
    background: linear-gradient(135deg, #8b5cf6 0%, #5b21b6 100%);
  }
  .weapon-slot { transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1); }
  .weapon-slot.active {
    border-color: #c084fc !important; background: rgba(168, 85, 247, 0.24);
    transform: translateY(-4px); box-shadow: 0 4px 15px rgba(192, 132, 252, 0.35);
  }
  @keyframes pulse-red {
    0%, 100% { box-shadow: inset 0 0 0px rgba(239, 68, 68, 0); }
    50% { box-shadow: inset 0 0 65px rgba(239, 68, 68, 0.5); }
  }
  .low-health-vignette { animation: pulse-red 1.2s infinite; }
  .sf-drawer-tab {
    padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 700;
    text-transform: uppercase; cursor: pointer; border: 1px solid rgba(192,132,252,.25);
    background: rgba(15,10,28,.8); color: #cbd5e1;
  }
  .sf-drawer-tab.active { background: rgba(168,85,247,.25); color: #fff; border-color: #c084fc; }
  .dev-tool-btn {
    padding: 5px 9px; border-radius: 8px; font-size: 11px; font-weight: 700;
    text-transform: uppercase; cursor: pointer; background: rgba(18,14,32,.9); color: #e9d5ff;
    border: 1px solid rgba(192,132,252,.35);
  }
  .dev-tool-btn:hover { background: rgba(124,58,237,.45); border-color: #c084fc; }
  .dev-tool-btn.on { background: rgba(124,58,237,.75); color: #fff; border-color: #e9d5ff; }

  #sf-dev.sf-dev {
    position: fixed; top: 56px; right: 12px; width: 340px; max-height: 84vh;
    overflow-y: auto; z-index: 9999; background: rgba(12, 9, 22, 0.96);
    border: 1px solid #c084fc; border-radius: 12px; padding: 12px;
    color: #e2e8f0; font-size: 12px; box-shadow: 0 12px 40px rgba(0,0,0,0.8);
  }
  #sf-dev h4 { margin: 0 0 8px 0; font-size: 14px; color: #d8b4fe; display: flex; justify-content: space-between; }
  #sf-dev section {
    border-top: 1px solid rgba(192,132,252,0.2); padding: 8px 0;
    display: flex; flex-direction: column; gap: 6px;
  }
  #sf-dev label { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  #sf-dev input, #sf-dev select, #sf-dev textarea {
    background: #090614; border: 1px solid #3b3352; color: #fff;
    border-radius: 6px; padding: 3px 6px; font-size: 11px; max-width: 160px;
  }
  #sf-dev textarea { max-width: 100%; width: 100%; }
  #sf-dev button {
    background: #241b35; border: 1px solid #7c3aed; color: #e9d5ff;
    border-radius: 6px; padding: 4px 8px; font-size: 11px; cursor: pointer;
  }
  #sf-dev button.on, #sf-dev button:hover { background: #7c3aed; color: #fff; }
  #sf-dev .sf-grid { display: grid; grid-template-columns: 1fr; gap: 4px; max-height: 220px; overflow-y: auto; padding-right: 4px; }
`;
document.head.appendChild(styleEl);

const app = document.querySelector('#app');
app.innerHTML = `
  <div class="relative w-full h-full overflow-hidden">
    <canvas id="gameCanvas"></canvas>
    <div id="damageOverlay" class="pointer-events-none fixed inset-0 z-10 transition-opacity duration-300 opacity-0"></div>

    <div id="devToolbar" class="fixed top-2 right-2 z-30 flex flex-wrap gap-1.5 justify-end max-w-[95vw]">
      <button id="tbDevPanel" class="dev-tool-btn">Dev Panel (\`)</button>
      <button id="tbSprites" class="dev-tool-btn">Sprites: OFF (V)</button>
      <button id="tbHitboxes" class="dev-tool-btn">Hitboxes (F4)</button>
      <button id="tbBots" class="dev-tool-btn">Bots: OFF (F3)</button>
      <button id="tbInventory" class="dev-tool-btn">Inventory (I)</button>
      <button id="tbRestart" class="dev-tool-btn">Restart (F2)</button>
      <button id="tbTime" class="dev-tool-btn">Time: 1.0x</button>
    </div>

    <div id="hudLayer" class="pointer-events-none fixed inset-0 z-20 hidden flex-col justify-between p-4 sm:p-6">
      <div class="flex items-start justify-between gap-4">
        <div class="tactical-panel rounded-xl px-4 py-2.5 flex items-center gap-4">
          <button id="btnToggleTouch" type="button" class="pointer-events-auto tactical-panel rounded-xl px-3 py-2 text-xs font-bold uppercase tracking-wider text-purple-200 hover:border-purple-400 cursor-pointer">Touch HUD</button>
          <div>
            <div class="text-[10px] uppercase tracking-widest text-slate-400">Kills</div>
            <div id="hudKills" class="text-2xl font-bold text-purple-300 leading-none">0</div>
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

        <div id="killFeed" class="flex flex-col items-end gap-1.5 w-64 mr-2 mt-10"></div>
      </div>

      <div id="reloadIndicator" class="self-center hidden">
        <div class="tactical-panel px-3 py-1 rounded-full text-xs font-bold tracking-wider text-amber-400 uppercase flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span> Reloading...
        </div>
      </div>

      <div class="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4">
        <div class="w-full sm:w-80 space-y-2.5">
          <div class="tactical-panel rounded-xl p-3.5 space-y-2.5">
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
                <span class="text-purple-300">Jetpack Thrust</span>
                <span id="hudFuelText" class="mono text-purple-200">100%</span>
              </div>
              <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
                <div id="hudFuelBar" class="h-full bg-gradient-to-r from-purple-500 to-fuchsia-300 transition-all duration-75" style="width: 100%"></div>
              </div>
            </div>
          </div>

          <div id="parasiteHud" class="tactical-panel rounded-xl p-3.5 space-y-2 hidden">
            <div id="viceHud" class="space-y-2">
              <div>
                <div class="flex justify-between text-xs font-bold uppercase tracking-wider mb-1">
                  <span class="text-lime-300">Parasite Shield</span>
                  <span id="hudShieldText" class="mono text-lime-200">80 / 80</span>
                </div>
                <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
                  <div id="hudShieldBar" class="h-full bg-gradient-to-r from-lime-500 to-emerald-300 transition-all duration-75" style="width: 100%"></div>
                </div>
              </div>
              <div>
                <div class="flex justify-between text-xs font-bold uppercase tracking-wider mb-1">
                  <span class="text-fuchsia-300">Absorbed Damage</span>
                  <span id="hudAbsorbText" class="mono text-fuchsia-200">0 / 220</span>
                </div>
                <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
                  <div id="hudAbsorbBar" class="h-full bg-gradient-to-r from-fuchsia-500 to-rose-300 transition-all duration-75" style="width: 0%"></div>
                </div>
              </div>
              <div class="text-[11px] mono text-slate-300 flex justify-between">
                <span>Imbue punches: <b id="hudImbueState" class="text-fuchsia-300">OFF (F)</b></span>
                <span>Release: <b class="text-rose-300">Q / 3</b></span>
              </div>
            </div>

            <div id="gillieHud" class="space-y-2 hidden">
              <div>
                <div class="flex justify-between text-xs font-bold uppercase tracking-wider mb-1">
                  <span class="text-red-400">Maelstrom Meter</span>
                  <span id="hudMeterText" class="mono text-red-200">0 / 100</span>
                </div>
                <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
                  <div id="hudMeterBar" class="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-75" style="width: 0%"></div>
                </div>
              </div>
              <div class="text-[11px] mono text-red-300">Ult shots: <b id="hudUltShots">0</b></div>
            </div>

            <div id="castellanHud" class="space-y-2 hidden">
              <div>
                <div class="flex justify-between text-xs font-bold uppercase tracking-wider mb-1">
                  <span class="text-amber-200">Material (Captures Only)</span>
                  <span id="hudGmMeterText" class="mono text-amber-100">0 / 100</span>
                </div>
                <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
                  <div id="hudGmMeterBar" class="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all duration-75" style="width: 0%"></div>
                </div>
              </div>
              <div class="flex gap-1 text-[16px] leading-none text-amber-200" id="hudGmPawns"></div>
              <div class="text-[11px] mono text-slate-300">G: Pawn March • Q: Checkmate</div>
            </div>
          </div>
        </div>

        <div class="flex flex-col items-end gap-2 pointer-events-auto">
          <div class="flex items-end gap-2 flex-wrap justify-end">
            <button id="slot-0" type="button" class="weapon-slot active tactical-panel rounded-xl px-3 py-2 text-left min-w-[96px] border border-slate-700 cursor-pointer">
              <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
                <span>[1] PRIMARY</span><span id="ammo-0" class="text-cyan-300">∞</span>
              </div>
              <div id="slotName0" class="text-xs font-bold text-white mt-0.5">Shuriken</div>
              <div id="slotSub0" class="text-[10px] mono text-slate-300 mt-0.5">projectile</div>
            </button>

            <button id="slot-1" type="button" class="weapon-slot tactical-panel rounded-xl px-3 py-2 text-left min-w-[96px] border border-slate-700 cursor-pointer">
              <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
                <span>[2] SECONDARY</span><span id="ammo-1" class="mono text-amber-400">5/5</span>
              </div>
              <div id="slotName1" class="text-xs font-bold text-white mt-0.5">Rail Sniper</div>
              <div id="slotSub1" class="text-[10px] mono text-slate-300 mt-0.5">projectile</div>
            </button>

            <button id="slot-2" type="button" class="weapon-slot tactical-panel rounded-xl px-3 py-2 text-left min-w-[96px] border border-slate-700 cursor-pointer">
              <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
                <span>[3] SPECIAL</span><span class="mono text-purple-300">4/4</span>
              </div>
              <div id="slotName2" class="text-xs font-bold text-white mt-0.5">Firework</div>
              <div id="slotSub2" class="text-[10px] mono text-slate-300 mt-0.5">projectile</div>
            </button>

            <button id="slot-3" type="button" class="weapon-slot tactical-panel rounded-xl px-3 py-2 text-left min-w-[90px] border border-slate-700 cursor-pointer">
              <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold">
                <span>[4] UNARMED</span><span class="mono text-slate-300">∞</span>
              </div>
              <div class="text-xs font-bold text-white mt-0.5">Unarmed</div>
              <div class="text-[10px] mono text-slate-300 mt-0.5">melee</div>
            </button>

            <button id="btnGrenadeHud" type="button" class="tactical-panel rounded-xl px-3 py-2 text-center border border-slate-700 hover:border-amber-400 transition cursor-pointer">
              <div class="text-[10px] text-slate-400 font-bold">[G] FRAG</div>
              <div id="hudGrenades" class="text-lg font-bold text-amber-400 leading-tight mt-0.5">3</div>
            </button>
          </div>

          <div class="tactical-panel rounded-lg px-2 py-1 flex items-center gap-1 text-[10px] font-bold flex-wrap max-w-[520px] justify-end" id="allWeaponStrip"></div>
        </div>
      </div>
    </div>

    <div id="inventoryModal" class="fixed inset-0 z-40 hidden items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div class="tactical-panel max-w-4xl w-full rounded-2xl p-5 border border-purple-400/40 max-h-[90vh] overflow-auto">
        <div class="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
          <div>
            <div class="text-xs font-bold uppercase tracking-widest text-purple-300">Inventory &amp; Loadout</div>
            <h2 class="text-2xl font-bold text-white italic">WEAPON SELECT</h2>
          </div>
          <div class="flex gap-2">
            <button id="invOpenLabBtn" class="px-3 py-1.5 rounded-lg bg-purple-600/30 border border-purple-400 text-xs font-bold text-purple-100 cursor-pointer">Weapon Lab ( \` )</button>
            <button id="closeInvBtn" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold cursor-pointer">Close (I / Esc)</button>
          </div>
        </div>
        <div id="invEquipped" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5"></div>
        <div class="flex gap-2 mb-3 flex-wrap" id="invTabs">
          <button data-slot="primary" class="sf-drawer-tab active">Primary [1]</button>
          <button data-slot="secondary" class="sf-drawer-tab">Secondary [2]</button>
          <button data-slot="special" class="sf-drawer-tab">Special [3]</button>
          <button data-slot="all" class="sf-drawer-tab">All Weapons</button>
        </div>
        <div id="invWeaponGrid" class="grid grid-cols-1 sm:grid-cols-3 gap-3"></div>
      </div>
    </div>

    <div id="sfDrawer" class="fixed inset-0 z-40 hidden items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div class="tactical-panel max-w-4xl w-full rounded-2xl p-5 border border-purple-400/40 max-h-[90vh] overflow-auto">
        <div class="flex items-center justify-between mb-4">
          <div class="flex gap-2">
            <button class="sf-drawer-tab active" data-drawer="character">Character &amp; Class</button>
            <button class="sf-drawer-tab" data-drawer="loadout">Weapon Select (I)</button>
            <button class="sf-drawer-tab" data-drawer="arena">Arena Tools</button>
          </div>
          <button id="closeDrawerBtn" class="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-bold cursor-pointer">Close (Esc)</button>
        </div>
        <div id="drawerBody"></div>
      </div>
    </div>

    <div id="startScreen" class="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0714]/85 backdrop-blur-sm p-4">
      <div class="tactical-panel max-w-2xl w-full rounded-2xl p-6 sm:p-8 border border-purple-400/40 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
          <div>
            <div class="inline-block px-2.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-bold tracking-widest uppercase mb-1">
              Somnus / Quarry Arena Combat
            </div>
            <h1 class="text-4xl sm:text-5xl font-bold tracking-tight text-white italic">
              STONE<span class="text-purple-400">FLOWER</span>
            </h1>
          </div>
          <div class="text-right hidden sm:block">
            <div class="text-xs text-slate-400 uppercase tracking-wider">Prototype Build</div>
            <div class="text-sm font-bold text-emerald-400">DEV SANDBOX READY</div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Operative Callsign</label>
            <input id="playerNameInput" type="text" value="Olive" maxlength="14"
              class="w-full bg-slate-900/90 border border-slate-700 focus:border-purple-400 rounded-lg px-3.5 py-2.5 text-white font-bold outline-none transition">
          </div>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Accent Energy</label>
            <div class="flex gap-2.5 items-center h-[42px]" id="colorPicker">
              <button type="button" data-color="#c084fc" class="color-btn w-8 h-8 rounded-lg bg-purple-400 ring-2 ring-white scale-110 transition cursor-pointer"></button>
              <button type="button" data-color="#38bdf8" class="color-btn w-8 h-8 rounded-lg bg-sky-400 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
              <button type="button" data-color="#f43f5e" class="color-btn w-8 h-8 rounded-lg bg-rose-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
              <button type="button" data-color="#10b981" class="color-btn w-8 h-8 rounded-lg bg-emerald-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
              <button type="button" data-color="#f59e0b" class="color-btn w-8 h-8 rounded-lg bg-amber-500 opacity-75 hover:opacity-100 transition cursor-pointer"></button>
            </div>
          </div>
        </div>

        <div class="mb-5">
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Class</label>
          <div class="grid grid-cols-2 gap-2.5" id="classPicker">
            <button type="button" data-class="human" class="class-btn py-2 px-3 rounded-lg bg-sky-500/20 border border-sky-400 text-white font-bold text-xs uppercase tracking-wider ring-2 ring-sky-400/50 cursor-pointer">Normal Human</button>
            <button type="button" data-class="parasite" class="class-btn py-2 px-3 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider cursor-pointer">Parasite Infected</button>
          </div>
          <div id="parasiteStrainWrap" class="mt-2.5 hidden space-y-2">
            <div class="text-xs font-bold uppercase tracking-wider text-lime-300">Parasite Strain</div>
            <button type="button" data-parasite="melee" class="strain-btn w-full text-left py-2 px-3 rounded-lg bg-lime-500/15 border border-lime-400 text-white font-bold text-xs cursor-pointer">
              Vice — Melee Parasite: Absorb, Punch, Grapple, Unleash
            </button>
            <button type="button" data-parasite="gillie" class="strain-btn w-full text-left py-2 px-3 rounded-lg bg-red-500/15 border border-red-400 text-white font-bold text-xs cursor-pointer">
              Gillie — Artillery Parasite: Recoil Rifle, Bullet View, Maximum Maelstrom
            </button>
            <button type="button" data-parasite="castellan" class="strain-btn w-full text-left py-2 px-3 rounded-lg bg-amber-500/15 border border-amber-400 text-white font-bold text-xs cursor-pointer">
              Castellan — Chess Parasite: Bishop, Knight's Gambit, Checkmate, Pawn March
            </button>
          </div>
        </div>

        <div class="bg-slate-900/70 rounded-xl p-4 border border-slate-800 mb-5">
          <div class="text-xs font-bold uppercase tracking-wider text-purple-300 mb-2">Controls &amp; Dev Keys</div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">A/D</kbd> Move</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">Space</kbd> Jump / Wall-Kick</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">W+D / W+A</kbd> Front / Backflip</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">S</kbd> Prone</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">Shift/RMB</kbd> Jetpack</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">Hold LMB</kbd> Charge Joust</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">T / F</kbd> Ego Blade (Human)</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">B</kbd> Bullet View (Gillie)</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">Q</kbd> Ultimate / Unleash</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">F</kbd> Imbue (Vice)</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">G</kbd> Frag / Pawn March</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">I</kbd> Inventory</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">V</kbd> Sprites Toggle</span>
            <span><kbd class="px-1.5 py-0.5 bg-slate-800 rounded text-purple-300 mono">\`</kbd> Dev Panel</span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button id="deployBtn" type="button" class="btn-cyber w-full py-3.5 rounded-xl text-white font-bold text-base tracking-wider uppercase cursor-pointer">
            Enter Arena
          </button>
          <button id="devQuickBtn" type="button" class="w-full py-3.5 rounded-xl bg-slate-800 border border-purple-400/40 text-purple-200 font-bold text-base tracking-wider uppercase cursor-pointer hover:border-purple-300">
            Dev Sandbox (No Bots)
          </button>
        </div>
      </div>
    </div>
  </div>
`;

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

const normalizeParasiteId = (pid) => (pid === 'grandmaster' ? 'castellan' : (pid || 'melee'));

const gameState = {
  started: false,
  difficulty: 'medium',
  playerName: 'Olive',
  playerColor: '#c084fc',
  playerClass: 'human',
  parasiteId: 'melee',
  characterMode: 'hybrid',
  kills: 0,
  deaths: 0,
  streak: 0,
  camera: { x: 1400, y: 1100, shake: 0, zoom: 1 },
  mouse: {
    x: width / 2, y: height / 2, worldX: 1400, worldY: 1100,
    leftDown: false, rightDown: false,
  },
  touch: { moveX: 0, moveY: 0, jet: false, fire: false, forceTouch: false },
  keys: {},
  entities: [],
  projectiles: [],
  grenades: [],
  pawns: [],
  particles: [],
  ragdolls: [],
  floatingTexts: [],
};

const spine = createStoneFlowerSpine({
  canvas, gameState, sfx, initMatch,
  getWidth: () => width,
  getHeight: () => height,
  spawnParticle, addFloatingText,
  openDesigner: () => openDrawer('character'),
  openWeaponSelect: () => openInventory(),
  setClass: (classId, parasiteId = 'melee') => applyClassToPlayer(classId, normalizeParasiteId(parasiteId)),
  setDifficulty: (diff) => {
    gameState.difficulty = diff;
    const cfg = DIFFICULTY_CONFIG[diff] || DIFFICULTY_CONFIG.medium;
    for (const ent of gameState.entities) {
      if (!ent.isPlayer) {
        ent.maxHp = cfg.hp;
        ent.hp = Math.min(ent.hp ?? cfg.hp, cfg.hp);
      }
    }
  },
});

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
    { dx: 0, dy: 0, color: '#3b2f2f', r: 10 },
    { dx: -8, dy: 14, color: '#1e293b', r: 6 },
    { dx: 8, dy: 14, color: '#334155', r: 6 },
  ];
  for (const p of parts) {
    gameState.ragdolls.push({
      x: cx + p.dx, y: cy + p.dy,
      vx: ninja.vx * 0.6 + (Math.random() - 0.5) * 340,
      vy: ninja.vy * 0.5 - 160 - Math.random() * 160,
      r: p.r, color: p.color, life: 2.2,
    });
  }
}

const DIFFICULTY_CONFIG = {
  easy: { hp: 65, decisionMin: 0.55, decisionRand: 0.55, moveScale: 0.62, jumpChance: 0.15, jetChance: 0.05, wallKickChance: 0.2, fireChance: 0.42, burstMin: 0.18, burstRand: 0.2, leadFactor: 0.0, aimJitter: 0.28, allowSniper: false },
  medium: { hp: 85, decisionMin: 0.35, decisionRand: 0.4, moveScale: 0.82, jumpChance: 0.42, jetChance: 0.28, wallKickChance: 0.6, fireChance: 0.6, burstMin: 0.25, burstRand: 0.3, leadFactor: 0.06, aimJitter: 0.12, allowSniper: true },
  hard: { hp: 100, decisionMin: 0.25, decisionRand: 0.35, moveScale: 1.0, jumpChance: 0.7, jetChance: 0.65, wallKickChance: 1.0, fireChance: 0.75, burstMin: 0.35, burstRand: 0.45, leadFactor: 0.14, aimJitter: 0.0, allowSniper: true },
};

function getOrderFor(ninja) {
  if (!ninja) return WEAPON_ORDER;
  if (ninja.classId === 'parasite') {
    const pid = normalizeParasiteId(ninja.parasiteId);
    if (pid === 'gillie') return GILLIE_ORDER;
    if (pid === 'castellan') return CASTELLAN_ORDER;
    return PARASITE_ORDER;
  }
  return WEAPON_ORDER;
}

function initAmmoFor(ninja) {
  const ammo = {};
  const ids = new Set([
    ...WEAPON_ORDER, ...PARASITE_ORDER, ...GILLIE_ORDER, ...CASTELLAN_ORDER, 'unarmed',
  ]);
  for (const id of ids) {
    const w = WEAPONS[id];
    if (w) ammo[id] = w.magSize;
  }
  return ammo;
}

class Ninja {
  constructor(id, name, color, isPlayer = false, classId = 'human', parasiteId = 'melee') {
    this.id = id;
    this.name = name;
    this.color = color;
    this.isPlayer = isPlayer;
    this.classId = classId;
    this.parasiteId = normalizeParasiteId(parasiteId);

    this.baseW = 28;
    this.baseH = 56;
    this.w = 28;
    this.h = 56;
    this.prone = false;
    this.flipLatch = false;
    this.stunTimer = 0;

    this.sfCharging = false;
    this.sfChargeTime = 0;
    this.sfChargeTarget = 0;
    this.sfJoustDamage = 0;
    this.sfJoustKnockback = 0;
    this.sfJoustSpeed = 0;

    this.x = 1400; this.y = 1100;
    this.vx = 0; this.vy = 0;
    this.grounded = false;
    this.onWall = 0;
    this.coyoteTimer = 0;
    this.wallCoyoteTimer = 0;
    this.lastWallDir = 0;

    this.maxHp = classId === 'parasite' ? 130 : 100;
    this.hp = this.maxHp;
    this.fuel = 100; this.maxFuel = 100;
    this.jetActive = false;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 0;

    this.weaponIndex = 0;
    this.ammo = initAmmoFor(this);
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
    this.scarfNodes = Array.from({ length: 7 }, () => ({ x: this.x, y: this.y - 16 }));

    this.ai = {
      targetId: null, decisionTimer: 0, moveDir: 0, wantJump: false, wantJet: false,
      burstFireTimer: 0, preferredRange: 380 + Math.random() * 250,
    };

    this.spawn();
  }

  spawn() {
    this.prone = false;
    this.w = this.baseW;
    this.h = this.baseH;
    this.stunTimer = 0;
    this.sfCharging = false;
    this.sfChargeTime = 0;

    const pt = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)] || { x: 400, y: 1450 };
    this.x = pt.x + (Math.random() * 40 - 20);
    this.y = pt.y - this.h;
    this.vx = 0; this.vy = 0;
    this.hp = this.maxHp;
    this.fuel = this.maxFuel;
    this.ammo = initAmmoFor(this);
    this.reloadTimer = 0;
    this.burstQueue = 0;
    this.grenades = 3;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 1.2;
    this.scarfNodes = Array.from({ length: 7 }, () => ({ x: this.x + this.w / 2, y: this.y + 14 }));
    for (let i = 0; i < 12; i++) {
      spawnParticle(
        this.x + this.w / 2, this.y + this.h / 2,
        (Math.random() - 0.5) * 280, (Math.random() - 0.5) * 280,
        this.color, 0.4, 4.5
      );
    }
    if (this.classId === 'parasite' && normalizeParasiteId(this.parasiteId) === 'melee') {
      this.shield = this.maxShield || 80;
    }
  }

  isSemiAutoWeapon() {
    const w = this.getActiveSFWeapon();
    return Boolean(w?.semiAuto);
  }

  setProne(want) {
    if (!this.alive || (this.stunTimer || 0) > 0) return;
    if ((this.sfJoustTimer || 0) > 0 || (this.sfShieldTimer || 0) > 0) return;
    if (want && this.sfCharging) return;
    if (want === this.prone) return;

    const feetY = this.y + this.h;
    const centerX = this.x + this.w / 2;

    if (want) {
      this.prone = true;
      this.w = 44; this.h = 24;
      this.x = centerX - this.w / 2;
      this.y = feetY - this.h;
      if (this.vy > 180) this.vy = 180;
    } else {
      const standW = this.baseW;
      const standH = this.baseH;
      const standX = centerX - standW / 2;
      const standY = feetY - standH;
      let blocked = false;
      for (const p of PLATFORMS) {
        if (p.alive === false) continue;
        if (aabbOverlap(standX, standY, standW, standH, p.x, p.y, p.w, p.h)) { blocked = true; break; }
      }
      if (blocked) return;
      this.prone = false;
      this.w = standW; this.h = standH;
      this.x = standX; this.y = standY;
    }
  }

  getActiveSFWeapon() {
    const id = this.sfWeaponId || this.sfLoadout?.primary || 'shuriken';
    return WEAPONS[id] || WEAPONS.shuriken || WEAPONS.unarmed;
  }

  selectWeapon(idx) {
    const order = getOrderFor(this);
    if (idx < 0 || idx >= order.length) return;
    if (this.sfCharging) this.cancelCharge();
    this.weaponIndex = idx;
    this.sfWeaponId = order[idx];
    this.burstQueue = 0;
    this.reloadTimer = 0;
    if (this.isPlayer) updateWeaponHUD();
  }

  pickBotWeapon(cfg, dist) {
    const diff = gameState.difficulty;
    const targetDmg = diff === 'easy' ? 15 : diff === 'hard' ? 65 : 35;

    const candidates = WEAPON_ORDER
      .map((id) => WEAPONS[id])
      .filter((w) => w && !w.parasiteOnly && w.kind !== 'ego');

    let total = 0;
    const weighted = candidates.map((w) => {
      let dmg = w.damage || 10;
      if (w.id === 'shotgun') dmg = 28;
      if (w.id === 'unarmed') dmg = 8;
      if (w.id === 'shield') dmg = 30;

      let distWeight = 1;
      if (w.id === 'sniper') distWeight = dist > 550 ? 2.2 : 0.15;
      else if (w.id === 'rifle' || w.id === 'revolver' || w.id === 'firework') distWeight = dist > 260 ? 1.5 : 0.5;
      else if (w.id === 'shotgun') distWeight = dist < 420 ? 1.8 : 0.2;
      else if (w.id === 'bell' || w.id === 'spear' || w.id === 'shield' || w.id === 'unarmed') distWeight = dist < 380 ? 1.6 : 0.25;

      const dmgWeight = Math.exp(-Math.pow((dmg - targetDmg) / 28, 2)) + 0.08;
      const weight = Math.max(0.01, dmgWeight * distWeight);
      total += weight;
      return { w, weight };
    });

    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.weight;
      if (r <= 0) {
        const idx = WEAPON_ORDER.indexOf(item.w.id);
        if (idx >= 0) this.selectWeapon(idx);
        return;
      }
    }
    this.selectWeapon(0);
  }

  startReload() {
    const w = this.getActiveSFWeapon();
    if (w.magSize === Infinity || this.reloadTimer > 0) return;
    this.reloadTimer = w.reloadTime || 1.2;
  }

  throwGrenade() {
    if (!this.alive || this.grenades <= 0 || (this.stunTimer || 0) > 0) return;
    this.grenades--;
    if (this.classId === 'parasite' && normalizeParasiteId(this.parasiteId) === 'castellan') {
      spawnPawn(this, gameState, { spawnParticle });
      if (this.isPlayer) updateWeaponHUD();
      return;
    }
    const cx = this.x + this.w / 2;
    const cy = this.y + Math.min(20, this.h * 0.5);
    const speed = 780;
    gameState.grenades.push({
      ownerId: this.id,
      x: cx + Math.cos(this.aimAngle) * 18,
      y: cy + Math.sin(this.aimAngle) * 18,
      vx: Math.cos(this.aimAngle) * speed + this.vx * 0.35,
      vy: Math.sin(this.aimAngle) * speed - 140 + this.vy * 0.2,
      fuse: 1.45, radius: 8, rot: 0,
    });
    if (this.isPlayer) updateWeaponHUD();
  }

  beginJoustCharge() {
    if (!this.alive || this.sfCharging || (this.sfCooldown || 0) > 0 || (this.stunTimer || 0) > 0) return false;
    const spec = this.getActiveSFWeapon();
    if (spec.kind !== 'joust') return false;
    if ((this.sfJoustTimer || 0) > 0 || (this.sfShieldTimer || 0) > 0) return false;

    this.setProne(false);
    this.sfCharging = true;
    this.sfChargeTime = 0;

    if (this.isPlayer) this.sfChargeTarget = 0;
    else {
      const diff = gameState.difficulty;
      const base = diff === 'easy' ? 1.3 : diff === 'hard' ? 3.6 : 2.4;
      this.sfChargeTarget = base + Math.random() * 0.8;
    }
    return true;
  }

  cancelCharge() {
    if (!this.sfCharging) return;
    this.sfCharging = false;
    this.sfChargeTime = 0;
    this.sfCooldown = Math.max(this.sfCooldown || 0, 0.5);
  }

  releaseJoustCharge() {
    if (!this.sfCharging) return;
    const spec = this.getActiveSFWeapon();
    const maxC = spec.chargeMax && spec.chargeMax > 0 ? spec.chargeMax : 5;
    const minC = spec.chargeMin && spec.chargeMin > 0 ? spec.chargeMin : 1;
    const t = this.sfChargeTime || 0;
    this.sfCharging = false;
    this.sfChargeTime = 0;
    if (t < minC) { this.sfCooldown = Math.max(this.sfCooldown || 0, 0.5); return; }
    const strength = Math.max(0.2, Math.min(1, t / maxC));
    spine.fireStoneFlowerWeapon(this, strength);
  }

  updateCharge(dt) {
    if (!this.sfCharging) return;
    if (!this.alive || (this.stunTimer || 0) > 0) { this.cancelCharge(); return; }
    const spec = this.getActiveSFWeapon();
    if (spec.kind !== 'joust') { this.cancelCharge(); return; }
    const maxC = spec.chargeMax && spec.chargeMax > 0 ? spec.chargeMax : 5;
    this.sfChargeTime = Math.min(maxC, (this.sfChargeTime || 0) + dt);
    if (this.isPlayer) {
      const holding = gameState.mouse.leftDown || gameState.touch.fire;
      if (!holding) this.releaseJoustCharge();
    } else {
      const target = this.sfChargeTarget || 2;
      if (this.sfChargeTime >= target) this.releaseJoustCharge();
    }
  }

  tryFire() {
    if (!this.alive || this.reloadTimer > 0 || this.fireCooldown > 0) return;
    if ((this.stunTimer || 0) > 0) return;

    const w = this.getActiveSFWeapon();
    if (w.kind === 'joust') {
      if (!this.sfCharging && (this.sfCooldown || 0) <= 0) this.beginJoustCharge();
      return;
    }

    if ((this.sfCooldown || 0) > 0) return;

    const isMagWeapon = w.magSize !== Infinity;
    if (isMagWeapon) {
      if ((this.ammo[w.id] ?? w.magSize) <= 0) {
        this.startReload();
        return;
      }
    }

    const fired = spine.fireStoneFlowerWeapon(this);
    if (fired) {
      this.fireCooldown = w.fireRate ?? 0.3;
      if (isMagWeapon) {
        this.ammo[w.id] = Math.max(0, (this.ammo[w.id] ?? w.magSize) - 1);
        if (this.ammo[w.id] === 0) this.startReload();
        if (this.isPlayer) updateWeaponHUD();
      }
    }
  }

  takeDamage(amount, attackerId) {
    if (!this.alive || this.invulnTimer > 0) return;
    if (this.isPlayer && DEV?.enabled && DEV?.invincible) return;

    const attacker = gameState.entities.find((e) => e.id === attackerId);
    if (attacker && attacker.classId === 'parasite' && normalizeParasiteId(attacker.parasiteId) === 'gillie') {
      attacker.gillieMeter = Math.min(100, (attacker.gillieMeter || 0) + amount * 0.12);
    }

    if (this.classId === 'parasite' && normalizeParasiteId(this.parasiteId) === 'melee') {
      parasiteOnDamage(this, amount);
      amount = parasiteDamageShield(this, amount);
    }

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
    this.stunTimer = 0;
    this.sfCharging = false;
    this.sfChargeTime = 0;

    const attacker = gameState.entities.find((e) => e.id === attackerId);
    const killerName = attacker ? attacker.name : 'Arena Hazard';
    addKillFeed(killerName, this.name, attacker && attacker.isPlayer, this.isPlayer);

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

    if (attacker && attacker.classId === 'parasite') {
      const apid = normalizeParasiteId(attacker.parasiteId);
      if (apid === 'gillie') {
        attacker.gillieMeter = Math.min(100, (attacker.gillieMeter || 0) + 15);
      } else if (apid === 'castellan') {
        attacker.gmMeter = Math.min(100, (attacker.gmMeter || 0) + 34);
        addFloatingText(attacker.x + attacker.w / 2, attacker.y - 20, 'CAPTURE!', '#eab308');
      }
    }

    spawnRagdoll(this);
    for (let i = 0; i < 24; i++) {
      spawnParticle(
        this.x + this.w / 2, this.y + this.h / 2,
        (Math.random() - 0.5) * 520, (Math.random() - 0.5) * 520 - 120,
        this.color, 0.6, 5
      );
    }
    sfx.playExplosion(0.22);
  }

  updateAI(dt) {
    const stunned = (this.stunTimer || 0) > 0;
    const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
    this.ai.decisionTimer -= dt;
    let nearest = null, bestDist = Infinity;

    for (const other of gameState.entities) {
      if (other.id === this.id || !other.alive) continue;
      const d = Math.hypot(other.x - this.x, other.y - this.y);
      if (d < bestDist) { bestDist = d; nearest = other; }
    }

    if (!stunned && !this.sfCharging && this.ai.decisionTimer <= 0) {
      this.ai.decisionTimer = cfg.decisionMin + Math.random() * cfg.decisionRand;
      if (nearest) {
        const dx = nearest.x - this.x;
        if (Math.abs(dx) > this.ai.preferredRange + 80) this.ai.moveDir = Math.sign(dx) * cfg.moveScale;
        else if (Math.abs(dx) < this.ai.preferredRange - 90) this.ai.moveDir = -Math.sign(dx) * cfg.moveScale;
        else this.ai.moveDir = (Math.random() < 0.5 ? -1 : 1) * cfg.moveScale;

        this.ai.wantJump = nearest.y < this.y - 70 && Math.random() < cfg.jumpChance;
        this.ai.wantJet = nearest.y < this.y - 140 && this.fuel > 35 && Math.random() < cfg.jetChance;
        if (bestDist < 850 && Math.random() < cfg.fireChance) {
          this.ai.burstFireTimer = cfg.burstMin + Math.random() * cfg.burstRand;
          this.pickBotWeapon(cfg, bestDist);
        }
      } else {
        this.ai.moveDir = (Math.random() < 0.5 ? -1 : 1) * cfg.moveScale;
        this.ai.wantJump = Math.random() < 0.2;
      }
    }

    let moveX = stunned ? 0 : this.ai.moveDir;
    let jumpPressed = stunned ? false : this.ai.wantJump;
    this.ai.wantJump = false;
    const jetPressed = !stunned && this.ai.wantJet && this.fuel > 15;

    if (!stunned && this.onWall !== 0 && !this.grounded && this.vy > 40 && Math.random() < cfg.wallKickChance) {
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

    if (!stunned && this.ai.burstFireTimer > 0) {
      this.ai.burstFireTimer -= dt;
      this.tryFire();
    }

    this.applyMovementAndPhysics(dt, moveX, jumpPressed, jetPressed);
  }

  updatePlayer(dt) {
    const stunned = (this.stunTimer || 0) > 0;

    let moveX = 0;
    if (!stunned) {
      if (gameState.keys['KeyA'] || gameState.keys['ArrowLeft']) moveX -= 1;
      if (gameState.keys['KeyD'] || gameState.keys['ArrowRight']) moveX += 1;
      if (Math.abs(gameState.touch.moveX) > 0.15) moveX = gameState.touch.moveX;
    }

    const up = !stunned && Boolean(gameState.keys['KeyW'] || gameState.keys['ArrowUp']);
    const left = !stunned && Boolean(gameState.keys['KeyA'] || gameState.keys['ArrowLeft']);
    const right = !stunned && Boolean(gameState.keys['KeyD'] || gameState.keys['ArrowRight']);
    const wantProne = !stunned && !this.sfCharging && Boolean(gameState.keys['KeyS'] || gameState.keys['ArrowDown']);

    this.setProne(wantProne);

    const jumpPressed = !stunned && Boolean(gameState.keys['Space']);
    const jetPressed = !stunned && !this.prone && !this.sfCharging && Boolean(
      gameState.keys['ShiftLeft'] || gameState.keys['ShiftRight'] ||
      gameState.mouse.rightDown || gameState.touch.jet
    );

    if (!stunned) {
      if (up && right && !this.flipLatch) {
        this.flipLatch = true; this.setProne(false);
        spine.triggerFrontflip(this, 1);
      } else if (up && left && !this.flipLatch) {
        this.flipLatch = true; this.setProne(false);
        spine.triggerBackflip(this, -1);
      }
      if (!(up && (left || right))) this.flipLatch = false;
    } else {
      this.flipLatch = false;
    }

    const cx = this.x + this.w / 2;
    const cy = this.y + this.h * 0.42;
    this.aimAngle = Math.atan2(gameState.mouse.worldY - cy, gameState.mouse.worldX - cx);

    if (!stunned && (gameState.mouse.leftDown || gameState.touch.fire)) {
      const w = this.getActiveSFWeapon();
      if (!w?.semiAuto) this.tryFire();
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
    if (overlay) overlay.classList.toggle('low-health-vignette', this.hp < 35 && this.alive);
  }

  applyMovementAndPhysics(dt, moveX, jumpPressed, jetPressed) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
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
        const w = this.getActiveSFWeapon();
        if (w.magSize !== Infinity) this.ammo[w.id] = w.magSize;
        if (this.isPlayer) updateWeaponHUD();
      }
    }

    if (this.burstQueue > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) { this.burstQueue--; this.burstTimer = 0.08; }
    }

    if (this.gmKnightDash) return;

    const jousting = (this.sfJoustTimer || 0) > 0;
    const shieldDashing = (this.sfShieldTimer || 0) > 0;
    const dashing = jousting || shieldDashing;
    const charging = this.sfCharging && !dashing;

    if (jousting) {
      const spec = WEAPONS[this.sfWeaponId] || WEAPONS.spear;
      const ang = this.sfJoustAngle || 0;
      const spd = this.sfJoustSpeed || spec.speed || 2600;
      this.vx = Math.cos(ang) * spd;
      this.vy = Math.sin(ang) * spd;
      this.facing = Math.cos(ang) >= 0 ? 1 : -1;
    } else if (shieldDashing) {
      const spec = WEAPONS[this.sfWeaponId] || WEAPONS.shield;
      const ang = this.sfShieldAngle || 0;
      const spd = spec.speed ?? 980;
      this.vx = Math.cos(ang) * spd;
      this.vy = Math.sin(ang) * spd * 0.25;
      this.facing = Math.cos(ang) >= 0 ? 1 : -1;
    }

    if (!dashing) {
      this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;

      if (this.grounded) this.coyoteTimer = 0.1;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.onWall !== 0) { this.wallCoyoteTimer = 0.12; this.lastWallDir = this.onWall; }
      else this.wallCoyoteTimer = Math.max(0, this.wallCoyoteTimer - dt);

      const stunned = (this.stunTimer || 0) > 0;
      const accel = stunned ? 0 : charging ? 1050 : this.prone ? 1500 : this.grounded ? 3400 : 2200;
      const maxSpeed = charging ? 140 : this.prone ? 185 : 490;

      if (Math.abs(moveX) > 0.05) {
        this.vx += moveX * accel * dt;
        if (Math.abs(this.vx) > maxSpeed && Math.sign(this.vx) === Math.sign(moveX)) {
          this.vx += (Math.sign(moveX) * maxSpeed - this.vx) * 8 * dt;
        }
      } else {
        const damping = this.grounded ? 0.0006 : 0.16;
        this.vx *= Math.pow(damping, dt);
      }

      if (jumpPressed && !this.prone && !charging) {
        if (this.coyoteTimer > 0) {
          this.vy = -660; this.grounded = false; this.coyoteTimer = 0; sfx.playJump();
        } else if (this.wallCoyoteTimer > 0 && this.lastWallDir !== 0) {
          this.vy = -620; this.vx = -this.lastWallDir * 540; this.wallCoyoteTimer = 0; sfx.playJump();
        }
      }

      this.jetActive = jetPressed && this.fuel > 0 && !this.prone && !charging;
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
            Math.random() > 0.35 ? '#c084fc' : '#fb923c', 0.22, 4.5
          );
        }
      } else {
        const regenRate = this.grounded ? 48 : 16;
        this.fuel = Math.min(this.maxFuel, this.fuel + regenRate * dt);
      }

      this.vy += ARENA.gravity * dt;

      if (this.onWall !== 0 && !this.grounded && this.vy > 150 && !this.jetActive) this.vy = 150;
    } else {
      this.jetActive = false;
    }

    this.x += this.vx * dt;
    this.onWall = 0;
    for (const p of PLATFORMS) {
      if (p.alive === false) continue;
      if (aabbOverlap(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) { this.x = p.x - this.w; this.onWall = 1; }
        else if (this.vx < 0) { this.x = p.x + p.w; this.onWall = -1; }
        this.vx = 0;
      }
    }

    this.y += this.vy * dt;
    this.grounded = false;
    for (const p of PLATFORMS) {
      if (p.alive === false) continue;
      if (aabbOverlap(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vy > 0) { this.y = p.y - this.h; this.grounded = true; }
        else if (this.vy < 0) { this.y = p.y + p.h; }
        this.vy = 0;
      }
    }

    if (this.grounded && Math.abs(this.vx) > 25) this.runCycle += Math.abs(this.vx) * dt * 0.032;
    else this.runCycle = 0;
    this.bodyLean += (this.vx * 0.00032 - this.bodyLean) * 14 * dt;

    const anchorX = this.x + this.w / 2 - this.facing * 5;
    const anchorY = this.y + 15;
    if (this.scarfNodes[0]) {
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
  }

  update(dt) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.spawn();
      return;
    }
    if (this.isPlayer) this.updatePlayer(dt);
    else this.updateAI(dt);
    this.updateCharge(dt);
  }
}

function explodeFirework(p) {
  const radius = p.radius || 135;
  sfx.playFirework?.();
  gameState.camera.shake = Math.max(gameState.camera.shake, 10);

  for (let i = 0; i < 42; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 100 + Math.random() * 520;
    spawnParticle(
      p.x, p.y,
      Math.cos(ang) * spd, Math.sin(ang) * spd - 60,
      ['#ff7a3d', '#facc15', '#f43f5e', '#c084fc'][i % 4],
      0.45 + Math.random() * 0.3, 5 + Math.random() * 5
    );
  }

  spine.damageCratesAt(p.x, p.y, radius, 70, p.ownerId, 620);

  for (const pw of gameState.pawns || []) {
    if (!pw.alive || pw.ownerId === p.ownerId) continue;
    if (Math.hypot(pw.x + pw.w / 2 - p.x, pw.y + pw.h / 2 - p.y) <= radius) {
      damagePawn(pw, 30);
    }
  }

  for (const ent of gameState.entities) {
    if (!ent.alive) continue;
    const cx = ent.x + ent.w / 2;
    const cy = ent.y + ent.h / 2;
    const dist = Math.hypot(cx - p.x, cy - p.y);
    if (dist < radius) {
      const falloff = 1 - dist / radius;
      const dmg = Math.round((p.damage || 46) * falloff);
      const pushAng = Math.atan2(cy - p.y, cx - p.x);
      ent.vx += Math.cos(pushAng) * 520 * falloff;
      ent.vy += Math.sin(pushAng) * 520 * falloff - 160 * falloff;
      if (dmg > 4) {
        ent.takeDamage(dmg, p.ownerId);
        addFloatingText(cx, ent.y - 10, `-${dmg}`, '#fb923c');
      }
    }
  }
}

function explodeGrenade(g) {
  sfx.playExplosion(0.35);
  gameState.camera.shake = Math.max(gameState.camera.shake, 14);
  for (let i = 0; i < 36; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 120 + Math.random() * 520;
    spawnParticle(
      g.x, g.y,
      Math.cos(ang) * spd, Math.sin(ang) * spd - 80,
      i % 2 === 0 ? '#f97316' : '#facc15',
      0.45 + Math.random() * 0.25, 6 + Math.random() * 5
    );
  }

  const blastRadius = 175;
  spine.damageCratesAt(g.x, g.y, blastRadius, 90, g.ownerId, 720);

  for (const pw of gameState.pawns || []) {
    if (!pw.alive || pw.ownerId === g.ownerId) continue;
    if (Math.hypot(pw.x + pw.w / 2 - g.x, pw.y + pw.h / 2 - g.y) <= blastRadius) {
      damagePawn(pw, 40);
    }
  }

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
  updateCrates(PLATFORMS, dt);

  for (const pk of PICKUPS) {
    if (!pk.active) {
      pk.respawnTimer -= dt;
      if (pk.respawnTimer <= 0) pk.active = true;
      continue;
    }
    for (const ent of gameState.entities) {
      if (!ent.alive) continue;
      if (aabbOverlap(ent.x, ent.y, ent.w, ent.h, pk.x - 16, pk.y - 16, 32, 32)) {
        if (pk.type === 'health' && ent.hp < ent.maxHp) {
          ent.hp = Math.min(ent.maxHp, ent.hp + 45);
          pk.active = false; pk.respawnTimer = 12;
          if (ent.isPlayer) sfx.playPickup?.();
          addFloatingText(ent.x + ent.w / 2, ent.y - 12, '+45 HP', '#34d399');
        } else if (pk.type === 'fuel' && ent.fuel < ent.maxFuel) {
          ent.fuel = ent.maxFuel;
          ent.grenades = Math.min(3, ent.grenades + 1);
          pk.active = false; pk.respawnTimer = 10;
          if (ent.isPlayer) { sfx.playPickup?.(); updateWeaponHUD(); }
          addFloatingText(ent.x + ent.w / 2, ent.y - 12, 'FULL THRUST', '#c084fc');
        }
      }
    }
  }

  updateProjectiles(gameState.projectiles, dt, PLATFORMS, gameState.entities, {
    damageCrate,
    explodeFirework,
    spawnParticle,
    sfx,
    addFloatingText,
    pawns: gameState.pawns,
    damagePawn,
  });

  updatePawns(gameState, dt, { spawnParticle, sfx });

  for (let i = gameState.grenades.length - 1; i >= 0; i--) {
    const g = gameState.grenades[i];
    g.fuse -= dt;
    g.vy += ARENA.gravity * 0.85 * dt;
    g.rot += g.vx * 0.015 * dt;

    g.x += g.vx * dt;
    for (const p of PLATFORMS) {
      if (p.alive === false) continue;
      if (aabbOverlap(g.x - g.radius, g.y - g.radius, g.radius * 2, g.radius * 2, p.x, p.y, p.w, p.h)) {
        g.x -= g.vx * dt; g.vx *= -0.58;
      }
    }

    g.y += g.vy * dt;
    for (const p of PLATFORMS) {
      if (p.alive === false) continue;
      if (aabbOverlap(g.x - g.radius, g.y - g.radius, g.radius * 2, g.radius * 2, p.x, p.y, p.w, p.h)) {
        g.y -= g.vy * dt; g.vy *= -0.52; g.vx *= 0.82;
      }
    }

    if (Math.random() < 0.5) {
      spawnParticle(g.x, g.y, (Math.random() - 0.5) * 40, -30, '#f59e0b', 0.22, 3);
    }

    if (g.fuse <= 0) {
      explodeGrenade(g);
      gameState.grenades.splice(i, 1);
    }
  }

  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const pt = gameState.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.15, dt); pt.vy *= Math.pow(0.15, dt);
    pt.life -= dt;
    if (pt.life <= 0) gameState.particles.splice(i, 1);
  }

  for (let i = gameState.ragdolls.length - 1; i >= 0; i--) {
    const r = gameState.ragdolls[i];
    r.vy += ARENA.gravity * dt;
    r.x += r.vx * dt; r.y += r.vy * dt;
    for (const p of PLATFORMS) {
      if (p.alive === false) continue;
      if (r.x + r.r > p.x && r.x - r.r < p.x + p.w && r.y + r.r > p.y && r.y - r.r < p.y + p.h) {
        r.y = p.y - r.r; r.vy *= -0.4; r.vx *= 0.75;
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

function setText(id, txt) {
  const el = document.getElementById(id);
  if (el) el.textContent = txt;
}

function updateWeaponHUD() {
  const player = gameState.entities[0];
  if (!player) return;

  const l = player.sfLoadout || loadStoneFlowerLoadout();
  const slotWeapons = [
    WEAPONS[l.primary] || WEAPONS.shuriken,
    WEAPONS[l.secondary] || WEAPONS.sniper,
    WEAPONS[l.special] || WEAPONS.firework,
    WEAPONS.unarmed,
  ];

  for (let i = 0; i < 4; i++) {
    const el = document.getElementById(`slot-${i}`);
    if (el) el.classList.toggle('active', player.sfWeaponId === slotWeapons[i]?.id);
  }

  setText('slotName0', slotWeapons[0].name);
  setText('slotSub0', slotWeapons[0].kind);
  setText('slotName1', slotWeapons[1].name);
  setText('slotSub1', slotWeapons[1].kind);
  setText('slotName2', slotWeapons[2].name);
  setText('slotSub2', slotWeapons[2].kind);

  const activeW = player.getActiveSFWeapon();
  if (activeW.magSize !== Infinity) {
    setText('ammo-0', `${player.ammo[activeW.id] ?? activeW.magSize}/${activeW.magSize}`);
  } else if (activeW.id === 'parasite_grapple') {
    setText('ammo-0', 'GRAPPLE');
  } else if (activeW.id === 'parasite_release') {
    setText('ammo-0', `${Math.round(player.absorbed || 0)}`);
  } else if (activeW.id === 'parasite_punch') {
    setText('ammo-0', player.imbueMode ? 'IMBUE' : '∞');
  } else if (activeW.id === 'gillie_ultimate') {
    setText('ammo-0', `${player.gillieUltShots || 0}`);
  } else if (activeW.id === 'checkmate') {
    setText('ammo-0', `${Math.floor(player.gmMeter || 0)}%`);
  } else if (activeW.id === 'knight') {
    setText('ammo-0', 'L-JUMP');
  } else {
    setText('ammo-0', activeW.kind === 'joust' ? 'CHARGE' : '∞');
  }

  const secW = WEAPONS[l.secondary];
  if (secW && secW.magSize !== Infinity) {
    setText('ammo-1', `${player.ammo[secW.id] ?? secW.magSize}/${secW.magSize}`);
  } else {
    setText('ammo-1', '∞');
  }

  setText('hudGrenades', `${player.grenades}`);

  document.querySelectorAll('#allWeaponStrip [data-qw]').forEach((b) => {
    const active = b.dataset.qw === player.sfWeaponId;
    b.classList.toggle('bg-purple-600/50', active);
    b.classList.toggle('border-purple-300', active);
  });
}

function updateParasiteHUD() {
  const p = gameState.entities[0];
  const el = document.getElementById('parasiteHud');
  if (!el) return;
  const isPara = p && p.classId === 'parasite';
  el.classList.toggle('hidden', !isPara);
  if (!isPara) return;

  const pid = normalizeParasiteId(p.parasiteId);
  const isGillie = pid === 'gillie';
  const isCastellan = pid === 'castellan';
  const viceHud = document.getElementById('viceHud');
  const gillieHud = document.getElementById('gillieHud');
  const gmHud = document.getElementById('castellanHud');

  if (viceHud) viceHud.classList.toggle('hidden', isGillie || isCastellan);
  if (gillieHud) gillieHud.classList.toggle('hidden', !isGillie);
  if (gmHud) gmHud.classList.toggle('hidden', !isCastellan);

  if (isGillie) {
    setText('hudMeterText', `${Math.floor(p.gillieMeter || 0)} / 100`);
    setText('hudUltShots', String(p.gillieUltShots || 0));
    const bar = document.getElementById('hudMeterBar');
    if (bar) bar.style.width = `${Math.min(100, p.gillieMeter || 0)}%`;
    return;
  }

  if (isCastellan) {
    const meter = Math.min(100, p.gmMeter || 0);
    setText('hudGmMeterText', `${Math.floor(meter)} / 100`);
    const bar = document.getElementById('hudGmMeterBar');
    if (bar) bar.style.width = `${meter}%`;
    const pawnsEl = document.getElementById('hudGmPawns');
    if (pawnsEl) {
      const filled = Math.floor(meter / 12.5);
      pawnsEl.textContent = '♟'.repeat(Math.min(8, filled)) + '♙'.repeat(Math.max(0, 8 - filled));
    }
    return;
  }

  const sh = Math.max(0, Math.round(p.shield || 0));
  const msh = p.maxShield || 80;
  const ab = Math.max(0, Math.round(p.absorbed || 0));
  const mab = p.maxAbsorbed || 220;

  setText('hudShieldText', `${sh} / ${msh}`);
  setText('hudAbsorbText', `${ab} / ${mab}`);
  setText('hudImbueState', p.imbueMode ? 'ON (F)' : 'OFF (F)');

  const sbar = document.getElementById('hudShieldBar');
  if (sbar) sbar.style.width = `${Math.min(100, (sh / msh) * 100)}%`;
  const abar = document.getElementById('hudAbsorbBar');
  if (abar) abar.style.width = `${Math.min(100, (ab / mab) * 100)}%`;
}

function updateScoreHUD() {
  setText('hudKills', String(gameState.kills));
  setText('hudDeaths', String(gameState.deaths));
  setText('hudStreak', String(gameState.streak));
}

function updateDevToolbarUI() {
  const spritesBtn = document.getElementById('tbSprites');
  if (spritesBtn) {
    spritesBtn.textContent = `Sprites: ${DEV.useSprites ? 'ON' : 'OFF'} (V)`;
    spritesBtn.classList.toggle('on', Boolean(DEV.useSprites));
  }
  const hitBtn = document.getElementById('tbHitboxes');
  if (hitBtn) hitBtn.classList.toggle('on', Boolean(DEV.showHitboxes));

  const botsBtn = document.getElementById('tbBots');
  if (botsBtn) {
    botsBtn.textContent = `Bots: ${DEV.bots ? 'ON' : 'OFF'} (F3)`;
    botsBtn.classList.toggle('on', Boolean(DEV.bots));
  }
  const timeBtn = document.getElementById('tbTime');
  if (timeBtn) timeBtn.textContent = `Time: ${(DEV.timeScale ?? 1).toFixed(1)}x`;
}

function flashDamageOverlay() {
  const el = document.getElementById('damageOverlay');
  if (!el) return;
  el.style.boxShadow = 'inset 0 0 85px rgba(244, 63, 94, 0.65)';
  el.style.opacity = '1';
  setTimeout(() => { el.style.opacity = '0'; }, 180);
}

function addKillFeed(killer, victim, killerIsPlayer, victimIsPlayer) {
  const feed = document.getElementById('killFeed');
  if (!feed) return;
  const row = document.createElement('div');
  row.className = 'tactical-panel px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 border border-slate-700/80';
  row.innerHTML = `
    <span class="${killerIsPlayer ? 'text-purple-300' : 'text-slate-200'}">${killer}</span>
    <span class="text-rose-400">⚔</span>
    <span class="${victimIsPlayer ? 'text-rose-400' : 'text-slate-300'}">${victim}</span>
  `;
  feed.prepend(row);
  while (feed.children.length > 4) feed.lastChild.remove();
  setTimeout(() => row.remove(), 4500);
}

function renderWeaponStrip(player) {
  const el = document.getElementById('allWeaponStrip');
  if (!el || !player) return;
  const order = getOrderFor(player);
  el.innerHTML = order.map((id, i) => {
    const keyLabel = i < 9 ? String(i + 1) : i === 9 ? '0' : 'T';
    const w = WEAPONS[id];
    const short = w?.name?.split(' ')[0] || id;
    return `<button data-qw="${id}" class="px-1.5 py-1 rounded bg-slate-900/80 border border-slate-700 hover:border-purple-400 text-slate-200 cursor-pointer">${keyLabel}:${short}</button>`;
  }).join('');

  el.querySelectorAll('[data-qw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = gameState.entities[0];
      if (!p) return;
      const orderNow = getOrderFor(p);
      const idx = orderNow.indexOf(btn.dataset.qw);
      if (idx >= 0) p.selectWeapon(idx);
    });
  });
}

function initMatch() {
  initCrates(PLATFORMS);

  gameState.entities = [];
  gameState.projectiles = [];
  gameState.grenades = [];
  gameState.pawns = [];
  gameState.particles = [];
  gameState.ragdolls = [];
  gameState.floatingTexts = [];
  gameState.kills = 0;
  gameState.deaths = 0;
  gameState.streak = 0;

  const player = new Ninja(
    'player', gameState.playerName, gameState.playerColor, true,
    gameState.playerClass || 'human', normalizeParasiteId(gameState.parasiteId)
  );
  spine.attachNinja(player);
  gameState.entities.push(player);

  if (botsEnabled()) {
    const botProfiles = [
      { name: 'Favian', color: '#f59e0b' },
      { name: 'Abella', color: '#c084fc' },
      { name: 'Ernest', color: '#10b981' },
      { name: 'Kurogane', color: '#f43f5e' },
      { name: 'ZeroPulse', color: '#38bdf8' },
    ];
    botProfiles.forEach((b, idx) => {
      const bot = new Ninja(`bot-${idx}`, b.name, b.color, false, 'human', 'melee');
      const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
      bot.maxHp = cfg.hp;
      bot.hp = cfg.hp;
      spine.attachNinja(bot);
      gameState.entities.push(bot);
    });
  }

  gameState.camera.x = player.x + player.w / 2;
  gameState.camera.y = player.y + player.h / 2;
  gameState.camera.zoom = 1;
  updateScoreHUD();
  renderWeaponStrip(player);
  updateWeaponHUD();
  updateParasiteHUD();
  updateDevToolbarUI();
}

function applyClassToPlayer(classId, parasiteId = 'melee') {
  const pid = normalizeParasiteId(parasiteId);
  gameState.playerClass = classId;
  gameState.parasiteId = pid;
  const p = gameState.entities[0];
  if (!p) return;

  p.classId = classId;
  p.parasiteId = pid;

  if (classId === 'parasite') {
    p.maxHp = 130;
    p.hp = p.maxHp;
    if (pid === 'gillie') {
      p.sfLoadout = {
        primary: 'gillie_sniper', secondary: 'gillie_melee',
        special: 'gillie_ultimate', unarmed: 'unarmed',
      };
      p.sfWeaponId = 'gillie_sniper';
      initGillieState(p);
    } else if (pid === 'castellan') {
      p.sfLoadout = {
        primary: 'bishop', secondary: 'knight',
        special: 'checkmate', unarmed: 'unarmed',
      };
      p.sfWeaponId = 'bishop';
      initCastellanState(p);
    } else {
      p.sfLoadout = {
        primary: 'parasite_punch', secondary: 'parasite_grapple',
        special: 'parasite_release', unarmed: 'unarmed',
      };
      p.sfWeaponId = 'parasite_punch';
      initParasiteState(p);
    }
    p.weaponIndex = 0;
  } else {
    p.maxHp = 100;
    p.hp = Math.min(p.hp, p.maxHp);
    p.sfLoadout = loadStoneFlowerLoadout();
    p.sfWeaponId = p.sfLoadout.primary;
    p.weaponIndex = 0;
  }
  renderWeaponStrip(p);
  updateWeaponHUD();
  updateParasiteHUD();
}

function enterArenaUI(noBots = false) {
  const nameVal = document.getElementById('playerNameInput')?.value.trim();
  gameState.playerName = nameVal || 'Olive';
  gameState.started = true;
  if (noBots) DEV.bots = false;

  sfx.init();
  initMatch();

  document.getElementById('startScreen')?.classList.add('hidden');
  const hud = document.getElementById('hudLayer');
  hud?.classList.remove('hidden');
  hud?.classList.add('flex');
  refreshTouchVisibility();
}

// ---------------- INVENTORY ----------------
const invModal = document.getElementById('inventoryModal');
let invSlotTab = 'primary';

function openInventory() {
  invModal?.classList.remove('hidden');
  invModal?.classList.add('flex');
  renderInventory();
}
function closeInventory() {
  invModal?.classList.add('hidden');
  invModal?.classList.remove('flex');
}

function renderInventory() {
  const l = loadStoneFlowerLoadout();
  const equippedEl = document.getElementById('invEquipped');
  if (equippedEl) {
    const items = [
      { label: '[1] Primary', w: WEAPONS[l.primary] || WEAPONS.shuriken },
      { label: '[2] Secondary', w: WEAPONS[l.secondary] || WEAPONS.sniper },
      { label: '[3] Special', w: WEAPONS[l.special] || WEAPONS.firework },
      { label: '[4] Unarmed', w: WEAPONS.unarmed },
    ];
    equippedEl.innerHTML = items.map((it) => `
      <div class="tactical-panel rounded-xl p-3 border ${it.w ? 'border-purple-400/50' : 'border-slate-700'}">
        <div class="text-[10px] uppercase text-purple-300 font-bold">${it.label}</div>
        <div class="text-sm font-bold text-white mt-0.5">${it.w?.name || 'None'}</div>
        <div class="text-[11px] mono text-slate-400">${it.w?.kind || ''} • dmg ${it.w?.damage ?? '-'}</div>
      </div>`).join('');
  }

  document.querySelectorAll('#invTabs .sf-drawer-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.slot === invSlotTab);
  });

  const grid = document.getElementById('invWeaponGrid');
  if (!grid) return;

  const all = Object.values(WEAPONS).filter((w) => !w.parasiteOnly);
  let list;
  if (invSlotTab === 'all') list = WEAPON_ORDER.map((id) => WEAPONS[id]).filter(Boolean);
  else if (invSlotTab === 'special') list = all.filter((w) => ['spear', 'bell', 'firework', 'unarmed', 'shield'].includes(w.id) || w.kind === 'joust' || w.kind === 'shield');
  else list = all.filter((w) => w.slot === invSlotTab || w.slot === 'both');

  grid.innerHTML = list.map((w) => `
      <button data-equip="${w.id}" class="text-left p-3.5 rounded-xl border border-slate-700 hover:border-purple-400 bg-slate-900/75 cursor-pointer transition">
        <div class="flex justify-between items-center">
          <span class="font-bold text-white text-sm">${w.name}</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200 uppercase">${w.kind}</span>
        </div>
        <div class="text-[11px] mono text-slate-300 mt-2 space-y-0.5">
          <div>DMG: <b class="text-amber-300">${w.damage ?? '-'}</b> • RATE: <b class="text-cyan-300">${w.fireRate ?? w.cooldown}s</b></div>
          <div>MAG: <b>${w.magSize === Infinity ? '∞' : w.magSize}</b> • SPD: <b>${w.speed ?? '-'}</b></div>
          <div>RICOCHETS: <b class="text-yellow-300">${w.ricochets ?? 0}</b>${w.chargeMax ? ` • CHARGE: <b>${w.chargeMin}-${w.chargeMax}s</b>` : ''}${w.dur ? ` • DUR: <b>${w.dur}s</b>` : ''}${w.stun ? ` • STUN: <b>${w.stun}s</b>` : ''}${w.semiAuto ? ' • SEMI-AUTO' : ''}</div>
        </div>
      </button>`).join('');

  grid.querySelectorAll('[data-equip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.equip;
      const cur = loadStoneFlowerLoadout();
      const next = { ...cur };
      if (invSlotTab === 'primary') next.primary = id;
      else if (invSlotTab === 'secondary') next.secondary = id;
      else if (invSlotTab === 'special') next.special = id;
      else {
        const w = WEAPONS[id];
        if (w?.slot === 'primary') next.primary = id;
        else if (w?.slot === 'secondary') next.secondary = id;
        else next.special = id;
      }
      saveStoneFlowerLoadout(next);
      const p = gameState.entities[0];
      if (p && p.classId !== 'parasite') {
        p.sfLoadout = next;
        p.sfWeaponId = id;
        const idx = WEAPON_ORDER.indexOf(id);
        if (idx >= 0) p.weaponIndex = idx;
      }
      updateWeaponHUD();
      renderInventory();
    });
  });
}

document.querySelectorAll('#invTabs .sf-drawer-tab').forEach((b) => {
  b.addEventListener('click', () => { invSlotTab = b.dataset.slot; renderInventory(); });
});
document.getElementById('closeInvBtn')?.addEventListener('click', closeInventory);
document.getElementById('invOpenLabBtn')?.addEventListener('click', () => {
  closeInventory();
  const dp = spine.getDevPanel();
  if (dp?.el) { dp.el.style.display = 'block'; dp.build?.(); }
});

// ---------------- CHARACTER / CLASS DRAWER (P) ----------------
const drawer = document.getElementById('sfDrawer');
const drawerBody = document.getElementById('drawerBody');
let drawerTab = 'character';

function openDrawer(tab = 'character') {
  drawerTab = tab;
  drawer?.classList.remove('hidden');
  drawer?.classList.add('flex');
  document.querySelectorAll('.sf-drawer-tab[data-drawer]').forEach((b) => {
    b.classList.toggle('active', b.dataset.drawer === tab);
  });
  renderDrawer();
}
function closeDrawer() {
  drawer?.classList.add('hidden');
  drawer?.classList.remove('flex');
}

function renderDrawer() {
  if (!drawerBody) return;
  const p = gameState.entities[0];

  if (drawerTab === 'character') {
    const curClass = gameState.playerClass || 'human';
    const curPara = normalizeParasiteId(gameState.parasiteId || 'melee');
    drawerBody.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="bg-slate-900/70 p-4 rounded-xl border border-slate-800 space-y-3">
          <div class="text-xs font-bold uppercase text-purple-300">Class</div>
          <div class="grid grid-cols-2 gap-2">
            <button data-dclass="human" class="py-2 px-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
              curClass === 'human' ? 'border-sky-400 bg-sky-500/25 text-white' : 'border-slate-700 bg-slate-950 text-slate-300'
            }">Human</button>
            <button data-dclass="vice" class="py-2 px-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
              curClass === 'parasite' && curPara === 'melee' ? 'border-lime-400 bg-lime-500/20 text-white' : 'border-slate-700 bg-slate-950 text-slate-300'
            }">Vice</button>
            <button data-dclass="gillie" class="py-2 px-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
              curClass === 'parasite' && curPara === 'gillie' ? 'border-red-400 bg-red-500/20 text-white' : 'border-slate-700 bg-slate-950 text-slate-300'
            }">Gillie</button>
            <button data-dclass="castellan" class="py-2 px-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
              curClass === 'parasite' && curPara === 'castellan' ? 'border-amber-400 bg-amber-500/20 text-white' : 'border-slate-700 bg-slate-950 text-slate-300'
            }">Castellan</button>
          </div>
          <div class="text-[11px] text-slate-400">
            Human: 100 HP, full arsenal, Ego Blade. Vice: 130 HP, shield + absorbed. Gillie: 130 HP, recoil rifle. Castellan: 130 HP, Bishop / Knight's Gambit / Checkmate / Pawn March.
          </div>

          <div class="text-xs font-bold uppercase text-purple-300 pt-2 border-t border-slate-800">Sprite Toggle</div>
          <label class="flex items-center justify-between bg-slate-950 p-2.5 rounded-lg border border-slate-700">
            <span class="text-xs font-bold text-white">Use Olive Sprites</span>
            <input id="chkUseSprites" type="checkbox" ${DEV.useSprites ? 'checked' : ''}>
          </label>
          <div class="grid grid-cols-3 gap-2">
            ${['hybrid', 'sprite', 'procedural'].map((m) => `
              <button data-cmode="${m}" class="py-2 px-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                gameState.characterMode === m ? 'border-purple-400 bg-purple-500/25 text-white' : 'border-slate-700 bg-slate-950 text-slate-300'
              }">${m === 'hybrid' ? 'Hybrid' : m === 'sprite' ? 'Sprite' : 'Procedural'}</button>
            `).join('')}
          </div>

          <div class="border-t border-slate-800 pt-3 space-y-2">
            <div class="text-xs font-bold uppercase text-purple-300">Upload Olive Sheets</div>
            <label class="block text-xs text-slate-300">Walk Sheet (5x3, 14 frames):
              <input id="uploadWalk" type="file" accept="image/*" class="mt-1 block w-full text-xs">
            </label>
            <label class="block text-xs text-slate-300">Idle Sheet (5x5, 23 frames):
              <input id="uploadIdle" type="file" accept="image/*" class="mt-1 block w-full text-xs">
            </label>
          </div>
        </div>

        <div class="bg-slate-900/70 p-4 rounded-xl border border-slate-800 space-y-3">
          <div class="text-xs font-bold uppercase text-purple-300">Callsign &amp; Accent</div>
          <label class="block text-xs text-slate-400">Callsign
            <input id="drawerName" type="text" value="${gameState.playerName}" maxlength="14"
              class="w-full mt-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white font-bold">
          </label>
          <div>
            <div class="text-xs text-slate-400 mb-1">Accent Color</div>
            <div class="flex gap-2 flex-wrap" id="drawerColors">
              ${['#c084fc', '#38bdf8', '#f43f5e', '#10b981', '#f59e0b', '#fb7185'].map(c => `
                <button data-c="${c}" class="w-8 h-8 rounded-lg cursor-pointer border-2 ${c === gameState.playerColor ? 'border-white' : 'border-transparent'}" style="background:${c}"></button>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    drawerBody.querySelectorAll('[data-dclass]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.dclass === 'human') applyClassToPlayer('human');
        else if (b.dataset.dclass === 'vice') applyClassToPlayer('parasite', 'melee');
        else if (b.dataset.dclass === 'gillie') applyClassToPlayer('parasite', 'gillie');
        else applyClassToPlayer('parasite', 'castellan');
        renderDrawer();
      });
    });

    document.getElementById('chkUseSprites')?.addEventListener('change', (e) => {
      DEV.useSprites = e.target.checked;
      updateDevToolbarUI();
    });

    drawerBody.querySelectorAll('[data-cmode]').forEach((b) => {
      b.addEventListener('click', () => { gameState.characterMode = b.dataset.cmode; renderDrawer(); });
    });

    document.getElementById('uploadWalk')?.addEventListener('change', async (e) => {
      await OliveAssets.loadFromFile('walk', e.target.files?.[0]);
      renderDrawer();
    });
    document.getElementById('uploadIdle')?.addEventListener('change', async (e) => {
      await OliveAssets.loadFromFile('idle', e.target.files?.[0]);
      renderDrawer();
    });

    document.getElementById('drawerName')?.addEventListener('input', (e) => {
      gameState.playerName = e.target.value || 'Olive';
      if (p) p.name = gameState.playerName;
    });
    drawerBody.querySelectorAll('[data-c]').forEach((b) => {
      b.addEventListener('click', () => {
        gameState.playerColor = b.dataset.c;
        if (p) p.color = gameState.playerColor;
        renderDrawer();
      });
    });
  } else if (drawerTab === 'loadout') {
    closeDrawer();
    openInventory();
  } else {
    drawerBody.innerHTML = `
      <div class="space-y-4">
        <div class="text-xs text-slate-300">
          Press <kbd class="px-1.5 bg-slate-800 rounded text-purple-300">\`</kbd> for the live Dev Panel to draw solids/crates, edit weapons live, or export/import arena JSON.
        </div>
        <div class="flex flex-wrap gap-2">
          <button id="drawerResetArena" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold cursor-pointer">Reset Dev Arena</button>
          <button id="drawerExportArena" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold cursor-pointer">Copy Arena JSON</button>
          <button id="drawerSpawnCrate" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold cursor-pointer">Spawn Crate Near Player</button>
          <button id="drawerToggleBots" class="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold cursor-pointer">Toggle Bots (now ${DEV.bots ? 'ON' : 'OFF'})</button>
          <button id="drawerOpenDev" class="px-3 py-2 rounded-lg bg-purple-600/40 border border-purple-400 text-xs font-bold cursor-pointer">Open Live Dev Panel</button>
        </div>
      </div>
    `;
    document.getElementById('drawerResetArena')?.addEventListener('click', () => {
      applyArena(PLATFORMS, SPAWN_POINTS, DEV_ARENA);
      initCrates(PLATFORMS);
    });
    document.getElementById('drawerExportArena')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(exportArena(PLATFORMS, SPAWN_POINTS));
      addFloatingText(p?.x || 800, (p?.y || 600) - 20, 'ARENA JSON COPIED', '#c084fc');
    });
    document.getElementById('drawerSpawnCrate')?.addEventListener('click', () => {
      const px = p ? p.x + 60 : 700;
      const py = p ? p.y - 120 : 780;
      PLATFORMS.push({ x: px, y: py, w: 40, h: 40, type: 'crate' });
      initCrates(PLATFORMS);
    });
    document.getElementById('drawerToggleBots')?.addEventListener('click', () => {
      DEV.bots = !DEV.bots;
      initMatch();
      renderDrawer();
    });
    document.getElementById('drawerOpenDev')?.addEventListener('click', () => {
      const dp = spine.getDevPanel();
      if (dp?.el) { dp.el.style.display = 'block'; dp.build?.(); }
    });
  }
}

document.querySelectorAll('.sf-drawer-tab[data-drawer]').forEach((b) => {
  b.addEventListener('click', () => openDrawer(b.dataset.drawer));
});
document.getElementById('closeDrawerBtn')?.addEventListener('click', closeDrawer);

// Start screen class picker
const parasiteStrainWrap = document.getElementById('parasiteStrainWrap');
function refreshClassUI() {
  if (!parasiteStrainWrap) return;
  parasiteStrainWrap.classList.toggle('hidden', gameState.playerClass !== 'parasite');
}
document.querySelectorAll('.class-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.class-btn').forEach((b) => {
      b.classList.remove('bg-sky-500/20', 'border-sky-400', 'text-white', 'ring-2', 'ring-sky-400/50');
      b.classList.add('bg-slate-900/90', 'border-slate-700', 'text-slate-300');
    });
    btn.classList.remove('bg-slate-900/90', 'border-slate-700', 'text-slate-300');
    btn.classList.add('bg-sky-500/20', 'border-sky-400', 'text-white', 'ring-2', 'ring-sky-400/50');
    gameState.playerClass = btn.dataset.class || 'human';
    refreshClassUI();
  });
});
document.querySelectorAll('.strain-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.strain-btn').forEach((b) => b.classList.remove('ring-2', 'ring-white'));
    btn.classList.add('ring-2', 'ring-white');
    gameState.parasiteId = normalizeParasiteId(btn.dataset.parasite || 'melee');
  });
});
refreshClassUI();

document.querySelectorAll('.color-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach((b) => {
      b.classList.remove('ring-2', 'ring-white', 'scale-110');
      b.classList.add('opacity-75');
    });
    btn.classList.remove('opacity-75');
    btn.classList.add('ring-2', 'ring-white', 'scale-110');
    gameState.playerColor = btn.dataset.color || '#c084fc';
  });
});

document.getElementById('deployBtn')?.addEventListener('click', () => enterArenaUI(false));
document.getElementById('devQuickBtn')?.addEventListener('click', () => enterArenaUI(true));

[0, 1, 2, 3].forEach((idx) => {
  const el = document.getElementById(`slot-${idx}`);
  if (el) {
    el.addEventListener('click', () => {
      const p = gameState.entities[0];
      if (!p) return;
      if (p.classId === 'parasite' && idx === 3) return;
      const order = getOrderFor(p);
      if (idx < order.length) p.selectWeapon(idx);
    });
  }
});

document.getElementById('btnGrenadeHud')?.addEventListener('click', () => {
  const p = gameState.entities[0];
  if (p) p.throwGrenade();
});

document.getElementById('tbDevPanel')?.addEventListener('click', () => {
  spine.getDevPanel()?.toggle?.();
});
document.getElementById('tbSprites')?.addEventListener('click', () => {
  DEV.useSprites = !DEV.useSprites;
  updateDevToolbarUI();
});
document.getElementById('tbHitboxes')?.addEventListener('click', () => {
  DEV.showHitboxes = !DEV.showHitboxes;
  updateDevToolbarUI();
});
document.getElementById('tbBots')?.addEventListener('click', () => {
  DEV.bots = !DEV.bots;
  initMatch();
});
document.getElementById('tbInventory')?.addEventListener('click', () => {
  if (invModal?.classList.contains('hidden')) openInventory();
  else closeInventory();
});
document.getElementById('tbRestart')?.addEventListener('click', () => initMatch());
document.getElementById('tbTime')?.addEventListener('click', () => {
  DEV.timeScale = ((DEV.timeScale ?? 1) + 0.25) > 2 ? 0.5 : (DEV.timeScale ?? 1) + 0.25;
  updateDevToolbarUI();
});

window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  gameState.keys[e.code] = true;
  if (!gameState.started) return;

  const player = gameState.entities[0];
  if (!player) return;

  const moveDir =
    (gameState.keys['KeyD'] || gameState.keys['ArrowRight'] ? 1 : 0) -
    (gameState.keys['KeyA'] || gameState.keys['ArrowLeft'] ? 1 : 0);

  if (e.code === 'KeyI') {
    e.preventDefault();
    if (invModal?.classList.contains('hidden')) openInventory();
    else closeInventory();
    return;
  }
  if (e.code === 'KeyP') { e.preventDefault(); openDrawer('character'); return; }
  if (e.code === 'KeyV') { e.preventDefault(); DEV.useSprites = !DEV.useSprites; updateDevToolbarUI(); return; }
  if (e.code === 'Escape') { closeInventory(); closeDrawer(); return; }
  if (e.code === 'Tab') {
    e.preventDefault();
    if (drawer?.classList.contains('hidden')) openDrawer('character');
    else closeDrawer();
    return;
  }

  if (e.code.startsWith('Digit')) {
    const num = parseInt(e.code.replace('Digit', ''), 10);
    const order = getOrderFor(player);
    if (num === 0) {
      if (player.classId !== 'parasite' && order[9]) player.selectWeapon(9);
    } else if (num >= 1 && num <= 9) {
      const idx = num - 1;
      if (order[idx]) player.selectWeapon(idx);
    }
  }

  if (e.code === 'KeyT' && player.classId !== 'parasite') {
    const idx = WEAPON_ORDER.indexOf('ego');
    if (idx >= 0) player.selectWeapon(idx);
  }

  if (e.code === 'KeyF') {
    if (player.classId === 'parasite') {
      if (normalizeParasiteId(player.parasiteId) === 'melee') {
        player.imbueMode = !player.imbueMode;
        addFloatingText(player.x + player.w / 2, player.y - 18, player.imbueMode ? 'IMBUE ON' : 'IMBUE OFF', '#f0abfc');
      }
    } else {
      const idx = WEAPON_ORDER.indexOf('ego');
      if (idx >= 0) player.selectWeapon(idx);
    }
  }

  if (e.code === 'KeyQ') {
    if (player.classId === 'parasite') {
      const order = getOrderFor(player);
      const pid = normalizeParasiteId(player.parasiteId);
      const ultId =
        pid === 'gillie' ? 'gillie_ultimate' :
        pid === 'castellan' ? 'checkmate' :
        'parasite_release';
      const ultIdx = order.indexOf(ultId);
      if (ultIdx >= 0) {
        player.selectWeapon(ultIdx);
        player.tryFire();
      }
    }
  }

  if (e.code === 'KeyR') player.startReload();
  if (e.code === 'KeyG' || e.code === 'KeyE') player.throwGrenade();
  if (e.code === 'KeyC') spine.triggerBackflip(player, moveDir);
  if (e.code === 'KeyX') spine.triggerRoll(player, moveDir);

  if (e.code === 'F2') { e.preventDefault(); initMatch(); }
  if (e.code === 'F3') { e.preventDefault(); DEV.bots = !DEV.bots; initMatch(); }
  if (e.code === 'F4') { e.preventDefault(); DEV.showHitboxes = !DEV.showHitboxes; updateDevToolbarUI(); }
  if (e.code === 'BracketLeft') { DEV.timeScale = Math.max(0.2, (DEV.timeScale || 1) - 0.2); updateDevToolbarUI(); }
  if (e.code === 'BracketRight') { DEV.timeScale = Math.min(2.0, (DEV.timeScale || 1) + 0.2); updateDevToolbarUI(); }
});

window.addEventListener('keyup', (e) => { gameState.keys[e.code] = false; });
window.addEventListener('mousemove', (e) => { gameState.mouse.x = e.clientX; gameState.mouse.y = e.clientY; });
window.addEventListener('mousedown', (e) => {
  if (!gameState.started) return;
  if (e.target?.closest?.('#hudLayer, #inventoryModal, #sfDrawer, #startScreen, #devToolbar, #sf-dev')) return;

  if (e.button === 0) {
    gameState.mouse.leftDown = true;
    const p = gameState.entities[0];
    if (p) p.tryFire();
  }
  if (e.button === 2) gameState.mouse.rightDown = true;
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) gameState.mouse.leftDown = false;
  if (e.button === 2) gameState.mouse.rightDown = false;
});
window.addEventListener('contextmenu', (e) => { if (gameState.started) e.preventDefault(); });
window.addEventListener('wheel', (e) => {
  if (!gameState.started) return;
  const player = gameState.entities[0];
  if (!player) return;
  const order = getOrderFor(player);
  const dir = e.deltaY > 0 ? 1 : -1;
  const currentIdx = Math.max(0, order.indexOf(player.sfWeaponId || order[0]));
  const next = (currentIdx + dir + order.length) % order.length;
  player.selectWeapon(next);
});

window.addEventListener('sf:sprites-updated', () => {
  if (!drawer?.classList.contains('hidden') && drawerTab === 'character') renderDrawer();
});
window.addEventListener('sf:loadout-updated', () => {
  updateWeaponHUD();
  if (!invModal?.classList.contains('hidden')) renderInventory();
});

const joyZone = document.getElementById('joystickZone');
const joyKnob = document.getElementById('joystickKnob');
if (joyZone && joyKnob) {
  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = joyZone.getBoundingClientRect();
    const dx = touch.clientX - (rect.left + rect.width / 2);
    const dy = touch.clientY - (rect.top + rect.height / 2);
    const dist = Math.min(40, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    joyKnob.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;
    gameState.touch.moveX = (Math.cos(ang) * dist) / 40;
  }, { passive: false });

  joyZone.addEventListener('touchend', () => {
    joyKnob.style.transform = 'translate(0px, 0px)';
    gameState.touch.moveX = 0;
  });
}

const bindHoldTouch = (id, key) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('touchstart', (e) => { e.preventDefault(); gameState.touch[key] = true; }, { passive: false });
  el.addEventListener('touchend', () => { gameState.touch[key] = false; });
};
bindHoldTouch('btnTouchJet', 'jet');

const btnTouchFire = document.getElementById('btnTouchFire');
if (btnTouchFire) {
  btnTouchFire.addEventListener('touchstart', (e) => {
    e.preventDefault();
    gameState.touch.fire = true;
    const p = gameState.entities[0];
    if (p) p.tryFire();
  }, { passive: false });
  btnTouchFire.addEventListener('touchend', () => { gameState.touch.fire = false; });
}

document.getElementById('btnTouchGrenade')?.addEventListener('touchstart', (e) => {
  e.preventDefault();
  gameState.entities[0]?.throwGrenade();
}, { passive: false });

function refreshTouchVisibility() {
  const autoTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const show = gameState.started && (autoTouch || gameState.touch.forceTouch);
  document.getElementById('touchControls')?.classList.toggle('hidden', !show);
}

document.getElementById('btnToggleTouch')?.addEventListener('click', () => {
  gameState.touch.forceTouch = !gameState.touch.forceTouch;
  refreshTouchVisibility();
});

canvas.addEventListener('touchmove', (e) => {
  if (!gameState.started) return;
  for (const t of e.touches) {
    if (t.clientX > width * 0.35) {
      gameState.mouse.x = t.clientX;
      gameState.mouse.y = t.clientY;
      break;
    }
  }
}, { passive: true });

window.SF = {
  DEV, gameState, WEAPONS, WEAPON_ORDER, PARASITE_ORDER, GILLIE_ORDER, CASTELLAN_ORDER,
  PLATFORMS, SPAWN_POINTS, spine, OliveAssets, initMatch, applyArena, DEV_ARENA,
  damageCrate, updateCrates, initCrates, openInventory, closeInventory,
  openDrawer, closeDrawer,
  restart: () => initMatch(),
  noBots: () => { DEV.bots = false; initMatch(); },
  toggleSprites: () => { DEV.useSprites = !DEV.useSprites; updateDevToolbarUI(); },
  setClass: (classId, parasiteId = 'melee') => applyClassToPlayer(classId, normalizeParasiteId(parasiteId)),
  spawnPawn: () => {
    const p = gameState.entities[0];
    if (p) spawnPawn(p, gameState, { spawnParticle });
  },
};

if (DEV?.enabled && DEV?.autoStart) enterArenaUI(true);
else initMatch();
updateDevToolbarUI();

let lastTime = performance.now();
function gameLoop(now) {
  try {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const scale = DEV?.timeScale ?? 1;
    const dt = Number.isFinite(rawDt)
      ? Math.min(0.05, Math.max(0, rawDt)) * scale
      : 0.016;

    const allowBots = botsEnabled();
    for (const ent of gameState.entities) {
      if (!gameState.started && ent.isPlayer) continue;
      if (!ent.isPlayer && !allowBots) continue;
      ent.update(dt);
    }
    updateCombatAndWorld(dt);
    spine.update(dt);
    updateParasiteHUD();

    const player = gameState.entities[0];
    let camTargetX = gameState.started && player && Number.isFinite(player.x)
      ? player.x + player.w / 2 : 1400;
    let camTargetY = gameState.started && player && Number.isFinite(player.y)
      ? player.y + player.h / 2 : 1100;

    let targetZoom = 1;

    if (
      player &&
      player.classId === 'parasite' &&
      normalizeParasiteId(player.parasiteId) === 'gillie' &&
      (gameState.keys['KeyB'] || false) &&
      player.gillieActiveBullet &&
      gameState.projectiles.includes(player.gillieActiveBullet)
    ) {
      camTargetX = player.gillieActiveBullet.x;
      camTargetY = player.gillieActiveBullet.y;
      targetZoom = 1.0;
    } else if (
      player &&
      player.classId === 'parasite' &&
      normalizeParasiteId(player.parasiteId) === 'gillie' &&
      (player.gillieVisionHold || 0) > 0.5
    ) {
      targetZoom = 0.82;
    }

    if (!Number.isFinite(gameState.camera.x)) gameState.camera.x = camTargetX;
    if (!Number.isFinite(gameState.camera.y)) gameState.camera.y = camTargetY;
    if (!Number.isFinite(gameState.camera.zoom)) gameState.camera.zoom = 1;

    gameState.camera.x += (camTargetX - gameState.camera.x) * Math.min(1, 8 * dt);
    gameState.camera.y += (camTargetY - gameState.camera.y) * Math.min(1, 8 * dt);
    gameState.camera.zoom += (targetZoom - gameState.camera.zoom) * Math.min(1, 4 * dt);
    gameState.camera.shake = Math.max(0, gameState.camera.shake - 45 * dt);

    const z = gameState.camera.zoom || 1;
    gameState.mouse.worldX = (gameState.mouse.x - width / 2) / z + gameState.camera.x;
    gameState.mouse.worldY = (gameState.mouse.y - height / 2) / z + gameState.camera.y;

    renderScene(ctx, width, height, gameState, LEGACY_WEAPONS, spine);
  } catch (err) {
    console.error('Game loop error:', err);
  }
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);