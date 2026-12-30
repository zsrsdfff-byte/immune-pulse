// IMMUNE PULSE v5.0 — Ultimate Confocal Dark-Field Cellular Roguelike Engine
// Includes: Follow-Anchor Mobile Joystick + Instant Dual-Thumb Buttons,
// Cinematic Living Home + Dedicated Campaign/Endless Screens + 220px Split-Pane Atlas,
// 2.2x Scrolling World + Inflamed Lesions + Clinical Radar,
// Dash + Graze + Cytokine Fever, 3 Clinical Crisis Events,
// 3 Elemental Immune Synergies + 6 Mutation Relics, 5 Playable Agents (incl. NK & Plasma)!

import { sfx } from './audio.js';
import { ICONS } from './icons.js';
import {
  IMMUNE_AGENTS, CAMPAIGN_CHAPTERS, ENDLESS_MAPS, ENEMY_SPECS, BOSS_SPECS, BOSS_ROTATION,
  UPGRADE_POOL, SUPER_EVOLUTIONS, SYNERGIES, MUTATION_RELICS, DNA_META_UPGRADES
} from './config.js';
import { CODEX_AGENTS, CODEX_ENEMIES, CODEX_BOSSES, CODEX_EVOS } from './codex.js';
import {
  drawAgentSpecimen, drawPathogenSpecimen, drawTurretSpecimen, drawLesionSpecimen, renderSpecimenSlide
} from './sprites.js';

const META_KEY = 'immune_pulse_meta_v4';
const LEGACY_KEY = 'immune_pulse_meta_v2';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud-layer');
const overlayEl = document.getElementById('overlay-layer');

const MAX_PARTICLES = 68;
const MAX_RINGS = 9;
const MAX_FLOAT_TEXTS = 14;

function loadMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) || localStorage.getItem(LEGACY_KEY) || '{}');
    return {
      dna: Number(raw.dna || 0),
      bestKills: Number(raw.bestKills || 0),
      bestTime: Number(raw.bestTime || 0),
      clearedChapters: Array.isArray(raw.clearedChapters) ? raw.clearedChapters : [],
      tutorialDone: Boolean(raw.tutorialDone),
      joystickMode: raw.joystickMode === 'fixed' ? 'fixed' : 'follow',
      mapRecords: raw.mapRecords && typeof raw.mapRecords === 'object' ? raw.mapRecords : {},
      enemyKills: raw.enemyKills && typeof raw.enemyKills === 'object' ? raw.enemyKills : {},
      bossKills: raw.bossKills && typeof raw.bossKills === 'object' ? raw.bossKills : {},
      lab: raw.lab || { meta_hp: 0, meta_dmg: 0, meta_spd: 0, meta_magnet: 0 }
    };
  } catch {
    return {
      dna: 0, bestKills: 0, bestTime: 0, clearedChapters: [], tutorialDone: false,
      joystickMode: 'follow', mapRecords: {}, enemyKills: {}, bossKills: {},
      lab: { meta_hp: 0, meta_dmg: 0, meta_spd: 0, meta_magnet: 0 }
    };
  }
}

function saveMeta(meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
}

class ImmunePulseGame {
  constructor() {
    this.screenW = window.innerWidth;
    this.screenH = window.innerHeight;
    this.viewScale = 1;
    this.viewW = this.screenW;
    this.viewH = this.screenH;
    this.worldW = this.viewW;
    this.worldH = this.viewH;
    this.camX = 0;
    this.camY = 0;

    this.mode = 'title'; // title | campaign | endless | briefing | lab | codex | playing | draft | paused | victory | gameover
    this.codexReturnMode = 'title';
    this.codexTab = 'enemies';
    this.codexSelectedId = 'strep';
    this.meta = loadMeta();
    this.playMode = 'campaign';
    this.selectedAgentId = 'neutrophil';
    this.selectedChapterId = this._getHighestUnlockedChapter().id;
    this.selectedMapId = 'lung';
    this.isTutorial = false;
    this.tutorial = { step: 0, target: null, finishTimer: 0 };

    this.keys = new Set();
    this.pointer = { x: 0, y: 0, active: false };
    this.useMouseFollow = false;
    this.joystick = { active: false, pointerId: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
    this.lastFrame = performance.now();
    this.globalTime = 0;
    this.shake = 0;
    this.hitStop = 0;

    this._initHudIcons();
    this._resize();
    this.rbcs = Array.from({ length: 44 }, () => this._makeRbc(true));
    this.synapses = Array.from({ length: 18 }, () => ({
      x: Math.random() * this.viewW * 2.2,
      y: Math.random() * this.viewH * 2.2,
      phase: Math.random() * 6
    }));

    this._resetRunState();
    this._bindEvents();
    if (!this.meta.tutorialDone) this._startTutorial();
    else this._showHome();
    requestAnimationFrame((t) => this._loop(t));
  }

  _initHudIcons() {
    const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    setHtml('hud-hp-ico', ICONS.heart);
    setHtml('hud-kill-ico', ICONS.kill);
    setHtml('btn-mute', sfx.muted ? ICONS.soundOff : ICONS.soundOn);
    setHtml('btn-pause', ICONS.pause);
    setHtml('dash-ico', ICONS.dash);
    setHtml('ult-ico', ICONS.bolt);
  }

  _getAgent(id = this.selectedAgentId) {
    return IMMUNE_AGENTS.find((a) => a.id === id) || IMMUNE_AGENTS[0];
  }

  _isAgentUnlocked(agent) {
    if (!agent.unlockRule) return true;
    if (agent.unlockRule.type === 'chapter_or_kills') {
      return (this.meta.clearedChapters || []).includes(agent.unlockRule.chapter)
        || (this.meta.bestKills || 0) >= agent.unlockRule.kills;
    }
    return true;
  }

  _getChapter() {
    return CAMPAIGN_CHAPTERS.find((c) => c.id === this.selectedChapterId) || CAMPAIGN_CHAPTERS[0];
  }

  _isChapterUnlocked(ch) {
    if (ch.chapterNo === 1) return true;
    const prev = CAMPAIGN_CHAPTERS.find((c) => c.chapterNo === ch.chapterNo - 1);
    return prev ? (this.meta.clearedChapters || []).includes(prev.id) : false;
  }

  _getHighestUnlockedChapter() {
    let best = CAMPAIGN_CHAPTERS[0];
    for (const ch of CAMPAIGN_CHAPTERS) {
      if (this._isChapterUnlocked(ch)) best = ch;
    }
    return best;
  }

  _getActiveMap() {
    const mapId = this.playMode === 'campaign' ? this._getChapter().mapId : this.selectedMapId;
    return ENDLESS_MAPS.find((m) => m.id === mapId) || ENDLESS_MAPS[0];
  }

  _getActiveSynergies() {
    return SYNERGIES.filter((s) => (this.upgrades[s.reqA] || 0) > 0 && (this.upgrades[s.reqB] || 0) > 0);
  }

  _makeRbc(randomX = false) {
    const depth = 0.35 + Math.random() * 0.85;
    return {
      x: randomX ? Math.random() * this.worldW : -80,
      y: 45 + Math.random() * Math.max(200, this.worldH - 90),
      r: 14 + depth * 20,
      vx: (18 + depth * 34) * (0.85 + Math.random() * 0.3),
      vy: (Math.random() - 0.5) * 6,
      angle: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.55,
      alpha: 0.06 + depth * 0.10
    };
  }

  _resetRunState() {
    const agent = this._getAgent();
    const lab = this.meta.lab || {};

    this.worldW = this.isTutorial ? this.viewW : Math.round(this.viewW * 2.2);
    this.worldH = this.isTutorial ? this.viewH : Math.round(this.viewH * 2.2);

    this.elapsed = 0;
    this.kills = 0;
    this.runDna = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.lastBloodMilestone = 0;
    this.maxCombo = 0;
    this.spawnAccum = 0;
    this.neutralOrbAccum = 2.4;
    this.campaignBossSpawned = false;
    this.endlessNextBossTime = 50;
    this.endlessBossIdx = 0;
    this.bossesDefeatedThisRun = 0;
    this.victoryPending = 0;

    // Dynamic Clinical Crisis Events (Pillar A)
    this.nextEventTime = 26;
    this.activeEvent = null; // { type: 'penicillin_drop'|'golden_mutant'|'fever_wave', timer, maxTimer, x, y, r, progress, target }
    this.lesionRespawnTimer = 0;

    const maxHp = agent.hp + (lab.meta_hp || 0) * 15;
    const isMacro = agent.id === 'macrophage';
    const baseR = isMacro ? 22 : 17;

    this.player = {
      x: this.worldW / 2,
      y: this.worldH / 2,
      vx: 0, vy: 0,
      r: baseR, baseR,
      isMacro,
      phagoStacks: 0, phagoDecay: 0, chompPulse: 0, devourHealCd: 0,
      hp: maxHp, maxHp,
      xp: 0, xpNeed: 18, lv: 1,
      speed: agent.speed * (1 + (lab.meta_spd || 0) * 0.06),
      dmgMult: 1 + (lab.meta_dmg || 0) * 0.10,
      magnetR: (isMacro ? 142 : 122) * (1 + (lab.meta_magnet || 0) * 0.18),
      critChance: agent.crit,
      critMult: 1.72,
      haste: 1.0,
      regenRate: isMacro ? 0.75 : 0.42,
      invuln: 0, poolHurtCd: 0,
      overdriveTimer: 0, probioticTimer: 0, synapseTimer: 0,
      inMarrowWell: false,
      // Dash + Graze + Cytokine Fever (Pillar C)
      dashCd: 0,
      dashMaxCd: agent.id === 'nkcell' ? 1.54 : 2.2,
      dashTimer: 0, dashVx: 0, dashVy: 0, dashGhosts: [],
      stillTimer: 0,
      fever: 0, feverTimer: 0,
      pulseCd: 0, pulseMaxCd: agent.pulseCd,
      turretCd: 1.5,
      color: agent.color, glow: agent.glow,
      trail: []
    };

    this.upgrades = {
      antibody: 0, orbit: 0, tbeam: 0, lightning: 0, frost: 0,
      nova: 0, antibiotic: 0, magnet: 0, haste: 0, regen: 0
    };
    this.upgrades[agent.startWeapon] = 1;
    this.evolutions = new Set();
    this.relics = new Set();

    this.timers = { antibody: 0.25, tbeam: 0.85, lightning: 1.3, frost: 2.1, nova: 2.3, antibiotic: 2.2 };
    this.orbitAngle = 0;

    this.enemies = [];
    this.turrets = [];
    this.lesions = [];
    this.projectiles = [];
    this.enemyShots = [];
    this.hazardPools = [];
    this.telegraphs = [];
    this.healBeams = [];
    this.gems = [];
    this.pickups = [];
    this.neutralOrbs = [];
    this.liverSprings = [];
    this.synapseNodes = [];
    this.particles = [];
    this.beams = [];
    this.arcs = [];
    this.strikes = [];
    this.zones = [];
    this.rings = [];
    this.floatTexts = [];
    this.activeBoss = null;
    this.draftChoices = [];

    this.camX = Math.max(0, Math.min(this.worldW - this.viewW, this.player.x - this.viewW / 2));
    this.camY = Math.max(0, Math.min(this.worldH - this.viewH, this.player.y - this.viewH / 2));

    this._initNeutralMapFeatures();
    if (!this.isTutorial) {
      for (let i = 0; i < 3; i++) this._spawnLesion();
    }
  }

  _initNeutralMapFeatures() {
    const map = this._getActiveMap();
    if (map.id === 'liver') {
      this.liverSprings = [
        { x: this.worldW * 0.30, y: this.worldH * 0.44, r: 74, timer: 10, maxTimer: 12 },
        { x: this.worldW * 0.70, y: this.worldH * 0.44, r: 74, timer: 5,  maxTimer: 12 },
        { x: this.worldW * 0.50, y: this.worldH * 0.68, r: 74, timer: 2,  maxTimer: 12 }
      ];
    } else if (map.id === 'brain') {
      this.synapseNodes = [
        { x: this.worldW * 0.30, y: this.worldH * 0.32, r: 30, cd: 0 },
        { x: this.worldW * 0.70, y: this.worldH * 0.32, r: 30, cd: 0 },
        { x: this.worldW * 0.50, y: this.worldH * 0.52, r: 30, cd: 0 },
        { x: this.worldW * 0.30, y: this.worldH * 0.70, r: 30, cd: 0 },
        { x: this.worldW * 0.70, y: this.worldH * 0.70, r: 30, cd: 0 }
      ];
    }
  }

  _spawnLesion() {
    if (this.lesions.length >= 3) return;
    const pad = 160;
    let x = pad + Math.random() * Math.max(100, this.worldW - pad * 2);
    let y = pad + Math.random() * Math.max(100, this.worldH - pad * 2);
    if (Math.hypot(x - this.player.x, y - this.player.y) < 280) {
      x = Math.max(pad, Math.min(this.worldW - pad, x + 360 * (Math.random() < 0.5 ? 1 : -1)));
    }
    const maxHp = Math.round(280 + this.elapsed * 3.8);
    this.lesions.push({ x, y, r: 32, hp: maxHp, maxHp, hitFlash: 0, phase: Math.random() * 6 });
  }

  _resize() {
    const prevPortrait = this.screenH > this.screenW;
    this.screenW = canvas.width = window.innerWidth;
    this.screenH = canvas.height = window.innerHeight;
    this.viewScale = Math.min(1, Math.min(this.screenW, this.screenH) / 620);
    this.viewW = Math.round(this.screenW / this.viewScale);
    this.viewH = Math.round(this.screenH / this.viewScale);

    if (this.isTutorial) {
      this.worldW = this.viewW;
      this.worldH = this.viewH;
    } else if (this.worldW < this.viewW || this.worldH < this.viewH) {
      this.worldW = Math.round(this.viewW * 2.2);
      this.worldH = Math.round(this.viewH * 2.2);
    }

    if (this.player) {
      this.player.x = Math.max(24, Math.min(this.worldW - 24, this.player.x));
      this.player.y = Math.max(46, Math.min(this.worldH - 24, this.player.y));
    }
    const nowPortrait = this.screenH > this.screenW;
    if (this.mode === 'playing' && prevPortrait !== nowPortrait) this._pauseGame();
  }

  /* ========================================================================
     Input Binding — Upgraded Follow-Anchor Mobile Joystick & Instant Multi-Touch!
     ======================================================================== */
  _bindEvents() {
    window.addEventListener('resize', () => this._resize());

    // Prevent WeChat / iOS Safari rubber-band scroll & pull-to-refresh on canvas!
    canvas.addEventListener('touchstart', (e) => { if (this.mode === 'playing') e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove',  (e) => { if (this.mode === 'playing') e.preventDefault(); }, { passive: false });

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.useMouseFollow = false;
      }
      if (this.mode === 'playing') {
        if (e.code === 'Space') { e.preventDefault(); this._triggerPulseNova(); }
        else if (e.key === 'Shift') { e.preventDefault(); this._triggerDash(); }
      } else if (this.mode === 'draft' && ['1', '2', '3'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (this.draftChoices[idx]) this._pickUpgrade(this.draftChoices[idx]);
      }
      if (e.key === 'Escape') {
        if (this.mode === 'playing') this._pauseGame();
        else if (this.mode === 'paused') this._resumeGame();
        else if (this.mode === 'codex') {
          if (this.codexReturnMode === 'paused') this._pauseGame();
          else this._showHome();
        } else if (['campaign', 'endless', 'lab', 'briefing'].includes(this.mode)) {
          this._showHome();
        }
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    const updateJoystickVector = (ex, ey) => {
      const j = this.joystick;
      const maxR = 46;
      const deadzone = 4;
      let rawDx = ex - j.ox;
      let rawDy = ey - j.oy;
      const dist = Math.hypot(rawDx, rawDy);

      // DYNAMIC FOLLOW-ANCHOR: slides base smoothly behind thumb so instant direction reversals take 0ms!
      if (this.meta.joystickMode === 'follow' && dist > maxR) {
        j.ox = ex - (rawDx / dist) * maxR;
        j.oy = ey - (rawDy / dist) * maxR;
        rawDx = ex - j.ox;
        rawDy = ey - j.oy;
      }

      const d2 = Math.hypot(rawDx, rawDy);
      if (d2 > deadzone) {
        const clamped = Math.min(d2, maxR);
        const norm = (clamped - deadzone) / (maxR - deadzone);
        // Agile non-linear curve: crisp micro-dodge & instant full run speed!
        const effMag = Math.min(1, 0.55 + 0.45 * Math.pow(norm, 0.6));
        j.cx = j.ox + (rawDx / d2) * clamped;
        j.cy = j.oy + (rawDy / d2) * clamped;
        j.dx = (rawDx / d2) * effMag;
        j.dy = (rawDy / d2) * effMag;
      } else {
        j.cx = ex; j.cy = ey; j.dx = 0; j.dy = 0;
      }
    };

    canvas.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      if (e.pointerType === 'touch') {
        if (this.mode === 'playing' && !this.joystick.active) {
          this.useMouseFollow = false;
          const fixedOx = 88, fixedOy = this.screenH - 106;
          if (this.meta.joystickMode === 'fixed' && Math.hypot(e.clientX - fixedOx, e.clientY - fixedOy) < 150) {
            this.joystick = { active: true, pointerId: e.pointerId, ox: fixedOx, oy: fixedOy, cx: e.clientX, cy: e.clientY, dx: 0, dy: 0 };
          } else {
            this.joystick = { active: true, pointerId: e.pointerId, ox: e.clientX, oy: e.clientY, cx: e.clientX, cy: e.clientY, dx: 0, dy: 0 };
          }
          updateJoystickVector(e.clientX, e.clientY);
          try { canvas.setPointerCapture(e.pointerId); } catch {}
        }
        return;
      }
      this.pointer.x = this.camX + e.clientX / this.viewScale;
      this.pointer.y = this.camY + e.clientY / this.viewScale;
      this.pointer.active = true;
      if (this.mode === 'playing') {
        if (e.button === 2) this._triggerPulseNova();
        else this.useMouseFollow = true;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (this.joystick.active && e.pointerId === this.joystick.pointerId) {
          updateJoystickVector(e.clientX, e.clientY);
        }
        return;
      }
      this.pointer.x = this.camX + e.clientX / this.viewScale;
      this.pointer.y = this.camY + e.clientY / this.viewScale;
      this.pointer.active = true;
      if (this.mode === 'playing' && this.keys.size === 0) this.useMouseFollow = true;
    });

    const releaseJoystick = (e) => {
      if (this.joystick.active && e.pointerId === this.joystick.pointerId) {
        this.joystick.active = false;
        this.joystick.pointerId = null;
        this.joystick.dx = 0;
        this.joystick.dy = 0;
      }
    };
    canvas.addEventListener('pointerup', releaseJoystick);
    canvas.addEventListener('pointercancel', releaseJoystick);
    window.addEventListener('blur', () => {
      this.joystick.active = false; this.joystick.dx = 0; this.joystick.dy = 0;
      this.keys.clear();
    });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.mode === 'playing') this._triggerPulseNova();
    });

