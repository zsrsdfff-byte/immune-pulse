// IMMUNE PULSE v2.0 — 60FPS Bioluminescent Cellular Roguelike Engine
// Features: 3 Playable Immune Agents, 3 Organ Arenas (Artery / Lung O2 Bubbles / Brain Synapses),
// 10 Weapons & Passives + 4 Legendary Super-Weapon Evolutions, Chain Lightning, Frost Nova,
// All-Map Magnet Meteor Shower, Adrenaline Overdrive, Boss Supply Chests & Permanent DNA Meta-Lab!

import { sfx } from './audio.js';
import {
  IMMUNE_AGENTS, ORGAN_STAGES, UPGRADE_POOL, SUPER_EVOLUTIONS, DNA_META_UPGRADES
} from './config.js';

const META_KEY = 'immune_pulse_meta_v2';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud-layer');
const overlayEl = document.getElementById('overlay-layer');

const WAVES = [
  { t: 0,   label: 'WAVE 1 · 链球菌群初现' },
  { t: 20,  label: 'WAVE 2 · 流感病毒群袭' },
  { t: 40,  label: '⚠️ BOSS · 超级耐药菌王降临！' },
  { t: 65,  label: 'WAVE 3 · 毒囊与异变瘤增殖' },
  { t: 90,  label: '👑 BOSS · 变异刺突巨兽降临！' },
  { t: 135, label: '☣️ FINAL BOSS · 终极癌变母巢！' }
];

function loadMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) || '{}');
    return {
      dna: Number(raw.dna || 0),
      bestKills: Number(raw.bestKills || 0),
      bestTime: Number(raw.bestTime || 0),
      lab: raw.lab || { meta_hp: 0, meta_dmg: 0, meta_spd: 0, meta_magnet: 0 }
    };
  } catch {
    return { dna: 0, bestKills: 0, bestTime: 0, lab: { meta_hp: 0, meta_dmg: 0, meta_spd: 0, meta_magnet: 0 } };
  }
}

function saveMeta(meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
}

class ImmunePulseGame {
  constructor() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.mode = 'title'; // title | lab | playing | draft | paused | gameover
    this.meta = loadMeta();
    this.selectedAgentId = 'neutrophil';
    this.selectedOrganId = 'artery';

    this.keys = new Set();
    this.pointer = { x: this.w / 2, y: this.h / 2, active: false };
    this.useMouseFollow = false;
    this.lastFrame = performance.now();
    this.globalTime = 0;
    this.shake = 0;
    this.hitStop = 0;

