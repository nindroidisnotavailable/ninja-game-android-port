import { DEV } from './devConfig.js';
import {
  WEAPONS, BASE, defineWeapon, saveWeapons, exportWeapons,
  importWeapons, resetWeapons,
} from './weapons.js';
import {
  snap, applyArena, exportArena, saveArena, loadArena, DEV_ARENA,
} from './arena.js';
import { initCrates } from './destructible.js';

export class DevPanel {
  constructor(h) {
    this.h = h;
    this.tool = 'off';
    this.drag = null;
    this.mouse = { x: 0, y: 0 };
    this.el = document.createElement('div');
    this.el.id = 'sf-dev';
    this.el.className = 'sf-dev';
    this.el.style.display = 'none';
    document.body.appendChild(this.el);
    this.build();

    addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.code === 'Backquote') { this.toggle(); e.preventDefault(); }
    });

    const cv = h.canvas;
    const w2 = (e) => {
      const r = cv.getBoundingClientRect();
      const px = (e.clientX - r.left) * (cv.width / r.width);
      const py = (e.clientY - r.top) * (cv.height / r.height);
      return h.screenToWorld ? h.screenToWorld(px, py) : { x: px, y: py };
    };

    cv.addEventListener('mousemove', (e) => { this.mouse = w2(e); });
    cv.addEventListener('mousedown', (e) => {
      if (this.tool === 'off' || this.el.style.display === 'none') return;
      const p = w2(e);
      if (this.tool === 'erase') return this.erase(p);
      this.drag = { x: snap(p.x), y: snap(p.y), x2: snap(p.x), y2: snap(p.y) };
    });
    addEventListener('mousemove', () => {
      if (this.drag) { this.drag.x2 = snap(this.mouse.x); this.drag.y2 = snap(this.mouse.y); }
    });
    addEventListener('mouseup', () => {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      const x = Math.min(d.x, d.x2);
      const y = Math.min(d.y, d.y2);
      const w = Math.abs(d.x2 - d.x);
      const hh = Math.abs(d.y2 - d.y);
      if (this.tool === 'crate') {
        h.platforms().push({
          x: snap(d.x2 > d.x ? d.x : d.x - 40),
          y: snap(d.y2 > d.y ? d.y : d.y - 40),
          w: 40, h: 40, type: 'crate',
        });
        initCrates(h.platforms());
      } else if (w >= 10 && hh >= 10) {
        h.platforms().push({ x, y, w, h: hh, type: 'solid' });
      }
    });
  }

  toggle() {
    this.el.style.display = this.el.style.display === 'none' ? 'block' : 'none';
    if (this.el.style.display === 'block') this.build();
  }

  erase(p) {
    const a = this.h.platforms();
    for (let i = a.length - 1; i >= 0; i--) {
      if (p.x >= a[i].x && p.x <= a[i].x + a[i].w && p.y >= a[i].y && p.y <= a[i].y + a[i].h) {
        a.splice(i, 1);
        break;
      }
    }
  }

  build() {
    const ids = Object.keys(WEAPONS);
    if (!this.cur || !WEAPONS[this.cur]) this.cur = ids[0] || 'shuriken';
    const w = WEAPONS[this.cur] || BASE;

    const gs = this.h.gameState ? this.h.gameState() : null;
    const player = this.h.player ? this.h.player() : null;
    const curDiff = gs?.difficulty || 'medium';
    const playerClass = player?.classId || 'human';
    const playerPara = player?.parasiteId || 'melee';
    const isVice = playerClass === 'parasite' && playerPara !== 'gillie' && playerPara !== 'castellan' && playerPara !== 'grandmaster';
    const isGillie = playerClass === 'parasite' && playerPara === 'gillie';
    const isCastellan = playerClass === 'parasite' && (playerPara === 'castellan' || playerPara === 'grandmaster');

    const field = (k) => {
      const v = w[k];
      const t = typeof BASE[k];
      if (k === 'kind') {
        return `<label>${k}<select data-f="${k}">${[
          'projectile', 'melee', 'wave', 'joust', 'shield', 'ego',
          'grapple', 'burst', 'gillie_shot', 'ultimate', 'bishop', 'knight',
        ].map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
      }
      if (k === 'slot') {
        return `<label>${k}<select data-f="${k}">${['primary', 'secondary', 'both']
          .map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
      }
      if (t === 'number') {
        return `<label>${k}<input data-f="${k}" type="number" step="any" value="${v === Infinity ? 999999 : v}"></label>`;
      }
      if (t === 'boolean') {
        return `<label>${k}<input data-f="${k}" type="checkbox" ${v ? 'checked' : ''}></label>`;
      }
      return `<label>${k}<input data-f="${k}" type="${k === 'color' ? 'color' : 'text'}" value="${v ?? ''}"></label>`;
    };

    this.el.innerHTML = `
      <h4>Dev Panel <small>( \` to hide )</small></h4>
      <section><b>Match &amp; Class</b>
        <label>Bot difficulty
          <select id="sf-diff">${['easy', 'medium', 'hard']
            .map((d) => `<option value="${d}" ${curDiff === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
        </label>
        <div style="display:flex;gap:4px;flex-wrap:wrap">
          <button data-a="clsHuman" class="${playerClass === 'human' ? 'on' : ''}">Human</button>
          <button data-a="clsVice" class="${isVice ? 'on' : ''}">Vice</button>
          <button data-a="clsGillie" class="${isGillie ? 'on' : ''}">Gillie</button>
          <button data-a="clsCastellan" class="${isCastellan ? 'on' : ''}">Castellan</button>
        </div>
        ${isVice ? `<div style="display:flex;gap:4px;flex-wrap:wrap">
            <button data-a="fillShield">Fill Shield</button>
            <button data-a="fillAbsorbed">Fill Absorbed</button>
            <button data-a="imbueToggle">${player?.imbueMode ? 'Imbue OFF' : 'Imbue ON'}</button>
          </div><small>Vice: 1 Punch, 2 Grapple, 3/Q Unleash, F Imbue.</small>`
        : isGillie ? `<div style="display:flex;gap:4px;flex-wrap:wrap">
            <button data-a="fillMeter">Fill Maelstrom</button>
            <button data-a="addUltShots">+1 Ult Shot</button>
          </div><small>Gillie: 1 Rifle, 2 Swing, 3/Q Maximum Maelstrom, B Bullet View.</small>`
        : isCastellan ? `<div style="display:flex;gap:4px;flex-wrap:wrap">
            <button data-a="fillGmMeter">Fill Material</button>
            <button data-a="spawnPawn">Spawn Pawn</button>
          </div><small>Castellan: 1 Bishop, 2 Knight's Gambit (5% HP), 3/Q Checkmate, G Pawn March.</small>`
        : `<small>Human: full arsenal + Ego Blade (T/F).</small>`}
      </section>
      <section><b>Toggles</b>
        <label><input type="checkbox" data-t="showHitboxes" ${DEV.showHitboxes ? 'checked' : ''}> hitboxes</label>
        <label><input type="checkbox" data-t="invincible" ${DEV.invincible ? 'checked' : ''}> invincible</label>
        <label><input type="checkbox" data-t="bots" ${DEV.bots ? 'checked' : ''}> bots</label>
        <label><input type="checkbox" data-t="useSprites" ${DEV.useSprites ? 'checked' : ''}> use sprites (Olive)</label>
        <button data-a="restart">Restart match (F2)</button>
        <button data-a="designer">Character / Class (P)</button>
        <button data-a="loadout">Inventory (I)</button>
      </section>
      <section><b>Weapon Lab</b> <small>edits apply instantly and auto-save</small>
        <select id="sf-wsel2">${ids.map((i) => `<option ${i === this.cur ? 'selected' : ''}>${i}</option>`).join('')}</select>
        <button data-a="wnew">Clone as new</button>
        <button data-a="wprim">Equip primary</button>
        <button data-a="wsec">Equip secondary</button>
        <div class="sf-grid">${Object.keys(BASE).map(field).join('')}</div>
        <button data-a="wreset">Reset to code defaults</button>
        <button data-a="wexport">Export JSON</button>
        <button data-a="wimport">Import JSON</button>
        <textarea id="sf-wjson" rows="4" placeholder="weapon JSON"></textarea>
      </section>
      <section><b>Arena Editor</b>
        ${['off', 'solid', 'crate', 'erase']
          .map((t) => `<button data-tool="${t}" class="${this.tool === t ? 'on' : ''}">${t}</button>`).join('')}
        <small>drag to draw (20px grid). crate = click.</small><br>
        <button data-a="aexport">Export JSON</button>
        <button data-a="asave">Save local</button>
        <button data-a="aload">Load local</button>
        <button data-a="areset">Reset to dev_arena</button>
        <textarea id="sf-ajson" rows="4" placeholder="arena JSON"></textarea>
      </section>
    `;

    this.el.querySelector('#sf-diff').onchange = (e) => this.h.setDifficulty?.(e.target.value);
    this.el.querySelector('#sf-wsel2').onchange = (e) => { this.cur = e.target.value; this.build(); };

    this.el.querySelectorAll('[data-f]').forEach((i) => {
      i.oninput = () => {
        const k = i.dataset.f;
        const t = typeof BASE[k];
        let val;
        if (t === 'number') {
          val = parseFloat(i.value);
          if (k === 'magSize' && val >= 999999) val = Infinity;
        } else if (t === 'boolean') val = i.checked;
        else val = i.value;
        WEAPONS[this.cur][k] = val;
        clearTimeout(this._s);
        this._s = setTimeout(saveWeapons, 250);
      };
    });

    this.el.querySelectorAll('[data-t]').forEach((i) => {
      i.onchange = () => {
        DEV[i.dataset.t] = i.checked;
        if (i.dataset.t === 'bots') this.h.setBots?.(i.checked);
        if (i.dataset.t === 'useSprites') window.dispatchEvent(new CustomEvent('sf:sprites-updated'));
      };
    });

    this.el.querySelectorAll('[data-tool]').forEach((b) => {
      b.onclick = () => { this.tool = b.dataset.tool; this.build(); };
    });

    const A = {
      restart: () => this.h.restart?.(),
      designer: () => this.h.openDesigner?.(),
      loadout: () => this.h.openWeaponSelect?.(),
      clsHuman: () => { this.h.setClass?.('human'); this.build(); },
      clsVice: () => { this.h.setClass?.('parasite', 'melee'); this.build(); },
      clsGillie: () => { this.h.setClass?.('parasite', 'gillie'); this.build(); },
      clsCastellan: () => { this.h.setClass?.('parasite', 'castellan'); this.build(); },
      fillShield: () => {
        const p = this.h.player?.();
        if (p && p.classId === 'parasite' && p.parasiteId === 'melee') {
          p.shield = p.maxShield || 80;
          p.shieldRegenTimer = 0;
        }
      },
      fillAbsorbed: () => {
        const p = this.h.player?.();
        if (p && p.classId === 'parasite' && p.parasiteId === 'melee') {
          p.absorbed = p.maxAbsorbed || 220;
        }
      },
      imbueToggle: () => {
        const p = this.h.player?.();
        if (p && p.classId === 'parasite' && p.parasiteId === 'melee') {
          p.imbueMode = !p.imbueMode;
        }
        this.build();
      },
      fillMeter: () => {
        const p = this.h.player?.();
        if (p && p.classId === 'parasite' && p.parasiteId === 'gillie') p.gillieMeter = 100;
      },
      addUltShots: () => {
        const p = this.h.player?.();
        if (p && p.classId === 'parasite' && p.parasiteId === 'gillie') {
          p.gillieUltShots = (p.gillieUltShots || 0) + 1;
        }
      },
      fillGmMeter: () => {
        const p = this.h.player?.();
        if (p && p.classId === 'parasite' && (p.parasiteId === 'castellan' || p.parasiteId === 'grandmaster')) {
          p.gmMeter = 100;
        }
      },
      spawnPawn: () => this.h.spawnPawn?.(),
      wnew: () => {
        const id = prompt('New weapon id (no spaces):', this.cur + '_copy');
        if (id) {
          defineWeapon({ ...WEAPONS[this.cur], id, name: id });
          saveWeapons();
          this.cur = id;
          this.build();
        }
      },
      wprim: () => this.h.setLoadout?.(this.cur, null),
      wsec: () => this.h.setLoadout?.(null, this.cur),
      wreset: () => { resetWeapons(); this.cur = Object.keys(WEAPONS)[0]; this.build(); },
      wexport: () => { this.el.querySelector('#sf-wjson').value = exportWeapons(); },
      wimport: () => {
        try { importWeapons(this.el.querySelector('#sf-wjson').value); this.build(); }
        catch (e) { alert('Bad JSON: ' + e.message); }
      },
      aexport: () => {
        this.el.querySelector('#sf-ajson').value = exportArena(this.h.platforms(), this.h.spawns?.());
      },
      asave: () => saveArena('custom', this.h.platforms(), this.h.spawns?.()),
      aload: () => {
        const j = this.el.querySelector('#sf-ajson').value;
        const m = j ? JSON.parse(j) : loadArena('custom');
        if (m) applyArena(this.h.platforms(), this.h.spawns?.(), m);
      },
      areset: () => applyArena(this.h.platforms(), this.h.spawns?.(), DEV_ARENA),
    };

    this.el.querySelectorAll('[data-a]').forEach((b) => {
      b.onclick = () => { try { A[b.dataset.a](); } catch (e) { alert(e.message); } };
    });
  }

  drawOverlay(ctx, worldW = 2800, worldH = 1600) {
    if (this.el.style.display === 'none') return;
    if (this.tool !== 'off') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= worldW; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, worldH); ctx.stroke(); }
      for (let y = 0; y <= worldH; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(worldW, y); ctx.stroke(); }
      if (this.drag && this.tool === 'solid') {
        const d = this.drag;
        ctx.strokeStyle = '#c084fc';
        ctx.strokeRect(Math.min(d.x, d.x2), Math.min(d.y, d.y2), Math.abs(d.x2 - d.x), Math.abs(d.y2 - d.y));
      }
      ctx.restore();
    }
  }

  drawHitboxes(ctx, ninjas, platforms, boxFn) {
    if (!DEV.showHitboxes) return;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#0f0';
    for (const p of platforms) { if (p.alive === false) continue; ctx.strokeRect(p.x, p.y, p.w, p.h); }
    ctx.strokeStyle = '#f0f';
    for (const n of ninjas) { const b = boxFn(n); ctx.strokeRect(b.x, b.y, b.w, b.h); }
    ctx.restore();
  }
}