    // Zero-latency pointerdown skill buttons (multi-touch safe while steering with left thumb!)
    const ultBtn = document.getElementById('btn-pulse-nova');
    ultBtn?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); this._triggerPulseNova(); });
    const dashBtn = document.getElementById('btn-dash');
    dashBtn?.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); this._triggerDash(); });

    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const m = sfx.toggleMute();
      document.getElementById('btn-mute').innerHTML = m ? ICONS.soundOff : ICONS.soundOn;
    });
    document.getElementById('btn-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.mode === 'playing') this._pauseGame();
      else if (this.mode === 'paused') this._resumeGame();
    });
    document.getElementById('btn-skip-tutorial')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.unlock(); sfx.playShoot();
      this._finishTutorialAndGoMain(false);
    });
  }

  /* ========================================================================
     Clean Clutter-Safe FX Helpers
     ======================================================================== */
  _addRing(ring) { if (this.rings.length >= MAX_RINGS) this.rings.shift(); this.rings.push(ring); }
  _addFloatText(ft, priority = false) {
    if (!priority && this.floatTexts.length >= 6) return;
    if (this.floatTexts.length >= MAX_FLOAT_TEXTS) this.floatTexts.shift();
    this.floatTexts.push(ft);
  }
  _addParticles(x, y, color, count, speedMax = 155, rMax = 3.0) {
    const n = Math.min(count, Math.max(0, MAX_PARTICLES - this.particles.length));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, spd = 55 + Math.random() * speedMax;
      this.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 1.8 + Math.random() * rMax, color: i % 4 === 0 ? '#ffffff' : color, life: 0.28 + Math.random() * 0.28 });
    }
  }

  /* ========================================================================
     Cinematic Minimalist Home Screen (Living Microscopy Canvas Shines!)
     ======================================================================== */
  _showHome() {
    this.isTutorial = false;
    this.mode = 'title';
    hudEl.hidden = true;
    overlayEl.hidden = false;
    overlayEl.classList.add('home-mode');
    document.getElementById('tutorial-banner').hidden = true;
    document.getElementById('event-banner').hidden = true;

    const clearedCount = (this.meta.clearedChapters || []).length;
    const joyLabel = this.meta.joystickMode === 'follow' ? '动态跟随摇杆' : '左下固定摇杆';

    overlayEl.innerHTML = `
      <div class="home-shell">
        <div class="home-kicker">${ICONS.microscope}<span>IMMUNE PULSE v5.0 · 暗场显微版</span></div>
        <h1 class="home-title">免疫防线<br/>微观战场</h1>
        <p class="home-sub">潜入 2.2× 卷轴人体器官战场，操控五大真实免疫细胞，闪避擦弹、触发元素联动反应，击败突变母巢。</p>

        <div class="home-menu-stack">
          <button class="home-cta primary" id="home-campaign">
            ${ICONS.campaign}
            <div>
              <span class="cta-title">开始主线战役</span>
              <span class="cta-sub">《0号病患》6 章病情剧情 · 已治愈 ${clearedCount} / ${CAMPAIGN_CHAPTERS.length} 章</span>
            </div>
          </button>

          <button class="home-cta" id="home-endless">
            ${ICONS.endless}
            <div>
              <span class="cta-title">无尽生态地图</span>
              <span class="cta-sub">6 张开放器官地图 · 中立双刃机关 · 突发高潮事件</span>
            </div>
          </button>

          <button class="home-cta" id="home-codex">
            ${ICONS.microscope}
            <div>
              <span class="cta-title">显微图谱百科</span>
              <span class="cta-sub">220px 高清动态标本 · 现实与战场 1:1 对照</span>
            </div>
          </button>
        </div>

        <div class="home-util-row">
          <button class="util-pill" id="home-lab">${ICONS.dna} 基因实验室（${this.meta.dna} DNA）</button>
          <button class="util-pill" id="home-tutorial">${ICONS.graduation} 新手教程</button>
          <button class="util-pill" id="home-joy">${ICONS.joystick} ${joyLabel}</button>
        </div>

        <div class="home-stats-bar">
          <span>最高歼敌 <strong>${this.meta.bestKills}</strong></span>
          <span>·</span>
          <span>最长存活 <strong>${this._fmtTime(this.meta.bestTime)}</strong></span>
        </div>
      </div>
    `;

    document.getElementById('home-campaign').addEventListener('click', () => { sfx.unlock(); sfx.playShoot(); this._showCampaignScreen(); });
    document.getElementById('home-endless').addEventListener('click', () => { sfx.unlock(); sfx.playShoot(); this._showEndlessScreen(); });
    document.getElementById('home-codex').addEventListener('click', () => { sfx.unlock(); sfx.playShoot(); this._showCodex('enemies', 'strep', 'title'); });
    document.getElementById('home-lab').addEventListener('click', () => { sfx.unlock(); sfx.playLevelUp(); this._showDnaLab(); });
    document.getElementById('home-tutorial').addEventListener('click', () => { sfx.unlock(); sfx.playLevelUp(); this._startTutorial(); });
    document.getElementById('home-joy').addEventListener('click', () => {
      sfx.unlock(); sfx.playShoot();
      this.meta.joystickMode = this.meta.joystickMode === 'follow' ? 'fixed' : 'follow';
      saveMeta(this.meta);
      this._showHome();
    });
  }

  _renderAgentStripHtml() {
    const sel = this._getAgent();
    if (!this._isAgentUnlocked(sel)) this.selectedAgentId = 'neutrophil';
    return `
      <div class="agent-strip-label">选择出战免疫细胞（5 职业）</div>
      <div class="agent-strip">
        ${IMMUNE_AGENTS.map((a) => {
          const ok = this._isAgentUnlocked(a);
          return `
            <button class="agent-chip ${this.selectedAgentId === a.id ? 'active' : ''}" data-pick-agent="${a.id}" ${ok ? '' : 'disabled'} title="${ok ? a.perk : a.unlockRule.label}">
              <canvas width="48" height="48" data-specimen-kind="agent" data-specimen-id="${a.id}"></canvas>
              <span>${ok ? a.name.split(' ')[0] : `🔒 ${a.name.split(' ')[0]}`}</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="agent-perk-note"><strong>${this._getAgent().name}：</strong>${this._getAgent().perk}</div>
    `;
  }

  _showCampaignScreen() {
    this.mode = 'campaign';
    this.playMode = 'campaign';
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    const clearedSet = new Set(this.meta.clearedChapters || []);
    if (!this._isChapterUnlocked(this._getChapter())) this.selectedChapterId = this._getHighestUnlockedChapter().id;
    const ch = this._getChapter();
    const map = ENDLESS_MAPS.find((m) => m.id === ch.mapId) || ENDLESS_MAPS[0];
    const boss = BOSS_SPECS[ch.bossId];

    overlayEl.innerHTML = `
      <div class="subscreen-panel">
        <div class="subscreen-head">
          <div>
            <div class="sub-kicker">CAMPAIGN · 《0号病患》6 章线性主线</div>
            <h2>主线战役选章</h2>
          </div>
          <button class="btn-back" id="btn-to-home">${ICONS.back} 返回主页</button>
        </div>

        <div class="select-2col">
          <div class="list-stack">
            ${CAMPAIGN_CHAPTERS.map((c) => {
              const unlocked = this._isChapterUnlocked(c);
              const cleared = clearedSet.has(c.id);
              return `
                <button class="select-row ${c.id === ch.id ? 'active' : ''}" data-pick-chapter="${c.id}" ${unlocked ? '' : 'disabled'}>
                  <div>
                    <span class="row-title">${unlocked ? c.title : `第 ${c.chapterNo} 章 · 未解锁`}</span>
                    <span class="row-sub">${unlocked ? c.subtitle : `通关第 ${c.chapterNo - 1} 章后解锁`}</span>
                  </div>
                  <span class="badge-pill ${cleared ? 'done' : (unlocked ? '' : 'lock')}">
                    ${cleared ? '✓ 已治愈' : (unlocked ? c.stars : '锁定')}
                  </span>
                </button>
              `;
            }).join('')}
          </div>

          <div class="preview-card">
            <h3 class="preview-title">${ch.title}</h3>
            <p class="preview-desc">${ch.story}</p>
            <div class="preview-meta-box">${map.neutralName}：${map.neutralDesc}</div>
            <div class="preview-boss-row">
              <div class="slide-frame" style="width:62px;height:62px;">
                <canvas width="62" height="62" data-specimen-kind="boss" data-specimen-id="${ch.bossId}"></canvas>
              </div>
              <div>
                <strong style="color:#fecdd3;font-size:0.92rem;">关底唯一 Boss · ${boss.shortName}</strong>
                <div style="font-size:0.8rem;color:#9ab8cc;margin-top:3px;">${ch.bossTime}s 现身 · 首通奖励 +${ch.clearDna} DNA</div>
              </div>
            </div>
            ${this._renderAgentStripHtml()}
            <button class="btn-play-glow" id="btn-open-briefing" style="width:100%;margin-top:4px;">
              ${ICONS.play} 查阅战前简报并出击第 ${ch.chapterNo} 章
            </button>
          </div>
        </div>
      </div>
    `;

    this._renderOverlaySpecimens();
    document.getElementById('btn-to-home').addEventListener('click', () => { sfx.playShoot(); this._showHome(); });
    overlayEl.querySelectorAll('[data-pick-chapter]').forEach((b) => {
      b.addEventListener('click', () => { sfx.playShoot(); this.selectedChapterId = b.dataset.pickChapter; this._showCampaignScreen(); });
    });
    overlayEl.querySelectorAll('[data-pick-agent]').forEach((b) => {
      b.addEventListener('click', () => { sfx.playShoot(); this.selectedAgentId = b.dataset.pickAgent; this._showCampaignScreen(); });
    });
    document.getElementById('btn-open-briefing').addEventListener('click', () => { sfx.playShoot(); this._showChapterBriefing(); });
  }

  _showEndlessScreen() {
    this.mode = 'endless';
    this.playMode = 'endless';
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    const mp = this._getActiveMap();
    const rec = (this.meta.mapRecords || {})[mp.id] || { bestTime: 0, bestKills: 0 };

    overlayEl.innerHTML = `
      <div class="subscreen-panel">
        <div class="subscreen-head">
          <div>
            <div class="sub-kicker">ENDLESS SANDBOX · 6 大器官生态地图（全部开放）</div>
            <h2>无尽生态地图</h2>
          </div>
          <button class="btn-back" id="btn-to-home">${ICONS.back} 返回主页</button>
        </div>

        <div class="select-2col">
          <div class="list-stack">
            ${ENDLESS_MAPS.map((m) => {
              const r = (this.meta.mapRecords || {})[m.id] || { bestTime: 0, bestKills: 0 };
              return `
                <button class="select-row ${m.id === mp.id ? 'active' : ''}" data-pick-map="${m.id}">
                  <div>
                    <span class="row-title">${m.icon} ${m.name}</span>
                    <span class="row-sub">${m.ecosystemLabel}</span>
                  </div>
                  <span class="badge-pill">DNA ×${m.dnaMult} · ${this._fmtTime(r.bestTime)}</span>
                </button>
              `;
            }).join('')}
          </div>

          <div class="preview-card">
            <h3 class="preview-title">${mp.icon} ${mp.name}</h3>
            <p class="preview-desc">2.2× 卷轴探索地图：内含 3 处发炎病灶宝箱、每 26~32s 随机突发临床事件，以及每 50s 轮番登场的强力 Boss。当前纪录：<strong>${this._fmtTime(rec.bestTime)}</strong> / <strong>${rec.bestKills} 杀</strong></p>
            <div class="preview-meta-box">${mp.neutralName}<br/>${mp.neutralDesc}</div>
            ${this._renderAgentStripHtml()}
            <button class="btn-play-glow" id="btn-launch-endless" style="width:100%;margin-top:4px;">
              ${ICONS.play} 进入【${mp.name}】无尽挑战
            </button>
          </div>
        </div>
      </div>
    `;

    this._renderOverlaySpecimens();
    document.getElementById('btn-to-home').addEventListener('click', () => { sfx.playShoot(); this._showHome(); });
    overlayEl.querySelectorAll('[data-pick-map]').forEach((b) => {
      b.addEventListener('click', () => { sfx.playShoot(); this.selectedMapId = b.dataset.pickMap; this._showEndlessScreen(); });
    });
    overlayEl.querySelectorAll('[data-pick-agent]').forEach((b) => {
      b.addEventListener('click', () => { sfx.playShoot(); this.selectedAgentId = b.dataset.pickAgent; this._showEndlessScreen(); });
    });
    document.getElementById('btn-launch-endless').addEventListener('click', () => { sfx.playLevelUp(); this._startRun(); });
  }

  _showChapterBriefing() {
    this.mode = 'briefing';
    hudEl.hidden = true;
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    const ch = this._getChapter();
    const map = ENDLESS_MAPS.find((m) => m.id === ch.mapId) || ENDLESS_MAPS[0];
    const bossCodex = CODEX_BOSSES.find((b) => b.id === ch.bossId);
    const newEnemyCards = ch.newEnemies.map((eid) => CODEX_ENEMIES.find((ce) => ce.id === eid)).filter(Boolean);

    overlayEl.innerHTML = `
      <div class="subscreen-panel" style="max-width:880px;">
        <div class="subscreen-head">
          <div>
            <div class="sub-kicker">CLINICAL BRIEFING · 0号病患战前简报</div>
            <h2>${ch.title} — ${ch.subtitle}</h2>
          </div>
          <span class="badge-pill" style="background:rgba(255,77,109,0.16);color:#fecdd3;">${ch.patientVital}</span>
        </div>

        <p class="preview-desc" style="padding:12px 14px;border-radius:10px;background:rgba(82,229,255,0.08);border-left:3px solid var(--cyan);margin-bottom:14px;">${ch.story}</p>

        <div class="agent-strip-label">本章新登场病原体（暗场显微标本）</div>
        <div class="briefing-enemy-grid ${newEnemyCards.length === 1 ? 'single' : ''}">
          ${newEnemyCards.map((ce) => `
            <div class="briefing-specimen-card">
              <div class="slide-frame">
                <canvas width="82" height="82" data-specimen-kind="enemy" data-specimen-id="${ce.id}"></canvas>
                <span class="slide-scale" style="font-size:0.6rem;right:4px;bottom:3px;">${ce.scale}</span>
              </div>
              <div>
                <strong style="font-size:1rem;color:#fff;">${ce.name}</strong>
                <div class="atlas-latin">${ce.latin}</div>
                <div style="font-size:0.82rem;color:#dbeeff;margin-top:4px;line-height:1.45;">${ce.tactic}</div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="preview-boss-row" style="margin-bottom:14px;">
          <div class="slide-frame" style="width:68px;height:68px;">
            <canvas width="68" height="68" data-specimen-kind="boss" data-specimen-id="${ch.bossId}"></canvas>
          </div>
          <div>
            <strong style="color:#fecdd3;font-size:0.96rem;">关底唯一 Boss · ${bossCodex?.name || ch.bossId}（${ch.bossTime}s）</strong>
            <div style="font-size:0.82rem;color:#e5d2d8;margin-top:4px;line-height:1.45;">${bossCodex?.tactic || ''}</div>
          </div>
        </div>

        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-launch-chapter">${ICONS.play} 潜入战场 · 开始第 ${ch.chapterNo} 章</button>
          <button class="btn-outline-pill" id="btn-briefing-back">${ICONS.back} 返回选章</button>
        </div>
      </div>
    `;

    this._renderOverlaySpecimens();
    document.getElementById('btn-launch-chapter').addEventListener('click', () => { sfx.playLevelUp(); this._startRun(); });
    document.getElementById('btn-briefing-back').addEventListener('click', () => { sfx.playShoot(); this._showCampaignScreen(); });
  }

  /* ========================================================================
     220x220px HD Split-Pane Interactive Microscopy Atlas (Codex!)
     ======================================================================== */
  _showCodex(tab = this.codexTab, selectedId = null, returnMode = this.codexReturnMode) {
    this.mode = 'codex';
    this.codexTab = tab;
    this.codexReturnMode = returnMode;
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');

    const lists = { enemies: CODEX_ENEMIES, bosses: CODEX_BOSSES, agents: CODEX_AGENTS };
    let bodyHtml = '';

    if (tab === 'evos') {
      bodyHtml = `
        <div class="agent-strip-label" style="margin-bottom:8px;">免疫双元素化学反应（同时拥有两项武器自动激活！）</div>
        <div class="atlas-grid-evos" style="margin-bottom:16px;">
          ${SYNERGIES.map((s) => `
            <div class="evo-info-card" style="border-color:${s.color};">
              <strong style="color:${s.color};">${s.name}</strong>
              <small>配方：${UPGRADE_POOL.find(u=>u.id===s.reqA)?.name} + ${UPGRADE_POOL.find(u=>u.id===s.reqB)?.name}</small>
              <p>${s.desc}</p>
            </div>
          `).join('')}
        </div>
        <div class="agent-strip-label" style="margin-bottom:8px;">四大传说超武进化公式</div>
        <div class="atlas-grid-evos">
          ${CODEX_EVOS.map((ev) => `
            <div class="evo-info-card">
              <strong>${ev.icon} ${ev.name}</strong>
              <small>${ev.recipe}</small>
              <p>${ev.effect}</p>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      const items = lists[tab] || CODEX_ENEMIES;
      const picked = items.find((x) => x.id === selectedId) || items.find((x) => x.id === this.codexSelectedId) || items[0];
      this.codexSelectedId = picked.id;
      const specKind = tab === 'bosses' ? 'boss' : (tab === 'agents' ? 'agent' : 'enemy');

      const barDefs = tab === 'agents'
        ? [['机动', picked.stats.mobility, ''], ['火力', picked.stats.firepower, ''], ['生存', picked.stats.survival, '']]
        : [['速度', picked.stats.speed, ''], ['威胁', picked.stats.threat, 'danger'], ['甲厚', picked.stats.armor, 'danger']];

      const killCount = tab === 'bosses'
        ? (this.meta.bossKills[picked.id] || 0)
        : (tab === 'enemies' ? (this.meta.enemyKills[picked.id] || 0) : null);

      bodyHtml = `
        <div class="codex-atlas">
          <div class="atlas-list">
            ${items.map((it) => {
              const cnt = tab === 'bosses' ? (this.meta.bossKills[it.id] || 0) : (tab === 'enemies' ? (this.meta.enemyKills[it.id] || 0) : null);
              return `
                <button class="atlas-item ${it.id === picked.id ? 'active' : ''}" data-atlas-id="${it.id}">
                  <span>${it.name.split(' · ')[0]}</span>
                  ${cnt !== null ? `<small style="font-family:var(--font-mono);color:${cnt > 0 ? '#6ee7b7' : '#7a9ab0'};">${cnt}</small>` : ''}
                </button>
              `;
            }).join('')}
          </div>

          <div class="atlas-detail">
            <div class="hd-stage-wrap ${tab === 'bosses' ? 'boss' : ''}">
              <canvas width="220" height="220" data-specimen-kind="${specKind}" data-specimen-id="${picked.id}"></canvas>
              <span class="slide-scale">${picked.scale}</span>
            </div>

            <div class="atlas-info">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <h3>${picked.name}</h3>
                ${killCount !== null ? `<span class="badge-pill ${killCount > 0 ? 'done' : ''}">${tab === 'bosses' ? `讨伐 ×${killCount}` : `已歼灭 ${killCount}`}</span>` : `<span class="badge-pill">${picked.badge}</span>`}
              </div>
              <div class="atlas-latin">${picked.latin || picked.chapter || picked.en || ''}</div>
              <div class="atlas-morph">显微形态：${picked.morph}</div>

              <div class="stat-bars">
                ${barDefs.map(([lbl, val, cls]) => `
                  <div class="stat-bar-row">
                    <span>${lbl}</span>
                    <div class="stat-bar-track"><div class="stat-bar-fill ${cls}" style="width:${val * 20}%"></div></div>
                    <strong style="font-family:var(--font-mono);text-align:right;">${val}/5</strong>
                  </div>
                `).join('')}
              </div>

              <div class="atlas-block tactic"><strong>实战对策：</strong>${picked.tactic || picked.gameTip}</div>
              <div class="atlas-block"><strong>医学科普：</strong>${picked.science}</div>
            </div>
          </div>
        </div>
      `;
    }

    overlayEl.innerHTML = `
      <div class="subscreen-panel">
        <div class="subscreen-head">
          <div>
            <div class="sub-kicker">CONFOCAL DARK-FIELD ATLAS · 现实 × 战场 1:1 高清显微图谱</div>
            <h2>显微图谱百科</h2>
          </div>
          <button class="btn-back" id="btn-codex-close">${ICONS.back} ${returnMode === 'paused' ? '返回暂停' : '返回主页'}</button>
        </div>

        <div class="codex-tabs">
          <button class="codex-tab ${tab === 'enemies' ? 'active' : ''}" data-ctab="enemies">病原体 (10)</button>
          <button class="codex-tab ${tab === 'bosses' ? 'active' : ''}" data-ctab="bosses">Boss 档案 (6)</button>
          <button class="codex-tab ${tab === 'agents' ? 'active' : ''}" data-ctab="agents">免疫细胞 (5)</button>
          <button class="codex-tab ${tab === 'evos' ? 'active' : ''}" data-ctab="evos">元素联动 & 超武</button>
        </div>

        ${bodyHtml}
      </div>
    `;

    this._renderOverlaySpecimens();
    overlayEl.querySelectorAll('[data-ctab]').forEach((b) => {
      b.addEventListener('click', () => { sfx.playShoot(); this._showCodex(b.dataset.ctab, null, returnMode); });
    });
    overlayEl.querySelectorAll('[data-atlas-id]').forEach((b) => {
      b.addEventListener('click', () => { sfx.playShoot(); this._showCodex(tab, b.dataset.atlasId, returnMode); });
    });
    document.getElementById('btn-codex-close').addEventListener('click', () => {
      sfx.playShoot();
      if (returnMode === 'paused') this._pauseGame();
      else this._showHome();
    });
  }

  _renderOverlaySpecimens() {
    if (overlayEl.hidden) return;
    for (const c of overlayEl.querySelectorAll('canvas[data-specimen-id]')) {
      renderSpecimenSlide(c, c.dataset.specimenKind, c.dataset.specimenId, this.globalTime);
    }
  }

  _showDnaLab() {
    this.mode = 'lab';
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    const lab = this.meta.lab;

    overlayEl.innerHTML = `
      <div class="subscreen-panel" style="max-width:780px;">
        <div class="subscreen-head">
          <div>
            <div class="sub-kicker">PERMANENT DNA LAB · 局外永久强化</div>
            <h2>可用基因点数：<span style="color:var(--amber);">${this.meta.dna} DNA</span></h2>
          </div>
          <button class="btn-back" id="btn-lab-back">${ICONS.back} 返回主页</button>
        </div>
        <div class="lab-grid">
          ${DNA_META_UPGRADES.map((u) => {
            const lv = lab[u.id] || 0;
            const maxed = lv >= u.maxLv;
            const cost = u.baseCost * (lv + 1);
            const canBuy = !maxed && this.meta.dna >= cost;
            return `
              <div class="lab-card">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:1rem;">${u.icon} ${u.name}</strong>
                  <span class="badge-pill">Lv.${lv} / ${u.maxLv}</span>
                </div>
                <p>${u.desc}</p>
                <button class="lab-buy-btn ${canBuy ? 'can' : ''}" data-buy-meta="${u.id}" ${canBuy ? '' : 'disabled'}>
                  ${maxed ? '已强化满级' : `强化消耗 ${cost} DNA`}
                </button>
              </div>
            `;
          }).join('')}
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
    document.getElementById('btn-lab-back').addEventListener('click', () => { sfx.playShoot(); this._showHome(); });
  }

  /* ========================================================================
     4-Step Interactive Onboarding Tutorial + Graduation Choice Modal
     ======================================================================== */
  _startTutorial() {
    this.isTutorial = true;
    this.playMode = 'campaign';
    this.selectedAgentId = 'neutrophil';
    this.selectedChapterId = 'ch1';
    this._resetRunState();
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.classList.remove('home-mode');
    overlayEl.innerHTML = '';
    hudEl.hidden = false;

    this.player.x = Math.round(this.worldW * 0.30);
    this.player.y = Math.round(this.worldH * 0.54);
    this.player.xpNeed = 12;
    this.tutorial = {
      step: 1,
      target: { x: Math.round(this.worldW * 0.72), y: Math.round(this.worldH * 0.54), r: 46 },
      finishTimer: 0
    };
    this._updateTutorialBanner();
    this._syncHud();
  }

  _updateTutorialBanner() {
    const el = document.getElementById('tutorial-banner');
    const pill = document.getElementById('tut-step-pill');
    const txt = document.getElementById('tut-step-text');
    if (!el || !pill || !txt) return;
    if (!this.isTutorial) { el.hidden = true; return; }
    el.hidden = false;
    const s = this.tutorial.step;
    const isTouch = window.matchMedia('(pointer: coarse)').matches || this.screenW <= 680;
    pill.textContent = `新手教程 ${Math.min(4, s)} / 4`;
    if (s === 1) txt.textContent = isTouch ? '在左侧任意处滑控追随摇杆，游进右侧发光目标圈' : '移动鼠标或按 WASD，游进右侧发光目标圈';
    else if (s === 2) txt.textContent = '免疫细胞自动开火！击碎链球菌并吸取发光结晶完成首次进化';
    else if (s === 3) txt.textContent = isTouch ? '点击右下角【清屏波】或【闪避】一举清场避险' : '按【Shift 闪避】或【空格 清屏波】体验瞬移避险与清场';
    else txt.textContent = '撞破漂浮的【O2 氧气泡】回血并炸出冲击波（小心被细菌抢先吃掉）';
  }

  _advanceTutorialStep(nextStep) {
    this.tutorial.step = nextStep;
    this.tutorial.target = null;
    sfx.playLevelUp();
    if (nextStep === 2) {
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: '走位掌握', color: '#34d399', size: 17, life: 1.1 }, true);
      this.player.xp = 0; this.player.xpNeed = 12;
      for (const [ox, oy] of [[-155, -75], [155, -75], [-145, 90], [145, 90]]) {
        this._spawnEnemy('strep', { x: Math.max(50, Math.min(this.worldW - 50, this.player.x + ox)), y: Math.max(90, Math.min(this.worldH - 60, this.player.y + oy)) });
      }
    } else if (nextStep === 3) {
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: '升级进化掌握', color: '#34d399', size: 17, life: 1.1 }, true);
      this.player.pulseCd = 0;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        this._spawnEnemy('strep', { x: Math.max(50, Math.min(this.worldW - 50, this.player.x + Math.cos(a) * 180)), y: Math.max(90, Math.min(this.worldH - 60, this.player.y + Math.sin(a) * 145)) });
      }
      this._spawnEnemy('spitter', { x: Math.max(70, Math.min(this.worldW - 70, this.player.x + 220)), y: Math.max(100, this.player.y - 80) });
    } else if (nextStep === 4) {
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: '闪避与大招掌握', color: '#34d399', size: 17, life: 1.1 }, true);
      this.enemies = []; this.enemyShots = [];
      this.neutralOrbs = [
        { kind: 'o2', x: Math.round(this.worldW * 0.34), y: Math.round(this.worldH * 0.56), r: 22, vy: -4, phase: 0 },
        { kind: 'o2', x: Math.round(this.worldW * 0.66), y: Math.round(this.worldH * 0.50), r: 22, vy: -4, phase: 2.2 }
      ];
      this._spawnEnemy('strep', { x: Math.round(this.worldW * 0.50), y: Math.round(this.worldH * 0.28) });
    }
    this._updateTutorialBanner();
    this._syncHud();
  }

  _updateTutorialLogic(dt) {
    const p = this.player, t = this.tutorial;
    if (t.finishTimer > 0) {
      t.finishTimer -= dt;
      if (t.finishTimer <= 0) this._showTutorialComplete();
      return;
    }
    if (t.step === 1 && t.target && Math.hypot(p.x - t.target.x, p.y - t.target.y) < t.target.r + p.r) {
      this._addRing({ x: t.target.x, y: t.target.y, r: 20, maxR: 150, color: '#34d399', alpha: 0.9, thick: 4 });
      this._advanceTutorialStep(2);
    } else if (t.step === 2 && this.enemies.length === 0 && this.gems.length === 0 && p.lv < 2) {
      this._spawnEnemy('strep', { x: Math.max(60, p.x + 150), y: Math.max(100, p.y - 70) });
      this._spawnEnemy('strep', { x: Math.max(60, p.x - 150), y: Math.max(100, p.y + 70) });
    } else if (t.step === 3 && p.pulseCd > 2.0) {
      p.pulseCd = 2.0;
    } else if (t.step === 4 && this.neutralOrbs.length === 0) {
      this.neutralOrbs.push({ kind: 'o2', x: Math.round(this.worldW * 0.50), y: Math.round(this.worldH * 0.54), r: 22, vy: -4, phase: 0 });
    }
  }

  _showTutorialComplete() {
    this.isTutorial = false;
    document.getElementById('tutorial-banner').hidden = true;
    const firstTime = !this.meta.tutorialDone;
    if (firstTime) { this.meta.tutorialDone = true; this.meta.dna += 20; saveMeta(this.meta); }

    this.mode = 'victory';
    sfx.playLegendary();
    hudEl.hidden = true;
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    overlayEl.innerHTML = `
      <div class="subscreen-panel result-card">
        <div class="sub-kicker" style="color:var(--emerald);">TRAINING COMPLETE · 新手考核通过</div>
        <h1>已掌握核心免疫作战</h1>
        <div class="tut-badges-row">
          <span class="tut-check-badge">✓ 追随摇杆走位</span>
          <span class="tut-check-badge">✓ 进化与元素联动</span>
          <span class="tut-check-badge">✓ 闪避擦弹 & 大招</span>
          <span class="tut-check-badge">✓ 抢夺中立机关</span>
        </div>
        <p class="preview-desc" style="margin-bottom:18px;">
          ${firstTime ? '已发放结业启动资金 <strong style="color:var(--amber);">+20 DNA</strong>。<br/>' : ''}
          需要重新来一遍新手教程，还是直接开始《0号病患》主线游戏？
        </p>
        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-tut-start-main">${ICONS.play} 已掌握，正式开始主线</button>
          <button class="btn-secondary-pill" id="btn-tut-replay">再来一遍新手教程</button>
        </div>
        <button class="tut-lobby-link" id="btn-tut-lobby">先返回主页查看图谱与无尽地图</button>
      </div>
    `;
    document.getElementById('btn-tut-start-main').addEventListener('click', () => { sfx.playLevelUp(); this._finishTutorialAndGoMain(true); });
    document.getElementById('btn-tut-replay').addEventListener('click', () => { sfx.playShoot(); this._startTutorial(); });
    document.getElementById('btn-tut-lobby').addEventListener('click', () => { sfx.playShoot(); this._showHome(); });
  }

  _finishTutorialAndGoMain(openBriefing = true) {
    this.isTutorial = false;
    document.getElementById('tutorial-banner').hidden = true;
    this.meta.tutorialDone = true;
    saveMeta(this.meta);
    this.playMode = 'campaign';
    this.selectedChapterId = this._getHighestUnlockedChapter().id;
    if (openBriefing) this._showChapterBriefing();
    else this._showHome();
  }

  _startRun() {
    this.isTutorial = false;
    document.getElementById('tutorial-banner').hidden = true;
    document.getElementById('event-banner').hidden = true;
    this._resetRunState();
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.classList.remove('home-mode');
    overlayEl.innerHTML = '';
    hudEl.hidden = false;

    const map = this._getActiveMap();
    const firstType = this.playMode === 'campaign' ? this._getChapter().roster[0] : map.roster[0];
    for (let i = 0; i < 7; i++) this._spawnEnemy(firstType || 'strep');
    if (map.id === 'lung' || map.id === 'gut') {
      for (let i = 0; i < 4; i++) this._spawnNeutralOrb();
    }
    this._syncHud();
  }

  _pauseGame() {
    this.joystick.active = false; this.joystick.dx = 0; this.joystick.dy = 0;
    this.mode = 'paused';
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    const joyLabel = this.meta.joystickMode === 'follow' ? '动态跟随' : '左下固定';
    overlayEl.innerHTML = `
      <div class="subscreen-panel result-card" style="max-width:420px;">
        <div class="sub-kicker">PAUSED</div>
        <h2 style="margin:6px 0 18px;font-size:1.6rem;">休整片刻</h2>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button class="btn-play-glow" id="btn-resume">${ICONS.play} 继续战斗</button>
          <button class="btn-outline-pill" id="btn-pause-codex">${ICONS.microscope} 显微图谱百科</button>
          <button class="btn-outline-pill" id="btn-pause-joy">${ICONS.joystick} 摇杆模式：${joyLabel}</button>
          <button class="btn-secondary-pill" id="btn-back-home">${ICONS.back} 返回主页</button>
        </div>
      </div>
    `;
    document.getElementById('btn-resume').addEventListener('click', () => this._resumeGame());
    document.getElementById('btn-pause-codex').addEventListener('click', () => this._showCodex('enemies', this.codexSelectedId, 'paused'));
    document.getElementById('btn-pause-joy').addEventListener('click', () => {
      this.meta.joystickMode = this.meta.joystickMode === 'follow' ? 'fixed' : 'follow';
      saveMeta(this.meta);
      this._pauseGame();
    });
    document.getElementById('btn-back-home').addEventListener('click', () => this._showHome());
  }

  _resumeGame() {
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    this.lastFrame = performance.now();
  }

  /* ========================================================================
     3-Second Scannable Upgrade Draft & Boss/Lesion Mutation Relic Draft
     ======================================================================== */
  _openDraft(isChestBonus = false) {
    this.joystick.active = false; this.joystick.dx = 0; this.joystick.dy = 0;
    this.mode = 'draft';
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');

    // Offer Risk/Reward Mutation Relics from Boss & Lesion chests!
    const availableRelics = MUTATION_RELICS.filter((r) => !this.relics.has(r.id));
    if (isChestBonus && availableRelics.length >= 2) {
      this.draftChoices = availableRelics.sort(() => Math.random() - 0.5).slice(0, 3).map((r) => ({ ...r, isRelic: true }));
      sfx.playLegendary();
      overlayEl.innerHTML = `
        <div class="draft-wrap">
          <div class="draft-kicker">MUTATION RELIC · 基因变异遗物三选一</div>
          <h2 class="draft-title">选择一项高风险/高回报变异</h2>
          <div class="draft-grid">
            ${this.draftChoices.map((r, idx) => `
              <button class="mut-card relic" data-mut-idx="${idx}">
                <div class="mut-icon">${r.icon}</div>
                <span class="mut-tag relic">变异遗物</span>
                <strong>${r.name}</strong>
                <div class="mut-stat-line">${r.statLine}</div>
                <div class="mut-syn-pill">${r.tradeoff}</div>
                <span class="mut-key">[按 ${idx + 1} 或点击选择]</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      overlayEl.querySelectorAll('[data-mut-idx]').forEach((btn) => {
        btn.addEventListener('click', () => this._pickUpgrade(this.draftChoices[Number(btn.dataset.mutIdx)]));
      });
      return;
    }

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
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
      this.mode = 'playing'; overlayEl.hidden = true; return;
    }

    if (this.draftChoices.some((c) => c.isLegendary)) sfx.playLegendary();
    else sfx.playLevelUp();

    overlayEl.innerHTML = `
      <div class="draft-wrap">
        <div class="draft-kicker">${isChestBonus ? 'SUPPLY CHEST · 补给箱进化' : `LEVEL ${this.player.lv} · 免疫进化`}</div>
        <h2 class="draft-title">${this.draftChoices.some((c) => c.isLegendary) ? '传说超武觉醒' : '选择一项强化'}</h2>
        <div class="draft-grid">
          ${this.draftChoices.map((u, idx) => {
            if (u.isLegendary) {
              return `
                <button class="mut-card legendary" data-mut-idx="${idx}">
                  <div class="mut-icon">${u.icon}</div>
                  <span class="mut-tag legendary">传说超武觉醒</span>
                  <strong>${u.name}</strong>
                  <div class="mut-stat-line" style="color:#fde047;">质变全屏清场</div>
                  <div class="mut-syn-pill">${u.desc}</div>
                  <span class="mut-key">[按 ${idx + 1} 或点击觉醒]</span>
                </button>
              `;
            }
            const curLv = this.upgrades[u.id] || 0;
            return `
              <button class="mut-card" data-mut-idx="${idx}">
                <div class="mut-icon">${u.icon}</div>
                <span class="mut-tag ${curLv === 0 ? 'new' : ''}">${curLv === 0 ? '新武装' : `Lv.${curLv} → Lv.${curLv + 1}`}</span>
                <strong>${u.name}</strong>
                <div class="mut-stat-line">${u.statLine(curLv)}</div>
                <div class="mut-syn-pill">${u.synergyTag}</div>
                <span class="mut-key">[按 ${idx + 1} 或点击]</span>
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
    const p = this.player;
    if (choice.isRelic) {
      this.relics.add(choice.id);
      if (choice.id === 'glass_cannon') { p.dmgMult *= 1.65; p.maxHp = Math.max(45, Math.round(p.maxHp * 0.65)); p.hp = Math.min(p.hp, p.maxHp); }
      else if (choice.id === 'blood_frenzy') { p.regenRate = 0; }
      else if (choice.id === 'graze_overclock') { p.dashMaxCd *= 0.65; }
      else if (choice.id === 'giant_slayer') { p.critMult = 2.1; }
      sfx.playLegendary();
      this._addFloatText({ x: p.x, y: p.y - 34, text: `遗物：${choice.name}`, color: '#ff6b81', size: 17, life: 1.4 }, true);
    } else if (choice.isLegendary) {
      this.evolutions.add(choice.id);
      sfx.playLegendary();
      this.shake = 12;
      this._addRing({ x: p.x, y: p.y, r: 18, maxR: 240, color: '#fbbf24', alpha: 0.9, thick: 5 });
      this._addFloatText({ x: p.x, y: p.y - 34, text: `${choice.name} 觉醒`, color: '#fbbf24', size: 17, life: 1.4 }, true);
    } else {
      const id = choice.id;
      this.upgrades[id] = (this.upgrades[id] || 0) + 1;
      if (id === 'magnet') { p.magnetR += 48; p.speed *= 1.12; }
      else if (id === 'haste') { p.haste += 0.15; p.critChance = Math.min(0.75, p.critChance + 0.07); }
      else if (id === 'regen') { p.maxHp += 22; p.hp = Math.min(p.maxHp, p.hp + 28); if (!this.relics.has('blood_frenzy')) p.regenRate += 1.05; }
      sfx.playNova();
      this._addRing({ x: p.x, y: p.y, r: 16, maxR: 145, color: '#52e5ff', alpha: 0.72, thick: 3 });
    }

    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    this.lastFrame = performance.now();
    if (this.isTutorial && this.tutorial.step === 2) this._advanceTutorialStep(3);
    this._syncHud();
  }

  _showVictory() {
    this.mode = 'victory';
    const ch = this._getChapter();
    const firstClear = !this.meta.clearedChapters.includes(ch.id);
    if (firstClear) this.meta.clearedChapters.push(ch.id);

    const earnedDna = Math.round((this.kills * 0.55 + this.runDna) * ch.dnaMult) + (firstClear ? ch.clearDna : Math.round(ch.clearDna * 0.5));
    this.meta.dna += earnedDna;
    this.meta.bestKills = Math.max(this.meta.bestKills, this.kills);
    this.meta.bestTime = Math.max(this.meta.bestTime, Math.floor(this.elapsed));
    saveMeta(this.meta);

    const nextCh = CAMPAIGN_CHAPTERS.find((c) => c.chapterNo === ch.chapterNo + 1);
    sfx.playLegendary();
    hudEl.hidden = true;
    document.getElementById('event-banner').hidden = true;
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    overlayEl.innerHTML = `
      <div class="subscreen-panel result-card">
        <div class="sub-kicker" style="color:var(--emerald);">${nextCh ? `CHAPTER ${ch.chapterNo} CLEARED` : 'ALL CHAPTERS CLEARED'}</div>
        <h1>${nextCh ? `${ch.title} 通关` : '0号病患转危为安'}</h1>
        <p class="preview-desc">
          击溃【${BOSS_SPECS[ch.bossId].shortName}】 · 用时 <strong>${this._fmtTime(this.elapsed)}</strong> · 歼敌 <strong>${this.kills}</strong> · 最高连杀 <strong>×${this.maxCombo}</strong>
        </p>
        <div class="badge-pill done" style="margin:14px auto;display:inline-block;padding:7px 16px;font-size:0.9rem;">
          获得 +${earnedDna} DNA（累计 ${this.meta.dna} DNA）
        </div>
        <div class="title-cta-row">
          ${nextCh ? `<button class="btn-play-glow" id="btn-next-ch">${ICONS.play} 前往第 ${nextCh.chapterNo} 章</button>` : `<button class="btn-play-glow" id="btn-go-endless">${ICONS.endless} 挑战无尽模式</button>`}
          <button class="btn-secondary-pill" id="btn-go-lab">${ICONS.dna} 基因实验室</button>
          <button class="btn-outline-pill" id="btn-vic-home">返回主页</button>
        </div>
      </div>
    `;
    document.getElementById('btn-next-ch')?.addEventListener('click', () => { this.selectedChapterId = nextCh.id; this._showChapterBriefing(); });
    document.getElementById('btn-go-endless')?.addEventListener('click', () => this._showEndlessScreen());
    document.getElementById('btn-go-lab')?.addEventListener('click', () => this._showDnaLab());
    document.getElementById('btn-vic-home')?.addEventListener('click', () => this._showHome());
  }

  _showGameOver() {
    this.mode = 'gameover';
    const map = this._getActiveMap();
    const mult = this.playMode === 'campaign' ? this._getChapter().dnaMult : map.dnaMult;
    const earnedDna = Math.max(8, Math.round((this.kills * 0.55 + this.runDna) * mult));
    this.meta.dna += earnedDna;
    this.meta.bestKills = Math.max(this.meta.bestKills, this.kills);
    this.meta.bestTime = Math.max(this.meta.bestTime, Math.floor(this.elapsed));
    if (this.playMode === 'endless') {
      const prev = this.meta.mapRecords[map.id] || { bestTime: 0, bestKills: 0 };
      this.meta.mapRecords[map.id] = { bestTime: Math.max(prev.bestTime || 0, Math.floor(this.elapsed)), bestKills: Math.max(prev.bestKills || 0, this.kills) };
    }
    saveMeta(this.meta);

    hudEl.hidden = true;
    document.getElementById('event-banner').hidden = true;
    overlayEl.hidden = false;
    overlayEl.classList.remove('home-mode');
    overlayEl.innerHTML = `
      <div class="subscreen-panel result-card">
        <div class="sub-kicker" style="color:var(--crimson);">IMMUNE BREACH · 防线告破</div>
        <h1>本局战报</h1>
        <p class="preview-desc">
          在【${map.name}】坚守 <strong>${this._fmtTime(this.elapsed)}</strong> · 粉碎 <strong>${this.kills}</strong> 病原体 · 最高连杀 <strong>×${this.maxCombo}</strong>
        </p>
        <div class="badge-pill" style="margin:14px auto;display:inline-block;padding:7px 16px;font-size:0.9rem;">
          获得 +${earnedDna} DNA（累计 ${this.meta.dna} DNA）
        </div>
        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-retry-now">${ICONS.play} 再来一局</button>
          <button class="btn-secondary-pill" id="btn-go-lab">${ICONS.dna} 基因实验室</button>
          <button class="btn-outline-pill" id="btn-go-home">返回主页</button>
        </div>
      </div>
    `;
    document.getElementById('btn-retry-now').addEventListener('click', () => { sfx.playLevelUp(); this._startRun(); });
    document.getElementById('btn-go-lab').addEventListener('click', () => this._showDnaLab());
    document.getElementById('btn-go-home').addEventListener('click', () => this._showHome());
  }

  /* ========================================================================
     Active Skills: Dash (Shift / Button), Graze, Fever & Pulse Nova
     ======================================================================== */
  _triggerDash() {
    if (this.mode !== 'playing') return;
    const p = this.player;
    if (p.dashCd > 0) return;

    let dx = 0, dy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;

    if (dx === 0 && dy === 0 && this.joystick.active && Math.hypot(this.joystick.dx, this.joystick.dy) > 0.1) {
      dx = this.joystick.dx; dy = this.joystick.dy;
    } else if (dx === 0 && dy === 0 && Math.hypot(p.vx, p.vy) > 12) {
      dx = p.vx; dy = p.vy;
    } else if (dx === 0 && dy === 0) {
      dx = 1; dy = 0;
    }

    const len = Math.hypot(dx, dy) || 1;
    p.dashVx = (dx / len) * (p.speed * 2.85);
    p.dashVy = (dy / len) * (p.speed * 2.85);
    p.dashTimer = 0.22;
    p.invuln = Math.max(p.invuln, 0.28);
    p.dashCd = p.dashMaxCd;
    sfx.playDash();
    this._addRing({ x: p.x, y: p.y, r: 8, maxR: 62, color: '#fbbf24', alpha: 0.72, thick: 2.5 });
    this._syncHud();
  }

  _addFever(amount) {
    const p = this.player;
    if (p.feverTimer > 0) return;
    p.fever = Math.min(100, p.fever + amount);
    if (p.fever >= 100) {
      p.fever = 0;
      p.feverTimer = this.relics.has('vampiric_fever') ? 9.0 : 6.0;
      if (this.relics.has('vampiric_fever')) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
      sfx.playFever();
      this.shake = 10;
      this._addRing({ x: p.x, y: p.y, r: 18, maxR: 220, color: '#fde047', alpha: 0.85, thick: 5 });
      this._addFloatText({ x: p.x, y: p.y - p.r - 22, text: '细胞因子狂热爆发', color: '#fde047', size: 18, life: 1.2 }, true);
    }
  }

  _triggerPulseNova() {
    if (this.mode !== 'playing' || this.player.pulseCd > 0) return;
    const p = this.player;
    p.pulseCd = p.pulseMaxCd;
    this.shake = 12;

    if (p.isMacro) {
      sfx.playNova(); sfx.playChomp();
      const maxR = 340;
      p.chompPulse = 1.2;
      this._addRing({ x: p.x, y: p.y, r: maxR, maxR: 22, color: '#fbbf24', alpha: 0.88, thick: 6 });
      this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - p.x, es.y - p.y) > maxR);
      const bonusDmg = (72 + p.lv * 15 + p.phagoStacks * 10) * p.dmgMult;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d <= maxR) {
          if (!e.isBoss && e.type !== 'golden_mutant' && e.state !== 'dashing' && e.hp <= bonusDmg * 1.15) {
            e.x = p.x + (dx / d) * (p.r + 6); e.y = p.y + (dy / d) * (p.r + 6);
            this._devourEnemy(e, true);
          } else {
            this._damageEnemy(e, bonusDmg, true);
            if (!e.isBoss) { e.x -= (dx / d) * Math.min(d * 0.45, 110); e.y -= (dy / d) * Math.min(d * 0.45, 110); }
          }
        }
      }
      if (this.isTutorial && this.tutorial.step === 3) this._advanceTutorialStep(4);
      this._syncHud();
      return;
    }

    sfx.playNova();
    const maxR = 305;
    this._addRing({ x: p.x, y: p.y, r: 20, maxR, color: '#52e5ff', alpha: 0.88, thick: 5 });
    this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - p.x, es.y - p.y) > maxR);
    for (const e of this.enemies) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d <= maxR) {
        this._damageEnemy(e, (52 + p.lv * 12) * p.dmgMult, true);
        const push = e.isBoss ? 36 : 175;
        e.x += (dx / d) * push; e.y += (dy / d) * push;
      }
    }
    if (this.isTutorial && this.tutorial.step === 3) this._advanceTutorialStep(4);
    this._syncHud();
  }

  /* ========================================================================
     Dynamic Clinical Crisis Events (Pillar A: Breaks Mid-Game Monotony!)
     ======================================================================== */
  _triggerClinicalEvent() {
    if (this.activeEvent || this.isTutorial) return;
    const pool = ['penicillin_drop', 'golden_mutant', 'fever_wave'];
    const type = pool[Math.floor(Math.random() * pool.length)];
    sfx.playEventAlert();

    if (type === 'penicillin_drop') {
      const a = Math.random() * Math.PI * 2;
      const dist = 240 + Math.random() * 140;
      const x = Math.max(120, Math.min(this.worldW - 120, this.player.x + Math.cos(a) * dist));
      const y = Math.max(120, Math.min(this.worldH - 120, this.player.y + Math.sin(a) * dist));
      this.activeEvent = { type, label: '抗生素空投舱：进圈坚守 4 秒领补给！', timer: 18, x, y, r: 96, progress: 0, target: 4.0 };
    } else if (type === 'golden_mutant') {
      const a = Math.random() * Math.PI * 2;
      const x = Math.max(100, Math.min(this.worldW - 100, this.player.x + Math.cos(a) * 320));
      const y = Math.max(100, Math.min(this.worldH - 100, this.player.y + Math.sin(a) * 260));
      const hp = Math.round(210 + this.elapsed * 4.5);
      const gm = {
        type: 'golden_mutant', x, y, r: 22, hp, maxHp: hp, speed: 158, dmg: 0, xp: 80,
        color: '#fde047', glow: '#f59e0b', hitFlash: 0, frozenTimer: 0, shieldTimer: 0,
        buffTimer: 0, burnTimer: 0, markedTimer: 0, phase: 0, isBoss: false, state: 'move',
        aiTimer: 1, dashVx: 0, dashVy: 0, aimX: 0, aimY: 0, facing: 0
      };
      this.enemies.push(gm);
      this.activeEvent = { type, label: '黄金逃逸耐药体！追杀必掉宝箱 +30 DNA', timer: 14, entity: gm };
    } else {
      this.activeEvent = { type, label: '39.8°C 高热发烧潮：全员加速 · 双倍经验！', timer: 12 };
    }
  }

  _updateClinicalEvents(dt) {
    if (this.isTutorial) return;
    if (!this.activeEvent) {
      if (this.elapsed >= this.nextEventTime) {
        this.nextEventTime = this.elapsed + 34;
        this._triggerClinicalEvent();
      }
      document.getElementById('event-banner').hidden = true;
      return;
    }

    const ev = this.activeEvent;
    ev.timer -= dt;
    const p = this.player;

    if (ev.type === 'penicillin_drop') {
      if (Math.hypot(p.x - ev.x, p.y - ev.y) <= ev.r + p.r * 0.4) {
        ev.progress += dt;
        if (ev.progress >= ev.target) {
          sfx.playLegendary();
          this.shake = 16;
          this._addRing({ x: ev.x, y: ev.y, r: 20, maxR: 420, color: '#52e5ff', alpha: 0.95, thick: 7 });
          for (const e of this.enemies) {
            if (Math.hypot(e.x - ev.x, e.y - ev.y) <= 420) this._damageEnemy(e, (130 + p.lv * 25) * p.dmgMult, true);
          }
          this.enemyShots = [];
          this.activeEvent = null;
          this._openDraft(false);
          return;
        }
      }
    } else if (ev.type === 'golden_mutant' && (!ev.entity || ev.entity.hp <= 0)) {
      this.activeEvent = null;
      document.getElementById('event-banner').hidden = true;
      return;
    }

    if (ev.timer <= 0) {
      if (ev.type === 'golden_mutant' && ev.entity) ev.entity.hp = 0;
      this.activeEvent = null;
      document.getElementById('event-banner').hidden = true;
      return;
    }

    const eb = document.getElementById('event-banner');
    if (eb) {
      eb.hidden = false;
      document.getElementById('event-banner-text').textContent = ev.type === 'penicillin_drop'
        ? `抗生素空投舱 · 坚守 ${Math.min(100, Math.round((ev.progress / ev.target) * 100))}%`
        : ev.label;
      document.getElementById('event-banner-timer').textContent = `${Math.ceil(ev.timer)}s`;
    }
  }

  /* ========================================================================
     Neutral Dual-Use Organ Mechanics (Adapted to 2.2x Scrolling World!)
     ======================================================================== */
  _spawnNeutralOrb() {
    const map = this._getActiveMap();
    this.neutralOrbs.push({
      kind: map.id === 'gut' ? 'nutrient' : 'o2',
      x: Math.max(80, Math.min(this.worldW - 80, this.camX + 90 + Math.random() * (this.viewW - 180))),
      y: Math.min(this.worldH - 40, this.camY + this.viewH + 24),
      r: 18 + Math.random() * 6,
      vy: -(24 + Math.random() * 14),
      phase: Math.random() * 6
    });
  }

  _getArteryCurrentAt(y) {
    if (Math.abs(y - this.worldH * 0.34) < 54) return 1;
    if (Math.abs(y - this.worldH * 0.66) < 54) return -1;
    return 0;
  }

  _updateNeutralMechanics(dt) {
    const map = this._getActiveMap(), p = this.player;
    if (map.id === 'lung' || map.id === 'gut') {
      this.neutralOrbAccum -= dt;
      if (this.neutralOrbAccum <= 0 && this.neutralOrbs.length < 5) {
        this.neutralOrbAccum = 4.4;
        this._spawnNeutralOrb();
      }
      for (const b of this.neutralOrbs) {
        b.y += b.vy * dt;
        b.x += Math.sin(this.globalTime * 1.8 + b.phase) * 12 * dt;
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.r + b.r) {
          b.popped = true;
          if (b.kind === 'nutrient') {
            p.probioticTimer = 4.0; sfx.playLevelUp();
            this._addFloatText({ x: b.x, y: b.y - 10, text: '代谢狂热 4s', color: '#34d399', size: 15, life: 0.85 }, true);
          } else {
            p.hp = Math.min(p.maxHp, p.hp + 8); sfx.playFrost();
            this._addRing({ x: b.x, y: b.y, r: 10, maxR: 120, color: '#52e5ff', alpha: 0.78, thick: 3 });
            this._addFloatText({ x: b.x, y: b.y - 10, text: '+8 O2', color: '#7dd3fc', size: 15, life: 0.75 }, true);
            for (const e of this.enemies) if (Math.hypot(e.x - b.x, e.y - b.y) < 120) this._damageEnemy(e, 26 * p.dmgMult);
            if (this.isTutorial && this.tutorial.step === 4 && this.tutorial.finishTimer <= 0) {
              sfx.playLegendary();
              this._addFloatText({ x: p.x, y: p.y - 34, text: '全部新手考核通过', color: '#34d399', size: 18, life: 1.2 }, true);
              this.tutorial.finishTimer = 0.85;
            }
          }
          continue;
        }
        for (const e of this.enemies) {
          if (e.hp > 0 && e.type !== 'golden_mutant' && Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r - 2) {
            b.popped = true;
            e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.isBoss ? 0.04 : 0.25));
            e.buffTimer = Math.max(e.buffTimer || 0, 4.5);
            this._addFloatText({ x: e.x, y: e.y - e.r - 10, text: '资源被抢', color: '#fbbf24', size: 12, life: 0.7 }, true);
            break;
          }
        }
      }
      this.neutralOrbs = this.neutralOrbs.filter((b) => !b.popped && b.y > 0);
    }

    if (map.id === 'artery') {
      const pf = this._getArteryCurrentAt(p.y);
      if (pf !== 0) p.x = Math.max(24, Math.min(this.worldW - 24, p.x + pf * 135 * dt));
      for (const e of this.enemies) {
        if (e.hp > 0) {
          const ef = this._getArteryCurrentAt(e.y);
          if (ef !== 0) e.x = Math.max(20, Math.min(this.worldW - 20, e.x + ef * (e.isBoss ? 65 : 115) * dt));
        }
      }
    }

    if (map.id === 'liver') {
      for (const sp of this.liverSprings) {
        if (Math.hypot(p.x - sp.x, p.y - sp.y) < sp.r) p.hp = Math.min(p.maxHp, p.hp + 3.8 * dt);
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - sp.x, e.y - sp.y) < sp.r) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.isBoss ? 0.012 : 0.05) * dt);
        }
        sp.timer -= dt;
        if (sp.timer <= 0) {
          sp.timer = sp.maxTimer; sfx.playFrost();
          this._addRing({ x: sp.x, y: sp.y, r: 20, maxR: 255, color: '#fbbf24', alpha: 0.8, thick: 4 });
          this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - sp.x, es.y - sp.y) > 255);
          this.hazardPools = this.hazardPools.filter((hp) => Math.hypot(hp.x - sp.x, hp.y - sp.y) > 255);
        }
      }
    }

    if (map.id === 'brain') {
      for (const nd of this.synapseNodes) {
        if (nd.cd > 0) { nd.cd -= dt; continue; }
        if (Math.hypot(p.x - nd.x, p.y - nd.y) < p.r + nd.r) {
          nd.cd = 6.5; p.synapseTimer = 2.6; sfx.playLightning();
          for (const tgt of this._findNearestEnemies(3)) this._damageEnemy(tgt, 28 * p.dmgMult);
          continue;
        }
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - nd.x, e.y - nd.y) < e.r + nd.r) { nd.cd = 6.5; e.buffTimer = 3.5; break; }
        }
      }
    }

    p.inMarrowWell = map.id === 'marrow' && Math.hypot(p.x - this.worldW / 2, p.y - this.worldH / 2) <= 145;
  }

  /* ========================================================================
     Enemy Spawning, Bosses, Damage, Synergies & Turrets
     ======================================================================== */
  _devourEnemy(e, silentText = false) {
    if (e.hp <= 0 || e.isBoss || e.type === 'golden_mutant') return;
    const p = this.player;
    e.hp = 0;
    let healed = false;
    if (p.devourHealCd <= 0) { p.hp = Math.min(p.maxHp, p.hp + 1.8); p.devourHealCd = 0.44; healed = true; }
    p.phagoStacks = Math.min(12, p.phagoStacks + 1);
    p.phagoDecay = 4.4; p.chompPulse = 0.9; sfx.playChomp();
    if (!silentText && healed) this._addFloatText({ x: p.x, y: p.y - p.r - 8, text: '+2 HP', color: '#fbbf24', size: 13, life: 0.5 }, true);
    this._killEnemy(e);
  }

  _pickEnemyTypeForCurrentTime() {
    if (this.playMode === 'campaign') {
      const roster = this._getChapter().roster;
      if (roster.length === 1) return roster[0];
      const unlocked = Math.min(roster.length, 2 + Math.floor(this.elapsed / 12));
      const pool = roster.slice(0, unlocked);
      if (this.elapsed > 20 && Math.random() < 0.5) return pool[pool.length - 1];
      return pool[Math.floor(Math.random() * pool.length)];
    }
    const roster = this._getActiveMap().roster;
    const unlocked = Math.min(roster.length, 2 + Math.floor(this.elapsed / 14));
    return roster.slice(0, unlocked)[Math.floor(Math.random() * unlocked)];
  }

  _spawnEnemy(forceType = null, pos = null) {
    let x = 0, y = 0;
    if (pos) { x = pos.x; y = pos.y; }
    else {
      const side = Math.floor(Math.random() * 4);
      const pad = 42;
      if (side === 0) { x = this.camX - pad; y = this.camY + Math.random() * this.viewH; }
      else if (side === 1) { x = this.camX + this.viewW + pad; y = this.camY + Math.random() * this.viewH; }
      else if (side === 2) { x = this.camX + Math.random() * this.viewW; y = this.camY - pad; }
      else { x = this.camX + Math.random() * this.viewW; y = this.camY + this.viewH + pad; }
      x = Math.max(24, Math.min(this.worldW - 24, x));
      y = Math.max(24, Math.min(this.worldH - 24, y));
    }

    const type = forceType || this._pickEnemyTypeForCurrentTime();
    const sp = ENEMY_SPECS[type] || ENEMY_SPECS.strep;
    const ch = this._getChapter();
    const timeFactor = this.playMode === 'endless'
      ? (1 + this.elapsed * 0.017 + Math.pow(Math.max(0, this.elapsed - 60) / 80, 1.5) * 0.6)
      : (ch.diffMult * (1 + this.elapsed * 0.013));
    const speedBoost = Math.min(1.38, 1 + this.elapsed * 0.0022);
    const hp = Math.round(sp.hp * timeFactor);

    this.enemies.push({
      type, x, y, r: sp.r, hp, maxHp: hp,
      speed: sp.spd * speedBoost,
      dmg: Math.round(sp.dmg * (1 + Math.min(0.8, this.elapsed * 0.004))),
      xp: sp.xp, color: sp.color, glow: sp.glow,
      hitFlash: 0, frozenTimer: 0, shieldTimer: 0, buffTimer: 0, burnTimer: 0, markedTimer: 0,
      phase: Math.random() * Math.PI * 2,
      isBoss: false, state: 'move',
      aiTimer: 1.0 + Math.random() * 1.4,
      dashVx: 0, dashVy: 0, aimX: 0, aimY: 0, facing: 0
    });
  }

  _spawnBoss(bossId, endlessScale = 1.0) {
    const spec = BOSS_SPECS[bossId] || BOSS_SPECS.boss_omicron;
    sfx.playBossSiren();
    this.shake = 14;
    const hp = Math.round(spec.hp * endlessScale);
    const bx = Math.max(80, Math.min(this.worldW - 80, this.camX + this.viewW + 55));
    const by = Math.max(80, Math.min(this.worldH - 80, this.player.y));
    const boss = {
      ...spec, type: spec.id, x: bx, y: by, hp, maxHp: hp,
      speed: spec.spd * Math.min(1.25, 0.96 + endlessScale * 0.06),
      hitFlash: 0, frozenTimer: 0, shieldTimer: 0, buffTimer: 0, burnTimer: 0, markedTimer: 0,
      phase: 0, shootTimer: 1.9, specialTimer: 4.5,
      enraged: false, state: 'move', dashTimer: 0,
      dashVx: 0, dashVy: 0, aimX: 0, aimY: 0, facing: Math.PI, isBoss: true
    };
    this.enemies.push(boss);
    this.activeBoss = boss;
    this._addRing({ x: this.player.x, y: this.player.y, r: 40, maxR: 460, color: spec.color, alpha: 0.72, thick: 5 });
    this._addFloatText({ x: this.player.x, y: this.player.y - 80, text: `Boss 降临：${spec.shortName}`, color: spec.color, size: 20, life: 2.0 }, true);
  }

  _damageEnemy(e, rawDmg, forceCrit = false, source = 'normal') {
    if (e.hp <= 0) return;
    const p = this.player;
    const wellMult = p.inMarrowWell ? 1.30 : 1.0;
    const giantMult = (this.relics.has('giant_slayer') && (e.isBoss || ['mrsa', 'tumor'].includes(e.type))) ? 1.5 : 1.0;
    const nkMult = (this.selectedAgentId === 'nkcell' && (e.isBoss || e.hp < e.maxHp * 0.4)) ? 1.45 : 1.0;
    const opsonize = source === 'tbeam' && e.markedTimer > 0 && (this.upgrades.antibody > 0 && this.upgrades.tbeam > 0);
    const isCrit = forceCrit || opsonize || Math.random() < p.critChance;
    const biofilmMult = e.shieldTimer > 0 ? 0.65 : 1.0;
    const critFactor = opsonize ? 2.2 : (isCrit ? p.critMult : 1);

    let dmg = Math.max(1, Math.round(rawDmg * wellMult * giantMult * nkMult * critFactor * biofilmMult));
    if (opsonize) {
      e.markedTimer = 0; sfx.playSynergy();
      this._addFloatText({ x: e.x, y: e.y - e.r - 18, text: '调理素暴击', color: '#fde047', size: 13, life: 0.6 }, true);
    }

    // Synergy 1: Superconduct (Lightning hits Frozen!)
    if (source === 'lightning' && e.frozenTimer > 0 && this.upgrades.frost > 0) {
      e.frozenTimer = 0;
      dmg = Math.round(dmg * 2.4);
      sfx.playSynergy();
      this._addRing({ x: e.x, y: e.y, r: 10, maxR: 95, color: '#67e8f9', alpha: 0.85, thick: 4 });
      this._addFloatText({ x: e.x, y: e.y - e.r - 18, text: '超导脆裂', color: '#67e8f9', size: 14, life: 0.65 }, true);
      for (const oe of this.enemies) {
        if (oe !== e && oe.hp > 0 && Math.hypot(oe.x - e.x, oe.y - e.y) <= 95) {
          oe.hp -= Math.round(dmg * 0.45); oe.hitFlash = 0.08;
          if (oe.hp <= 0) this._killEnemy(oe);
        }
      }
    }

    // Synergy 2: Heat-Shock Lysis (Antibiotic hits Burning!)
    if (source === 'antibiotic' && e.burnTimer > 0 && this.upgrades.nova > 0) {
      sfx.playSynergy();
      if (!e.isBoss && e.hp - dmg <= e.maxHp * 0.22) {
        dmg = e.hp;
        this._addFloatText({ x: e.x, y: e.y - e.r - 18, text: '热休克斩杀', color: '#fb923c', size: 14, life: 0.7 }, true);
      } else {
        dmg = Math.round(dmg * 1.6);
      }
    }

    e.hp -= dmg;
    e.hitFlash = 0.1;
    this._addFloatText({
      x: e.x + (Math.random() - 0.5) * 14, y: e.y - e.r,
      text: isCrit ? `${dmg}!` : String(dmg),
      color: opsonize ? '#fde047' : (e.shieldTimer > 0 ? '#7dd3fc' : (isCrit ? '#fbbf24' : 'rgba(255,255,255,0.82)')),
      size: isCrit ? 15 : 11, life: 0.42
    }, isCrit);

    if (e.hp <= 0) this._killEnemy(e);
  }

  _killEnemy(e) {
    this.kills += 1;
    this.combo += 1;
    this.comboTimer = 2.6;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this._addFever(2.2);
    sfx.playPop(e.isBoss || e.type === 'mrsa' || e.type === 'golden_mutant');

    if (this.relics.has('blood_frenzy') && Math.floor(this.combo / 10) > this.lastBloodMilestone) {
      this.lastBloodMilestone = Math.floor(this.combo / 10);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
      this._addFloatText({ x: this.player.x, y: this.player.y - 26, text: '+12 HP', color: '#ff6b81', size: 14, life: 0.7 }, true);
    }

    if (e.isBoss) { this.meta.bossKills[e.id] = (this.meta.bossKills[e.id] || 0) + 1; this.bossesDefeatedThisRun += 1; }
    else if (ENEMY_SPECS[e.type]) this.meta.enemyKills[e.type] = (this.meta.enemyKills[e.type] || 0) + 1;

    if (this.evolutions.has('evo_orbit') && Math.random() < 0.35) this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);

    this._addParticles(e.x, e.y, e.color, e.isBoss ? 24 : 5, e.isBoss ? 260 : 140, e.isBoss ? 4.5 : 2.5);

    if (e.type === 'golden_mutant') {
      this.runDna += 30;
      this.pickups.push({ type: 'chest', x: e.x, y: e.y, phase: 0 });
      this._addFloatText({ x: e.x, y: e.y - 22, text: '+30 DNA & 宝箱!', color: '#fde047', size: 16, life: 1.4 }, true);
      return;
    }

    if (e.type === 'spore') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + e.phase;
        this.enemyShots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, r: 5.5, dmg: 12, color: '#d46bff', life: 2.3 });
      }
    } else if (e.type === 'bomber') {
      this.hazardPools.push({ x: e.x, y: e.y, r: 66, life: 4.5, maxLife: 4.5, color: '#a3e635' });
    } else if (e.type === 'tumor' && !e.isSplit) {
      for (let k = 0; k < 2; k++) {
        this.enemies.push({
          type: 'strep', x: e.x + (k === 0 ? -16 : 16), y: e.y,
          r: 10, hp: 24, maxHp: 24, speed: 122, dmg: 9, xp: 6,
          color: '#f472b6', glow: '#db2777', hitFlash: 0, frozenTimer: 0, shieldTimer: 0, buffTimer: 0, burnTimer: 0, markedTimer: 0,
          phase: 0, isBoss: false, isSplit: true, state: 'move', aiTimer: 2, facing: 0
        });
      }
    }

    const mult = this.playMode === 'campaign' ? this._getChapter().dnaMult : this._getActiveMap().dnaMult;
    const feverXp = (this.activeEvent && this.activeEvent.type === 'fever_wave') ? 2.0 : 1.0;
    const wellXp = this.player.inMarrowWell ? 1.25 : 1.0;
    const gemCount = e.isBoss ? 10 : (['mrsa', 'tumor', 'healer', 'sniper'].includes(e.type) ? 2 : 1);
    const perXp = Math.max(4, Math.round((e.xp * Math.min(1.3, mult) * wellXp * feverXp) / gemCount));
    for (let i = 0; i < gemCount; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * (e.isBoss ? 48 : 14);
      this.gems.push({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, xp: perXp, gold: e.isBoss || e.type === 'mrsa', phase: Math.random() * 6, superMagnet: false });
    }

    if (e.isBoss) {
      this.shake = 20; this.hitStop = 0.12; this.runDna += e.dna || 40; this.activeBoss = null;
      this._addRing({ x: e.x, y: e.y, r: 15, maxR: 320, color: '#fbbf24', alpha: 0.9, thick: 6 });
      if (this.playMode === 'campaign') {
        this.enemyShots = []; this.hazardPools = []; this.telegraphs = [];
        this.victoryPending = 1.05;
        this._addFloatText({ x: this.player.x, y: this.player.y - 48, text: '关底 Boss 已击溃！', color: '#34d399', size: 22, life: 1.5 }, true);
      } else {
        this.pickups.push({ type: 'chest', x: e.x, y: e.y, phase: 0 });
      }
    } else if (['mrsa', 'tumor', 'healer', 'sniper'].includes(e.type)) {
      const roll = Math.random();
      if (roll < 0.065) this.pickups.push({ type: 'magnet', x: e.x, y: e.y, phase: 0 });
      else if (roll < 0.115) this.pickups.push({ type: 'adrenaline', x: e.x, y: e.y, phase: 0 });
    }
  }

  _findNearestEnemies(limit = 1, fromX = this.player.x, fromY = this.player.y) {
    return [...this.enemies].filter((e) => e.hp > 0)
      .sort((a, b) => Math.hypot(a.x - fromX, a.y - fromY) - Math.hypot(b.x - fromX, b.y - fromY))
      .slice(0, limit);
  }

  _updateWeapons(dt) {
    const p = this.player;
    const focusBoost = (this.relics.has('turret_focus') && p.stillTimer >= 0.7) ? 1.95 : 1.0;
    const feverWaveBoost = (this.activeEvent && this.activeEvent.type === 'fever_wave') ? 1.28 : 1.0;
    const feverModeBoost = p.feverTimer > 0 ? 1.45 : 1.0;
    const h = p.haste * (p.probioticTimer > 0 ? 1.35 : 1.0) * (p.overdriveTimer > 0 ? 1.75 : 1.0) * focusBoost * feverWaveBoost * feverModeBoost;
    const dm = p.dmgMult;

    // Plasma B-Cell Engineer Automatic Turret Deployment (Pillar E!)
    if (this.selectedAgentId === 'plasma' && !this.isTutorial) {
      p.turretCd -= dt;
      if (p.turretCd <= 0) {
        p.turretCd = 7.0;
        if (this.turrets.length >= 3) this.turrets.shift();
        this.turrets.push({ x: p.x, y: p.y, life: 24, maxLife: 24, fireCd: 0.45 });
        sfx.playShoot();
        this._addRing({ x: p.x, y: p.y, r: 10, maxR: 52, color: '#5eead4', alpha: 0.75, thick: 2.5 });
      }
    }
    for (const tr of this.turrets) {
      tr.life -= dt; tr.fireCd -= dt;
      if (tr.fireCd <= 0 && this.enemies.length > 0) {
        const tgt = this._findNearestEnemies(1, tr.x, tr.y)[0];
        if (tgt && Math.hypot(tgt.x - tr.x, tgt.y - tr.y) < 380) {
          tr.fireCd = 0.58;
          const a = Math.atan2(tgt.y - tr.y, tgt.x - tr.x);
          this.projectiles.push({ x: tr.x, y: tr.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, speed: 460, dmg: (18 + p.lv * 4) * dm, target: tgt, life: 1.4, color: '#5eead4', evolvedSplit: false, isAntibody: true });
        }
      }
    }
    this.turrets = this.turrets.filter((t) => t.life > 0);

    if (p.isMacro) {
      const auraR = p.r + 30 + p.phagoStacks * 2.0;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d < auraR + e.r) {
          if (!e.isBoss && e.type !== 'golden_mutant' && e.state !== 'dashing' && d > p.r) { e.x += (dx / d) * 60 * dt; e.y += (dy / d) * 60 * dt; }
          if (!e._auraCd || e._auraCd <= 0) { e._auraCd = 0.34; this._damageEnemy(e, (11 + p.lv * 3.0 + p.phagoStacks * 1.4) * dm); }
        }
      }
    }

    const abLv = this.upgrades.antibody;
    if (abLv > 0) {
      const evolved = this.evolutions.has('evo_antibody');
      this.timers.antibody -= dt * h;
      if (this.timers.antibody <= 0 && (this.enemies.length > 0 || this.lesions.length > 0)) {
        this.timers.antibody = evolved ? 0.30 : Math.max(0.35, 0.76 - abLv * 0.06);
        const count = evolved ? 5 : (abLv === 1 ? 1 : abLv === 2 ? 2 : abLv === 3 ? 3 : abLv === 4 ? 4 : 6);
        const targets = this._findNearestEnemies(count);
        sfx.playShoot();
        for (let i = 0; i < count; i++) {
          const tgt = targets[i % targets.length] || this.lesions[0];
          const baseA = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : (i / count) * Math.PI * 2;
          const ang = baseA + (i - (count - 1) / 2) * 0.16;
          this.projectiles.push({
            x: p.x, y: p.y, vx: Math.cos(ang) * 450, vy: Math.sin(ang) * 450,
            speed: evolved ? 540 : (450 + abLv * 22),
            dmg: (evolved ? 30 : (16 + abLv * 6.5)) * dm,
            target: tgt, life: 1.8, color: evolved ? '#fbbf24' : '#52e5ff', evolvedSplit: evolved, isAntibody: true
          });
        }
      }
    }

    const orbLv = this.upgrades.orbit;
    if (orbLv > 0) {
      const evolved = this.evolutions.has('evo_orbit');
      this.orbitAngle += dt * (evolved ? 4.0 : (2.4 + orbLv * 0.36)) * h;
      const count = evolved ? 8 : (1 + orbLv);
      const radius = evolved ? 102 : (66 + orbLv * 7);
      for (let i = 0; i < count; i++) {
        const a = this.orbitAngle + (i / count) * Math.PI * 2;
        const ox = p.x + Math.cos(a) * radius, oy = p.y + Math.sin(a) * radius;
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - ox, e.y - oy) < e.r + (evolved ? 15 : 13)) {
            if (!e._orbHitCd || e._orbHitCd <= 0) {
              this._damageEnemy(e, (evolved ? 26 : (13 + orbLv * 5.5)) * dm, evolved);
              e._orbHitCd = evolved ? 0.24 : 0.34;
              const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
              if (!e.isBoss && e.state !== 'dashing') { e.x += (dx / d) * 20; e.y += (dy / d) * 20; }
            }
          }
        }
        for (const ls of this.lesions) {
          if (Math.hypot(ls.x - ox, ls.y - oy) < ls.r + 14 && (!ls._orbCd || ls._orbCd <= 0)) {
            ls._orbCd = 0.32; this._damageLesion(ls, (15 + orbLv * 6) * dm);
          }
        }
      }
    }

    const tbLv = this.upgrades.tbeam;
    if (tbLv > 0) {
      const evolved = this.evolutions.has('evo_tbeam');
      this.timers.tbeam -= dt * h;
      if (this.timers.tbeam <= 0 && (this.enemies.length > 0 || this.lesions.length > 0)) {
        this.timers.tbeam = evolved ? 1.05 : Math.max(1.18, 2.4 - tbLv * 0.22);
        const tgt = this._findNearestEnemies(1)[0] || this.lesions[0];
        if (tgt) {
          sfx.playLaser();
          const baseAng = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          const offsets = evolved ? [-0.24, 0, 0.24] : [0];
          const len = 640;
          for (const off of offsets) {
            const ang = baseAng + off;
            const x2 = p.x + Math.cos(ang) * len, y2 = p.y + Math.sin(ang) * len;
            this.beams.push({ x1: p.x, y1: p.y, x2, y2, width: evolved ? 14 : (7 + tbLv * 1.5), color: evolved ? '#fbbf24' : '#52e5ff', life: 0.2, maxLife: 0.2 });
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const t = Math.max(0, Math.min(1, ((e.x - p.x) * (x2 - p.x) + (e.y - p.y) * (y2 - p.y)) / (len * len)));
              if (Math.hypot(e.x - (p.x + t * (x2 - p.x)), e.y - (p.y + t * (y2 - p.y))) < e.r + (evolved ? 20 : 15)) {
                this._damageEnemy(e, (evolved ? 54 : (28 + tbLv * 14)) * dm, true, 'tbeam');
              }
            }
            for (const ls of this.lesions) {
              const t = Math.max(0, Math.min(1, ((ls.x - p.x) * (x2 - p.x) + (ls.y - p.y) * (y2 - p.y)) / (len * len)));
              if (Math.hypot(ls.x - (p.x + t * (x2 - p.x)), ls.y - (p.y + t * (y2 - p.y))) < ls.r + 16) {
                this._damageLesion(ls, (evolved ? 54 : (28 + tbLv * 14)) * dm);
              }
            }
          }
        }
      }
    }

    const ltLv = this.upgrades.lightning;
    if (ltLv > 0) {
      this.timers.lightning -= dt * h;
      if (this.timers.lightning <= 0 && this.enemies.length > 0) {
        this.timers.lightning = Math.max(0.95, 2.05 - ltLv * 0.2);
        const first = this._findNearestEnemies(1)[0];
        if (first) {
          sfx.playLightning();
          const jumps = 3 + ltLv * 2, hitSet = new Set([first]);
          let cur = first; const pts = [{ x: p.x, y: p.y }, { x: cur.x, y: cur.y }];
          this._damageEnemy(cur, (20 + ltLv * 10) * dm, false, 'lightning');
          for (let j = 1; j < jumps; j++) {
            let best = null, bestD = 205 + ltLv * 22;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || hitSet.has(cand)) continue;
              const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
              if (d < bestD) { bestD = d; best = cand; }
            }
            if (!best) break;
            hitSet.add(best); pts.push({ x: best.x, y: best.y });
            this._damageEnemy(best, (17 + ltLv * 8.5) * dm, false, 'lightning');
            cur = best;
          }
          this.arcs.push({ pts, life: 0.22, maxLife: 0.22 });
        }
      }
    }

    const frLv = this.upgrades.frost;
    if (frLv > 0) {
      this.timers.frost -= dt * h;
      if (this.timers.frost <= 0) {
        this.timers.frost = Math.max(2.35, 4.2 - frLv * 0.34);
        const rad = 160 + frLv * 28; sfx.playFrost();
        this._addRing({ x: p.x, y: p.y, r: 16, maxR: rad, color: '#7dd3fc', alpha: 0.65, thick: 4 });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad) {
            e.frozenTimer = Math.max(e.frozenTimer || 0, 2.0 + frLv * 0.38);
            this._damageEnemy(e, (15 + frLv * 8.5) * dm);
          }
        }
      }
    }

    const nvLv = this.upgrades.nova;
    if (nvLv > 0) {
      this.timers.nova -= dt * h;
      if (this.timers.nova <= 0) {
        this.timers.nova = Math.max(2.0, 3.8 - nvLv * 0.32);
        const rad = 145 + nvLv * 24;
        this._addRing({ x: p.x, y: p.y, r: 16, maxR: rad, color: '#fb923c', alpha: 0.65, thick: 4 });
        sfx.playPop(true);
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d <= rad) {
            e.burnTimer = 3.6;
            this._damageEnemy(e, (22 + nvLv * 11) * dm);
            if (!e.isBoss && e.state !== 'dashing' && d > 1) { e.x += ((e.x - p.x) / d) * 60; e.y += ((e.y - p.y) / d) * 60; }
          }
        }
      }
    }

    const abxLv = this.upgrades.antibiotic;
    if (abxLv > 0) {
      const evolved = this.evolutions.has('evo_antibiotic');
      this.timers.antibiotic -= dt * h;
      if (this.timers.antibiotic <= 0 && this.enemies.length > 0) {
        this.timers.antibiotic = evolved ? 1.8 : Math.max(1.75, 3.35 - abxLv * 0.28);
        const count = evolved ? 2 : Math.min(3, 1 + Math.floor(abxLv / 2));
        for (let k = 0; k < count; k++) {
          const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          if (target) this.strikes.push({ x: target.x, y: target.y, r: (evolved ? 96 : 72) + abxLv * 10, fuse: 0.54, maxFuse: 0.54, dmg: (evolved ? 68 : (46 + abxLv * 18)) * dm, leavesPool: evolved });
        }
      }
    }
  }

  _damageLesion(ls, dmg) {
    if (ls.hp <= 0) return;
    ls.hp -= dmg; ls.hitFlash = 0.1;
    if (ls.hp <= 0) {
      sfx.playLegendary();
      this.shake = 12;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 14);
      this._addRing({ x: ls.x, y: ls.y, r: 16, maxR: 160, color: '#fbbf24', alpha: 0.9, thick: 5 });
      this._addParticles(ls.x, ls.y, '#fbbf24', 18, 220, 4);
      this.pickups.push({ type: 'chest', x: ls.x, y: ls.y, phase: 0 });
      this._addFloatText({ x: ls.x, y: ls.y - 24, text: '病灶清除！掉落遗物箱', color: '#fbbf24', size: 16, life: 1.5 }, true);
      this.lesionRespawnTimer = 18;
    }
  }

  _updateEnemyAI(e, dt) {
    const p = this.player;
    // Plasma cell turrets taunt nearby non-boss enemies!
    let targetX = p.x, targetY = p.y;
    if (!e.isBoss && e.type !== 'golden_mutant' && this.turrets.length > 0) {
      let bestT = null, bestD = 195;
      for (const tr of this.turrets) {
        const td = Math.hypot(tr.x - e.x, tr.y - e.y);
        if (td < bestD) { bestD = td; bestT = tr; }
      }
      if (bestT) { targetX = bestT.x; targetY = bestT.y; }
    }

    const dx = targetX - e.x, dy = targetY - e.y, d = Math.hypot(dx, dy) || 1;
    e.facing = e.state === 'dashing' ? Math.atan2(e.dashVy, e.dashVx) : Math.atan2(dy, dx);

    const map = this._getActiveMap();
    const marrowBoost = (map.id === 'marrow' && Math.hypot(e.x - this.worldW / 2, e.y - this.worldH / 2) <= 145) ? 1.25 : 1.0;
    const waveBoost = (this.activeEvent && this.activeEvent.type === 'fever_wave') ? 1.28 : 1.0;
    const buffBoost = e.buffTimer > 0 ? 1.32 : 1.0;
    const slowFactor = (e.frozenTimer > 0 ? (e.isBoss ? 0.68 : 0.42) : 1.0) * buffBoost * marrowBoost * waveBoost;

    if (e.type === 'golden_mutant') {
      // Flees away from player while keeping inside world bounds!
      const fx = e.x - p.x, fy = e.y - p.y, fd = Math.hypot(fx, fy) || 1;
      e.x = Math.max(70, Math.min(this.worldW - 70, e.x + (fx / fd) * e.speed * dt));
      e.y = Math.max(70, Math.min(this.worldH - 70, e.y + (fy / fd) * e.speed * dt));
      return;
    }

    if (e.isBoss) { this._updateBossAI(e, dx, dy, d, slowFactor, dt); return; }
    const sp = ENEMY_SPECS[e.type];

    if (e.type === 'spitter') {
      const keep = sp.keepDist || 255;
      if (d > keep + 20) { e.x += (dx / d) * e.speed * slowFactor * dt; e.y += (dy / d) * e.speed * slowFactor * dt; }
      else if (d < keep - 45) { e.x -= (dx / d) * e.speed * 0.65 * slowFactor * dt; e.y -= (dy / d) * e.speed * 0.65 * slowFactor * dt; }
      else { e.x += (-dy / d) * e.speed * 0.4 * slowFactor * dt; e.y += (dx / d) * e.speed * 0.4 * slowFactor * dt; }
      e.aiTimer -= dt * slowFactor;
      if (e.aiTimer <= 0 && d < 480) {
        e.aiTimer = sp.shootCd || 2.35;
        const ang = Math.atan2(dy, dx);
        this.enemyShots.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 235, vy: Math.sin(ang) * 235, r: 6, dmg: Math.round(13 * buffBoost), color: '#84ff4f', life: 2.8 });
      }
      return;
    }

    if (e.type === 'charger') {
      if (e.state === 'move') {
        e.x += (dx / d) * e.speed * slowFactor * dt; e.y += (dy / d) * e.speed * slowFactor * dt;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && d < (sp.chargeRange || 295) && d > 75) {
          e.state = 'windup'; e.aiTimer = 0.65;
          const ang = Math.atan2(dy, dx);
          e.dashVx = Math.cos(ang) * 470; e.dashVy = Math.sin(ang) * 470;
          e.aimX = e.x + Math.cos(ang) * 320; e.aimY = e.y + Math.sin(ang) * 320;
        }
      } else if (e.state === 'windup') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) { e.state = 'dashing'; e.aiTimer = 0.5; sfx.playShoot(); }
      } else if (e.state === 'dashing') {
        e.x += e.dashVx * dt; e.y += e.dashVy * dt; e.aiTimer -= dt;
        if (e.aiTimer <= 0) { e.state = 'move'; e.aiTimer = sp.chargeCd || 3.2; }
      }
      return;
    }

    if (e.type === 'sniper') {
      const keep = sp.keepDist || 330;
      if (e.state === 'move') {
        if (d > keep) { e.x += (dx / d) * e.speed * slowFactor * dt; e.y += (dy / d) * e.speed * slowFactor * dt; }
        else if (d < keep - 70) { e.x -= (dx / d) * e.speed * 0.7 * slowFactor * dt; e.y -= (dy / d) * e.speed * 0.7 * slowFactor * dt; }
        e.aiTimer -= dt * slowFactor;
        if (e.aiTimer <= 0 && d < 580) {
          e.state = 'windup'; e.aiTimer = 0.92;
          const ang = Math.atan2(dy, dx);
          e.dashVx = Math.cos(ang) * 520; e.dashVy = Math.sin(ang) * 520;
          e.aimX = e.x + Math.cos(ang) * 620; e.aimY = e.y + Math.sin(ang) * 620;
        }
      } else if (e.state === 'windup') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.state = 'move'; e.aiTimer = sp.snipeCd || 3.1; sfx.playLaser();
          this.enemyShots.push({ x: e.x, y: e.y, vx: e.dashVx, vy: e.dashVy, r: 5.5, dmg: 17, color: '#fb7185', life: 2.0, isSnipe: true });
        }
      }
      return;
    }

    if (e.type === 'healer') {
      if (d > 190) { e.x += (dx / d) * e.speed * slowFactor * dt; e.y += (dy / d) * e.speed * slowFactor * dt; }
      else { e.x += (-dy / d) * e.speed * 0.55 * slowFactor * dt; e.y += (dx / d) * e.speed * 0.55 * slowFactor * dt; }
      e.aiTimer -= dt * slowFactor;
      if (e.aiTimer <= 0) {
        e.aiTimer = sp.healCd || 1.9;
        let healed = 0;
        for (const ally of this.enemies) {
          if (ally === e || ally.hp <= 0 || healed >= 3) continue;
          if (Math.hypot(ally.x - e.x, ally.y - e.y) <= (sp.healRange || 170)) {
            ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * (ally.isBoss ? 0.025 : 0.18));
            ally.shieldTimer = 1.65;
            this.healBeams.push({ x1: e.x, y1: e.y, x2: ally.x, y2: ally.y, life: 0.32 });
            healed += 1;
          }
        }
      }
      return;
    }

    if (e.type === 'bomber' && d < 54 && !p.isMacro) { e.hp = 0; this._killEnemy(e); return; }
    e.x += (dx / d) * e.speed * slowFactor * dt;
    e.y += (dy / d) * e.speed * slowFactor * dt;
  }

  _updateBossAI(b, dx, dy, d, slowFactor, dt) {
    const p = this.player;
    if (b.pattern === 'enrage_apocalypse' && !b.enraged && b.hp < b.maxHp * 0.5) {
      b.enraged = true; this.shake = 16; sfx.playBossSiren();
      this._addRing({ x: b.x, y: b.y, r: 20, maxR: 380, color: '#f43f5e', alpha: 0.9, thick: 6 });
      this._addFloatText({ x: b.x, y: b.y - b.r - 24, text: '母巢进入二阶段狂暴！', color: '#ff5277', size: 19, life: 1.8 }, true);
    }
    if (b.state === 'windup') { b.dashTimer -= dt; if (b.dashTimer <= 0) { b.state = 'dashing'; b.dashTimer = 0.52; sfx.playBossSiren(); } return; }
    if (b.state === 'dashing') {
      b.x = Math.max(40, Math.min(this.worldW - 40, b.x + b.dashVx * dt));
      b.y = Math.max(60, Math.min(this.worldH - 40, b.y + b.dashVy * dt));
      b.dashTimer -= dt; if (b.dashTimer <= 0) b.state = 'move'; return;
    }

    b.x += (dx / d) * b.speed * (b.enraged ? 1.28 : 1.0) * slowFactor * dt;
    b.y += (dy / d) * b.speed * (b.enraged ? 1.28 : 1.0) * slowFactor * dt;

    b.shootTimer -= dt;
    if (b.shootTimer <= 0) {
      if (b.pattern === 'fan_summon') {
        b.shootTimer = 2.05; const baseA = Math.atan2(dy, dx);
        for (let k = -3; k <= 3; k++) { const a = baseA + k * 0.16; this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: 6.5, dmg: 14, color: b.color, life: 3.5 }); }
      } else if (b.pattern === 'spiral_charge') {
        b.shootTimer = 1.65;
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + b.phase * 0.9; this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 188, vy: Math.sin(a) * 188, r: 6.5, dmg: 15, color: b.color, life: 3.6 }); }
      } else if (b.pattern === 'cross_barrage') {
        b.shootTimer = 0.58;
        for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + b.phase * 0.45; this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 6.5, dmg: 15, color: b.color, life: 3.5 }); }
      } else {
        b.shootTimer = b.enraged ? 1.3 : 1.85; const volley = b.enraged ? 12 : 9;
        for (let k = 0; k < volley; k++) { const a = (k / volley) * Math.PI * 2 + b.phase; this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195, r: 6.5, dmg: 16, color: b.color, life: 3.6 }); }
      }
    }

    b.specialTimer -= dt;
    if (b.specialTimer <= 0) {
      if (b.pattern === 'fan_summon') {
        b.specialTimer = 5.4;
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; this._spawnEnemy(this.playMode === 'campaign' ? 'strep' : 'flu', { x: b.x + Math.cos(a) * 60, y: b.y + Math.sin(a) * 60 }); }
      } else if (b.pattern === 'spiral_charge' || b.pattern === 'triple_dash') {
        b.specialTimer = b.pattern === 'triple_dash' ? 3.5 : 4.8; b.state = 'windup'; b.dashTimer = 0.72;
        const ang = Math.atan2(dy, dx), spd = b.pattern === 'triple_dash' ? 530 : 440;
        b.dashVx = Math.cos(ang) * spd; b.dashVy = Math.sin(ang) * spd;
        b.aimX = b.x + Math.cos(ang) * 420; b.aimY = b.y + Math.sin(ang) * 420;
      } else if (b.pattern === 'toxic_bombard' || b.pattern === 'enrage_apocalypse') {
        b.specialTimer = b.enraged ? 3.5 : 4.7; const count = b.enraged ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const ox = i === 0 ? 0 : (Math.random() - 0.5) * 210, oy = i === 0 ? 0 : (Math.random() - 0.5) * 210;
          this.telegraphs.push({ x: Math.max(60, Math.min(this.worldW - 60, p.x + ox)), y: Math.max(80, Math.min(this.worldH - 60, p.y + oy)), r: 70, fuse: 1.05, maxFuse: 1.05, dmg: 20, leavesPool: b.pattern === 'toxic_bombard', color: b.color });
        }
        if (b.enraged) this._spawnEnemy('tumor', { x: b.x, y: b.y + 45 });
      } else if (b.pattern === 'cross_barrage') {
        b.specialTimer = 4.6;
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, r: 7, dmg: 16, color: '#fde047', life: 3.8 }); }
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
      rbc.x += rbc.vx * dt; rbc.y += rbc.vy * dt + Math.sin(this.globalTime + rbc.angle) * 0.14; rbc.angle += rbc.rotSpd * dt;
      if (rbc.x > this.worldW + 90) Object.assign(rbc, this._makeRbc(false));
    }

    if (['title', 'campaign', 'endless', 'briefing', 'codex'].includes(this.mode)) {
      this._renderOverlaySpecimens();
      return;
    }

    if (this.mode !== 'playing') return;
    if (this.hitStop > 0) { this.hitStop -= dt; return; }

    if (this.victoryPending > 0) {
      this.victoryPending -= dt;
      for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
      for (const r of this.rings) { r.r += (r.maxR - r.r) * Math.min(1, dt * 8); r.alpha -= dt * 1.5; }
      if (this.victoryPending <= 0) this._showVictory();
      return;
    }

    this.elapsed += dt;
    const p = this.player, ch = this._getChapter();

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.poolHurtCd > 0) p.poolHurtCd = Math.max(0, p.poolHurtCd - dt);
    if (p.devourHealCd > 0) p.devourHealCd = Math.max(0, p.devourHealCd - dt);
    if (p.pulseCd > 0) p.pulseCd = Math.max(0, p.pulseCd - dt);
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.feverTimer > 0) p.feverTimer = Math.max(0, p.feverTimer - dt);
    if (p.overdriveTimer > 0) p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    if (p.probioticTimer > 0) p.probioticTimer = Math.max(0, p.probioticTimer - dt);
    if (p.synapseTimer > 0) p.synapseTimer = Math.max(0, p.synapseTimer - dt);
    if (p.chompPulse > 0) p.chompPulse = Math.max(0, p.chompPulse - dt * 5.2);
    if (p.isMacro) {
      if (p.phagoDecay > 0) p.phagoDecay -= dt;
      else if (p.phagoStacks > 0) { p.phagoStacks -= 1; p.phagoDecay = 2.2; }
      p.r = p.baseR + p.phagoStacks * 0.55;
    }
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) { this.combo = 0; this.lastBloodMilestone = 0; } }
    if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.regenRate * dt);

    // Agile Movement / Follow-Anchor Joystick / Dash
    const feverSpd = (p.feverTimer > 0 ? 1.2 : 1.0) * ((this.activeEvent && this.activeEvent.type === 'fever_wave') ? 1.28 : 1.0);
    const effSpeed = p.speed * (p.isMacro ? (1 + p.phagoStacks * 0.018) : 1.0) * (p.probioticTimer > 0 ? 1.18 : 1.0) * (p.synapseTimer > 0 ? 1.28 : 1.0) * (p.overdriveTimer > 0 ? 1.24 : 1.0) * feverSpd;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.dashGhosts.push({ x: p.x, y: p.y, life: 0.22 });
      p.vx = p.dashVx; p.vy = p.dashVy;
    } else {
      let ix = 0, iy = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        p.vx += ((ix / len) * effSpeed - p.vx) * Math.min(1, dt * 15);
        p.vy += ((iy / len) * effSpeed - p.vy) * Math.min(1, dt * 15);
      } else if (this.joystick.active) {
        p.vx += (this.joystick.dx * effSpeed - p.vx) * Math.min(1, dt * 24);
        p.vy += (this.joystick.dy * effSpeed - p.vy) * Math.min(1, dt * 24);
      } else if (this.useMouseFollow && this.pointer.active) {
        const dx = this.pointer.x - p.x, dy = this.pointer.y - p.y, dist = Math.hypot(dx, dy);
        if (dist > 10) {
          const dSpd = Math.min(effSpeed, dist * 4.8);
          p.vx += ((dx / dist) * dSpd - p.vx) * Math.min(1, dt * 15);
          p.vy += ((dy / dist) * dSpd - p.vy) * Math.min(1, dt * 15);
        } else { p.vx *= 0.72; p.vy *= 0.72; }
      } else { p.vx *= 0.72; p.vy *= 0.72; }
    }

    if (Math.hypot(p.vx, p.vy) < 18) p.stillTimer += dt;
    else p.stillTimer = 0;

    p.x = Math.max(24, Math.min(this.worldW - 24, p.x + p.vx * dt));
    p.y = Math.max(46, Math.min(this.worldH - 24, p.y + p.vy * dt));
    p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 9) p.trail.shift();
    for (const gh of p.dashGhosts) gh.life -= dt;
    p.dashGhosts = p.dashGhosts.filter((gh) => gh.life > 0);

    // Smooth Scrolling Camera Follow clamped inside 2.2x organ world
    const targetCamX = Math.max(0, Math.min(this.worldW - this.viewW, p.x - this.viewW / 2));
    const targetCamY = Math.max(0, Math.min(this.worldH - this.viewH, p.y - this.viewH / 2));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 8.5);

    this._updateNeutralMechanics(dt);
    this._updateClinicalEvents(dt);

    if (this.isTutorial) {
      this._updateTutorialLogic(dt);
    } else {
      if (this.lesionRespawnTimer > 0) { this.lesionRespawnTimer -= dt; if (this.lesionRespawnTimer <= 0) this._spawnLesion(); }
      if (this.playMode === 'campaign') {
        if (!this.campaignBossSpawned && this.elapsed >= ch.bossTime) { this.campaignBossSpawned = true; this._spawnBoss(ch.bossId, 1.0); }
      } else if (this.elapsed >= this.endlessNextBossTime) {
        const bId = BOSS_ROTATION[this.endlessBossIdx % BOSS_ROTATION.length];
        this._spawnBoss(bId, 1 + this.endlessBossIdx * 0.32);
        this.endlessBossIdx += 1; this.endlessNextBossTime += 50;
      }

      const baseInterval = this.playMode === 'campaign'
        ? Math.max(0.28, (0.94 - this.elapsed * 0.0065) / Math.sqrt(ch.diffMult))
        : Math.max(0.20, 0.88 - this.elapsed * 0.0052);
      this.spawnAccum += dt;
      if (this.spawnAccum >= baseInterval && this.enemies.length < 78) {
        this.spawnAccum = 0; this._spawnEnemy();
        if (this.elapsed > 24 && Math.random() < 0.42) this._spawnEnemy();
      }
    }

    this._updateWeapons(dt);

    for (const ls of this.lesions) { if (ls.hitFlash > 0) ls.hitFlash -= dt; if (ls._orbCd > 0) ls._orbCd -= dt; }
    this.lesions = this.lesions.filter((ls) => ls.hp > 0);

    // Projectiles (Hit Enemies + Lesions, apply Opsonize mark!)
    const splitSpawns = [];
    for (const pr of this.projectiles) {
      pr.life -= dt;
      if (pr.target && pr.target.hp > 0) {
        const curA = Math.atan2(pr.vy, pr.vx);
        let diff = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x) - curA;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextA = curA + diff * Math.min(1, dt * 8.2);
        pr.vx = Math.cos(nextA) * pr.speed; pr.vy = Math.sin(nextA) * pr.speed;
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      let hit = false;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + 10) {
          if (pr.isAntibody) e.markedTimer = 3.5;
          this._damageEnemy(e, pr.dmg, false, pr.isAntibody ? 'antibody' : 'normal');
          pr.life = 0; hit = true;
          if (pr.evolvedSplit && this.projectiles.length + splitSpawns.length < 48) {
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI * 2 + Math.random();
              splitSpawns.push({ x: pr.x, y: pr.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, speed: 480, dmg: pr.dmg * 0.5, target: this._findNearestEnemies(4)[k], life: 0.68, color: '#d88aff', evolvedSplit: false, isAntibody: true });
            }
          }
          break;
        }
      }
      if (!hit) {
        for (const ls of this.lesions) {
          if (ls.hp > 0 && Math.hypot(ls.x - pr.x, ls.y - pr.y) < ls.r + 10) {
            this._damageLesion(ls, pr.dmg); pr.life = 0; break;
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0).concat(splitSpawns);

    for (const st of this.strikes) {
      st.fuse -= dt;
      if (st.fuse <= 0) {
        sfx.playNova(); this.shake = Math.max(this.shake, 6);
        this._addRing({ x: st.x, y: st.y, r: 10, maxR: st.r, color: '#52e5ff', alpha: 0.72, thick: 4 });
        for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - st.x, e.y - st.y) <= st.r + e.r) this._damageEnemy(e, st.dmg, true, 'antibiotic');
        if (st.leavesPool && this.zones.length < 4) this.zones.push({ x: st.x, y: st.y, r: st.r * 0.85, life: 3.8, tick: 0.28, dmg: st.dmg * 0.3 });
      }
    }
    this.strikes = this.strikes.filter((st) => st.fuse > 0);

    for (const z of this.zones) {
      z.life -= dt; z.tick -= dt;
      if (z.tick <= 0) { z.tick = 0.36; for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) this._damageEnemy(e, z.dmg); }
    }
    this.zones = this.zones.filter((z) => z.life > 0);

    for (const tg of this.telegraphs) {
      tg.fuse -= dt;
      if (tg.fuse <= 0) {
        sfx.playPop(true); this.shake = Math.max(this.shake, 8);
        this._addRing({ x: tg.x, y: tg.y, r: 10, maxR: tg.r, color: tg.color, alpha: 0.85, thick: 4 });
        if (Math.hypot(p.x - tg.x, p.y - tg.y) <= tg.r + p.r * 0.6 && p.invuln <= 0) this._hurtPlayer(p.isMacro ? Math.round(tg.dmg * 0.65) : tg.dmg);
        if (tg.leavesPool) this.hazardPools.push({ x: tg.x, y: tg.y, r: tg.r * 0.88, life: 4.5, maxLife: 4.5, color: '#4ade80' });
      }
    }
    this.telegraphs = this.telegraphs.filter((tg) => tg.fuse > 0);

    for (const hp of this.hazardPools) {
      hp.life -= dt;
      if (Math.hypot(p.x - hp.x, p.y - hp.y) < hp.r + p.r * 0.45 && p.poolHurtCd <= 0 && p.dashTimer <= 0) {
        p.poolHurtCd = 0.55; this._hurtPlayer(p.isMacro ? 7 : 10, true);
      }
    }
    this.hazardPools = this.hazardPools.filter((hp) => hp.life > 0);

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.phase += dt * 4;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e._orbHitCd > 0) e._orbHitCd -= dt;
      if (e._auraCd > 0) e._auraCd -= dt;
      if (e._biteCd > 0) e._biteCd -= dt;
      if (e.frozenTimer > 0) e.frozenTimer -= dt;
      if (e.shieldTimer > 0) e.shieldTimer -= dt;
      if (e.buffTimer > 0) e.buffTimer -= dt;
      if (e.burnTimer > 0) e.burnTimer -= dt;
      if (e.markedTimer > 0) e.markedTimer -= dt;

      this._updateEnemyAI(e, dt);
      if (e.hp <= 0) continue;

      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      const canDevour = p.isMacro && !e.isBoss && e.type !== 'golden_mutant' && e.state !== 'dashing';
      if (d < p.r + e.r + (canDevour ? 6 : -2)) {
        if (canDevour) {
          const thresh = (54 + p.lv * 8 + p.phagoStacks * 4) * p.dmgMult;
          if (e.hp <= thresh) this._devourEnemy(e);
          else if (!e._biteCd || e._biteCd <= 0) {
            e._biteCd = 0.24; p.chompPulse = 0.65; sfx.playChomp();
            this._damageEnemy(e, (38 + p.lv * 7) * p.dmgMult, true);
            if (e.hp > 0) { e.x -= (dx / d) * 32; e.y -= (dy / d) * 32; }
          }
        } else if (e.type !== 'golden_mutant' && p.invuln <= 0) {
          if (p.isMacro && e.isBoss) { this._damageEnemy(e, (45 + p.lv * 10) * p.dmgMult, true); p.chompPulse = 0.7; sfx.playChomp(); }
          this._hurtPlayer(Math.max(5, Math.round(e.dmg * (e.buffTimer > 0 ? 1.25 : 1.0) * (p.isMacro ? 0.65 : 1.0))));
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // Enemy Shots + LIMIT-BREAK GRAZE SPARKS (Pillar C!)
    for (const es of this.enemyShots) {
      es.x += es.vx * dt; es.y += es.vy * dt; es.life -= dt;
      const d = Math.hypot(es.x - p.x, es.y - p.y);
      if (d < p.r + es.r && p.invuln <= 0) {
        es.life = 0; this._hurtPlayer(p.isMacro ? Math.round((es.dmg || 13) * 0.65) : (es.dmg || 13));
      } else if (!es._grazed && d < p.r + es.r + 24 && d >= p.r + es.r - 1) {
        es._grazed = true;
        sfx.playGraze();
        this._addFever(this.relics.has('graze_overclock') ? 28 : 14);
        this._addParticles(p.x, p.y, '#fde047', 4, 110, 2);
        this._addFloatText({ x: p.x, y: p.y - p.r - 10, text: '擦弹!', color: '#fde047', size: 12, life: 0.45 }, false);
      }
    }
    this.enemyShots = this.enemyShots.filter((es) => es.life > 0);

    for (const pk of this.pickups) {
      pk.phase += dt * 4;
      if (Math.hypot(pk.x - p.x, pk.y - p.y) < p.r + 22) {
        pk.taken = true;
        if (pk.type === 'magnet') {
          sfx.playMagnetWave();
          this._addRing({ x: p.x, y: p.y, r: 20, maxR: 380, color: '#52e5ff', alpha: 0.78, thick: 4 });
          for (const g of this.gems) g.superMagnet = true;
        } else if (pk.type === 'adrenaline') {
          sfx.playLevelUp(); p.hp = Math.min(p.maxHp, p.hp + 32); p.overdriveTimer = 5.0;
          this._addFloatText({ x: p.x, y: p.y - 28, text: '肾上腺素狂暴 5s', color: '#fbbf24', size: 16, life: 1.1 }, true);
        } else if (pk.type === 'chest') {
          this.pickups = this.pickups.filter((x) => !x.taken);
          this._openDraft(true);
          return;
        }
      }
    }
    this.pickups = this.pickups.filter((pk) => !pk.taken);

    for (const g of this.gems) {
      g.phase += dt * 5;
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
      if (g.superMagnet || d < p.magnetR) {
        const pull = g.superMagnet ? 780 : (450 + (1 - d / p.magnetR) * 320);
        g.x += (dx / d) * pull * dt; g.y += (dy / d) * pull * dt;
      }
      if (d < p.r + 12) {
        g.collected = true; p.xp += g.xp; sfx.playXpGem();
        if (p.xp >= p.xpNeed) { p.xp -= p.xpNeed; p.lv += 1; p.xpNeed = Math.round(p.xpNeed * 1.4 + 12); this._openDraft(false); break; }
      }
    }
    this.gems = this.gems.filter((g) => !g.collected);

    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.93; pt.vy *= 0.93; pt.life -= dt; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const b of this.beams) b.life -= dt; this.beams = this.beams.filter((b) => b.life > 0);
    for (const a of this.arcs) a.life -= dt; this.arcs = this.arcs.filter((a) => a.life > 0);
    for (const hb of this.healBeams) hb.life -= dt; this.healBeams = this.healBeams.filter((hb) => hb.life > 0);
    for (const r of this.rings) { r.r += (r.maxR - r.r) * Math.min(1, dt * 11); r.alpha -= dt * 2.5; } this.rings = this.rings.filter((r) => r.alpha > 0.02);
    for (const ft of this.floatTexts) { ft.y -= dt * 36; ft.life -= dt; } this.floatTexts = this.floatTexts.filter((ft) => ft.life > 0);

    this._syncHud();
  }

  _hurtPlayer(dmg, isPool = false) {
    const floorHp = this.isTutorial ? Math.ceil(this.player.maxHp * 0.28) : 0;
    this.player.hp = Math.max(floorHp, this.player.hp - dmg);
    if (!isPool) this.player.invuln = 0.48;
    this.shake = isPool ? 4 : 9; sfx.playHurt();
    this._addRing({ x: this.player.x, y: this.player.y, r: 10, maxR: isPool ? 50 : 76, color: isPool ? '#a3e635' : '#ff4d6d', alpha: 0.78, thick: 3 });
    if (this.player.hp <= 0) this._showGameOver();
  }

  _fmtTime(sec) { const m = Math.floor(sec / 60), s = Math.floor(sec % 60); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }

  _syncHud() {
    const p = this.player, map = this._getActiveMap(), ch = this._getChapter();
    document.getElementById('hud-xp-fill').style.width = `${Math.min(100, (p.xp / p.xpNeed) * 100)}%`;
    document.getElementById('hud-lv').textContent = `LV ${p.lv}`;
    document.getElementById('hud-hp-fill').style.width = `${(p.hp / p.maxHp) * 100}%`;
    document.getElementById('hud-hp-text').textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;

    const fvRow = document.getElementById('hud-fever-row');
    const fvPct = p.feverTimer > 0 ? Math.min(100, (p.feverTimer / 6.0) * 100) : p.fever;
    document.getElementById('hud-fever-fill').style.width = `${fvPct}%`;
    document.getElementById('hud-fever-label').textContent = p.feverTimer > 0 ? '爆发' : '狂热';
    fvRow?.classList.toggle('active', p.feverTimer > 0);

    document.getElementById('hud-clock').textContent = this._fmtTime(this.elapsed);
    let waveText = this.isTutorial ? `训练场 · 步骤 ${Math.min(4, this.tutorial.step)}/4`
      : this.playMode === 'campaign'
        ? (this.campaignBossSpawned ? `第${ch.chapterNo}章 · 击溃关底Boss` : `第${ch.chapterNo}章 · Boss ${Math.max(0, Math.ceil(ch.bossTime - this.elapsed))}s`)
        : `${map.name} · Boss ${Math.max(0, Math.ceil(this.endlessNextBossTime - this.elapsed))}s`;
    if (p.isMacro && p.phagoStacks > 0) waveText += ` · 吞噬×${p.phagoStacks}`;
    document.getElementById('hud-wave').textContent = waveText;
    document.getElementById('hud-kills').textContent = String(this.kills);

    const comboEl = document.getElementById('hud-combo');
    comboEl.hidden = this.combo < 3; comboEl.textContent = `×${this.combo}`;

    const wBox = document.getElementById('hud-weapons');
    const synHtml = this._getActiveSynergies().map((s) => `<span class="weapon-badge syn">${s.name}</span>`).join('');
    const evoHtml = [...this.evolutions].map((eid) => { const ev = SUPER_EVOLUTIONS.find((x) => x.id === eid); return ev ? `<span class="weapon-badge evo">${ev.icon} MAX</span>` : ''; }).join('');
    const normHtml = UPGRADE_POOL.filter((u) => (this.upgrades[u.id] || 0) > 0).map((u) => `<span class="weapon-badge">${u.icon}<small>${this.upgrades[u.id]}</small></span>`).join('');
    wBox.innerHTML = synHtml + evoHtml + normHtml;

    const bossWrap = document.getElementById('boss-bar-wrap');
    if (this.activeBoss && this.activeBoss.hp > 0) {
      bossWrap.hidden = false;
      const pct = Math.max(0, Math.round((this.activeBoss.hp / this.activeBoss.maxHp) * 100));
      document.getElementById('boss-name').textContent = `${this.activeBoss.name}${this.activeBoss.enraged ? ' [狂暴二阶段]' : ''}`;
      document.getElementById('boss-hp-num').textContent = `${pct}%`;
      document.getElementById('boss-bar-fill').style.width = `${pct}%`;
    } else bossWrap.hidden = true;

    // Radial Cooldown Progress Rings on Dual Ergonomic Buttons!
    const ultBtn = document.getElementById('btn-pulse-nova');
    const ultReady = p.pulseCd <= 0;
    ultBtn.classList.toggle('ready', ultReady);
    ultBtn.style.setProperty('--cd-pct', `${ultReady ? 100 : Math.round((1 - p.pulseCd / p.pulseMaxCd) * 100)}%`);
    document.getElementById('pulse-label').textContent = ultReady ? (p.isMacro ? '漩涡' : '清屏波') : `${p.pulseCd.toFixed(1)}s`;

    const dashBtn = document.getElementById('btn-dash');
    const dashReady = p.dashCd <= 0;
    dashBtn.classList.toggle('ready', dashReady);
    dashBtn.style.setProperty('--cd-pct', `${dashReady ? 100 : Math.round((1 - p.dashCd / p.dashMaxCd) * 100)}%`);
    document.getElementById('dash-label').textContent = dashReady ? '闪避' : `${p.dashCd.toFixed(1)}s`;
  }

  /* ========================================================================
     Layered Dark-Field Microscopy Renderer + World Camera + Radar + Joystick
     ======================================================================== */
  _render() {
    const g = ctx, map = this._getActiveMap();
    g.save();
    g.scale(this.viewScale, this.viewScale);
    if (this.shake > 0.5) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);

    // 1. Calm Confocal Microscopy Backdrop
    const pulse = Math.sin(this.globalTime * 2.0) * 0.5 + 0.5;
    const [cr, cg, cb] = map.bgCenter;
    const bg = g.createRadialGradient(this.viewW * 0.5, this.viewH * 0.5, 40, this.viewW * 0.5, this.viewH * 0.5, Math.max(this.viewW, this.viewH) * 0.72);
    bg.addColorStop(0, `rgb(${Math.round(cr + pulse * 8)}, ${Math.round(cg + pulse * 5)}, ${Math.round(cb + pulse * 8)})`);
    bg.addColorStop(0.6, map.bgMid);
    bg.addColorStop(1, map.bgEdge);
    g.fillStyle = bg; g.fillRect(0, 0, this.viewW, this.viewH);

    // World-Space Transform!
    g.save();
    g.translate(-this.camX, -this.camY);

    // World Boundary Membrane Glow
    g.strokeStyle = `rgba(${map.wallColor}, 0.45)`;
    g.lineWidth = 6;
    g.strokeRect(3, 3, this.worldW - 6, this.worldH - 6);

    // Subtle Parallax Microscope Background Cells
    for (const rbc of this.rbcs) {
      if (rbc.x < this.camX - 70 || rbc.x > this.camX + this.viewW + 70 || rbc.y < this.camY - 70 || rbc.y > this.camY + this.viewH + 70) continue;
      if (map.id === 'artery' || map.id === 'marrow') {
        g.save(); g.translate(rbc.x, rbc.y); g.rotate(rbc.angle);
        g.fillStyle = `rgba(${map.id === 'marrow' ? '244,63,94' : '218,36,66'}, ${rbc.alpha})`;
        g.beginPath(); g.ellipse(0, 0, rbc.r, rbc.r * 0.72, 0, 0, Math.PI * 2); g.fill(); g.restore();
      } else if (map.id === 'lung' || map.id === 'gut') {
        g.strokeStyle = `rgba(${map.id === 'gut' ? '52,211,153' : '110,238,255'}, ${rbc.alpha * 0.8})`;
        g.lineWidth = 1.3; g.beginPath(); g.arc(rbc.x, rbc.y, rbc.r * 0.9, 0, Math.PI * 2); g.stroke();
      } else if (map.id === 'liver') {
        g.save(); g.translate(rbc.x, rbc.y); g.rotate(rbc.angle * 0.2);
        g.strokeStyle = `rgba(251, 191, 36, ${rbc.alpha * 0.75})`; g.lineWidth = 1.4;
        g.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2; if (i === 0) g.moveTo(Math.cos(a) * rbc.r, Math.sin(a) * rbc.r); else g.lineTo(Math.cos(a) * rbc.r, Math.sin(a) * rbc.r); }
        g.stroke(); g.restore();
      }
    }
    if (map.id === 'brain') {
      g.strokeStyle = 'rgba(194, 120, 255, 0.12)'; g.lineWidth = 1.1;
      for (let i = 0; i < this.synapses.length; i++) {
        const a = this.synapses[i], b = this.synapses[(i + 1) % this.synapses.length];
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
    }

    if (['title', 'campaign', 'endless', 'briefing', 'lab', 'codex'].includes(this.mode)) {
      // Ambient living blood cells & glowing showcase specimens behind the minimalist home menu!
      g.save(); g.translate(this.camX + this.viewW * 0.73, this.camY + this.viewH * 0.48);
      drawAgentSpecimen(g, this.selectedAgentId, 34, this.globalTime, { showAura: this.selectedAgentId === 'macrophage' });
      g.restore();
      g.restore(); g.restore(); return;
    }

    this._renderNeutralMapFeatures(g, map);

    // Clinical Event: Penicillin Drop Pod!
    if (this.activeEvent && this.activeEvent.type === 'penicillin_drop') {
      const ev = this.activeEvent, prog = ev.progress / ev.target;
      g.save();
      g.fillStyle = 'rgba(82, 229, 255, 0.11)'; g.strokeStyle = '#52e5ff'; g.lineWidth = 2.5; g.setLineDash([8, 6]);
      g.beginPath(); g.arc(ev.x, ev.y, ev.r, 0, Math.PI * 2); g.fill(); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#fbbf24'; g.lineWidth = 5;
      g.beginPath(); g.arc(ev.x, ev.y, ev.r + 5, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke();
      g.fillStyle = '#e0f7ff'; g.font = 'bold 12px "Microsoft YaHei", sans-serif'; g.textAlign = 'center';
      g.fillText('空投舱 · 进圈坚守', ev.x, ev.y + 4);
      g.restore();
    }

    // Tutorial Step 1 Waypoint Ring
    if (this.isTutorial && this.tutorial.step === 1 && this.tutorial.target) {
      const tg = this.tutorial.target, pulseR = tg.r + Math.sin(this.globalTime * 5) * 6;
      g.save();
      g.fillStyle = 'rgba(52, 211, 153, 0.14)'; g.strokeStyle = '#34d399'; g.lineWidth = 3; g.setLineDash([10, 7]);
      g.beginPath(); g.arc(tg.x, tg.y, pulseR, 0, Math.PI * 2); g.fill(); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#a7f3d0'; g.font = 'bold 13px "Microsoft YaHei", sans-serif'; g.textAlign = 'center';
      g.fillText('游进目标圈', tg.x, tg.y + 4); g.restore();
    }

    // Ground Hazard Pools & Friendly Zones & Boss Telegraphs
    for (const hp of this.hazardPools) {
      const fade = Math.min(1, hp.life * 0.7);
      g.fillStyle = `rgba(101, 163, 13, ${0.22 * fade})`; g.strokeStyle = `rgba(190, 242, 100, ${0.78 * fade})`; g.lineWidth = 2.4;
      g.beginPath(); g.arc(hp.x, hp.y, hp.r, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    for (const z of this.zones) {
      const a = Math.min(0.28, z.life * 0.12);
      g.fillStyle = `rgba(56, 224, 255, ${a})`; g.strokeStyle = `rgba(125, 246, 255, ${a * 1.8})`; g.lineWidth = 1.8;
      g.beginPath(); g.arc(z.x, z.y, z.r, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    for (const tg of this.telegraphs) {
      const prog = 1 - tg.fuse / tg.maxFuse;
      g.save();
      g.fillStyle = `rgba(255, 45, 85, ${0.15 + prog * 0.22})`; g.strokeStyle = '#ff4d6d'; g.lineWidth = 2.5; g.setLineDash([6, 5]);
      g.beginPath(); g.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); g.fill(); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#fbbf24'; g.lineWidth = 2; g.beginPath(); g.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    // Muted Friendly FX
    for (const st of this.strikes) {
      const prog = 1 - st.fuse / st.maxFuse;
      g.strokeStyle = 'rgba(82, 229, 255, 0.55)'; g.lineWidth = 1.8; g.beginPath(); g.arc(st.x, st.y, st.r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = `rgba(82, 229, 255, ${0.08 + prog * 0.14})`; g.beginPath(); g.arc(st.x, st.y, st.r * prog, 0, Math.PI * 2); g.fill();
    }
    for (const r of this.rings) { g.strokeStyle = r.color; g.globalAlpha = Math.max(0, r.alpha * 0.72); g.lineWidth = r.thick || 3; g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.stroke(); }
    g.globalAlpha = 1;
    for (const hb of this.healBeams) { g.strokeStyle = `rgba(56, 189, 248, ${hb.life * 2.2})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(hb.x1, hb.y1); g.lineTo(hb.x2, hb.y2); g.stroke(); }
    for (const b of this.beams) {
      const a = b.life / b.maxLife;
      g.strokeStyle = b.color || '#52e5ff'; g.globalAlpha = a * 0.78; g.lineWidth = b.width * a; g.lineCap = 'round';
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = b.width * 0.36 * a; g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
    }
    g.globalAlpha = 1;
    for (const arc of this.arcs) {
      const a = arc.life / arc.maxLife; g.strokeStyle = `rgba(140, 226, 255, ${a * 0.85})`; g.lineWidth = 2.6;
      g.beginPath();
      for (let i = 0; i < arc.pts.length - 1; i++) {
        const p1 = arc.pts[i], p2 = arc.pts[i + 1];
        if (i === 0) g.moveTo(p1.x, p1.y);
        g.lineTo((p1.x + p2.x) / 2 + (Math.random() - 0.5) * 14, (p1.y + p2.y) / 2 + (Math.random() - 0.5) * 14);
        g.lineTo(p2.x, p2.y);
      }
      g.stroke();
    }
    for (const gm of this.gems) {
      const sz = (gm.gold ? 5.8 : 4.0) + Math.sin(gm.phase) * 0.8;
      g.fillStyle = gm.gold ? '#fbbf24' : '#45f5d8';
      g.beginPath(); g.moveTo(gm.x, gm.y - sz); g.lineTo(gm.x + sz * 0.75, gm.y); g.lineTo(gm.x, gm.y + sz); g.lineTo(gm.x - sz * 0.75, gm.y); g.closePath(); g.fill();
    }
    for (const pr of this.projectiles) {
      g.save(); g.translate(pr.x, pr.y); g.rotate(Math.atan2(pr.vy, pr.vx));
      g.strokeStyle = pr.color; g.globalAlpha = 0.85; g.lineWidth = pr.evolvedSplit ? 3.0 : 2.3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-7, 0); g.lineTo(2, 0); g.lineTo(8, -5); g.moveTo(2, 0); g.lineTo(8, 5); g.stroke(); g.restore();
    }
    g.globalAlpha = 1;
    for (const pt of this.particles) { g.globalAlpha = Math.max(0, pt.life * 1.6); g.fillStyle = pt.color; g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;

    // Pickups, Turrets & Lesions
    for (const pk of this.pickups) {
      const bob = Math.sin(pk.phase) * 4;
      g.save(); g.translate(pk.x, pk.y + bob);
      const col = pk.type === 'chest' ? '#fbbf24' : pk.type === 'magnet' ? '#52e5ff' : '#34d399';
      g.fillStyle = 'rgba(10,18,28,0.92)'; g.strokeStyle = col; g.lineWidth = 2.4;
      g.beginPath(); g.arc(0, 0, pk.type === 'chest' ? 19 : 15, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = pk.type === 'chest' ? '16px sans-serif' : '13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(pk.type === 'chest' ? '🎁' : pk.type === 'magnet' ? '🧲' : '💉', 0, 1);
      g.restore();
    }
    for (const tr of this.turrets) { g.save(); g.translate(tr.x, tr.y); drawTurretSpecimen(g, 18, this.globalTime, tr.life / tr.maxLife); g.restore(); }
    for (const ls of this.lesions) { g.save(); g.translate(ls.x, ls.y); drawLesionSpecimen(g, ls.r, this.globalTime, ls.hp / ls.maxHp); g.restore(); }

    // Enemies & Bosses
    for (const e of this.enemies) {
      g.save(); g.translate(e.x, e.y);
      if (e.type === 'golden_mutant') {
        g.fillStyle = '#fde047'; g.strokeStyle = '#fff'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, 0, e.r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#78350f'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('DNA', 0, 4);
      } else {
        drawPathogenSpecimen(g, e.type, e.r, this.globalTime + e.phase * 0.25, {
          hit: e.hitFlash > 0, frozen: e.frozenTimer > 0, shielded: e.shieldTimer > 0,
          enraged: e.enraged, dashing: e.state === 'dashing', facing: e.facing, buffed: e.buffTimer > 0
        });
      }
      if (e.markedTimer > 0) {
        g.strokeStyle = '#fde047'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, e.r + 7, 0, Math.PI * 2); g.stroke();
      }
      if (!e.isBoss && e.hp < e.maxHp && e.maxHp >= 40) {
        g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(-15, -e.r - 10, 30, 3.5);
        g.fillStyle = e.color; g.fillRect(-15, -e.r - 10, 30 * (e.hp / e.maxHp), 3.5);
      }
      g.restore();
    }

    // Orbiting Guards
    const orbLv = this.upgrades.orbit;
    if (orbLv > 0) {
      const evolved = this.evolutions.has('evo_orbit'), count = evolved ? 8 : (1 + orbLv), radius = evolved ? 102 : (66 + orbLv * 7);
      if (evolved) { g.strokeStyle = 'rgba(251, 191, 36, 0.34)'; g.lineWidth = 2.2; g.beginPath(); g.arc(this.player.x, this.player.y, radius, 0, Math.PI * 2); g.stroke(); }
      for (let i = 0; i < count; i++) {
        const a = this.orbitAngle + (i / count) * Math.PI * 2, ox = this.player.x + Math.cos(a) * radius, oy = this.player.y + Math.sin(a) * radius;
        g.fillStyle = 'rgba(251, 191, 36, 0.28)'; g.strokeStyle = 'rgba(251, 191, 36, 0.85)'; g.lineWidth = 2;
        g.beginPath(); g.arc(ox, oy, evolved ? 11 : 10, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff5cc'; g.beginPath(); g.arc(ox, oy, 3.8, 0, Math.PI * 2); g.fill();
      }
    }

    // Player + Dash Afterimages
    const p = this.player;
    for (const gh of p.dashGhosts) {
      g.fillStyle = `rgba(251, 191, 36, ${gh.life * 1.6})`;
      g.beginPath(); g.arc(gh.x, gh.y, p.r * 0.9, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i], frac = i / p.trail.length;
      g.fillStyle = p.isMacro ? `rgba(251, 191, 36, ${frac * 0.14})` : `rgba(82, 229, 255, ${frac * 0.12})`;
      g.beginPath(); g.arc(t.x, t.y, p.r * frac * 0.72, 0, Math.PI * 2); g.fill();
    }
    g.save(); g.translate(p.x, p.y);
    drawAgentSpecimen(g, this.selectedAgentId, p.r, this.globalTime, {
      flashHurt: p.invuln > 0 && p.dashTimer <= 0 && Math.floor(this.globalTime * 20) % 2 === 0,
      overdrive: p.overdriveTimer > 0 || p.feverTimer > 0,
      phagoStacks: p.phagoStacks, chompPulse: p.chompPulse, showAura: p.isMacro, dashing: p.dashTimer > 0
    });
    g.restore();

    // 5. HIGH-CONTRAST DANGER LAYER ON TOP
    for (const e of this.enemies) {
      if (e.state === 'windup') {
        g.save();
        g.strokeStyle = 'rgba(0,0,0,0.72)'; g.lineWidth = e.isBoss ? 7 : 5; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.aimX, e.aimY); g.stroke();
        g.strokeStyle = e.type === 'sniper' ? '#ff4d6d' : '#fb923c'; g.lineWidth = e.isBoss ? 3.5 : 2.2; g.setLineDash([8, 6]);
        g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.aimX, e.aimY); g.stroke(); g.restore();
      }
    }
    for (const es of this.enemyShots) {
      g.save();
      if (es.isSnipe) {
        g.translate(es.x, es.y); g.rotate(Math.atan2(es.vy, es.vx));
        g.fillStyle = '#090208'; g.fillRect(-14, -4.5, 28, 9);
        g.fillStyle = es.color; g.fillRect(-12, -2.6, 24, 5.2);
        g.fillStyle = '#fff'; g.fillRect(-6, -1.1, 14, 2.2);
      } else {
        g.fillStyle = '#0a0208'; g.beginPath(); g.arc(es.x, es.y, es.r + 2.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = es.color; g.beginPath(); g.arc(es.x, es.y, es.r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(es.x, es.y, es.r * 0.42, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    g.textAlign = 'center';
    for (const ft of this.floatTexts) {
      g.globalAlpha = Math.min(1, ft.life * 2.2);
      g.font = `900 ${ft.size}px Consolas, "Microsoft YaHei", sans-serif`;
      g.fillStyle = ft.color; g.fillText(ft.text, ft.x, ft.y);
    }
    g.globalAlpha = 1;
    g.restore(); // End world space

    // Screen-Space Subtle Vignettes (Low-HP / Fever Mode / High Fever Wave)
    if (p.hp / p.maxHp < 0.3) {
      g.strokeStyle = `rgba(255, 77, 109, ${0.2 + Math.sin(this.globalTime * 8) * 0.1})`; g.lineWidth = 20; g.strokeRect(0, 0, this.viewW, this.viewH);
    } else if (p.feverTimer > 0) {
      g.strokeStyle = `rgba(253, 224, 71, ${0.14 + Math.sin(this.globalTime * 9) * 0.06})`; g.lineWidth = 10; g.strokeRect(0, 0, this.viewW, this.viewH);
    } else if (this.activeEvent && this.activeEvent.type === 'fever_wave') {
      g.strokeStyle = `rgba(251, 146, 60, ${0.16 + Math.sin(this.globalTime * 6) * 0.05})`; g.lineWidth = 14; g.strokeRect(0, 0, this.viewW, this.viewH);
    }

    // Screen-Space Offscreen Target Arrows + Top-Right Circular Microscope Radar!
    if (!this.isTutorial) {
      this._renderOffscreenIndicators(g);
      this._renderMinimapRadar(g);
    }

    g.restore(); // End viewScale transform

    // Crisp Screen-Space Mobile Follow-Anchor Virtual Joystick
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || this.screenW <= 680;
    if (this.mode === 'playing' && this.joystick.active) {
      const j = this.joystick;
      g.save();
      g.fillStyle = 'rgba(82, 229, 255, 0.09)'; g.strokeStyle = 'rgba(82, 229, 255, 0.52)'; g.lineWidth = 2;
      g.beginPath(); g.arc(j.ox, j.oy, 48, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(82, 229, 255, 0.36)'; g.strokeStyle = '#7beeff'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(j.cx, j.cy, 20, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    } else if (this.mode === 'playing' && isTouchDevice && this.meta.joystickMode === 'fixed') {
      g.save();
      g.strokeStyle = 'rgba(82, 229, 255, 0.22)'; g.lineWidth = 1.6; g.setLineDash([6, 6]);
      g.beginPath(); g.arc(88, this.screenH - 106, 46, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
  }

  _renderOffscreenIndicators(g) {
    const targets = [];
    if (this.activeBoss) targets.push({ x: this.activeBoss.x, y: this.activeBoss.y, color: '#ff4d6d', label: 'BOSS' });
    if (this.activeEvent && this.activeEvent.type === 'penicillin_drop') targets.push({ x: this.activeEvent.x, y: this.activeEvent.y, color: '#52e5ff', label: '空投' });
    if (this.activeEvent && this.activeEvent.type === 'golden_mutant' && this.activeEvent.entity?.hp > 0) targets.push({ x: this.activeEvent.entity.x, y: this.activeEvent.entity.y, color: '#fde047', label: 'DNA' });
    if (this.lesions.length > 0 && targets.length < 2) {
      const nl = [...this.lesions].sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];
      targets.push({ x: nl.x, y: nl.y, color: '#fb923c', label: '病灶' });
    }
    for (const t of targets) {
      const sx = t.x - this.camX, sy = t.y - this.camY;
      if (sx > 20 && sx < this.viewW - 20 && sy > 20 && sy < this.viewH - 20) continue;
      const a = Math.atan2(sy - this.viewH / 2, sx - this.viewW / 2);
      const px = Math.max(28, Math.min(this.viewW - 28, this.viewW / 2 + Math.cos(a) * (this.viewW * 0.45)));
      const py = Math.max(76, Math.min(this.viewH - 76, this.viewH / 2 + Math.sin(a) * (this.viewH * 0.44)));
      g.save(); g.translate(px, py); g.fillStyle = t.color; g.strokeStyle = '#050b14'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#050b14'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.label[0], 0, 0.5);
      g.restore();
    }
  }

  _renderMinimapRadar(g) {
    const r = 34;
    const rx = this.viewW - r - 18;
    const ry = 94 + r;
    g.save();
    g.translate(rx, ry);
    g.fillStyle = 'rgba(6, 15, 26, 0.72)';
    g.strokeStyle = 'rgba(82, 229, 255, 0.4)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.clip();
    const mapX = (wx) => ((wx / this.worldW) - 0.5) * r * 1.9;
    const mapY = (wy) => ((wy / this.worldH) - 0.5) * r * 1.9;

    // Lesions (amber dots)
    g.fillStyle = '#fb923c';
    for (const ls of this.lesions) { g.beginPath(); g.arc(mapX(ls.x), mapY(ls.y), 2.5, 0, Math.PI * 2); g.fill(); }
    // Active Drop Event (cyan ring)
    if (this.activeEvent && this.activeEvent.type === 'penicillin_drop') {
      g.strokeStyle = '#52e5ff'; g.lineWidth = 1.4; g.beginPath(); g.arc(mapX(this.activeEvent.x), mapY(this.activeEvent.y), 3.6, 0, Math.PI * 2); g.stroke();
    }
    // Boss (crimson dot)
    if (this.activeBoss) { g.fillStyle = '#ff4d6d'; g.beginPath(); g.arc(mapX(this.activeBoss.x), mapY(this.activeBoss.y), 3.8, 0, Math.PI * 2); g.fill(); }
    // Player (bright white-cyan dot)
    g.fillStyle = '#52e5ff'; g.beginPath(); g.arc(mapX(this.player.x), mapY(this.player.y), 2.8, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  _renderNeutralMapFeatures(g, map) {
    for (const b of this.neutralOrbs) {
      const isNut = b.kind === 'nutrient';
      g.fillStyle = isNut ? 'rgba(52, 211, 153, 0.24)' : 'rgba(125, 246, 255, 0.22)';
      g.strokeStyle = isNut ? '#6ee7b7' : '#9ef8ff'; g.lineWidth = 2;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = 'bold 9px Consolas, sans-serif'; g.textAlign = 'center';
      g.fillText(isNut ? 'NUTR' : 'O2', b.x, b.y + 3.5);
    }
    if (map.id === 'artery') {
      for (const ln of [{ y: this.worldH * 0.34, dir: 1 }, { y: this.worldH * 0.66, dir: -1 }]) {
        g.fillStyle = 'rgba(255, 77, 109, 0.08)'; g.fillRect(0, ln.y - 52, this.worldW, 104);
        g.strokeStyle = 'rgba(255, 130, 150, 0.25)'; g.lineWidth = 1.5; g.setLineDash([12, 12]);
        g.beginPath(); g.moveTo(0, ln.y - 52); g.lineTo(this.worldW, ln.y - 52); g.moveTo(0, ln.y + 52); g.lineTo(this.worldW, ln.y + 52); g.stroke(); g.setLineDash([]);
        const off = (this.globalTime * 95 * ln.dir) % 120;
        g.strokeStyle = 'rgba(255, 175, 188, 0.24)'; g.lineWidth = 2;
        for (let x = -120; x < this.worldW + 120; x += 120) {
          const cx = x + off; g.beginPath(); g.moveTo(cx - 10 * ln.dir, ln.y - 14); g.lineTo(cx + 8 * ln.dir, ln.y); g.lineTo(cx - 10 * ln.dir, ln.y + 14); g.stroke();
        }
      }
    }
    if (map.id === 'liver') {
      for (const sp of this.liverSprings) {
        const prog = 1 - sp.timer / sp.maxTimer;
        g.fillStyle = 'rgba(251, 191, 36, 0.11)'; g.strokeStyle = 'rgba(251, 191, 36, 0.45)'; g.lineWidth = 2;
        g.beginPath(); g.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = '#fde047'; g.lineWidth = 3.5; g.beginPath(); g.arc(sp.x, sp.y, sp.r - 6, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(254, 240, 138, 0.72)'; g.font = 'bold 11px "Microsoft YaHei", sans-serif'; g.textAlign = 'center'; g.fillText('解毒泉', sp.x, sp.y + 4);
      }
    }
    if (map.id === 'brain') {
      for (const nd of this.synapseNodes) {
        const ready = nd.cd <= 0;
        g.fillStyle = ready ? 'rgba(192, 132, 252, 0.22)' : 'rgba(100, 70, 140, 0.1)';
        g.strokeStyle = ready ? '#e879f9' : 'rgba(192, 132, 252, 0.3)'; g.lineWidth = 2;
        g.beginPath(); g.arc(nd.x, nd.y, nd.r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = ready ? '#fff' : '#9d7fc0'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('⚡', nd.x, nd.y + 4);
      }
    }
    if (map.id === 'marrow') {
      const cx = this.worldW / 2, cy = this.worldH / 2;
      g.save(); g.fillStyle = 'rgba(251, 191, 36, 0.08)'; g.strokeStyle = 'rgba(251, 191, 36, 0.45)'; g.lineWidth = 2.4; g.setLineDash([10, 8]);
      g.beginPath(); g.arc(cx, cy, 145, 0, Math.PI * 2); g.fill(); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(254, 240, 138, 0.65)'; g.font = 'bold 12px "Microsoft YaHei", sans-serif'; g.textAlign = 'center'; g.fillText('造血增殖核心（敌我增幅）', cx, cy - 122); g.restore();
    }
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