    this.rbcs = Array.from({ length: 42 }, () => this._makeRbc(true));
    this.synapses = Array.from({ length: 14 }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      phase: Math.random() * 6
    }));

    this._resetRunState();
    this._bindEvents();
    this._resize();
    this._showTitle();
    requestAnimationFrame((t) => this._loop(t));
  }

  _getAgent() {
    return IMMUNE_AGENTS.find((a) => a.id === this.selectedAgentId) || IMMUNE_AGENTS[0];
  }

  _getOrgan() {
    return ORGAN_STAGES.find((o) => o.id === this.selectedOrganId) || ORGAN_STAGES[0];
  }

  _makeRbc(randomX = false) {
    const depth = 0.35 + Math.random() * 0.85;
    return {
      x: randomX ? Math.random() * this.w : -80,
      y: 45 + Math.random() * Math.max(200, this.h - 90),
      r: 14 + depth * 22,
      vx: (18 + depth * 42) * (0.85 + Math.random() * 0.3),
      vy: (Math.random() - 0.5) * 8,
      angle: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.7,
      alpha: 0.08 + depth * 0.16
    };
  }

  _resetRunState() {
    const agent = this._getAgent();
    const lab = this.meta.lab || {};

    this.elapsed = 0;
    this.kills = 0;
    this.runDna = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.spawnAccum = 0;
    this.bubbleAccum = 2.5;
    this.bossFlags = { b1: false, b2: false, b3: false };

    const maxHp = agent.hp + (lab.meta_hp || 0) * 15;
    const isMacro = agent.id === 'macrophage';
    const baseR = isMacro ? 23 : 17;
    this.player = {
      x: this.w / 2,
      y: this.h / 2,
      vx: 0,
      vy: 0,
      r: baseR,
      baseR,
      isMacro,
      phagoStacks: 0,
      phagoDecay: 0,
      chompPulse: 0,
      hp: maxHp,
      maxHp,
      xp: 0,
      xpNeed: 16,
      lv: 1,
      speed: agent.speed * (1 + (lab.meta_spd || 0) * 0.07),
      dmgMult: 1 + (lab.meta_dmg || 0) * 0.12,
      magnetR: (isMacro ? 148 : 122) * (1 + (lab.meta_magnet || 0) * 0.2),
      critChance: agent.crit,
      haste: 1.0,
      regenRate: isMacro ? 1.15 : 0.65,
      invuln: 0,
      overdriveTimer: 0,
      pulseCd: 0,
      pulseMaxCd: agent.pulseCd,
      color: agent.color,
      glow: agent.glow,
      trail: []
    };

    this.upgrades = {
      antibody: 0, orbit: 0, tbeam: 0, lightning: 0, frost: 0,
      nova: 0, antibiotic: 0, magnet: 0, haste: 0, regen: 0
    };
    this.upgrades[agent.startWeapon] = 1;
    this.evolutions = new Set();

    this.timers = { antibody: 0.2, tbeam: 0.8, lightning: 1.2, frost: 2.0, nova: 2.2, antibiotic: 2.0 };
    this.orbitAngle = 0;

    this.enemies = [];
    this.projectiles = [];
    this.enemyShots = [];
    this.gems = [];
    this.pickups = []; // magnet | adrenaline | chest
    this.o2Bubbles = [];
    this.particles = [];
    this.beams = [];
    this.arcs = []; // chain lightning visual jagged segments
    this.strikes = [];
    this.zones = []; // evolved carbapenem plasma pools!
    this.rings = [];
    this.floatTexts = [];
    this.activeBoss = null;
    this.draftChoices = [];
  }

  _resize() {
    this.w = canvas.width = window.innerWidth;
    this.h = canvas.height = window.innerHeight;
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.useMouseFollow = false;
      }
      if (this.mode === 'playing' && e.code === 'Space') {
        e.preventDefault();
        this._triggerPulseNova();
      } else if (this.mode === 'draft' && ['1', '2', '3'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (this.draftChoices[idx]) this._pickUpgrade(this.draftChoices[idx]);
      } else if (e.key === 'Escape') {
        if (this.mode === 'playing') this._pauseGame();
        else if (this.mode === 'paused') this._resumeGame();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    canvas.addEventListener('pointermove', (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.active = true;
      if (this.mode === 'playing' && this.keys.size === 0) this.useMouseFollow = true;
    });

    canvas.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.active = true;
      if (this.mode === 'playing') {
        if (e.button === 2) this._triggerPulseNova();
        else this.useMouseFollow = true;
      }
    });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.mode === 'playing') this._triggerPulseNova();
    });

    document.getElementById('btn-pulse-nova')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this._triggerPulseNova();
    });
    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const m = sfx.toggleMute();
      document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
    });
    document.getElementById('btn-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.mode === 'playing') this._pauseGame();
      else if (this.mode === 'paused') this._resumeGame();
    });
  }

  /* ========================================================================
     Title Screen (Agent Picker + Organ Selector + DNA Meta-Lab)
     ======================================================================== */
  _showTitle() {
    this.mode = 'title';
    hudEl.hidden = true;
    overlayEl.hidden = false;
    const m = this.meta;

    overlayEl.innerHTML = `
      <div class="title-card wide-title">
        <div class="title-kicker">IMMUNE PULSE v2.0 · 职业选择 × 器官战场 × 传说超武合成</div>
        <h1>免疫防线：微观战场</h1>

        <div class="selector-section">
          <div class="selector-label">① 选择出战免疫特工</div>
          <div class="picker-grid">
            ${IMMUNE_AGENTS.map((a) => `
              <button class="pick-card ${this.selectedAgentId === a.id ? 'active' : ''}" data-pick-agent="${a.id}">
                <div class="pick-top">
                  <span class="pick-icon">${a.icon}</span>
                  <div>
                    <strong>${a.name}</strong>
                    <small>${a.en}</small>
                  </div>
                </div>
                <p>${a.perk}</p>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="selector-section">
          <div class="selector-label">② 选择微观器官战场</div>
          <div class="picker-grid">
            ${ORGAN_STAGES.map((o) => `
              <button class="pick-card ${this.selectedOrganId === o.id ? 'active' : ''}" data-pick-organ="${o.id}">
                <div class="pick-top">
                  <span class="pick-icon">${o.icon}</span>
                  <div>
                    <strong>${o.name}</strong>
                    <small>${o.en}</small>
                  </div>
                </div>
                <p>${o.desc}</p>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-start-game">⚡ 潜入战场开打</button>
          <button class="btn-dna-lab" id="btn-open-lab">🧬 基因强化实验室（${m.dna} DNA）</button>
        </div>

        <div class="best-strip">
          <span>最高歼敌：<strong>${m.bestKills}</strong></span>
          <span>·</span>
          <span>最长存活：<strong>${this._fmtTime(m.bestTime)}</strong></span>
          <span>·</span>
          <span>提示：武器 Lv.3 + 对应被动可觉醒 <strong>🌟 传说超武</strong>！</span>
        </div>
      </div>
    `;

    overlayEl.querySelectorAll('[data-pick-agent]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock(); sfx.playShoot();
        this.selectedAgentId = b.dataset.pickAgent;
        this._showTitle();
      });
    });
    overlayEl.querySelectorAll('[data-pick-organ]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock(); sfx.playShoot();
        this.selectedOrganId = b.dataset.pickOrgan;
        this._showTitle();
      });
    });
    document.getElementById('btn-open-lab').addEventListener('click', () => {
      sfx.unlock(); sfx.playLevelUp();
      this._showDnaLab();
    });
    document.getElementById('btn-start-game').addEventListener('click', () => {
      sfx.unlock(); sfx.playLevelUp();
      this._startRun();
    });
  }

  _showDnaLab() {
    this.mode = 'lab';
    const lab = this.meta.lab;
    overlayEl.innerHTML = `
      <div class="title-card wide-title">
        <div class="title-kicker">PERMANENT META-LAB · 局外永久基因实验室</div>
        <h2 style="margin:0 0 8px;font-size:1.85rem;">可用基因点数：<span style="color:#ffd466;">🧬 ${this.meta.dna} DNA</span></h2>
        <p style="margin:0 0 18px;font-size:0.86rem;color:#a8cadc;">每局击杀病原体与 Boss 均可永久积累 DNA，强化效果永久继承至所有职业！</p>

        <div class="lab-grid">
          ${DNA_META_UPGRADES.map((u) => {
            const lv = lab[u.id] || 0;
            const maxed = lv >= u.maxLv;
            const cost = u.baseCost * (lv + 1);
            const canBuy = !maxed && this.meta.dna >= cost;
            return `
              <div class="lab-card">
                <div class="pick-top">
                  <span class="pick-icon">${u.icon}</span>
                  <div>
                    <strong>${u.name}</strong>
                    <small>Lv.${lv} / ${u.maxLv}</small>
                  </div>
                </div>
                <p>${u.desc}</p>
                <button class="lab-buy-btn ${canBuy ? 'can' : ''}" data-buy-meta="${u.id}" ${canBuy ? '' : 'disabled'}>
                  ${maxed ? '✓ 已强化满级' : `强化消耗 🧬 ${cost} DNA`}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div style="margin-top:20px;">
          <button class="btn-play-glow" style="padding:11px 34px;font-size:0.98rem;" id="btn-lab-back">← 返回选择界面</button>
        </div>
      </div>
    `;

    overlayEl.querySelectorAll('[data-buy-meta]').forEach((b) => {
      b.addEventListener('click', () => {
        const u = DNA_META_UPGRADES.find((x) => x.id === b.dataset.buyMeta);
        if (!u) return;
        const lv = this.meta.lab[u.id] || 0;
        const cost = u.baseCost * (lv + 1);
        if (lv >= u.maxLv || this.meta.dna < cost) return;
        this.meta.dna -= cost;
        this.meta.lab[u.id] = lv + 1;
        saveMeta(this.meta);
        sfx.playLegendary();
        this._showDnaLab();
      });
    });
    document.getElementById('btn-lab-back').addEventListener('click', () => {
      sfx.playShoot();
      this._showTitle();
    });
  }

  _startRun() {
    this._resetRunState();
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    hudEl.hidden = false;
    for (let i = 0; i < 6; i++) this._spawnEnemy('strep');
    if (this.selectedOrganId === 'lung') {
      for (let i = 0; i < 4; i++) this._spawnO2Bubble();
    }
    this._syncHud();
  }

  _pauseGame() {
    this.mode = 'paused';
    overlayEl.hidden = false;
    overlayEl.innerHTML = `
      <div class="title-card" style="max-width:440px;">
        <div class="title-kicker">PAUSED · 战场已暂停</div>
        <h2 style="margin:0 0 18px;font-size:1.8rem;">休整片刻</h2>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <button class="btn-play-glow" id="btn-resume">继续战斗 [ESC]</button>
          <button class="btn-dna-lab" id="btn-back-title">返回选角与基因实验室</button>
        </div>
      </div>
    `;
    document.getElementById('btn-resume').addEventListener('click', () => this._resumeGame());
    document.getElementById('btn-back-title').addEventListener('click', () => this._showTitle());
  }

  _resumeGame() {
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    this.lastFrame = performance.now();
  }

  _openDraft(isChestBonus = false) {
    this.mode = 'draft';

    // Check Eligible Legendary Super-Weapon Evolutions FIRST!
    const readyEvos = SUPER_EVOLUTIONS.filter((ev) =>
      !this.evolutions.has(ev.id) &&
      (this.upgrades[ev.reqWeapon] || 0) >= 3 &&
      (this.upgrades[ev.reqPassive] || 0) >= 1
    ).map((ev) => ({ ...ev, isLegendary: true }));

    const normals = UPGRADE_POOL
      .filter((u) => (this.upgrades[u.id] || 0) < u.maxLv)
      .sort(() => Math.random() - 0.5);

    this.draftChoices = [...readyEvos.slice(0, 1), ...normals].slice(0, 3);
    if (this.draftChoices.length === 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
      this.mode = 'playing';
      return;
    }

    if (this.draftChoices.some((c) => c.isLegendary)) sfx.playLegendary();
    else sfx.playLevelUp();

    overlayEl.hidden = false;
    overlayEl.innerHTML = `
      <div class="draft-wrap">
        <div class="draft-kicker">${isChestBonus ? '🎁 BOSS SUPPLY CHEST · 黄金基因补给箱！' : `GENETIC EVOLUTION · 免疫等级提升至 LV.${this.player.lv}`}</div>
        <h2 class="draft-title">${this.draftChoices.some((c) => c.isLegendary) ? '🌟 传说超武觉醒！选择你的进化' : '选择一项超级免疫进化'}</h2>
        <div class="draft-grid">
          ${this.draftChoices.map((u, idx) => {
            if (u.isLegendary) {
              return `
                <button class="mut-card legendary" data-mut-idx="${idx}">
                  <div class="mut-icon">${u.icon}</div>
                  <span class="mut-tag legendary">🌟 传说超武合成觉醒</span>
                  <strong>${u.name}</strong>
                  <p>${u.desc}</p>
                  <span class="mut-key">[按 ${idx + 1} 或点击觉醒]</span>
                </button>
              `;
            }
            const curLv = this.upgrades[u.id] || 0;
            return `
              <button class="mut-card" data-mut-idx="${idx}">
                <div class="mut-icon">${u.icon}</div>
                <span class="mut-tag ${curLv === 0 ? 'new' : ''}">${curLv === 0 ? '★ 全新武装' : `升级 Lv.${curLv} → Lv.${curLv + 1}`}</span>
                <strong>${u.name}</strong>
                <p>${u.desc(curLv)}</p>
                <span class="mut-key">[按 ${idx + 1} 或点击选择]</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    overlayEl.querySelectorAll('[data-mut-idx]').forEach((btn) => {
      btn.addEventListener('click', () => this._pickUpgrade(this.draftChoices[Number(btn.dataset.mutIdx)]));
    });
  }

  _pickUpgrade(choice) {
    if (!choice) return;
    if (choice.isLegendary) {
      this.evolutions.add(choice.id);
      sfx.playLegendary();
      this.shake = 14;
      this.rings.push({ x: this.player.x, y: this.player.y, r: 18, maxR: 280, color: '#ffd466', alpha: 1, thick: 7 });
      this.floatTexts.push({ x: this.player.x, y: this.player.y - 34, text: `🌟 ${choice.name} 觉醒！`, color: '#ffd466', size: 18, life: 1.5 });
    } else {
      const id = choice.id;
      this.upgrades[id] = (this.upgrades[id] || 0) + 1;
      if (id === 'magnet') { this.player.magnetR += 52; this.player.speed *= 1.14; }
      else if (id === 'haste') { this.player.haste += 0.18; this.player.critChance = Math.min(0.75, this.player.critChance + 0.08); }
      else if (id === 'regen') { this.player.maxHp += 25; this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35); this.player.regenRate += 1.5; }
      sfx.playNova();
      this.rings.push({ x: this.player.x, y: this.player.y, r: 16, maxR: 180, color: '#58f0ff', alpha: 0.9, thick: 4 });
    }

    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    this.lastFrame = performance.now();
    this._syncHud();
  }

  _showGameOver() {
    this.mode = 'gameover';
    const organMult = this.selectedOrganId === 'brain' ? 1.4 : 1.0;
    const earnedDna = Math.max(8, Math.round((this.kills * 0.65 + this.runDna) * organMult));
    this.meta.dna += earnedDna;
    this.meta.bestKills = Math.max(this.meta.bestKills, this.kills);
    this.meta.bestTime = Math.max(this.meta.bestTime, Math.floor(this.elapsed));
    saveMeta(this.meta);

    hudEl.hidden = true;
    overlayEl.hidden = false;
    overlayEl.innerHTML = `
      <div class="title-card">
        <div class="title-kicker" style="border-color:#ff4769;color:#ff94a8;background:rgba(255,71,105,0.16);">IMMUNE BREACH · 防线告破</div>
        <h1>本局战报</h1>
        <p class="title-desc" style="margin-bottom:14px;">
          你在【${this._getOrgan().name}】浴血奋战 <strong>${this._fmtTime(this.elapsed)}</strong>，共粉碎 <strong>${this.kills}</strong> 个病原体，最高打出 <strong>🔥 ×${this.maxCombo}</strong> 连杀！
        </p>
        <div style="display:inline-block;padding:8px 18px;border-radius:999px;background:rgba(255,212,102,0.16);border:1px solid #ffd466;color:#ffd466;font-weight:900;margin-bottom:22px;">
          🧬 本局斩获永久基因点数：+${earnedDna} DNA（累计 ${this.meta.dna} DNA）
        </div>
        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-retry-now">🔥 再来一局！</button>
          <button class="btn-dna-lab" id="btn-go-lab">🧬 去基因实验室变强</button>
        </div>
      </div>
    `;
    document.getElementById('btn-retry-now').addEventListener('click', () => { sfx.unlock(); sfx.playLevelUp(); this._startRun(); });
    document.getElementById('btn-go-lab').addEventListener('click', () => { sfx.unlock(); sfx.playLevelUp(); this._showDnaLab(); });
  }

  /* ========================================================================
     Combat, Pickups, Bosses & All 7 Weapons + 4 Legendary Super-Weapons!
     ======================================================================== */
  _spawnO2Bubble() {
    this.o2Bubbles.push({
      x: 80 + Math.random() * (this.w - 160),
      y: this.h + 30,
      r: 18 + Math.random() * 8,
      vy: -(24 + Math.random() * 20),
      phase: Math.random() * 6
    });
  }

  _triggerPulseNova() {
    if (this.mode !== 'playing' || this.player.pulseCd > 0) return;
    const p = this.player;
    p.pulseCd = p.pulseMaxCd;
    this.shake = 15;

    if (p.isMacro) {
      // Macrophage Exclusive Ultimate: Lysosome Devour Vortex!
      sfx.playNova();
      sfx.playChomp();
      const maxR = 365;
      p.chompPulse = 1.3;
      this.rings.push({ x: p.x, y: p.y, r: maxR, maxR: 22, color: '#ffd466', alpha: 1.0, thick: 8 });
      this.rings.push({ x: p.x, y: p.y, r: 22, maxR, color: '#ff8822', alpha: 0.95, thick: 6 });
      this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - p.x, es.y - p.y) > maxR);

      let devouredCnt = 0;
      const bonusDmg = (85 + p.lv * 18 + p.phagoStacks * 12) * p.dmgMult;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d <= maxR) {
          if (!e.isBoss && e.hp <= bonusDmg * 1.35) {
            // Pull & devour into Macrophage!
            e.x = p.x + (dx / d) * (p.r + 6);
            e.y = p.y + (dy / d) * (p.r + 6);
            this._devourEnemy(e, true);
            devouredCnt += 1;
          } else {
            this._damageEnemy(e, bonusDmg, true);
            if (!e.isBoss) {
              e.x -= (dx / d) * Math.min(d * 0.55, 130);
              e.y -= (dy / d) * Math.min(d * 0.55, 130);
            }
          }
        }
      }
      if (devouredCnt > 0) {
        this.floatTexts.push({
          x: p.x, y: p.y - p.r - 22,
          text: `🔥 吞噬漩涡 ×${devouredCnt}！`,
          color: '#ffd466', size: 18, life: 1.2
        });
      }
      this._syncHud();
      return;
    }

    sfx.playNova();
    const maxR = 320;
    this.rings.push({ x: p.x, y: p.y, r: 20, maxR, color: '#58f0ff', alpha: 1.0, thick: 7 });
    this.rings.push({ x: p.x, y: p.y, r: 10, maxR: maxR * 0.72, color: '#ffd466', alpha: 0.9, thick: 4 });
    this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - p.x, es.y - p.y) > maxR);

    for (const e of this.enemies) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d <= maxR) {
        this._damageEnemy(e, (60 + p.lv * 14) * p.dmgMult, true);
        const push = e.isBoss ? 45 : 200;
        e.x += (dx / d) * push;
        e.y += (dy / d) * push;
      }
    }
    this._syncHud();
  }

  /** Macrophage Instant Phagocytosis Devour — zero self-damage, heal + growth + stacks! */
  _devourEnemy(e, silentText = false) {
    if (e.hp <= 0 || e.isBoss) return;
    const p = this.player;
    e.hp = 0;
    p.hp = Math.min(p.maxHp, p.hp + 3);
    p.phagoStacks = Math.min(12, p.phagoStacks + 1);
    p.phagoDecay = 4.8;
    p.chompPulse = 1.0;
    sfx.playChomp();
    this.rings.push({ x: p.x, y: p.y, r: p.r + 16, maxR: p.r * 0.65, color: '#ffd466', alpha: 0.85, thick: 4 });
    if (!silentText) {
      this.floatTexts.push({
        x: p.x + (Math.random() - 0.5) * 24,
        y: p.y - p.r - 8,
        text: '吞噬 +3HP',
        color: '#ffd466',
        size: 14,
        life: 0.62
      });
    }
    this._killEnemy(e);
  }

  _spawnEnemy(forceType = null) {
    const side = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    if (side === 0) { x = -30; y = Math.random() * this.h; }
    else if (side === 1) { x = this.w + 30; y = Math.random() * this.h; }
    else if (side === 2) { x = Math.random() * this.w; y = -30; }
    else { x = Math.random() * this.w; y = this.h + 30; }

    let type = forceType;
    if (!type) {
      const r = Math.random();
      if (this.elapsed < 18) type = r < 0.75 ? 'strep' : 'flu';
      else if (this.elapsed < 42) type = r < 0.38 ? 'strep' : r < 0.75 ? 'flu' : 'mrsa';
      else if (this.elapsed < 75) type = r < 0.22 ? 'strep' : r < 0.48 ? 'flu' : r < 0.7 ? 'mrsa' : r < 0.86 ? 'spore' : 'tumor';
      else type = r < 0.2 ? 'flu' : r < 0.44 ? 'mrsa' : r < 0.7 ? 'spore' : 'tumor';
    }

    const organMult = this.selectedOrganId === 'brain' ? 1.22 : 1.0;
    const scale = (1 + this.elapsed * 0.013) * organMult;
    const specs = {
      strep: { r: 12, hp: 20 * scale, spd: 84,  dmg: 8,  xp: 5,  color: '#52ff88', glow: '#29d964' },
      flu:   { r: 13, hp: 26 * scale, spd: 124, dmg: 11, xp: 7,  color: '#ff5277', glow: '#ff1f52' },
      mrsa:  { r: 19, hp: 78 * scale, spd: 66,  dmg: 15, xp: 16, color: '#ffbe3d', glow: '#ff8800' },
      spore: { r: 16, hp: 44 * scale, spd: 88,  dmg: 12, xp: 12, color: '#d46bff', glow: '#a82eff' },
      tumor: { r: 22, hp: 98 * scale, spd: 54,  dmg: 16, xp: 20, color: '#ff42b3', glow: '#b81d7a' }
    };
    const sp = specs[type] || specs.strep;
    this.enemies.push({
      type, x, y, r: sp.r, hp: sp.hp, maxHp: sp.hp,
      speed: sp.spd, dmg: sp.dmg, xp: sp.xp,
      color: sp.color, glow: sp.glow,
      hitFlash: 0, frozenTimer: 0, phase: Math.random() * Math.PI * 2, isBoss: false
    });
  }

  _spawnBoss(which) {
    sfx.playBossSiren();
    this.shake = 16;
    const configs = {
      1: { type: 'boss_mrsa', name: '☣️ 超级耐药菌王 · MRSA ALPHA', r: 42, hp: 820, spd: 64, color: '#ffb830', glow: '#ff6600', dna: 25 },
      2: { type: 'boss_omicron', name: '👑 变异刺突巨兽 · OMICRON LEVIATHAN', r: 46, hp: 1680, spd: 76, color: '#ff3366', glow: '#ff0044', dna: 45 },
      3: { type: 'boss_carcinoma', name: '☣️ 终极癌变母巢 · CARCINOMA PRIME', r: 54, hp: 2900, spd: 68, color: '#d946ef', glow: '#a21caf', dna: 80 }
    };
    const b = configs[which] || configs[1];
    const boss = {
      ...b, x: this.w + 70, y: this.h / 2, maxHp: b.hp, dmg: 22, xp: 100,
      hitFlash: 0, frozenTimer: 0, phase: 0, shootTimer: 2.0, isBoss: true
    };
    this.enemies.push(boss);
    this.activeBoss = boss;
    this.rings.push({ x: this.w / 2, y: this.h / 2, r: 40, maxR: 500, color: '#ff4769', alpha: 0.78, thick: 5 });
  }

  _damageEnemy(e, rawDmg, forceCrit = false) {
    if (e.hp <= 0) return;
    const isCrit = forceCrit || Math.random() < this.player.critChance;
    const dmg = Math.round(rawDmg * (isCrit ? 1.85 : 1));
    e.hp -= dmg;
    e.hitFlash = 0.11;

    this.floatTexts.push({
      x: e.x + (Math.random() - 0.5) * 16,
      y: e.y - e.r,
      text: isCrit ? `${dmg}!` : String(dmg),
      color: isCrit ? '#ffd466' : '#ffffff',
      size: isCrit ? 17 : 13,
      life: 0.52
    });

    if (e.hp <= 0) this._killEnemy(e);
  }

  _killEnemy(e) {
    this.kills += 1;
    this.combo += 1;
    this.comboTimer = 2.7;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    sfx.playPop(e.isBoss || e.type === 'mrsa');

    // Macrophage Titan passive & Evolved Orbit lifesteal!
    if ((this.selectedAgentId === 'macrophage' && Math.random() < 0.14) || this.evolutions.has('evo_orbit')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + (this.evolutions.has('evo_orbit') ? 1.2 : 2));
    }

    if (e.isBoss) {
      this.shake = 22;
      this.hitStop = 0.09; // Juicy hit-stop freeze on Boss kill!
      this.runDna += e.dna || 30;
    }

    const count = e.isBoss ? 44 : 10;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * (e.isBoss ? 300 : 175);
      this.particles.push({
        x: e.x, y: e.y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * (e.isBoss ? 5.5 : 3.5),
        color: i % 3 === 0 ? '#ffffff' : e.color,
        life: 0.35 + Math.random() * 0.35
      });
    }

    if (e.type === 'spore') {
      this.rings.push({ x: e.x, y: e.y, r: 8, maxR: 72, color: '#d46bff', alpha: 0.85, thick: 3 });
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        this.enemyShots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 145, vy: Math.sin(a) * 145, r: 5, color: '#d46bff', life: 2.2 });
      }
    } else if (e.type === 'tumor' && !e.isSplit) {
      for (let k = 0; k < 2; k++) {
        this.enemies.push({
          type: 'strep', x: e.x + (k === 0 ? -16 : 16), y: e.y,
          r: 10, hp: 22, maxHp: 22, speed: 112, dmg: 8, xp: 6,
          color: '#ff66cc', glow: '#ff22aa', hitFlash: 0, frozenTimer: 0, phase: 0, isBoss: false, isSplit: true
        });
      }
    }

    // Drop XP Gems
    const xpMult = this.selectedOrganId === 'brain' ? 1.4 : 1.0;
    const gemCount = e.isBoss ? 14 : (e.type === 'mrsa' || e.type === 'tumor' ? 3 : 1);
    const perXp = Math.max(4, Math.round((e.xp * xpMult) / gemCount));
    for (let i = 0; i < gemCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * (e.isBoss ? 55 : 16);
      this.gems.push({
        x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d,
        xp: perXp, gold: e.isBoss || e.type === 'mrsa', phase: Math.random() * 6, superMagnet: false
      });
    }

    // Battlefield Special Pickups (All-Map Magnet / Adrenaline / Boss Supply Chest!)
    if (e.isBoss) {
      this.activeBoss = null;
      this.pickups.push({ type: 'chest', x: e.x, y: e.y, phase: 0 });
      this.rings.push({ x: e.x, y: e.y, r: 15, maxR: 290, color: '#ffd466', alpha: 1, thick: 6 });
    } else if (e.type === 'mrsa' || e.type === 'tumor') {
      const roll = Math.random();
      if (roll < 0.08) this.pickups.push({ type: 'magnet', x: e.x, y: e.y, phase: 0 });
      else if (roll < 0.14) this.pickups.push({ type: 'adrenaline', x: e.x, y: e.y, phase: 0 });
    }
  }

  _findNearestEnemies(limit = 1) {
    return [...this.enemies]
      .filter((e) => e.hp > 0)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))
      .slice(0, limit);
  }

  _updateWeapons(dt) {
    const p = this.player;
    const h = p.haste * (p.overdriveTimer > 0 ? 1.9 : 1.0);
    const dm = p.dmgMult;

    // 0. Macrophage Passive: Lysosome Phagocytosis Aura (gently pulls & digests nearby pathogens!)
    if (p.isMacro) {
      const auraR = p.r + 36 + p.phagoStacks * 2.5;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d < auraR + e.r) {
          // Gentle pseudopodia pull on non-boss pathogens
          if (!e.isBoss && d > p.r) {
            e.x += (dx / d) * 78 * dt;
            e.y += (dy / d) * 78 * dt;
          }
          if (!e._auraCd || e._auraCd <= 0) {
            e._auraCd = 0.28;
            this._damageEnemy(e, (14 + p.lv * 4 + p.phagoStacks * 2) * dm);
          }
        }
      }
    }

    // 1. Y-Shaped Homing Antibodies (+ Legendary Split-Storm Evolution!)
    const abLv = this.upgrades.antibody;
    if (abLv > 0) {
      const evolved = this.evolutions.has('evo_antibody');
      this.timers.antibody -= dt * h;
      if (this.timers.antibody <= 0 && this.enemies.length > 0) {
        this.timers.antibody = evolved ? 0.24 : Math.max(0.28, 0.72 - abLv * 0.065);
        const count = evolved ? 6 : (abLv === 1 ? 1 : abLv === 2 ? 2 : abLv === 3 ? 3 : abLv === 4 ? 5 : 7);
        const targets = this._findNearestEnemies(count);
        sfx.playShoot();
        for (let i = 0; i < count; i++) {
          const tgt = targets[i % targets.length];
          const baseA = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : (i / count) * Math.PI * 2;
          const ang = baseA + (i - (count - 1) / 2) * 0.16;
          this.projectiles.push({
            x: p.x, y: p.y,
            vx: Math.cos(ang) * 450, vy: Math.sin(ang) * 450,
            speed: evolved ? 560 : (450 + abLv * 25),
            dmg: (evolved ? 38 : (18 + abLv * 8)) * dm,
            target: tgt, life: 2.0,
            color: evolved ? '#ffd466' : '#58f0ff',
            evolvedSplit: evolved
          });
        }
      }
    }

    // 2. Orbiting Macrophage Guard (+ Legendary 8-Star Laser Ring!)
    const orbLv = this.upgrades.orbit;
    if (orbLv > 0) {
      const evolved = this.evolutions.has('evo_orbit');
      this.orbitAngle += dt * (evolved ? 4.4 : (2.6 + orbLv * 0.44)) * h;
      const count = evolved ? 8 : (1 + orbLv);
      const radius = evolved ? 108 : (68 + orbLv * 8);
      for (let i = 0; i < count; i++) {
        const a = this.orbitAngle + (i / count) * Math.PI * 2;
        const ox = p.x + Math.cos(a) * radius;
        const oy = p.y + Math.sin(a) * radius;
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - ox, e.y - oy) < e.r + (evolved ? 18 : 14)) {
            if (!e._orbHitCd || e._orbHitCd <= 0) {
              this._damageEnemy(e, (evolved ? 34 : (16 + orbLv * 7)) * dm, evolved);
              e._orbHitCd = evolved ? 0.18 : 0.28;
              const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
              if (!e.isBoss) { e.x += (dx / d) * 28; e.y += (dy / d) * 28; }
            }
          }
        }
      }
    }

    // 3. Killer T-Cell Piercing Laser (+ Legendary Triple Prism Cannon!)
    const tbLv = this.upgrades.tbeam;
    if (tbLv > 0) {
      const evolved = this.evolutions.has('evo_tbeam');
      this.timers.tbeam -= dt * h;
      if (this.timers.tbeam <= 0 && this.enemies.length > 0) {
        this.timers.tbeam = evolved ? 0.92 : Math.max(1.05, 2.35 - tbLv * 0.24);
        const tgt = this._findNearestEnemies(1)[0];
        if (tgt) {
          sfx.playLaser();
          const baseAng = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          const offsets = evolved ? [-0.26, 0, 0.26] : [0];
          const len = 620;
          for (const off of offsets) {
            const ang = baseAng + off;
            const x2 = p.x + Math.cos(ang) * len, y2 = p.y + Math.sin(ang) * len;
            this.beams.push({ x1: p.x, y1: p.y, x2, y2, width: evolved ? 18 : (8 + tbLv * 2), color: evolved ? '#ffd466' : '#58f0ff', life: 0.26, maxLife: 0.26 });
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const t = Math.max(0, Math.min(1, ((e.x - p.x) * (x2 - p.x) + (e.y - p.y) * (y2 - p.y)) / (len * len)));
              const cx = p.x + t * (x2 - p.x), cy = p.y + t * (y2 - p.y);
              if (Math.hypot(e.x - cx, e.y - cy) < e.r + (evolved ? 22 : 16)) {
                this._damageEnemy(e, (evolved ? 68 : (34 + tbLv * 18)) * dm, true);
              }
            }
          }
        }
      }
    }

    // 4. Complement Chain Lightning (NEW!)
    const ltLv = this.upgrades.lightning;
    if (ltLv > 0) {
      this.timers.lightning -= dt * h;
      if (this.timers.lightning <= 0 && this.enemies.length > 0) {
        this.timers.lightning = Math.max(0.85, 1.95 - ltLv * 0.2);
        const first = this._findNearestEnemies(1)[0];
        if (first) {
          sfx.playLightning();
          const jumps = 3 + ltLv * 2;
          const hitSet = new Set([first]);
          let cur = first;
          const pts = [{ x: p.x, y: p.y }, { x: cur.x, y: cur.y }];
          this._damageEnemy(cur, (24 + ltLv * 12) * dm);
          for (let j = 1; j < jumps; j++) {
            let best = null, bestD = 210 + ltLv * 25;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || hitSet.has(cand)) continue;
              const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
              if (d < bestD) { bestD = d; best = cand; }
            }
            if (!best) break;
            hitSet.add(best);
            pts.push({ x: best.x, y: best.y });
            this._damageEnemy(best, (20 + ltLv * 10) * dm);
            cur = best;
          }
          this.arcs.push({ pts, life: 0.26, maxLife: 0.26 });
        }
      }
    }

    // 5. Interferon Frost Nova (NEW — slows & chills enemies!)
    const frLv = this.upgrades.frost;
    if (frLv > 0) {
      this.timers.frost -= dt * h;
      if (this.timers.frost <= 0) {
        this.timers.frost = Math.max(2.1, 4.0 - frLv * 0.35);
        const rad = 165 + frLv * 32;
        sfx.playFrost();
        this.rings.push({ x: p.x, y: p.y, r: 16, maxR: rad, color: '#80eaff', alpha: 0.95, thick: 6 });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad) {
            e.frozenTimer = Math.max(e.frozenTimer || 0, 2.2 + frLv * 0.45);
            this._damageEnemy(e, (18 + frLv * 10) * dm);
          }
        }
      }
    }

    // 6. Cytokine Flame Nova Ring
    const nvLv = this.upgrades.nova;
    if (nvLv > 0) {
      this.timers.nova -= dt * h;
      if (this.timers.nova <= 0) {
        this.timers.nova = Math.max(1.8, 3.6 - nvLv * 0.32);
        const rad = 150 + nvLv * 28;
        this.rings.push({ x: p.x, y: p.y, r: 16, maxR: rad, color: '#ffaa33', alpha: 0.92, thick: 5 });
        sfx.playPop(true);
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d <= rad) {
            this._damageEnemy(e, (26 + nvLv * 13) * dm);
            if (!e.isBoss && d > 1) { e.x += ((e.x - p.x) / d) * 70; e.y += ((e.y - p.y) / d) * 70; }
          }
        }
      }
    }

    // 7. Broad-Spectrum Antibiotic Orbital Strike (+ Legendary Carbapenem Plasma Pool!)
    const abxLv = this.upgrades.antibiotic;
    if (abxLv > 0) {
      const evolved = this.evolutions.has('evo_antibiotic');
      this.timers.antibiotic -= dt * h;
      if (this.timers.antibiotic <= 0 && this.enemies.length > 0) {
        this.timers.antibiotic = evolved ? 1.55 : Math.max(1.5, 3.2 - abxLv * 0.3);
        const count = evolved ? 3 : Math.min(3, 1 + Math.floor(abxLv / 2));
        for (let k = 0; k < count; k++) {
          const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          if (target) {
            this.strikes.push({
              x: target.x, y: target.y,
              r: (evolved ? 105 : 74) + abxLv * 12,
              fuse: 0.52, maxFuse: 0.52,
              dmg: (evolved ? 82 : (54 + abxLv * 22)) * dm,
              leavesPool: evolved
            });
          }
        }
      }
    }
  }

  /* ========================================================================
     Main 60FPS Update Loop
     ======================================================================== */
  _update(dt) {
    this.globalTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 42);

    for (const rbc of this.rbcs) {
      rbc.x += rbc.vx * dt;
      rbc.y += rbc.vy * dt + Math.sin(this.globalTime + rbc.angle) * 0.15;
      rbc.angle += rbc.rotSpd * dt;
      if (rbc.x > this.w + 90) Object.assign(rbc, this._makeRbc(false));
    }

    if (this.mode !== 'playing') return;
    if (this.hitStop > 0) { this.hitStop -= dt; return; }

    this.elapsed += dt;
    const p = this.player;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.pulseCd > 0) p.pulseCd = Math.max(0, p.pulseCd - dt);
    if (p.overdriveTimer > 0) p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    if (p.chompPulse > 0) p.chompPulse = Math.max(0, p.chompPulse - dt * 5.2);
    if (p.isMacro) {
      if (p.phagoDecay > 0) {
        p.phagoDecay -= dt;
      } else if (p.phagoStacks > 0) {
        p.phagoStacks -= 1;
        p.phagoDecay = 2.4;
      }
      p.r = p.baseR + p.phagoStacks * 0.65;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.regenRate * dt);

    // Movement
    let ix = 0, iy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    const phagoSpdMult = p.isMacro ? (1 + p.phagoStacks * 0.02) : 1.0;
    const effSpeed = p.speed * phagoSpdMult * (p.overdriveTimer > 0 ? 1.25 : 1.0);
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      p.vx += ((ix / len) * effSpeed - p.vx) * Math.min(1, dt * 12);
      p.vy += ((iy / len) * effSpeed - p.vy) * Math.min(1, dt * 12);
    } else if (this.useMouseFollow && this.pointer.active) {
      const dx = this.pointer.x - p.x, dy = this.pointer.y - p.y, dist = Math.hypot(dx, dy);
      if (dist > 10) {
        const desiredSpd = Math.min(effSpeed, dist * 4.6);
        p.vx += ((dx / dist) * desiredSpd - p.vx) * Math.min(1, dt * 12);
        p.vy += ((dy / dist) * desiredSpd - p.vy) * Math.min(1, dt * 12);
      } else { p.vx *= 0.82; p.vy *= 0.82; }
    } else { p.vx *= 0.84; p.vy *= 0.84; }

    p.x = Math.max(24, Math.min(this.w - 24, p.x + p.vx * dt));
    p.y = Math.max(46, Math.min(this.h - 24, p.y + p.vy * dt));
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.shift();

    // Lung Organ Mechanic: Drifting O2 Bubbles!
    if (this.selectedOrganId === 'lung') {
      this.bubbleAccum -= dt;
      if (this.bubbleAccum <= 0 && this.o2Bubbles.length < 6) {
        this.bubbleAccum = 4.2;
        this._spawnO2Bubble();
      }
      for (const b of this.o2Bubbles) {
        b.y += b.vy * dt;
        b.x += Math.sin(this.globalTime * 2 + b.phase) * 14 * dt;
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.r + b.r) {
          b.popped = true;
          p.hp = Math.min(p.maxHp, p.hp + 6);
          sfx.playFrost();
          this.rings.push({ x: b.x, y: b.y, r: 10, maxR: 120, color: '#7df6ff', alpha: 0.9, thick: 4 });
          this.floatTexts.push({ x: b.x, y: b.y - 10, text: '+6 O2!', color: '#7df6ff', size: 15, life: 0.7 });
          for (const e of this.enemies) {
            if (Math.hypot(e.x - b.x, e.y - b.y) < 120) this._damageEnemy(e, 28 * p.dmgMult);
          }
        }
      }
      this.o2Bubbles = this.o2Bubbles.filter((b) => !b.popped && b.y > -40);
    }

    // Boss Spawns + Pathogen Waves
    if (!this.bossFlags.b1 && this.elapsed >= 40) { this.bossFlags.b1 = true; this._spawnBoss(1); }
    if (!this.bossFlags.b2 && this.elapsed >= 90) { this.bossFlags.b2 = true; this._spawnBoss(2); }
    if (!this.bossFlags.b3 && this.elapsed >= 135) { this.bossFlags.b3 = true; this._spawnBoss(3); }

    const spawnRate = Math.max(0.2, 0.9 - this.elapsed * 0.0065);
    this.spawnAccum += dt;
    if (this.spawnAccum >= spawnRate && this.enemies.length < 85) {
      this.spawnAccum = 0;
      this._spawnEnemy();
      if (this.elapsed > 28 && Math.random() < 0.48) this._spawnEnemy();
    }

    this._updateWeapons(dt);

    // Update Projectiles (with Legendary Split-Burst!)
    const splitSpawns = [];
    for (const pr of this.projectiles) {
      pr.life -= dt;
      if (pr.target && pr.target.hp > 0) {
        const desiredA = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x);
        const curA = Math.atan2(pr.vy, pr.vx);
        let diff = desiredA - curA;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextA = curA + diff * Math.min(1, dt * 8.2);
        pr.vx = Math.cos(nextA) * pr.speed;
        pr.vy = Math.sin(nextA) * pr.speed;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + 10) {
          this._damageEnemy(e, pr.dmg);
          pr.life = 0;
          if (pr.evolvedSplit) {
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI * 2 + Math.random();
              splitSpawns.push({
                x: pr.x, y: pr.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440,
                speed: 480, dmg: pr.dmg * 0.55, target: this._findNearestEnemies(4)[k],
                life: 0.75, color: '#d88aff', evolvedSplit: false
              });
            }
          }
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0).concat(splitSpawns);

    // Antibiotic Strikes & Evolved Plasma Pools
    for (const st of this.strikes) {
      st.fuse -= dt;
      if (st.fuse <= 0) {
        sfx.playNova();
        this.shake = Math.max(this.shake, 8);
        this.rings.push({ x: st.x, y: st.y, r: 10, maxR: st.r, color: '#45d9ff', alpha: 1, thick: 5 });
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - st.x, e.y - st.y) <= st.r + e.r) this._damageEnemy(e, st.dmg, true);
        }
        if (st.leavesPool) {
          this.zones.push({ x: st.x, y: st.y, r: st.r * 0.9, life: 4.0, tick: 0.25, dmg: st.dmg * 0.34 });
        }
      }
    }
    this.strikes = this.strikes.filter((st) => st.fuse > 0);

    for (const z of this.zones) {
      z.life -= dt;
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.35;
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) this._damageEnemy(e, z.dmg);
        }
      }
    }
    this.zones = this.zones.filter((z) => z.life > 0);

    // Update Enemies
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.phase += dt * 4;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e._orbHitCd > 0) e._orbHitCd -= dt;
      if (e._auraCd > 0) e._auraCd -= dt;
      if (e._biteCd > 0) e._biteCd -= dt;
      if (e.frozenTimer > 0) e.frozenTimer -= dt;

      const slowFactor = e.frozenTimer > 0 ? (e.isBoss ? 0.65 : 0.35) : 1.0;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * e.speed * slowFactor * dt;
      e.y += (dy / d) * e.speed * slowFactor * dt;

      if (e.isBoss) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 2.4;
          const volley = e.type === 'boss_carcinoma' ? 12 : e.type === 'boss_omicron' ? 10 : 7;
          for (let k = 0; k < volley; k++) {
            const a = (k / volley) * Math.PI * 2 + e.phase;
            this.enemyShots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, r: 6, color: e.color, life: 4 });
          }
        }
      }

      if (d < p.r + e.r + (p.isMacro && !e.isBoss ? 8 : -2)) {
        if (p.isMacro && !e.isBoss) {
          // MACROPHAGE PHAGOCYTOSIS: Zero contact damage from normal pathogens!
          const devourThreshold = (62 + p.lv * 10 + p.phagoStacks * 5) * p.dmgMult;
          if (e.hp <= devourThreshold) {
            this._devourEnemy(e);
          } else if (!e._biteCd || e._biteCd <= 0) {
            // Crushing melee chomp on high-HP elites (MRSA / Tumor) + bounce back!
            e._biteCd = 0.2;
            p.chompPulse = 0.72;
            sfx.playChomp();
            this._damageEnemy(e, (46 + p.lv * 9) * p.dmgMult, true);
            if (e.hp > 0) {
              e.x -= (dx / d) * 34;
              e.y -= (dy / d) * 34;
            }
          }
        } else if (p.invuln <= 0) {
          // Boss contact (or non-Macrophage contact): Macrophage has 40% armor & counter-bites Boss!
          if (p.isMacro && e.isBoss) {
            this._damageEnemy(e, (55 + p.lv * 12) * p.dmgMult, true);
            p.chompPulse = 0.8;
            sfx.playChomp();
            this._hurtPlayer(Math.max(4, Math.round(e.dmg * 0.6)));
          } else {
            this._hurtPlayer(e.dmg);
          }
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // Enemy Shots
    for (const es of this.enemyShots) {
      es.x += es.vx * dt; es.y += es.vy * dt; es.life -= dt;
      if (Math.hypot(es.x - p.x, es.y - p.y) < p.r + es.r && p.invuln <= 0) {
        es.life = 0;
        this._hurtPlayer(p.isMacro ? 7 : 12);
      }
    }
    this.enemyShots = this.enemyShots.filter((es) => es.life > 0);

    // Special Battlefield Pickups (Magnet / Adrenaline / Boss Supply Chest!)
    for (const pk of this.pickups) {
      pk.phase += dt * 4;
      if (Math.hypot(pk.x - p.x, pk.y - p.y) < p.r + 22) {
        pk.taken = true;
        if (pk.type === 'magnet') {
          sfx.playMagnetWave();
          this.rings.push({ x: p.x, y: p.y, r: 20, maxR: 460, color: '#58f0ff', alpha: 0.9, thick: 5 });
          this.floatTexts.push({ x: p.x, y: p.y - 28, text: '🧲 全图超级磁吸！', color: '#58f0ff', size: 17, life: 1.2 });
          for (const g of this.gems) g.superMagnet = true;
        } else if (pk.type === 'adrenaline') {
          sfx.playLevelUp();
          p.hp = Math.min(p.maxHp, p.hp + 40);
          p.overdriveTimer = 5.5;
          this.floatTexts.push({ x: p.x, y: p.y - 28, text: '💉 肾上腺素狂暴 5.5s！', color: '#ffd466', size: 17, life: 1.2 });
        } else if (pk.type === 'chest') {
          this.pickups = this.pickups.filter((x) => !x.taken);
          this._openDraft(true);
          return;
        }
      }
    }
    this.pickups = this.pickups.filter((pk) => !pk.taken);

    // XP Gems (supports All-Map Meteor Magnet!)
    for (const g of this.gems) {
      g.phase += dt * 5;
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
      if (g.superMagnet || d < p.magnetR) {
        const pull = g.superMagnet ? 780 : (450 + (1 - d / p.magnetR) * 320);
        g.x += (dx / d) * pull * dt;
        g.y += (dy / d) * pull * dt;
      }
      if (d < p.r + 12) {
        g.collected = true;
        p.xp += g.xp;
        sfx.playXpGem();
        if (p.xp >= p.xpNeed) {
          p.xp -= p.xpNeed;
          p.lv += 1;
          p.xpNeed = Math.round(p.xpNeed * 1.36 + 10);
          this._openDraft(false);
          break;
        }
      }
    }
    this.gems = this.gems.filter((g) => !g.collected);

    // FX Lifetimes
    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    for (const a of this.arcs) a.life -= dt;
    this.arcs = this.arcs.filter((a) => a.life > 0);
    for (const r of this.rings) { r.r += (r.maxR - r.r) * Math.min(1, dt * 11); r.alpha -= dt * 2.4; }
    this.rings = this.rings.filter((r) => r.alpha > 0.02);
    for (const ft of this.floatTexts) { ft.y -= dt * 38; ft.life -= dt; }
    this.floatTexts = this.floatTexts.filter((ft) => ft.life > 0);

    this._syncHud();
  }

  _hurtPlayer(dmg) {
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.player.invuln = 0.55;
    this.shake = 10;
    sfx.playHurt();
    this.rings.push({ x: this.player.x, y: this.player.y, r: 10, maxR: 85, color: '#ff3355', alpha: 0.9, thick: 4 });
    if (this.player.hp <= 0) this._showGameOver();
  }

  _fmtTime(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  _syncHud() {
    const p = this.player;
    const xpFill = document.getElementById('hud-xp-fill');
    if (xpFill) xpFill.style.width = `${Math.min(100, (p.xp / p.xpNeed) * 100)}%`;
    const lvEl = document.getElementById('hud-lv');
    if (lvEl) lvEl.textContent = `LV ${p.lv}`;

    const hpFill = document.getElementById('hud-hp-fill');
    if (hpFill) hpFill.style.width = `${(p.hp / p.maxHp) * 100}%`;
    const hpTxt = document.getElementById('hud-hp-text');
    if (hpTxt) hpTxt.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;

    document.getElementById('hud-clock').textContent = this._fmtTime(this.elapsed);
    const wave = [...WAVES].reverse().find((w) => this.elapsed >= w.t) || WAVES[0];
    const phagoTag = p.isMacro && p.phagoStacks > 0 ? ` · 🔥吞噬×${p.phagoStacks}` : '';
    document.getElementById('hud-wave').textContent = `${this._getOrgan().icon} ${wave.label}${phagoTag}${p.overdriveTimer > 0 ? ' · 💉狂暴!' : ''}`;
    document.getElementById('hud-kills').textContent = String(this.kills);

    const comboEl = document.getElementById('hud-combo');
    if (comboEl) { comboEl.hidden = this.combo < 3; comboEl.textContent = `🔥 ×${this.combo}`; }

    const wBox = document.getElementById('hud-weapons');
    if (wBox) {
      const evoBadges = [...this.evolutions].map((eid) => {
        const ev = SUPER_EVOLUTIONS.find((x) => x.id === eid);
        return ev ? `<span class="weapon-badge evo">${ev.icon} <small>MAX</small></span>` : '';
      }).join('');
      const normBadges = UPGRADE_POOL
        .filter((u) => (this.upgrades[u.id] || 0) > 0)
        .map((u) => `<span class="weapon-badge">${u.icon} <small>Lv.${this.upgrades[u.id]}</small></span>`)
        .join('');
      wBox.innerHTML = evoBadges + normBadges;
    }

    const bossWrap = document.getElementById('boss-bar-wrap');
    if (bossWrap) {
      if (this.activeBoss && this.activeBoss.hp > 0) {
        bossWrap.hidden = false;
        const pct = Math.max(0, Math.round((this.activeBoss.hp / this.activeBoss.maxHp) * 100));
        document.getElementById('boss-name').textContent = this.activeBoss.name;
        document.getElementById('boss-hp-num').textContent = `${pct}%`;
        document.getElementById('boss-bar-fill').style.width = `${pct}%`;
      } else {
        bossWrap.hidden = true;
      }
    }

    const pBtn = document.getElementById('btn-pulse-nova');
    const pLbl = document.getElementById('pulse-label');
    if (pBtn && pLbl) {
      const ready = p.pulseCd <= 0;
      pBtn.classList.toggle('ready', ready);
      const skillName = p.isMacro ? '🔥 溶酶体吞噬漩涡' : '⚡ 细胞因子清屏波';
      pLbl.textContent = ready ? `${skillName} [空格 / 右键]` : `${skillName}充能中 (${p.pulseCd.toFixed(1)}s)`;
    }
  }

  /* ========================================================================
     Bioluminescent Organ Renderer (Artery / Lung / Brain!)
     ======================================================================== */
  _render() {
    const g = ctx, w = this.w, h = this.h;
    const organ = this._getOrgan();

    g.save();
    if (this.shake > 0.5) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);

    const pulse = Math.sin(this.globalTime * 2.2) * 0.5 + 0.5;
    const [cr, cg, cb] = organ.bgCenter;
    const bg = g.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, `rgb(${Math.round(cr + pulse * 10)}, ${Math.round(cg + pulse * 6)}, ${Math.round(cb + pulse * 10)})`);
    bg.addColorStop(0.55, organ.bgMid);
    bg.addColorStop(1, organ.bgEdge);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Top/Bottom organ boundary glow
    const wt = g.createLinearGradient(0, 0, 0, 60);
    wt.addColorStop(0, `rgba(${organ.wallColor}, ${0.24 + pulse * 0.1})`);
    wt.addColorStop(1, `rgba(${organ.wallColor}, 0)`);
    g.fillStyle = wt; g.fillRect(0, 0, w, 60);

    const wb = g.createLinearGradient(0, h, 0, h - 60);
    wb.addColorStop(0, `rgba(${organ.wallColor}, ${0.24 + pulse * 0.1})`);
    wb.addColorStop(1, `rgba(${organ.wallColor}, 0)`);
    g.fillStyle = wb; g.fillRect(0, h - 60, w, 60);

    // Organ-Specific Background Life!
    if (organ.id === 'artery') {
      for (const rbc of this.rbcs) {
        g.save(); g.translate(rbc.x, rbc.y); g.rotate(rbc.angle);
        g.fillStyle = `rgba(218, 36, 66, ${rbc.alpha})`;
        g.beginPath(); g.ellipse(0, 0, rbc.r, rbc.r * 0.74, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = `rgba(98, 12, 28, ${rbc.alpha * 1.15})`;
        g.beginPath(); g.ellipse(0, 0, rbc.r * 0.48, rbc.r * 0.34, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    } else if (organ.id === 'lung') {
      for (const rbc of this.rbcs) {
        g.strokeStyle = `rgba(110, 238, 255, ${rbc.alpha * 0.85})`;
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(rbc.x, rbc.y, rbc.r * 0.9, 0, Math.PI * 2); g.stroke();
      }
    } else {
      // Brain Neural Barrier synaptic grid!
      g.strokeStyle = 'rgba(194, 120, 255, 0.12)';
      g.lineWidth = 1.2;
      for (let i = 0; i < this.synapses.length; i++) {
        const a = this.synapses[i];
        const b = this.synapses[(i + 1) % this.synapses.length];
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        const glow = 0.25 + 0.35 * Math.sin(this.globalTime * 2.5 + a.phase);
        g.fillStyle = `rgba(216, 150, 255, ${glow})`;
        g.beginPath(); g.arc(a.x, a.y, 4, 0, Math.PI * 2); g.fill();
      }
    }

    if (this.mode === 'title' || this.mode === 'lab') {
      g.restore();
      return;
    }

    // Additive Bioluminescent FX Layer
    g.save();
    g.globalCompositeOperation = 'lighter';

    // Evolved Carbapenem Burning Plasma Pools
    for (const z of this.zones) {
      const a = Math.min(0.45, z.life * 0.2);
      g.fillStyle = `rgba(56, 224, 255, ${a})`;
      g.beginPath(); g.arc(z.x, z.y, z.r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `rgba(165, 250, 255, ${a * 1.8})`;
      g.lineWidth = 2.5;
      g.stroke();
    }

    // Interactive Lung O2 Bubbles
    for (const b of this.o2Bubbles) {
      g.fillStyle = 'rgba(125, 246, 255, 0.22)';
      g.strokeStyle = '#9ef8ff';
      g.lineWidth = 2;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ffffff';
      g.font = 'bold 10px Consolas, sans-serif'; g.textAlign = 'center';
      g.fillText('O2', b.x, b.y + 4);
    }

    // Antibiotic Strikes
    for (const st of this.strikes) {
      const prog = 1 - st.fuse / st.maxFuse;
      g.strokeStyle = 'rgba(69, 217, 255, 0.85)'; g.lineWidth = 2;
      g.beginPath(); g.arc(st.x, st.y, st.r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = `rgba(69, 217, 255, ${0.12 + prog * 0.25})`;
      g.beginPath(); g.arc(st.x, st.y, st.r * prog, 0, Math.PI * 2); g.fill();
    }

    // Expanding Rings
    for (const r of this.rings) {
      g.strokeStyle = r.color; g.globalAlpha = Math.max(0, r.alpha); g.lineWidth = r.thick || 4;
      g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;

    // Killer T-Cell Beams
    for (const b of this.beams) {
      const a = b.life / b.maxLife;
      g.strokeStyle = b.color || '#58f0ff'; g.globalAlpha = a; g.lineWidth = b.width * a; g.lineCap = 'round';
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = (b.width * 0.42) * a;
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
    }
    g.globalAlpha = 1;

    // Complement Chain Lightning Arcs!
    for (const arc of this.arcs) {
      const a = arc.life / arc.maxLife;
      g.strokeStyle = `rgba(140, 226, 255, ${a})`; g.lineWidth = 3.2;
      g.beginPath();
      for (let i = 0; i < arc.pts.length - 1; i++) {
        const p1 = arc.pts[i], p2 = arc.pts[i + 1];
        const mx = (p1.x + p2.x) / 2 + (Math.random() - 0.5) * 18;
        const my = (p1.y + p2.y) / 2 + (Math.random() - 0.5) * 18;
        if (i === 0) g.moveTo(p1.x, p1.y);
        g.lineTo(mx, my); g.lineTo(p2.x, p2.y);
      }
      g.stroke();
    }

    // XP Gems
    for (const gm of this.gems) {
      const sz = (gm.gold ? 6.5 : 4.5) + Math.sin(gm.phase) * 1.1;
      g.fillStyle = gm.gold ? '#ffd466' : '#45f5d8';
      g.beginPath();
      g.moveTo(gm.x, gm.y - sz); g.lineTo(gm.x + sz * 0.78, gm.y);
      g.lineTo(gm.x, gm.y + sz); g.lineTo(gm.x - sz * 0.78, gm.y);
      g.closePath(); g.fill();
    }

    // Y-Shaped Homing Antibodies
    for (const pr of this.projectiles) {
      const ang = Math.atan2(pr.vy, pr.vx);
      g.save(); g.translate(pr.x, pr.y); g.rotate(ang);
      g.strokeStyle = pr.color; g.lineWidth = pr.evolvedSplit ? 3.6 : 2.8; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-8, 0); g.lineTo(2, 0); g.lineTo(9, -6);
      g.moveTo(2, 0); g.lineTo(9, 6);
      g.stroke(); g.restore();
    }

    // Enemy Shots & Particles
    for (const es of this.enemyShots) {
      g.fillStyle = es.color; g.beginPath(); g.arc(es.x, es.y, es.r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(es.x, es.y, es.r * 0.42, 0, Math.PI * 2); g.fill();
    }
    for (const pt of this.particles) {
      g.globalAlpha = Math.max(0, pt.life * 1.8);
      g.fillStyle = pt.color; g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();

    // Battlefield Special Pickups (Magnet / Adrenaline / Boss Golden Chest!)
    for (const pk of this.pickups) {
      const bob = Math.sin(pk.phase) * 4;
      g.save();
      g.translate(pk.x, pk.y + bob);
      const col = pk.type === 'chest' ? '#ffd466' : pk.type === 'magnet' ? '#58f0ff' : '#3df5a7';
      g.shadowBlur = 22; g.shadowColor = col;
      g.fillStyle = 'rgba(12, 22, 34, 0.9)'; g.strokeStyle = col; g.lineWidth = 2.5;
      g.beginPath(); g.arc(0, 0, pk.type === 'chest' ? 20 : 16, 0, Math.PI * 2); g.fill(); g.stroke();
      g.shadowBlur = 0;
      g.font = pk.type === 'chest' ? '18px sans-serif' : '15px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(pk.type === 'chest' ? '🎁' : pk.type === 'magnet' ? '🧲' : '💉', 0, 1);
      g.restore();
    }

    // Pathogens & Bosses
    for (const e of this.enemies) this._drawEnemy(g, e);

    // Orbiting Macrophages (+ Evolved Laser Chain Ring!)
    const orbLv = this.upgrades.orbit;
    if (orbLv > 0) {
      const evolved = this.evolutions.has('evo_orbit');
      const count = evolved ? 8 : (1 + orbLv);
      const radius = evolved ? 108 : (68 + orbLv * 8);
      if (evolved) {
        g.save();
        g.strokeStyle = 'rgba(255, 212, 102, 0.55)'; g.lineWidth = 3;
        g.shadowBlur = 16; g.shadowColor = '#ffd466';
        g.beginPath(); g.arc(this.player.x, this.player.y, radius, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
      for (let i = 0; i < count; i++) {
        const a = this.orbitAngle + (i / count) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * radius;
        const oy = this.player.y + Math.sin(a) * radius;
        g.save();
        g.shadowBlur = 16; g.shadowColor = '#ffd466';
        g.fillStyle = evolved ? 'rgba(255, 212, 102, 0.5)' : 'rgba(255, 212, 102, 0.28)';
        g.strokeStyle = '#ffd466'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(ox, oy, evolved ? 14 : 12, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff5cc'; g.beginPath(); g.arc(ox, oy, 4.8, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }

    this._drawPlayer(g);

    // Floating Damage & Evolution Text
    g.textAlign = 'center';
    for (const ft of this.floatTexts) {
      g.globalAlpha = Math.min(1, ft.life * 2);
      g.font = `900 ${ft.size}px Consolas, "Microsoft YaHei", sans-serif`;
      g.fillStyle = ft.color;
      g.fillText(ft.text, ft.x, ft.y);
    }
    g.globalAlpha = 1;

    // Low-HP Urgent Crimson Vignette Pulse!
    if (this.player.hp / this.player.maxHp < 0.3) {
      const lowAlpha = 0.22 + Math.sin(this.globalTime * 8) * 0.12;
      g.strokeStyle = `rgba(255, 45, 85, ${lowAlpha})`;
      g.lineWidth = 24;
      g.strokeRect(0, 0, w, h);
    }

    g.restore();
  }

  _drawPlayer(g) {
    const p = this.player;
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i], frac = i / p.trail.length;
      g.fillStyle = (p.overdriveTimer > 0 || p.isMacro)
        ? `rgba(255, 196, 78, ${frac * 0.22})`
        : `rgba(88, 240, 255, ${frac * 0.16})`;
      g.beginPath(); g.arc(t.x, t.y, p.r * frac * 0.85, 0, Math.PI * 2); g.fill();
    }

    g.save();
    g.translate(p.x, p.y);
    const flashHurt = p.invuln > 0 && Math.floor(this.globalTime * 20) % 2 === 0;

    if (p.isMacro) {
      // Macrophage Lysosome Phagocytosis Aura Ring
      const auraR = p.r + 36 + p.phagoStacks * 2.5;
      const auraPulse = 0.12 + 0.06 * Math.sin(this.globalTime * 5) + p.chompPulse * 0.16;
      const grad = g.createRadialGradient(0, 0, p.r * 0.7, 0, 0, auraR);
      grad.addColorStop(0, `rgba(255, 190, 64, ${auraPulse * 1.4})`);
      grad.addColorStop(1, 'rgba(255, 140, 28, 0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(0, 0, auraR, 0, Math.PI * 2); g.fill();

      g.save();
      g.rotate(this.globalTime * 0.9);
      g.setLineDash([8, 8]);
      g.strokeStyle = `rgba(255, 212, 102, ${0.32 + p.phagoStacks * 0.03})`;
      g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, auraR, 0, Math.PI * 2); g.stroke();
      g.restore();

      // Animated Pseudopodia Cell Membrane (elastic squash/pop on devour!)
      const chompScale = 1 + p.chompPulse * 0.22;
      g.scale(chompScale, chompScale);
      g.shadowBlur = 28;
      g.shadowColor = flashHurt ? '#ff4769' : '#ff9d2e';
      g.fillStyle = flashHurt ? 'rgba(255, 71, 105, 0.45)' : 'rgba(255, 190, 64, 0.34)';
      g.strokeStyle = flashHurt ? '#ff8da1' : '#ffd466';
      g.lineWidth = 3.5;
      g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const lobe = Math.sin(a * 6 + this.globalTime * 6) * 3.8 + Math.cos(a * 3 - this.globalTime * 3.8) * 2.2;
        const rr = p.r + lobe;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill(); g.stroke();

      // Authentic Kidney/Bean-Shaped Macrophage Nucleus + Glowing Lysosome Granules
      g.shadowBlur = 0;
      g.fillStyle = '#fff3cc';
      g.beginPath();
      g.arc(-4, -3, 7.2, 0, Math.PI * 2);
      g.arc(4, 3, 6.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 130, 32, 0.72)';
      for (let k = 0; k < Math.min(6, 2 + Math.floor(p.phagoStacks / 2)); k++) {
        const ga = this.globalTime * 2 + k * 1.1;
        g.beginPath();
        g.arc(Math.cos(ga) * (p.r * 0.56), Math.sin(ga) * (p.r * 0.56), 2.4, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      return;
    }

    g.shadowBlur = 24;
    g.shadowColor = flashHurt ? '#ff4769' : (p.overdriveTimer > 0 ? '#ffd466' : p.glow);
    g.fillStyle = flashHurt ? 'rgba(255, 71, 105, 0.45)' : 'rgba(88, 240, 255, 0.26)';
    g.strokeStyle = flashHurt ? '#ff8da1' : (p.overdriveTimer > 0 ? '#ffd466' : p.color);
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rr = p.r + Math.sin(a * 5 + this.globalTime * 5.5) * 2.2;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(-4, -2, 5.2, 0, Math.PI * 2); g.arc(5, 2, 4.8, 0, Math.PI * 2); g.arc(0, -5, 4.2, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  _drawEnemy(g, e) {
    g.save();
    g.translate(e.x, e.y);
    const isHit = e.hitFlash > 0;
    const isFrozen = e.frozenTimer > 0;
    const drawCol = isHit ? '#ffffff' : (isFrozen ? '#80eaff' : e.color);
    g.shadowBlur = e.isBoss ? 28 : 12;
    g.shadowColor = isHit ? '#ffffff' : (isFrozen ? '#45d9ff' : e.glow);

    if (e.type === 'strep') {
      g.fillStyle = drawCol;
      g.beginPath();
      g.arc(-5, Math.sin(e.phase) * 2, e.r * 0.68, 0, Math.PI * 2);
      g.arc(5, -Math.sin(e.phase) * 2, e.r * 0.68, 0, Math.PI * 2);
      g.fill();
    } else if (e.type === 'flu' || e.type === 'boss_omicron') {
      const spikes = e.isBoss ? 14 : 8;
      g.strokeStyle = drawCol; g.lineWidth = e.isBoss ? 4 : 2.2;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2 + e.phase * 0.4;
        g.beginPath();
        g.moveTo(Math.cos(a) * e.r * 0.7, Math.sin(a) * e.r * 0.7);
        g.lineTo(Math.cos(a) * (e.r + (e.isBoss ? 12 : 5)), Math.sin(a) * (e.r + (e.isBoss ? 12 : 5)));
        g.stroke();
      }
      g.fillStyle = drawCol; g.beginPath(); g.arc(0, 0, e.r * 0.86, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3b0714'; g.beginPath(); g.arc(0, 0, e.r * 0.4, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = drawCol; g.strokeStyle = '#fff3d1'; g.lineWidth = e.isBoss ? 3.5 : 1.8;
      g.beginPath();
      const pts = e.type === 'mrsa' || e.type === 'boss_mrsa' ? 6 : 12;
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2 + e.phase * 0.35;
        const rr = e.r + (e.type === 'tumor' || e.type === 'boss_carcinoma' ? Math.sin(i * 3 + e.phase) * 4 : 0);
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      if (e.type === 'mrsa' || e.isBoss) g.stroke();
    }

    if (!e.isBoss && e.hp < e.maxHp && e.maxHp >= 40) {
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(-16, -e.r - 10, 32, 4);
      g.fillStyle = drawCol; g.fillRect(-16, -e.r - 10, 32 * (e.hp / e.maxHp), 4);
    }
    g.restore();
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this._update(dt);
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }
}

new ImmunePulseGame();
