// IMMUNE PULSE v4.0 — Unified Dark-Field Microscopy Engine
// Separated 6-Chapter Story Campaign (Sequential Unlock + Pre-Stage Briefings)
// vs. 6-Map Free-Select Endless Sandbox (Organ Ecosystems + Dual-Use Neutral Mechanics)
// + Late-Game Visual Decluttering & Danger-On-Top Contrast Layer!

import { sfx } from './audio.js';
import {
  IMMUNE_AGENTS, CAMPAIGN_CHAPTERS, ENDLESS_MAPS, ENEMY_SPECS, BOSS_SPECS, BOSS_ROTATION,
  UPGRADE_POOL, SUPER_EVOLUTIONS, DNA_META_UPGRADES
} from './config.js';
import { CODEX_AGENTS, CODEX_ENEMIES, CODEX_BOSSES, CODEX_EVOS } from './codex.js';
import { drawAgentSpecimen, drawPathogenSpecimen, renderSpecimenSlide } from './sprites.js';

const META_KEY = 'immune_pulse_meta_v4';
const LEGACY_KEY = 'immune_pulse_meta_v2';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud-layer');
const overlayEl = document.getElementById('overlay-layer');

// Visual Clarity Budgets (Prevents late-game visual clutter!)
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
      mapRecords: raw.mapRecords && typeof raw.mapRecords === 'object' ? raw.mapRecords : {},
      enemyKills: raw.enemyKills && typeof raw.enemyKills === 'object' ? raw.enemyKills : {},
      bossKills: raw.bossKills && typeof raw.bossKills === 'object' ? raw.bossKills : {},
      lab: raw.lab || { meta_hp: 0, meta_dmg: 0, meta_spd: 0, meta_magnet: 0 }
    };
  } catch {
    return {
      dna: 0, bestKills: 0, bestTime: 0, clearedChapters: [], tutorialDone: false, mapRecords: {},
      enemyKills: {}, bossKills: {},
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
    this.w = this.screenW;
    this.h = this.screenH;
    this.mode = 'title'; // title | briefing | lab | codex | playing | draft | paused | victory | gameover
    this.codexReturnMode = 'title';
    this.codexTab = 'enemies';
    this.meta = loadMeta();
    this.playMode = 'campaign'; // campaign | endless
    this.selectedAgentId = 'neutrophil';
    this.selectedChapterId = this._getHighestUnlockedChapter().id;
    this.selectedMapId = 'lung';

    this.keys = new Set();
    this.pointer = { x: this.w / 2, y: this.h / 2, active: false };
    this.useMouseFollow = false;
    this.joystick = { active: false, pointerId: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
    this.lastFrame = performance.now();
    this.globalTime = 0;
    this.shake = 0;
    this.hitStop = 0;

    this._resize();
    this.rbcs = Array.from({ length: 34 }, () => this._makeRbc(true));
    this.synapses = Array.from({ length: 14 }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      phase: Math.random() * 6
    }));

    this.isTutorial = false;
    this.tutorial = { step: 0, target: null, finishTimer: 0 };

    this._resetRunState();
    this._bindEvents();
    if (!this.meta.tutorialDone) {
      this._startTutorial();
    } else {
      this._showTitle();
    }
    requestAnimationFrame((t) => this._loop(t));
  }

  _getAgent() {
    return IMMUNE_AGENTS.find((a) => a.id === this.selectedAgentId) || IMMUNE_AGENTS[0];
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

  _makeRbc(randomX = false) {
    const depth = 0.35 + Math.random() * 0.85;
    return {
      x: randomX ? Math.random() * this.w : -80,
      y: 45 + Math.random() * Math.max(200, this.h - 90),
      r: 14 + depth * 20,
      vx: (18 + depth * 36) * (0.85 + Math.random() * 0.3),
      vy: (Math.random() - 0.5) * 6,
      angle: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.55,
      alpha: 0.06 + depth * 0.11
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
    this.neutralOrbAccum = 2.4;
    this.campaignBossSpawned = false;
    this.endlessNextBossTime = 50;
    this.endlessBossIdx = 0;
    this.bossesDefeatedThisRun = 0;
    this.victoryPending = 0;

    const maxHp = agent.hp + (lab.meta_hp || 0) * 15;
    const isMacro = agent.id === 'macrophage';
    const baseR = isMacro ? 22 : 17;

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
      devourHealCd: 0,
      hp: maxHp,
      maxHp,
      xp: 0,
      xpNeed: 18,
      lv: 1,
      speed: agent.speed * (1 + (lab.meta_spd || 0) * 0.06),
      dmgMult: 1 + (lab.meta_dmg || 0) * 0.10,
      magnetR: (isMacro ? 142 : 122) * (1 + (lab.meta_magnet || 0) * 0.18),
      critChance: agent.crit,
      haste: 1.0,
      regenRate: isMacro ? 0.75 : 0.42,
      invuln: 0,
      poolHurtCd: 0,
      overdriveTimer: 0,
      probioticTimer: 0,
      synapseTimer: 0,
      inMarrowWell: false,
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

    this.timers = { antibody: 0.25, tbeam: 0.85, lightning: 1.3, frost: 2.1, nova: 2.3, antibiotic: 2.2 };
    this.orbitAngle = 0;

    this.enemies = [];
    this.projectiles = [];
    this.enemyShots = [];
    this.hazardPools = [];
    this.telegraphs = [];
    this.healBeams = [];
    this.gems = [];
    this.pickups = [];
    this.neutralOrbs = []; // Lung O2 & Gut Nutrient Drops (Dual-Use!)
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

    this._initNeutralMapFeatures();
  }

  _initNeutralMapFeatures() {
    const map = this._getActiveMap();
    if (map.id === 'liver') {
      this.liverSprings = [
        { x: this.w * 0.27, y: this.h * 0.52, r: 66, timer: 10, maxTimer: 12 },
        { x: this.w * 0.73, y: this.h * 0.52, r: 66, timer: 4, maxTimer: 12 }
      ];
    } else if (map.id === 'brain') {
      this.synapseNodes = [
        { x: this.w * 0.28, y: this.h * 0.34, r: 28, cd: 0 },
        { x: this.w * 0.72, y: this.h * 0.34, r: 28, cd: 0 },
        { x: this.w * 0.50, y: this.h * 0.72, r: 28, cd: 0 }
      ];
    }
  }

  _resize() {
    const prevPortrait = this.screenH > this.screenW;
    this.screenW = canvas.width = window.innerWidth;
    this.screenH = canvas.height = window.innerHeight;
    // Automatically zoom out microscope lens on narrow phones so dodging space stays generous!
    this.viewScale = Math.min(1, Math.min(this.screenW, this.screenH) / 620);
    this.w = Math.round(this.screenW / this.viewScale);
    this.h = Math.round(this.screenH / this.viewScale);

    if (this.player) {
      this.player.x = Math.max(24, Math.min(this.w - 24, this.player.x));
      this.player.y = Math.max(46, Math.min(this.h - 24, this.player.y));
    }
    if (this.liverSprings && this.liverSprings.length === 2) {
      this.liverSprings[0].x = this.w * 0.27; this.liverSprings[0].y = this.h * 0.52;
      this.liverSprings[1].x = this.w * 0.73; this.liverSprings[1].y = this.h * 0.52;
    }
    if (this.synapseNodes && this.synapseNodes.length === 3) {
      this.synapseNodes[0].x = this.w * 0.28; this.synapseNodes[0].y = this.h * 0.34;
      this.synapseNodes[1].x = this.w * 0.72; this.synapseNodes[1].y = this.h * 0.34;
      this.synapseNodes[2].x = this.w * 0.50; this.synapseNodes[2].y = this.h * 0.72;
    }
    const nowPortrait = this.screenH > this.screenW;
    if (this.mode === 'playing' && prevPortrait !== nowPortrait) {
      this._pauseGame();
    }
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
        else if (this.mode === 'codex') {
          if (this.codexReturnMode === 'paused') this._pauseGame();
          else this._showTitle();
        } else if (this.mode === 'lab' || this.mode === 'briefing') {
          this._showTitle();
        }
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    canvas.addEventListener('pointerdown', (e) => {
      sfx.unlock();
      if (e.pointerType === 'touch') {
        if (this.mode === 'playing' && !this.joystick.active) {
          this.useMouseFollow = false;
          this.joystick = {
            active: true, pointerId: e.pointerId,
            ox: e.clientX, oy: e.clientY,
            cx: e.clientX, cy: e.clientY, dx: 0, dy: 0
          };
          try { canvas.setPointerCapture(e.pointerId); } catch {}
        }
        return;
      }
      this.pointer.x = e.clientX / this.viewScale;
      this.pointer.y = e.clientY / this.viewScale;
      this.pointer.active = true;
      if (this.mode === 'playing') {
        if (e.button === 2) this._triggerPulseNova();
        else this.useMouseFollow = true;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (this.joystick.active && e.pointerId === this.joystick.pointerId) {
          const rawDx = e.clientX - this.joystick.ox;
          const rawDy = e.clientY - this.joystick.oy;
          const dist = Math.hypot(rawDx, rawDy);
          const maxR = 46;
          if (dist > 6) {
            const clamped = Math.min(dist, maxR);
            const mag = clamped / maxR;
            this.joystick.cx = this.joystick.ox + (rawDx / dist) * clamped;
            this.joystick.cy = this.joystick.oy + (rawDy / dist) * clamped;
            this.joystick.dx = (rawDx / dist) * mag;
            this.joystick.dy = (rawDy / dist) * mag;
          } else {
            this.joystick.cx = e.clientX;
            this.joystick.cy = e.clientY;
            this.joystick.dx = 0;
            this.joystick.dy = 0;
          }
        }
        return;
      }
      this.pointer.x = e.clientX / this.viewScale;
      this.pointer.y = e.clientY / this.viewScale;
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
    document.getElementById('btn-skip-tutorial')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.unlock(); sfx.playShoot();
      this._finishTutorialAndGoMain(false);
    });
  }

  /* ========================================================================
     Clean Clutter-Safe FX Helpers
     ======================================================================== */
  _addRing(ring) {
    if (this.rings.length >= MAX_RINGS) this.rings.shift();
    this.rings.push(ring);
  }

  _addFloatText(ft, priority = false) {
    if (!priority && this.floatTexts.length >= 6) return;
    if (this.floatTexts.length >= MAX_FLOAT_TEXTS) this.floatTexts.shift();
    this.floatTexts.push(ft);
  }

  _addParticles(x, y, color, count, speedMax = 155, rMax = 3.0) {
    const budget = Math.max(0, MAX_PARTICLES - this.particles.length);
    const n = Math.min(count, budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * speedMax;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        r: 1.8 + Math.random() * rMax,
        color: i % 4 === 0 ? '#ffffff' : color,
        life: 0.28 + Math.random() * 0.28
      });
    }
  }

  /* ========================================================================
     Title Lobby: COMPLETELY SEPARATED Campaign Timeline vs. Endless Maps!
     ======================================================================== */
  _showTitle() {
    this.isTutorial = false;
    const tutEl = document.getElementById('tutorial-banner');
    if (tutEl) tutEl.hidden = true;
    this.mode = 'title';
    hudEl.hidden = true;
    overlayEl.hidden = false;
    const m = this.meta;
    const clearedSet = new Set(m.clearedChapters || []);
    const isCampaign = this.playMode === 'campaign';

    // Ensure selected campaign chapter is unlocked
    if (!this._isChapterUnlocked(this._getChapter())) {
      this.selectedChapterId = this._getHighestUnlockedChapter().id;
    }

    const middleSectionHtml = isCampaign
      ? `
        <div class="selector-section compact">
          <div class="selector-label">
            ② 《0号病患》主线战役进度（已通关 ${clearedSet.size} / ${CAMPAIGN_CHAPTERS.length} 章 · 击败关底 Boss 解锁下一章）
          </div>
          <div class="campaign-timeline-grid">
            ${CAMPAIGN_CHAPTERS.map((ch) => {
              const unlocked = this._isChapterUnlocked(ch);
              const cleared = clearedSet.has(ch.id);
              const boss = BOSS_SPECS[ch.bossId];
              const active = this.selectedChapterId === ch.id;
              return `
                <button class="pick-card chapter-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}"
                        data-pick-chapter="${ch.id}" ${unlocked ? '' : 'disabled'}>
                  <div class="stage-head">
                    <span class="stage-badge">${unlocked ? `📖 第 ${ch.chapterNo} 章` : `🔒 第 ${ch.chapterNo} 章`}</span>
                    <span class="stage-status ${cleared ? 'done' : ''}">
                      ${cleared ? '✓ 已治愈' : (unlocked ? ch.stars : '未解锁')}
                    </span>
                  </div>
                  <strong class="stage-name">${ch.title.replace(/^第 \d 章 · /, '')}</strong>
                  <div class="stage-boss-line">${unlocked ? `单Boss：${boss.shortName}` : `通关第 ${ch.chapterNo - 1} 章解锁`}</div>
                  <p class="stage-desc">${unlocked ? ch.subtitle : '待前序器官防线稳定后开启剧情'}</p>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `
      : `
        <div class="selector-section compact">
          <div class="selector-label">
            ② 自由选择无尽器官生态地图（全部开放 · 独特生态 + 敌我双刃剑中立机关 + 每 50s Boss 轮战）
          </div>
          <div class="stage-grid-6">
            ${ENDLESS_MAPS.map((mp) => {
              const rec = (m.mapRecords || {})[mp.id] || { bestTime: 0, bestKills: 0 };
              return `
                <button class="pick-card map-card ${this.selectedMapId === mp.id ? 'active' : ''}" data-pick-map="${mp.id}">
                  <div class="stage-head">
                    <span class="stage-badge">${mp.icon} ${mp.name}</span>
                    <span class="stage-status">DNA ×${mp.dnaMult}</span>
                  </div>
                  <div class="map-eco-line">${mp.ecosystemLabel}</div>
                  <div class="map-neutral-line">${mp.neutralName}</div>
                  <div class="map-record-line">
                    最高存活 ${this._fmtTime(rec.bestTime)} · 最高歼敌 ${rec.bestKills}
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

    overlayEl.innerHTML = `
      <div class="title-card wide-title v3-lobby v4-lab-glass">
        <div class="lobby-header-row">
          <div>
            <div class="title-kicker">IMMUNE PULSE v4.0 · DARK-FIELD MICROSCOPY EDITION</div>
            <h1 class="lobby-h1">免疫防线：微观战场</h1>
          </div>
          <div class="mode-switch" role="tablist">
            <button class="mode-pill ${isCampaign ? 'active' : ''}" data-play-mode="campaign">
              🏆 主线战役
              <small>6章剧情 · 逐关解锁</small>
            </button>
            <button class="mode-pill ${!isCampaign ? 'active' : ''}" data-play-mode="endless">
              ♾️ 无尽生态地图
              <small>6图任选 · 中立机关</small>
            </button>
          </div>
        </div>

        <div class="selector-section compact">
          <div class="selector-label">① 选择出战免疫细胞</div>
          <div class="picker-grid">
            ${IMMUNE_AGENTS.map((a) => `
              <button class="pick-card agent-card-v4 ${this.selectedAgentId === a.id ? 'active' : ''}" data-pick-agent="${a.id}">
                <div class="agent-slide-row">
                  <canvas class="mini-specimen" width="52" height="52" data-specimen-kind="agent" data-specimen-id="${a.id}"></canvas>
                  <div style="min-width:0;">
                    <strong style="display:block;font-size:0.92rem;color:#fff;">${a.name}</strong>
                    <small style="font-family:var(--font-mono);font-size:0.65rem;color:var(--gold);">${a.en}</small>
                  </div>
                </div>
                <p>${a.perk}</p>
              </button>
            `).join('')}
          </div>
        </div>

        ${middleSectionHtml}

        <div class="title-cta-row v3-cta">
          <button class="btn-play-glow" id="btn-start-game">
            ${isCampaign ? `📋 查阅第 ${this._getChapter().chapterNo} 章简报并出击` : `♾️ 进入【${this._getActiveMap().name}】`}
          </button>
          <button class="btn-dna-lab" id="btn-open-lab">🧬 基因实验室（${m.dna} DNA）</button>
          <button class="btn-codex" id="btn-open-codex">🔬 显微图谱百科</button>
          <button class="btn-codex" id="btn-replay-tutorial" style="padding:11px 16px;">🎓 新手教程</button>
        </div>

        <div class="best-strip v3-strip">
          <span>主线进度：<strong>${clearedSet.size}/${CAMPAIGN_CHAPTERS.length} 章</strong></span>
          <span>·</span>
          <span>历史最高歼敌：<strong>${m.bestKills}</strong></span>
          <span>·</span>
          <span>提示：图鉴标本与战场实机形态 1:1 同步，随时点右上角可查阅弱点！</span>
        </div>
      </div>
    `;

    this._renderOverlaySpecimens();

    overlayEl.querySelectorAll('[data-play-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock(); sfx.playShoot();
        this.playMode = b.dataset.playMode;
        this._showTitle();
      });
    });
    overlayEl.querySelectorAll('[data-pick-agent]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock(); sfx.playShoot();
        this.selectedAgentId = b.dataset.pickAgent;
        this._showTitle();
      });
    });
    overlayEl.querySelectorAll('[data-pick-chapter]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock(); sfx.playShoot();
        this.selectedChapterId = b.dataset.pickChapter;
        this._showTitle();
      });
    });
    overlayEl.querySelectorAll('[data-pick-map]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock(); sfx.playShoot();
        this.selectedMapId = b.dataset.pickMap;
        this._showTitle();
      });
    });
    document.getElementById('btn-open-lab').addEventListener('click', () => {
      sfx.unlock(); sfx.playLevelUp();
      this._showDnaLab();
    });
    document.getElementById('btn-open-codex').addEventListener('click', () => {
      sfx.unlock(); sfx.playShoot();
      this._showCodex('enemies', 'title');
    });
    document.getElementById('btn-replay-tutorial')?.addEventListener('click', () => {
      sfx.unlock(); sfx.playLevelUp();
      this._startTutorial();
    });
    document.getElementById('btn-start-game').addEventListener('click', () => {
      sfx.unlock();
      if (this.playMode === 'campaign') {
        sfx.playShoot();
        this._showChapterBriefing();
      } else {
        sfx.playLevelUp();
        this._startRun();
      }
    });
  }

  /* ========================================================================
     Pre-Stage Clinical Story & New Pathogen Briefing Modal (Campaign Mode!)
     ======================================================================== */
  _showChapterBriefing() {
    this.mode = 'briefing';
    hudEl.hidden = true;
    overlayEl.hidden = false;

    const ch = this._getChapter();
    const map = ENDLESS_MAPS.find((m) => m.id === ch.mapId) || ENDLESS_MAPS[0];
    const bossCodex = CODEX_BOSSES.find((b) => b.id === ch.bossId);
    const newEnemyCards = ch.newEnemies
      .map((eid) => CODEX_ENEMIES.find((ce) => ce.id === eid))
      .filter(Boolean);

    overlayEl.innerHTML = `
      <div class="title-card wide-title briefing-modal v4-lab-glass">
        <div class="codex-top-bar" style="margin-bottom:10px;">
          <div>
            <div class="title-kicker" style="margin-bottom:4px;">CLINICAL BRIEFING · 0号病患战前简报</div>
            <h2 style="margin:0;font-size:1.55rem;">${ch.title} — ${ch.subtitle}</h2>
          </div>
          <span class="vital-badge">🩺 ${ch.patientVital}</span>
        </div>

        <p class="briefing-story">${ch.story}</p>

        <div class="briefing-section-title">🆕 本章首次登场病原体（暗场显微标本）</div>
        <div class="briefing-enemy-grid ${newEnemyCards.length === 1 ? 'single' : ''}">
          ${newEnemyCards.map((ce) => `
            <div class="briefing-specimen-card">
              <div class="slide-frame">
                <canvas class="specimen-canvas" width="84" height="84" data-specimen-kind="enemy" data-specimen-id="${ce.id}"></canvas>
                <span class="slide-scale">${ce.scale}</span>
              </div>
              <div style="flex:1;min-width:0;">
                <strong style="font-size:0.96rem;color:#fff;">${ce.name}</strong>
                <small class="codex-latin">${ce.latin} · ${ce.morph}</small>
                <div class="codex-tip" style="margin-top:5px;"><strong>🎮 应对：</strong>${ce.tactic}</div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="briefing-bottom-grid">
          <div class="briefing-info-box">
            <strong>${map.icon} 战场环境 · ${map.name}</strong>
            <div style="color:#ffd466;font-size:0.78rem;margin:3px 0;">${map.neutralName}</div>
            <p>${map.neutralDesc}</p>
          </div>
          <div class="briefing-info-box boss-box">
            <div style="display:flex;align-items:center;gap:10px;">
              <canvas class="mini-specimen" width="54" height="54" data-specimen-kind="boss" data-specimen-id="${ch.bossId}"></canvas>
              <div>
                <strong>👑 关底唯一 Boss（${ch.bossTime}s 现身）</strong>
                <div style="color:#fda4af;font-size:0.84rem;font-weight:800;">${bossCodex?.name || ch.bossId}</div>
              </div>
            </div>
            <p style="margin-top:6px;">${bossCodex?.tactic || ''}</p>
          </div>
        </div>

        <div class="title-cta-row v3-cta">
          <button class="btn-play-glow" id="btn-launch-chapter">⚡ 确认简报 · 潜入第 ${ch.chapterNo} 章</button>
          <button class="btn-codex" id="btn-briefing-back">← 返回大厅</button>
        </div>
      </div>
    `;

    this._renderOverlaySpecimens();

    document.getElementById('btn-launch-chapter').addEventListener('click', () => {
      sfx.playLevelUp();
      this._startRun();
    });
    document.getElementById('btn-briefing-back').addEventListener('click', () => {
      sfx.playShoot();
      this._showTitle();
    });
  }

  /* ========================================================================
     Micro Codex Encyclopedia — Real Animated Dark-Field Specimen Slides!
     ======================================================================== */
  _showCodex(tab = this.codexTab, returnMode = this.codexReturnMode) {
    this.mode = 'codex';
    this.codexTab = tab;
    this.codexReturnMode = returnMode;
    overlayEl.hidden = false;

    const eKills = this.meta.enemyKills || {};
    const bKills = this.meta.bossKills || {};

    let bodyHtml = '';
    if (tab === 'agents') {
      bodyHtml = `
        <div class="codex-grid cols-1">
          ${CODEX_AGENTS.map((a) => `
            <div class="codex-card slide-layout">
              <div class="slide-frame lg">
                <canvas class="specimen-canvas" width="92" height="92" data-specimen-kind="agent" data-specimen-id="${a.id}"></canvas>
                <span class="slide-scale">${a.scale}</span>
              </div>
              <div class="codex-body">
                <div class="codex-title-line">
                  <strong>${a.name}</strong>
                  <span class="codex-pill">${a.badge}</span>
                </div>
                <small class="codex-latin">显微形态：${a.morph}</small>
                <div class="codex-tip"><strong>🎮 实战定位：</strong>${a.gameTip}</div>
                <div class="codex-sci"><strong>🔬 医学科普：</strong>${a.science}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (tab === 'enemies') {
      bodyHtml = `
        <div class="codex-grid cols-2">
          ${CODEX_ENEMIES.map((e) => {
            const k = eKills[e.id] || 0;
            return `
              <div class="codex-card slide-layout">
                <div class="slide-frame">
                  <canvas class="specimen-canvas" width="80" height="80" data-specimen-kind="enemy" data-specimen-id="${e.id}"></canvas>
                  <span class="slide-scale">${e.scale}</span>
                </div>
                <div class="codex-body">
                  <div class="codex-title-line">
                    <strong>${e.name}</strong>
                    <span class="codex-count">已歼灭 ${k}</span>
                  </div>
                  <small class="codex-latin">${e.latin} · ${e.threat}</small>
                  <div class="codex-morph">形态：${e.morph}</div>
                  <div class="codex-tip"><strong>🎮 应对：</strong>${e.tactic}</div>
                  <div class="codex-sci"><strong>🔬 科普：</strong>${e.science}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (tab === 'bosses') {
      bodyHtml = `
        <div class="codex-grid cols-2">
          ${CODEX_BOSSES.map((b) => {
            const bk = bKills[b.id] || 0;
            return `
              <div class="codex-card boss-codex slide-layout">
                <div class="slide-frame boss-slide">
                  <canvas class="specimen-canvas" width="84" height="84" data-specimen-kind="boss" data-specimen-id="${b.id}"></canvas>
                  <span class="slide-scale">${b.scale}</span>
                </div>
                <div class="codex-body">
                  <div class="codex-title-line">
                    <strong>${b.name}</strong>
                    <span class="codex-count ${bk > 0 ? 'slain' : ''}">${bk > 0 ? `✓ 讨伐×${bk}` : '未讨伐'}</span>
                  </div>
                  <small class="codex-latin">${b.chapter}</small>
                  <div class="codex-morph">形态：${b.morph}</div>
                  <div class="codex-tip"><strong>⚠️ 对策：</strong>${b.tactic}</div>
                  <div class="codex-sci"><strong>🔬 临床：</strong>${b.science}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="codex-subhead">🌟 四大传说超武合成公式（需在单局内同时满足武器与被动等级）</div>
        <div class="codex-grid cols-2" style="margin-bottom:14px;">
          ${CODEX_EVOS.map((ev) => `
            <div class="codex-card evo-codex">
              <div class="codex-card-head">
                <span class="codex-icon">${ev.icon}</span>
                <div>
                  <strong>${ev.name}</strong>
                  <small class="codex-latin" style="color:#ffd466;">${ev.recipe}</small>
                </div>
              </div>
              <div class="codex-tip">${ev.effect}</div>
            </div>
          `).join('')}
        </div>
        <div class="codex-subhead">⚖️ 六大器官无尽地图 · 敌我中立机关图解</div>
        <div class="codex-grid cols-2">
          ${ENDLESS_MAPS.map((mp) => `
            <div class="codex-card">
              <div class="codex-title-line">
                <strong>${mp.icon} ${mp.name}</strong>
                <span class="codex-count">DNA ×${mp.dnaMult}</span>
              </div>
              <small class="codex-latin">${mp.ecosystemLabel}</small>
              <div class="codex-tip" style="color:#ffd466;font-weight:800;">${mp.neutralName}</div>
              <div class="codex-sci" style="border:none;padding-top:0;">${mp.neutralDesc}</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    overlayEl.innerHTML = `
      <div class="title-card wide-title codex-modal v4-lab-glass">
        <div class="codex-top-bar">
          <div>
            <div class="title-kicker" style="margin-bottom:4px;">CONFOCAL DARK-FIELD SPECIMEN ATLAS · 现实 × 战场 1:1 显微图谱</div>
            <h2 style="margin:0;font-size:1.5rem;">🔬 免疫与病原体显微百科</h2>
          </div>
          <button class="btn-dna-lab" style="padding:8px 18px;font-size:0.84rem;" id="btn-codex-close">
            ← ${returnMode === 'paused' ? '返回暂停菜单' : '返回游戏大厅'}
          </button>
        </div>

        <div class="codex-tabs">
          <button class="codex-tab ${tab === 'enemies' ? 'active' : ''}" data-ctab="enemies">🦠 病原体标本 (10)</button>
          <button class="codex-tab ${tab === 'bosses' ? 'active' : ''}" data-ctab="bosses">👑 Boss 标本 (6)</button>
          <button class="codex-tab ${tab === 'agents' ? 'active' : ''}" data-ctab="agents">🛡️ 免疫细胞 (3)</button>
          <button class="codex-tab ${tab === 'evos' ? 'active' : ''}" data-ctab="evos">⚖️ 超武 & 地图机关</button>
        </div>

        <div class="codex-scroll">${bodyHtml}</div>
      </div>
    `;

    this._renderOverlaySpecimens();

    overlayEl.querySelectorAll('[data-ctab]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.playShoot();
        this._showCodex(b.dataset.ctab, returnMode);
      });
    });
    document.getElementById('btn-codex-close').addEventListener('click', () => {
      sfx.playShoot();
      if (returnMode === 'paused') this._pauseGame();
      else this._showTitle();
    });
  }

  _renderOverlaySpecimens() {
    if (overlayEl.hidden) return;
    const canvases = overlayEl.querySelectorAll('canvas[data-specimen-id]');
    for (const c of canvases) {
      renderSpecimenSlide(c, c.dataset.specimenKind, c.dataset.specimenId, this.globalTime);
    }
  }

  _showDnaLab() {
    this.mode = 'lab';
    const lab = this.meta.lab;
    overlayEl.innerHTML = `
      <div class="title-card wide-title v4-lab-glass">
        <div class="title-kicker">PERMANENT META-LAB · 局外永久基因实验室</div>
        <h2 style="margin:0 0 8px;font-size:1.75rem;">可用基因点数：<span style="color:#ffd466;">🧬 ${this.meta.dna} DNA</span></h2>
        <p style="margin:0 0 18px;font-size:0.86rem;color:#a8cadc;">通关主线战役与挑战无尽模式均可永久积累 DNA，强化永久继承！</p>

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
          <button class="btn-play-glow" style="padding:11px 34px;font-size:0.98rem;" id="btn-lab-back">← 返回游戏大厅</button>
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

  /* ========================================================================
     Interactive 4-Step Onboarding Tutorial + Graduation Choice Modal!
     ======================================================================== */
  _startTutorial() {
    this.isTutorial = true;
    this.playMode = 'campaign';
    this.selectedAgentId = 'neutrophil';
    this.selectedChapterId = 'ch1';
    this._resetRunState();
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    hudEl.hidden = false;

    this.player.x = Math.round(this.w * 0.30);
    this.player.y = Math.round(this.h * 0.54);
    this.player.xpNeed = 12;

    this.tutorial = {
      step: 1,
      target: { x: Math.round(this.w * 0.72), y: Math.round(this.h * 0.54), r: 46 },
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
    pill.textContent = `🎓 新手教程 ${Math.min(4, s)} / 4`;
    if (s === 1) {
      txt.textContent = isTouch
        ? '走位教学：在屏幕任意处按下滑动摇杆，游进右侧发光目标圈！'
        : '走位教学：移动鼠标或按 WASD，游进右侧发光目标圈！';
    } else if (s === 2) {
      txt.textContent = '攻击与升级：免疫细胞会自动开火！击碎链球菌并靠近吸取发光结晶完成首次升级！';
    } else if (s === 3) {
      txt.textContent = isTouch
        ? '避险与大招：避开红线与毒弹，点击右下角【⚡ 清屏波】一举清场！'
        : '避险与大招：避开红线与毒弹，按【空格 / 右键】或点下方按钮释放清屏波！';
    } else {
      txt.textContent = '抢夺器官机关：撞破漂浮的发光【O2 氧气泡】回血并炸出冲击波（别被细菌抢先吃掉）！';
    }
  }

  _advanceTutorialStep(nextStep) {
    this.tutorial.step = nextStep;
    this.tutorial.target = null;
    sfx.playLevelUp();

    if (nextStep === 2) {
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: '✓ 走位掌握！', color: '#3df5a7', size: 17, life: 1.2 }, true);
      this.player.xp = 0;
      this.player.xpNeed = 12;
      const offsets = [[-165, -80], [165, -80], [-150, 95], [150, 95]];
      for (const [ox, oy] of offsets) {
        this._spawnEnemy('strep', {
          x: Math.max(50, Math.min(this.w - 50, this.player.x + ox)),
          y: Math.max(90, Math.min(this.h - 60, this.player.y + oy))
        });
      }
    } else if (nextStep === 3) {
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: '✓ 进化升级掌握！', color: '#3df5a7', size: 17, life: 1.2 }, true);
      this.player.pulseCd = 0;
      // Spawn gentle training squad (4 streps + 1 spitter + 1 slow-windup charger)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        this._spawnEnemy('strep', {
          x: Math.max(50, Math.min(this.w - 50, this.player.x + Math.cos(a) * 185)),
          y: Math.max(90, Math.min(this.h - 60, this.player.y + Math.sin(a) * 150))
        });
      }
      this._spawnEnemy('spitter', { x: Math.max(70, Math.min(this.w - 70, this.player.x + 230)), y: Math.max(100, this.player.y - 90) });
      this._spawnEnemy('charger', { x: Math.max(70, Math.min(this.w - 70, this.player.x - 230)), y: Math.max(100, this.player.y - 70) });
    } else if (nextStep === 4) {
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: '✓ 清屏大招掌握！', color: '#3df5a7', size: 17, life: 1.2 }, true);
      this.enemies = [];
      this.enemyShots = [];
      this.neutralOrbs = [
        { kind: 'o2', x: Math.round(this.w * 0.34), y: Math.round(this.h * 0.56), r: 22, vy: -4, phase: 0 },
        { kind: 'o2', x: Math.round(this.w * 0.66), y: Math.round(this.h * 0.50), r: 22, vy: -4, phase: 2.2 }
      ];
      // Add 1 distant strep to showcase the O2 bubble shockwave
      this._spawnEnemy('strep', { x: Math.round(this.w * 0.50), y: Math.round(this.h * 0.28) });
    }
    this._updateTutorialBanner();
    this._syncHud();
  }

  _updateTutorialLogic(dt) {
    const p = this.player;
    const t = this.tutorial;

    if (t.finishTimer > 0) {
      t.finishTimer -= dt;
      if (t.finishTimer <= 0) this._showTutorialComplete();
      return;
    }

    if (t.step === 1 && t.target) {
      if (Math.hypot(p.x - t.target.x, p.y - t.target.y) < t.target.r + p.r) {
        this._addRing({ x: t.target.x, y: t.target.y, r: 20, maxR: 150, color: '#3df5a7', alpha: 0.9, thick: 4 });
        this._advanceTutorialStep(2);
      }
    } else if (t.step === 2) {
      // Safety net: if all streps cleared before player leveled up, spawn 2 more so player never gets stuck!
      if (this.enemies.length === 0 && this.gems.length === 0 && p.lv < 2) {
        this._spawnEnemy('strep', { x: Math.max(60, this.player.x + 150), y: Math.max(100, this.player.y - 70) });
        this._spawnEnemy('strep', { x: Math.max(60, this.player.x - 150), y: Math.max(100, this.player.y + 70) });
      }
    } else if (t.step === 3) {
      // Keep active skill ready quickly in tutorial so player can always try it!
      if (p.pulseCd > 2.0) p.pulseCd = 2.0;
    } else if (t.step === 4) {
      // Keep O2 bubbles inside screen if they drifted high or were stolen by strep
      if (this.neutralOrbs.length === 0) {
        this.neutralOrbs.push({ kind: 'o2', x: Math.round(this.w * 0.50), y: Math.round(this.h * 0.54), r: 22, vy: -4, phase: 0 });
      }
    }
  }

  _showTutorialComplete() {
    this.isTutorial = false;
    const tutEl = document.getElementById('tutorial-banner');
    if (tutEl) tutEl.hidden = true;

    const firstTime = !this.meta.tutorialDone;
    if (firstTime) {
      this.meta.tutorialDone = true;
      this.meta.dna += 20;
      saveMeta(this.meta);
    }

    this.mode = 'victory';
    sfx.playLegendary();
    hudEl.hidden = true;
    overlayEl.hidden = false;

    overlayEl.innerHTML = `
      <div class="title-card v4-lab-glass" style="max-width:620px;">
        <div class="title-kicker" style="border-color:#3df5a7;color:#7dffcc;background:rgba(61,245,167,0.16);">
          TRAINING COMPLETE · 新手实战考核通过！
        </div>
        <h1 style="font-size:clamp(1.7rem,4vw,2.4rem);">🎓 你已掌握核心免疫作战！</h1>
        <div class="tut-badges-row">
          <span class="tut-check-badge">✓ 灵活走位</span>
          <span class="tut-check-badge">✓ 吸晶升级进化</span>
          <span class="tut-check-badge">✓ 避险与清屏大招</span>
          <span class="tut-check-badge">✓ 抢夺器官机关</span>
        </div>
        <p class="title-desc" style="margin:0 auto 18px;">
          ${firstTime ? '已发放结业启动资金 <strong style="color:#ffd466;">+20 DNA</strong>！<br/>' : ''}
          需要再重新练习一遍新手教程，还是直接正式开启《0号病患》主线游戏？
        </p>
        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-tut-start-main">🚀 已掌握，正式开始主线游戏！</button>
          <button class="btn-dna-lab" id="btn-tut-replay">🔁 再来一遍新手教程</button>
        </div>
        <button class="tut-lobby-link" id="btn-tut-lobby">先去游戏大厅选角 / 看图谱百科</button>
      </div>
    `;

    document.getElementById('btn-tut-start-main').addEventListener('click', () => {
      sfx.playLevelUp();
      this._finishTutorialAndGoMain(true);
    });
    document.getElementById('btn-tut-replay').addEventListener('click', () => {
      sfx.playShoot();
      this._startTutorial();
    });
    document.getElementById('btn-tut-lobby').addEventListener('click', () => {
      sfx.playShoot();
      this._showTitle();
    });
  }

  _finishTutorialAndGoMain(openChapter1Briefing = true) {
    this.isTutorial = false;
    const tutEl = document.getElementById('tutorial-banner');
    if (tutEl) tutEl.hidden = true;
    this.meta.tutorialDone = true;
    saveMeta(this.meta);
    this.playMode = 'campaign';
    this.selectedChapterId = this._getHighestUnlockedChapter().id;
    if (openChapter1Briefing) this._showChapterBriefing();
    else this._showTitle();
  }

  _startRun() {
    this.isTutorial = false;
    const tutEl = document.getElementById('tutorial-banner');
    if (tutEl) tutEl.hidden = true;
    this._resetRunState();
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    hudEl.hidden = false;

    const map = this._getActiveMap();
    const firstType = this.playMode === 'campaign' ? this._getChapter().roster[0] : map.roster[0];
    for (let i = 0; i < 6; i++) this._spawnEnemy(firstType || 'strep');
    if (map.id === 'lung' || map.id === 'gut') {
      for (let i = 0; i < 3; i++) this._spawnNeutralOrb();
    }
    this._syncHud();
  }

  _pauseGame() {
    this.mode = 'paused';
    overlayEl.hidden = false;
    overlayEl.innerHTML = `
      <div class="title-card v4-lab-glass" style="max-width:440px;">
        <div class="title-kicker">PAUSED · 战场已暂停</div>
        <h2 style="margin:0 0 18px;font-size:1.75rem;">休整片刻</h2>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <button class="btn-play-glow" id="btn-resume">继续战斗 [ESC]</button>
          <button class="btn-codex" id="btn-pause-codex">🔬 查阅显微图谱百科</button>
          <button class="btn-dna-lab" id="btn-back-title">返回大厅选关 / 实验室</button>
        </div>
      </div>
    `;
    document.getElementById('btn-resume').addEventListener('click', () => this._resumeGame());
    document.getElementById('btn-pause-codex').addEventListener('click', () => this._showCodex('enemies', 'paused'));
    document.getElementById('btn-back-title').addEventListener('click', () => this._showTitle());
  }

  _resumeGame() {
    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    this.lastFrame = performance.now();
  }

  _openDraft(isChestBonus = false) {
    this.joystick.active = false; this.joystick.dx = 0; this.joystick.dy = 0;
    this.mode = 'draft';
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
      this.shake = 12;
      this._addRing({ x: this.player.x, y: this.player.y, r: 18, maxR: 240, color: '#ffd466', alpha: 0.9, thick: 5 });
      this._addFloatText({ x: this.player.x, y: this.player.y - 34, text: `🌟 ${choice.name} 觉醒！`, color: '#ffd466', size: 17, life: 1.4 }, true);
    } else {
      const id = choice.id;
      this.upgrades[id] = (this.upgrades[id] || 0) + 1;
      if (id === 'magnet') { this.player.magnetR += 48; this.player.speed *= 1.12; }
      else if (id === 'haste') { this.player.haste += 0.15; this.player.critChance = Math.min(0.68, this.player.critChance + 0.07); }
      else if (id === 'regen') { this.player.maxHp += 22; this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28); this.player.regenRate += 1.05; }
      sfx.playNova();
      this._addRing({ x: this.player.x, y: this.player.y, r: 16, maxR: 150, color: '#58f0ff', alpha: 0.75, thick: 3 });
    }

    this.mode = 'playing';
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    this.lastFrame = performance.now();
    if (this.isTutorial && this.tutorial.step === 2) {
      this._advanceTutorialStep(3);
    }
    this._syncHud();
  }

  _showVictory() {
    this.mode = 'victory';
    const ch = this._getChapter();
    const firstClear = !this.meta.clearedChapters.includes(ch.id);
    if (firstClear) this.meta.clearedChapters.push(ch.id);

    const clearBonus = firstClear ? ch.clearDna : Math.round(ch.clearDna * 0.5);
    const earnedDna = Math.round((this.kills * 0.55 + this.runDna) * ch.dnaMult) + clearBonus;
    this.meta.dna += earnedDna;
    this.meta.bestKills = Math.max(this.meta.bestKills, this.kills);
    this.meta.bestTime = Math.max(this.meta.bestTime, Math.floor(this.elapsed));
    saveMeta(this.meta);

    const nextCh = CAMPAIGN_CHAPTERS.find((c) => c.chapterNo === ch.chapterNo + 1);
    sfx.playLegendary();
    hudEl.hidden = true;
    overlayEl.hidden = false;

    overlayEl.innerHTML = `
      <div class="title-card v4-lab-glass">
        <div class="title-kicker" style="border-color:#3df5a7;color:#7dffcc;background:rgba(61,245,167,0.16);">
          ${nextCh ? `CHAPTER ${ch.chapterNo} CLEARED · 已解锁第 ${nextCh.chapterNo} 章！` : 'ALL CHAPTERS CLEARED · 0号病患转危为安！'}
        </div>
        <h1>${nextCh ? `🎉 ${ch.title} 通关！` : '🏆 终局胜利：患者康复！'}</h1>
        <p class="title-desc" style="margin-bottom:14px;">
          ${nextCh
            ? `成功击溃【${BOSS_SPECS[ch.bossId].shortName}】，已正式解锁下一章 <strong>${nextCh.title}</strong>！`
            : '你守住了人体最后的骨髓造血防线，0号病患各项生命体征恢复平稳！现在可以去无尽生态地图冲击极限榜单！'}
          <br/>用时 <strong>${this._fmtTime(this.elapsed)}</strong> · 歼敌 <strong>${this.kills}</strong> · 最高连杀 <strong>🔥 ×${this.maxCombo}</strong>
        </p>
        <div style="display:inline-block;padding:8px 18px;border-radius:999px;background:rgba(255,212,102,0.16);border:1px solid #ffd466;color:#ffd466;font-weight:900;margin-bottom:22px;">
          🧬 ${firstClear ? '首次通关解锁奖励！' : '重复通关奖励'} +${earnedDna} DNA（累计 ${this.meta.dna} DNA）
        </div>
        <div class="title-cta-row">
          ${nextCh ? `<button class="btn-play-glow" id="btn-next-ch">🚀 前往第 ${nextCh.chapterNo} 章简报</button>` : `<button class="btn-play-glow" id="btn-go-endless">♾️ 挑战无尽生态地图</button>`}
          <button class="btn-dna-lab" id="btn-go-lab">🧬 去基因实验室</button>
          <button class="btn-codex" id="btn-vic-home">🏠 返回大厅</button>
        </div>
      </div>
    `;

    document.getElementById('btn-next-ch')?.addEventListener('click', () => {
      this.selectedChapterId = nextCh.id;
      sfx.playShoot();
      this._showChapterBriefing();
    });
    document.getElementById('btn-go-endless')?.addEventListener('click', () => {
      this.playMode = 'endless';
      sfx.playShoot();
      this._showTitle();
    });
    document.getElementById('btn-go-lab')?.addEventListener('click', () => this._showDnaLab());
    document.getElementById('btn-vic-home')?.addEventListener('click', () => this._showTitle());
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
      this.meta.mapRecords[map.id] = {
        bestTime: Math.max(prev.bestTime || 0, Math.floor(this.elapsed)),
        bestKills: Math.max(prev.bestKills || 0, this.kills)
      };
    }
    saveMeta(this.meta);

    hudEl.hidden = true;
    overlayEl.hidden = false;
    overlayEl.innerHTML = `
      <div class="title-card v4-lab-glass">
        <div class="title-kicker" style="border-color:#ff4769;color:#ff94a8;background:rgba(255,71,105,0.16);">
          IMMUNE BREACH · ${this.playMode === 'campaign' ? `${this._getChapter().title} 防线告破` : `无尽【${map.name}】战报`}
        </div>
        <h1>本局战报</h1>
        <p class="title-desc" style="margin-bottom:14px;">
          你在【${map.name}】坚守 <strong>${this._fmtTime(this.elapsed)}</strong>，共粉碎 <strong>${this.kills}</strong> 个病原体${this.bossesDefeatedThisRun > 0 ? `、讨伐 <strong>${this.bossesDefeatedThisRun}</strong> 只 Boss` : ''}，最高连杀 <strong>🔥 ×${this.maxCombo}</strong>！
        </p>
        <div style="display:inline-block;padding:8px 18px;border-radius:999px;background:rgba(255,212,102,0.16);border:1px solid #ffd466;color:#ffd466;font-weight:900;margin-bottom:22px;">
          🧬 本局斩获永久基因点数：+${earnedDna} DNA（累计 ${this.meta.dna} DNA）
        </div>
        <div class="title-cta-row">
          <button class="btn-play-glow" id="btn-retry-now">🔥 再来一局！</button>
          <button class="btn-dna-lab" id="btn-go-lab">🧬 去基因实验室变强</button>
          <button class="btn-codex" id="btn-go-home">🏠 返回大厅</button>
        </div>
      </div>
    `;
    document.getElementById('btn-retry-now').addEventListener('click', () => { sfx.unlock(); sfx.playLevelUp(); this._startRun(); });
    document.getElementById('btn-go-lab').addEventListener('click', () => { sfx.unlock(); sfx.playLevelUp(); this._showDnaLab(); });
    document.getElementById('btn-go-home').addEventListener('click', () => this._showTitle());
  }

  /* ========================================================================
     Neutral Dual-Use Organ Mechanics (Both Player AND Enemies Can Use!)
     ======================================================================== */
  _spawnNeutralOrb() {
    const map = this._getActiveMap();
    this.neutralOrbs.push({
      kind: map.id === 'gut' ? 'nutrient' : 'o2',
      x: 90 + Math.random() * (this.w - 180),
      y: this.h + 26,
      r: 18 + Math.random() * 6,
      vy: -(22 + Math.random() * 16),
      phase: Math.random() * 6
    });
  }

  _getArteryCurrentAt(y) {
    // Upper stream flows RIGHT (+1), lower stream flows LEFT (-1)
    if (Math.abs(y - this.h * 0.30) < 48) return 1;
    if (Math.abs(y - this.h * 0.70) < 48) return -1;
    return 0;
  }

  _updateNeutralMechanics(dt) {
    const map = this._getActiveMap();
    const p = this.player;

    // 1. Lung O2 Bubbles & Gut Nutrient Drops — BOTH player AND enemies compete for them!
    if (map.id === 'lung' || map.id === 'gut') {
      this.neutralOrbAccum -= dt;
      if (this.neutralOrbAccum <= 0 && this.neutralOrbs.length < 4) {
        this.neutralOrbAccum = 4.6;
        this._spawnNeutralOrb();
      }
      for (const b of this.neutralOrbs) {
        b.y += b.vy * dt;
        b.x += Math.sin(this.globalTime * 1.8 + b.phase) * 12 * dt;

        // Player grabs orb
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.r + b.r) {
          b.popped = true;
          if (b.kind === 'nutrient') {
            p.probioticTimer = 4.0;
            sfx.playLevelUp();
            this._addRing({ x: b.x, y: b.y, r: 10, maxR: 115, color: '#34d399', alpha: 0.78, thick: 3 });
            this._addFloatText({ x: b.x, y: b.y - 10, text: '🧪 代谢狂热 4s!', color: '#6ee7b7', size: 15, life: 0.85 }, true);
          } else {
            p.hp = Math.min(p.maxHp, p.hp + 8);
            sfx.playFrost();
            this._addRing({ x: b.x, y: b.y, r: 10, maxR: 120, color: '#7df6ff', alpha: 0.78, thick: 3 });
            this._addFloatText({ x: b.x, y: b.y - 10, text: '+8 O2!', color: '#7df6ff', size: 15, life: 0.75 }, true);
            for (const e of this.enemies) {
              if (Math.hypot(e.x - b.x, e.y - b.y) < 120) this._damageEnemy(e, 26 * p.dmgMult);
            }
            if (this.isTutorial && this.tutorial.step === 4 && this.tutorial.finishTimer <= 0) {
              sfx.playLegendary();
              this._addFloatText({ x: p.x, y: p.y - 34, text: '🎉 全部新手考核通过！', color: '#3df5a7', size: 18, life: 1.2 }, true);
              this.tutorial.finishTimer = 0.85;
            }
          }
          continue;
        }

        // ENEMY steals orb first!!
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r - 2) {
            b.popped = true;
            e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.isBoss ? 0.04 : 0.25));
            e.buffTimer = Math.max(e.buffTimer || 0, 4.5);
            this._addRing({ x: b.x, y: b.y, r: 8, maxR: 55, color: '#fbbf24', alpha: 0.75, thick: 2.5 });
            this._addFloatText({ x: e.x, y: e.y - e.r - 10, text: b.kind === 'o2' ? '⚠️ O2被抢!' : '⚠️ 营养被抢!', color: '#fbbf24', size: 12, life: 0.7 }, true);
            break;
          }
        }
      }
      this.neutralOrbs = this.neutralOrbs.filter((b) => !b.popped && b.y > -40);
    }

    // 2. Artery Dual Directional High-Pressure Streams (Player + Enemies ride current!)
    if (map.id === 'artery') {
      const pFlow = this._getArteryCurrentAt(p.y);
      if (pFlow !== 0) p.x = Math.max(24, Math.min(this.w - 24, p.x + pFlow * 135 * dt));
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const eFlow = this._getArteryCurrentAt(e.y);
        if (eFlow !== 0) e.x += eFlow * (e.isBoss ? 65 : 115) * dt;
      }
    }

    // 3. Liver Twin Detox Springs (Both sides heal inside; erupts every 12s to clear pools & enemy shots!)
    if (map.id === 'liver') {
      for (const sp of this.liverSprings) {
        if (Math.hypot(p.x - sp.x, p.y - sp.y) < sp.r) {
          p.hp = Math.min(p.maxHp, p.hp + 3.8 * dt);
        }
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - sp.x, e.y - sp.y) < sp.r) {
            e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.isBoss ? 0.012 : 0.05) * dt);
          }
        }
        sp.timer -= dt;
        if (sp.timer <= 0) {
          sp.timer = sp.maxTimer;
          sfx.playFrost();
          this._addRing({ x: sp.x, y: sp.y, r: 20, maxR: 255, color: '#fbbf24', alpha: 0.8, thick: 4 });
          this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - sp.x, es.y - sp.y) > 255);
          this.hazardPools = this.hazardPools.filter((hp) => Math.hypot(hp.x - sp.x, hp.y - sp.y) > 255);
          this._addFloatText({ x: sp.x, y: sp.y - 36, text: '🩸 肝酶净化喷发!', color: '#fde047', size: 14, life: 0.9 }, true);
        }
      }
    }

    // 4. Brain Synaptic Electric Nodes (Player gets speed+zap; enemies get speed overload!)
    if (map.id === 'brain') {
      for (const nd of this.synapseNodes) {
        if (nd.cd > 0) { nd.cd -= dt; continue; }
        if (Math.hypot(p.x - nd.x, p.y - nd.y) < p.r + nd.r) {
          nd.cd = 6.5;
          p.synapseTimer = 2.6;
          sfx.playLightning();
          this._addRing({ x: nd.x, y: nd.y, r: 10, maxR: 130, color: '#c084fc', alpha: 0.8, thick: 3 });
          this._addFloatText({ x: nd.x, y: nd.y - 18, text: '⚡ 神经超频!', color: '#d8b4fe', size: 14, life: 0.8 }, true);
          for (const tgt of this._findNearestEnemies(3)) this._damageEnemy(tgt, 28 * p.dmgMult);
          continue;
        }
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - nd.x, e.y - nd.y) < e.r + nd.r) {
            nd.cd = 6.5;
            e.buffTimer = 3.5;
            this._addRing({ x: nd.x, y: nd.y, r: 8, maxR: 70, color: '#e879f9', alpha: 0.7, thick: 2.5 });
            break;
          }
        }
      }
    }

    // 5. Marrow Central Proliferation Ring (Both sides amplified inside!)
    p.inMarrowWell = map.id === 'marrow' && Math.hypot(p.x - this.w / 2, p.y - this.h / 2) <= 128;
  }

  /* ========================================================================
     Active Skills, Enemy Spawning & Boss Combat
     ======================================================================== */
  _triggerPulseNova() {
    if (this.mode !== 'playing' || this.player.pulseCd > 0) return;
    const p = this.player;
    p.pulseCd = p.pulseMaxCd;
    this.shake = 12;

    if (p.isMacro) {
      sfx.playNova();
      sfx.playChomp();
      const maxR = 340;
      p.chompPulse = 1.2;
      this._addRing({ x: p.x, y: p.y, r: maxR, maxR: 22, color: '#ffd466', alpha: 0.88, thick: 6 });
      this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - p.x, es.y - p.y) > maxR);

      let devouredCnt = 0;
      const bonusDmg = (72 + p.lv * 15 + p.phagoStacks * 10) * p.dmgMult;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d <= maxR) {
          if (!e.isBoss && e.state !== 'dashing' && e.hp <= bonusDmg * 1.15) {
            e.x = p.x + (dx / d) * (p.r + 6);
            e.y = p.y + (dy / d) * (p.r + 6);
            this._devourEnemy(e, true);
            devouredCnt += 1;
          } else {
            this._damageEnemy(e, bonusDmg, true);
            if (!e.isBoss) { e.x -= (dx / d) * Math.min(d * 0.45, 110); e.y -= (dy / d) * Math.min(d * 0.45, 110); }
          }
        }
      }
      if (devouredCnt > 0) {
        this._addFloatText({ x: p.x, y: p.y - p.r - 22, text: `🔥 吞噬漩涡 ×${devouredCnt}`, color: '#ffd466', size: 17, life: 1.1 }, true);
      }
      this._syncHud();
      return;
    }

    sfx.playNova();
    const maxR = 305;
    this._addRing({ x: p.x, y: p.y, r: 20, maxR, color: '#58f0ff', alpha: 0.88, thick: 5 });
    this.enemyShots = this.enemyShots.filter((es) => Math.hypot(es.x - p.x, es.y - p.y) > maxR);

    for (const e of this.enemies) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d <= maxR) {
        this._damageEnemy(e, (52 + p.lv * 12) * p.dmgMult, true);
        const push = e.isBoss ? 36 : 175;
        e.x += (dx / d) * push; e.y += (dy / d) * push;
      }
    }
    if (this.isTutorial && this.tutorial.step === 3) {
      this._advanceTutorialStep(4);
    }
    this._syncHud();
  }

  _devourEnemy(e, silentText = false) {
    if (e.hp <= 0 || e.isBoss) return;
    const p = this.player;
    e.hp = 0;
    let healed = false;
    if (p.devourHealCd <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 1.8);
      p.devourHealCd = 0.44;
      healed = true;
    }
    p.phagoStacks = Math.min(12, p.phagoStacks + 1);
    p.phagoDecay = 4.4;
    p.chompPulse = 0.9;
    sfx.playChomp();
    if (!silentText && healed) {
      this._addFloatText({ x: p.x, y: p.y - p.r - 8, text: '吞噬 +2HP', color: '#ffd466', size: 13, life: 0.5 }, true);
    }
    this._killEnemy(e);
  }

  _pickEnemyTypeForCurrentTime() {
    if (this.playMode === 'campaign') {
      const roster = this._getChapter().roster;
      if (roster.length === 1) return roster[0]; // Chapter 1 is 100% pure Streptococci!
      const unlocked = Math.min(roster.length, 2 + Math.floor(this.elapsed / 12));
      const pool = roster.slice(0, unlocked);
      if (this.elapsed > 20 && Math.random() < 0.5) return pool[pool.length - 1];
      return pool[Math.floor(Math.random() * pool.length)];
    }

    // Endless Mode: Uses THAT MAP's authentic organ ecosystem roster!
    const roster = this._getActiveMap().roster;
    const unlocked = Math.min(roster.length, 2 + Math.floor(this.elapsed / 14));
    const pool = roster.slice(0, unlocked);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  _spawnEnemy(forceType = null, pos = null) {
    let x = 0, y = 0;
    if (pos) { x = pos.x; y = pos.y; }
    else {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { x = -30; y = Math.random() * this.h; }
      else if (side === 1) { x = this.w + 30; y = Math.random() * this.h; }
      else if (side === 2) { x = Math.random() * this.w; y = -30; }
      else { x = Math.random() * this.w; y = this.h + 30; }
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
      hitFlash: 0, frozenTimer: 0, shieldTimer: 0, buffTimer: 0,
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
    const boss = {
      ...spec, type: spec.id,
      x: this.w + 70, y: this.h / 2, hp, maxHp: hp,
      speed: spec.spd * Math.min(1.25, 0.96 + endlessScale * 0.06),
      hitFlash: 0, frozenTimer: 0, shieldTimer: 0, buffTimer: 0,
      phase: 0, shootTimer: 1.9, specialTimer: 4.5,
      enraged: false, state: 'move', dashTimer: 0,
      dashVx: 0, dashVy: 0, aimX: 0, aimY: 0, facing: Math.PI, isBoss: true
    };
    this.enemies.push(boss);
    this.activeBoss = boss;
    this._addRing({ x: this.w / 2, y: this.h / 2, r: 40, maxR: 480, color: spec.color, alpha: 0.72, thick: 5 });
    this._addFloatText({ x: this.w / 2, y: this.h * 0.30, text: `⚠️ ${spec.name} 降临！`, color: spec.color, size: 21, life: 2.2 }, true);
  }

  _damageEnemy(e, rawDmg, forceCrit = false) {
    if (e.hp <= 0) return;
    const p = this.player;
    const wellMult = p.inMarrowWell ? 1.30 : 1.0;
    const isCrit = forceCrit || Math.random() < p.critChance;
    const biofilmMult = e.shieldTimer > 0 ? 0.65 : 1.0;
    const dmg = Math.max(1, Math.round(rawDmg * wellMult * (isCrit ? 1.72 : 1) * biofilmMult));
    e.hp -= dmg;
    e.hitFlash = 0.1;

    // Clutter-free floating damage numbers: crits always prioritized, normal chips throttled!
    this._addFloatText({
      x: e.x + (Math.random() - 0.5) * 14,
      y: e.y - e.r,
      text: isCrit ? `${dmg}!` : String(dmg),
      color: e.shieldTimer > 0 ? '#7dd3fc' : (isCrit ? '#ffd466' : 'rgba(255,255,255,0.82)'),
      size: isCrit ? 15 : 11,
      life: 0.42
    }, isCrit);

    if (e.hp <= 0) this._killEnemy(e);
  }

  _killEnemy(e) {
    this.kills += 1;
    this.combo += 1;
    this.comboTimer = 2.6;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    sfx.playPop(e.isBoss || e.type === 'mrsa');

    if (e.isBoss) {
      this.meta.bossKills[e.id] = (this.meta.bossKills[e.id] || 0) + 1;
      this.bossesDefeatedThisRun += 1;
    } else if (ENEMY_SPECS[e.type]) {
      this.meta.enemyKills[e.type] = (this.meta.enemyKills[e.type] || 0) + 1;
    }

    if (this.evolutions.has('evo_orbit') && Math.random() < 0.35) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
    }

    this._addParticles(e.x, e.y, e.color, e.isBoss ? 24 : 5, e.isBoss ? 260 : 140, e.isBoss ? 4.5 : 2.5);

    if (e.type === 'spore') {
      this._addRing({ x: e.x, y: e.y, r: 8, maxR: 65, color: '#d46bff', alpha: 0.72, thick: 2.5 });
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
          color: '#f472b6', glow: '#db2777', hitFlash: 0, frozenTimer: 0, shieldTimer: 0, buffTimer: 0,
          phase: 0, isBoss: false, isSplit: true, state: 'move', aiTimer: 2, facing: 0
        });
      }
    }

    const mult = this.playMode === 'campaign' ? this._getChapter().dnaMult : this._getActiveMap().dnaMult;
    const wellXp = this.player.inMarrowWell ? 1.25 : 1.0;
    const gemCount = e.isBoss ? 10 : (['mrsa', 'tumor', 'healer', 'sniper'].includes(e.type) ? 2 : 1);
    const perXp = Math.max(4, Math.round((e.xp * Math.min(1.3, mult) * wellXp) / gemCount));
    for (let i = 0; i < gemCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * (e.isBoss ? 48 : 14);
      this.gems.push({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, xp: perXp, gold: e.isBoss || e.type === 'mrsa', phase: Math.random() * 6, superMagnet: false });
    }

    if (e.isBoss) {
      this.shake = 20;
      this.hitStop = 0.12;
      this.runDna += e.dna || 40;
      this.activeBoss = null;
      this._addRing({ x: e.x, y: e.y, r: 15, maxR: 320, color: '#ffd466', alpha: 0.9, thick: 6 });

      if (this.playMode === 'campaign') {
        this.enemyShots = [];
        this.hazardPools = [];
        this.telegraphs = [];
        this.victoryPending = 1.05;
        this._addFloatText({ x: this.w / 2, y: this.h * 0.4, text: '🎉 关底 Boss 已击溃！', color: '#3df5a7', size: 24, life: 1.5 }, true);
      } else {
        this.pickups.push({ type: 'chest', x: e.x, y: e.y, phase: 0 });
      }
    } else if (['mrsa', 'tumor', 'healer', 'sniper'].includes(e.type)) {
      const roll = Math.random();
      if (roll < 0.065) this.pickups.push({ type: 'magnet', x: e.x, y: e.y, phase: 0 });
      else if (roll < 0.115) this.pickups.push({ type: 'adrenaline', x: e.x, y: e.y, phase: 0 });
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
    const proMult = p.probioticTimer > 0 ? 1.35 : 1.0;
    const h = p.haste * proMult * (p.overdriveTimer > 0 ? 1.75 : 1.0);
    const dm = p.dmgMult;

    if (p.isMacro) {
      const auraR = p.r + 30 + p.phagoStacks * 2.0;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d < auraR + e.r) {
          if (!e.isBoss && e.state !== 'dashing' && d > p.r) { e.x += (dx / d) * 60 * dt; e.y += (dy / d) * 60 * dt; }
          if (!e._auraCd || e._auraCd <= 0) {
            e._auraCd = 0.34;
            this._damageEnemy(e, (11 + p.lv * 3.0 + p.phagoStacks * 1.4) * dm);
          }
        }
      }
    }

    const abLv = this.upgrades.antibody;
    if (abLv > 0) {
      const evolved = this.evolutions.has('evo_antibody');
      this.timers.antibody -= dt * h;
      if (this.timers.antibody <= 0 && this.enemies.length > 0) {
        this.timers.antibody = evolved ? 0.30 : Math.max(0.35, 0.76 - abLv * 0.06);
        const count = evolved ? 5 : (abLv === 1 ? 1 : abLv === 2 ? 2 : abLv === 3 ? 3 : abLv === 4 ? 4 : 6);
        const targets = this._findNearestEnemies(count);
        sfx.playShoot();
        for (let i = 0; i < count; i++) {
          const tgt = targets[i % targets.length];
          const baseA = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : (i / count) * Math.PI * 2;
          const ang = baseA + (i - (count - 1) / 2) * 0.16;
          this.projectiles.push({
            x: p.x, y: p.y, vx: Math.cos(ang) * 450, vy: Math.sin(ang) * 450,
            speed: evolved ? 540 : (450 + abLv * 22),
            dmg: (evolved ? 30 : (16 + abLv * 6.5)) * dm,
            target: tgt, life: 1.8, color: evolved ? '#ffd466' : '#58f0ff', evolvedSplit: evolved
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
      }
    }

    const tbLv = this.upgrades.tbeam;
    if (tbLv > 0) {
      const evolved = this.evolutions.has('evo_tbeam');
      this.timers.tbeam -= dt * h;
      if (this.timers.tbeam <= 0 && this.enemies.length > 0) {
        this.timers.tbeam = evolved ? 1.05 : Math.max(1.18, 2.4 - tbLv * 0.22);
        const tgt = this._findNearestEnemies(1)[0];
        if (tgt) {
          sfx.playLaser();
          const baseAng = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          const offsets = evolved ? [-0.24, 0, 0.24] : [0];
          const len = 640;
          for (const off of offsets) {
            const ang = baseAng + off;
            const x2 = p.x + Math.cos(ang) * len, y2 = p.y + Math.sin(ang) * len;
            this.beams.push({ x1: p.x, y1: p.y, x2, y2, width: evolved ? 14 : (7 + tbLv * 1.5), color: evolved ? '#ffd466' : '#58f0ff', life: 0.2, maxLife: 0.2 });
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const t = Math.max(0, Math.min(1, ((e.x - p.x) * (x2 - p.x) + (e.y - p.y) * (y2 - p.y)) / (len * len)));
              const cx = p.x + t * (x2 - p.x), cy = p.y + t * (y2 - p.y);
              if (Math.hypot(e.x - cx, e.y - cy) < e.r + (evolved ? 20 : 15)) {
                this._damageEnemy(e, (evolved ? 54 : (28 + tbLv * 14)) * dm, true);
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
          const jumps = 3 + ltLv * 2;
          const hitSet = new Set([first]);
          let cur = first;
          const pts = [{ x: p.x, y: p.y }, { x: cur.x, y: cur.y }];
          this._damageEnemy(cur, (20 + ltLv * 10) * dm);
          for (let j = 1; j < jumps; j++) {
            let best = null, bestD = 205 + ltLv * 22;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || hitSet.has(cand)) continue;
              const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
              if (d < bestD) { bestD = d; best = cand; }
            }
            if (!best) break;
            hitSet.add(best);
            pts.push({ x: best.x, y: best.y });
            this._damageEnemy(best, (17 + ltLv * 8.5) * dm);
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
        const rad = 160 + frLv * 28;
        sfx.playFrost();
        this._addRing({ x: p.x, y: p.y, r: 16, maxR: rad, color: '#7dd3fc', alpha: 0.65, thick: 4 });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad) {
            e.frozenTimer = Math.max(e.frozenTimer || 0, 1.9 + frLv * 0.38);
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
          if (target) {
            this.strikes.push({
              x: target.x, y: target.y, r: (evolved ? 96 : 72) + abxLv * 10,
              fuse: 0.54, maxFuse: 0.54, dmg: (evolved ? 68 : (46 + abxLv * 18)) * dm, leavesPool: evolved
            });
          }
        }
      }
    }
  }

  _updateEnemyAI(e, dt) {
    const p = this.player;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    e.facing = e.state === 'dashing' ? Math.atan2(e.dashVy, e.dashVx) : Math.atan2(dy, dx);

    const map = this._getActiveMap();
    const marrowBoost = (map.id === 'marrow' && Math.hypot(e.x - this.w / 2, e.y - this.h / 2) <= 128) ? 1.25 : 1.0;
    const buffBoost = e.buffTimer > 0 ? 1.32 : 1.0;
    const slowFactor = (e.frozenTimer > 0 ? (e.isBoss ? 0.68 : 0.42) : 1.0) * buffBoost * marrowBoost;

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

    if (e.type === 'bomber' && d < 54 && !p.isMacro) {
      e.hp = 0; this._killEnemy(e); return;
    }

    e.x += (dx / d) * e.speed * slowFactor * dt;
    e.y += (dy / d) * e.speed * slowFactor * dt;
  }

  _updateBossAI(b, dx, dy, d, slowFactor, dt) {
    const p = this.player;
    if (b.pattern === 'enrage_apocalypse' && !b.enraged && b.hp < b.maxHp * 0.5) {
      b.enraged = true; this.shake = 16; sfx.playBossSiren();
      this._addRing({ x: b.x, y: b.y, r: 20, maxR: 380, color: '#f43f5e', alpha: 0.9, thick: 6 });
      this._addFloatText({ x: b.x, y: b.y - b.r - 24, text: '☢️ 母巢进入二阶段狂暴！', color: '#ff5277', size: 19, life: 1.8 }, true);
    }

    if (b.state === 'windup') {
      b.dashTimer -= dt;
      if (b.dashTimer <= 0) { b.state = 'dashing'; b.dashTimer = 0.52; sfx.playBossSiren(); }
      return;
    } else if (b.state === 'dashing') {
      b.x = Math.max(40, Math.min(this.w - 40, b.x + b.dashVx * dt));
      b.y = Math.max(60, Math.min(this.h - 40, b.y + b.dashVy * dt));
      b.dashTimer -= dt;
      if (b.dashTimer <= 0) b.state = 'move';
      return;
    }

    const spdMult = b.enraged ? 1.28 : 1.0;
    b.x += (dx / d) * b.speed * spdMult * slowFactor * dt;
    b.y += (dy / d) * b.speed * spdMult * slowFactor * dt;

    b.shootTimer -= dt;
    if (b.shootTimer <= 0) {
      if (b.pattern === 'fan_summon') {
        b.shootTimer = 2.05;
        const baseA = Math.atan2(dy, dx);
        for (let k = -3; k <= 3; k++) {
          const a = baseA + k * 0.16;
          this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, r: 6.5, dmg: 14, color: b.color, life: 3.5 });
        }
      } else if (b.pattern === 'spiral_charge') {
        b.shootTimer = 1.65;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + b.phase * 0.9;
          this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 188, vy: Math.sin(a) * 188, r: 6.5, dmg: 15, color: b.color, life: 3.6 });
        }
      } else if (b.pattern === 'cross_barrage') {
        b.shootTimer = 0.58;
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + b.phase * 0.45;
          this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 6.5, dmg: 15, color: b.color, life: 3.5 });
        }
      } else {
        b.shootTimer = b.enraged ? 1.3 : 1.85;
        const volley = b.enraged ? 12 : 9;
        for (let k = 0; k < volley; k++) {
          const a = (k / volley) * Math.PI * 2 + b.phase;
          this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195, r: 6.5, dmg: 16, color: b.color, life: 3.6 });
        }
      }
    }

    b.specialTimer -= dt;
    if (b.specialTimer <= 0) {
      if (b.pattern === 'fan_summon') {
        b.specialTimer = 5.4;
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          this._spawnEnemy(this.playMode === 'campaign' ? 'strep' : 'flu', { x: b.x + Math.cos(a) * 60, y: b.y + Math.sin(a) * 60 });
        }
      } else if (b.pattern === 'spiral_charge' || b.pattern === 'triple_dash') {
        b.specialTimer = b.pattern === 'triple_dash' ? 3.5 : 4.8;
        b.state = 'windup'; b.dashTimer = 0.72;
        const ang = Math.atan2(dy, dx);
        const dashSpd = b.pattern === 'triple_dash' ? 530 : 440;
        b.dashVx = Math.cos(ang) * dashSpd; b.dashVy = Math.sin(ang) * dashSpd;
        b.aimX = b.x + Math.cos(ang) * 420; b.aimY = b.y + Math.sin(ang) * 420;
      } else if (b.pattern === 'toxic_bombard' || b.pattern === 'enrage_apocalypse') {
        b.specialTimer = b.enraged ? 3.5 : 4.7;
        const count = b.enraged ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const ox = i === 0 ? 0 : (Math.random() - 0.5) * 210;
          const oy = i === 0 ? 0 : (Math.random() - 0.5) * 210;
          this.telegraphs.push({
            x: Math.max(60, Math.min(this.w - 60, p.x + ox)),
            y: Math.max(80, Math.min(this.h - 60, p.y + oy)),
            r: 70, fuse: 1.05, maxFuse: 1.05, dmg: 20, leavesPool: b.pattern === 'toxic_bombard', color: b.color
          });
        }
        if (b.enraged) this._spawnEnemy('tumor', { x: b.x, y: b.y + 45 });
      } else if (b.pattern === 'cross_barrage') {
        b.specialTimer = 4.6;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          this.enemyShots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, r: 7, dmg: 16, color: '#fde047', life: 3.8 });
        }
      }
    }
  }

  _update(dt) {
    this.globalTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 42);

    for (const rbc of this.rbcs) {
      rbc.x += rbc.vx * dt;
      rbc.y += rbc.vy * dt + Math.sin(this.globalTime + rbc.angle) * 0.14;
      rbc.angle += rbc.rotSpd * dt;
      if (rbc.x > this.w + 90) Object.assign(rbc, this._makeRbc(false));
    }

    // Animate microscopic specimen canvases while in Lobby / Briefing / Codex!
    if (this.mode === 'title' || this.mode === 'briefing' || this.mode === 'codex') {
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
    const p = this.player;
    const ch = this._getChapter();

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.poolHurtCd > 0) p.poolHurtCd = Math.max(0, p.poolHurtCd - dt);
    if (p.devourHealCd > 0) p.devourHealCd = Math.max(0, p.devourHealCd - dt);
    if (p.pulseCd > 0) p.pulseCd = Math.max(0, p.pulseCd - dt);
    if (p.overdriveTimer > 0) p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    if (p.probioticTimer > 0) p.probioticTimer = Math.max(0, p.probioticTimer - dt);
    if (p.synapseTimer > 0) p.synapseTimer = Math.max(0, p.synapseTimer - dt);
    if (p.chompPulse > 0) p.chompPulse = Math.max(0, p.chompPulse - dt * 5.2);
    if (p.isMacro) {
      if (p.phagoDecay > 0) p.phagoDecay -= dt;
      else if (p.phagoStacks > 0) { p.phagoStacks -= 1; p.phagoDecay = 2.2; }
      p.r = p.baseR + p.phagoStacks * 0.55;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.regenRate * dt);

    // Movement (Keyboard WASD / Floating Touch Joystick / Desktop Mouse Follow)
    let ix = 0, iy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    const phagoSpdMult = p.isMacro ? (1 + p.phagoStacks * 0.018) : 1.0;
    const proSpdMult = p.probioticTimer > 0 ? 1.18 : 1.0;
    const synSpdMult = p.synapseTimer > 0 ? 1.28 : 1.0;
    const effSpeed = p.speed * phagoSpdMult * proSpdMult * synSpdMult * (p.overdriveTimer > 0 ? 1.24 : 1.0);
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      p.vx += ((ix / len) * effSpeed - p.vx) * Math.min(1, dt * 12);
      p.vy += ((iy / len) * effSpeed - p.vy) * Math.min(1, dt * 12);
    } else if (this.joystick.active) {
      p.vx += (this.joystick.dx * effSpeed - p.vx) * Math.min(1, dt * 14);
      p.vy += (this.joystick.dy * effSpeed - p.vy) * Math.min(1, dt * 14);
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
    if (p.trail.length > 10) p.trail.shift();

    this._updateNeutralMechanics(dt);

    if (this.isTutorial) {
      this._updateTutorialLogic(dt);
    } else {
      // Boss Spawning
      if (this.playMode === 'campaign') {
        if (!this.campaignBossSpawned && this.elapsed >= ch.bossTime) {
          this.campaignBossSpawned = true;
          this._spawnBoss(ch.bossId, 1.0);
        }
      } else {
        if (this.elapsed >= this.endlessNextBossTime) {
          const bId = BOSS_ROTATION[this.endlessBossIdx % BOSS_ROTATION.length];
          const endlessScale = 1 + this.endlessBossIdx * 0.32;
          this.endlessBossIdx += 1;
          this.endlessNextBossTime += 50;
          this._spawnBoss(bId, endlessScale);
        }
      }

      const baseInterval = this.playMode === 'campaign'
        ? Math.max(0.28, (0.94 - this.elapsed * 0.0065) / Math.sqrt(ch.diffMult))
        : Math.max(0.20, 0.88 - this.elapsed * 0.0052);
      this.spawnAccum += dt;
      if (this.spawnAccum >= baseInterval && this.enemies.length < 78) {
        this.spawnAccum = 0;
        this._spawnEnemy();
        if (this.elapsed > 24 && Math.random() < 0.42) this._spawnEnemy();
      }
    }

    this._updateWeapons(dt);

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
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + 10) {
          this._damageEnemy(e, pr.dmg);
          pr.life = 0;
          if (pr.evolvedSplit && this.projectiles.length + splitSpawns.length < 48) {
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI * 2 + Math.random();
              splitSpawns.push({
                x: pr.x, y: pr.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440,
                speed: 480, dmg: pr.dmg * 0.5, target: this._findNearestEnemies(4)[k],
                life: 0.68, color: '#d88aff', evolvedSplit: false
              });
            }
          }
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0).concat(splitSpawns);

    for (const st of this.strikes) {
      st.fuse -= dt;
      if (st.fuse <= 0) {
        sfx.playNova();
        this.shake = Math.max(this.shake, 6);
        this._addRing({ x: st.x, y: st.y, r: 10, maxR: st.r, color: '#45d9ff', alpha: 0.72, thick: 4 });
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - st.x, e.y - st.y) <= st.r + e.r) this._damageEnemy(e, st.dmg, true);
        }
        if (st.leavesPool && this.zones.length < 4) {
          this.zones.push({ x: st.x, y: st.y, r: st.r * 0.85, life: 3.8, tick: 0.28, dmg: st.dmg * 0.3 });
        }
      }
    }
    this.strikes = this.strikes.filter((st) => st.fuse > 0);

    for (const z of this.zones) {
      z.life -= dt; z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.36;
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) this._damageEnemy(e, z.dmg);
        }
      }
    }
    this.zones = this.zones.filter((z) => z.life > 0);

    for (const tg of this.telegraphs) {
      tg.fuse -= dt;
      if (tg.fuse <= 0) {
        sfx.playPop(true);
        this.shake = Math.max(this.shake, 8);
        this._addRing({ x: tg.x, y: tg.y, r: 10, maxR: tg.r, color: tg.color, alpha: 0.85, thick: 4 });
        if (Math.hypot(p.x - tg.x, p.y - tg.y) <= tg.r + p.r * 0.6 && p.invuln <= 0) {
          this._hurtPlayer(p.isMacro ? Math.round(tg.dmg * 0.65) : tg.dmg);
        }
        if (tg.leavesPool) this.hazardPools.push({ x: tg.x, y: tg.y, r: tg.r * 0.88, life: 4.5, maxLife: 4.5, color: '#4ade80' });
      }
    }
    this.telegraphs = this.telegraphs.filter((tg) => tg.fuse > 0);

    for (const hp of this.hazardPools) {
      hp.life -= dt;
      if (Math.hypot(p.x - hp.x, p.y - hp.y) < hp.r + p.r * 0.45 && p.poolHurtCd <= 0) {
        p.poolHurtCd = 0.55;
        this._hurtPlayer(p.isMacro ? 7 : 10, true);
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

      this._updateEnemyAI(e, dt);
      if (e.hp <= 0) continue;

      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      const canDevourCollision = p.isMacro && !e.isBoss && e.state !== 'dashing';
      if (d < p.r + e.r + (canDevourCollision ? 6 : -2)) {
        if (canDevourCollision) {
          const devourThreshold = (54 + p.lv * 8 + p.phagoStacks * 4) * p.dmgMult;
          if (e.hp <= devourThreshold) this._devourEnemy(e);
          else if (!e._biteCd || e._biteCd <= 0) {
            e._biteCd = 0.24; p.chompPulse = 0.65; sfx.playChomp();
            this._damageEnemy(e, (38 + p.lv * 7) * p.dmgMult, true);
            if (e.hp > 0) { e.x -= (dx / d) * 32; e.y -= (dy / d) * 32; }
          }
        } else if (p.invuln <= 0) {
          if (p.isMacro && e.isBoss) {
            this._damageEnemy(e, (45 + p.lv * 10) * p.dmgMult, true);
            p.chompPulse = 0.7; sfx.playChomp();
          }
          const buffDmg = e.buffTimer > 0 ? 1.25 : 1.0;
          const mult = p.isMacro ? 0.65 : 1.0;
          this._hurtPlayer(Math.max(5, Math.round(e.dmg * buffDmg * mult)));
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    for (const es of this.enemyShots) {
      es.x += es.vx * dt; es.y += es.vy * dt; es.life -= dt;
      if (Math.hypot(es.x - p.x, es.y - p.y) < p.r + es.r && p.invuln <= 0) {
        es.life = 0;
        const dmg = es.dmg || 13;
        this._hurtPlayer(p.isMacro ? Math.round(dmg * 0.65) : dmg);
      }
    }
    this.enemyShots = this.enemyShots.filter((es) => es.life > 0);

    for (const pk of this.pickups) {
      pk.phase += dt * 4;
      if (Math.hypot(pk.x - p.x, pk.y - p.y) < p.r + 22) {
        pk.taken = true;
        if (pk.type === 'magnet') {
          sfx.playMagnetWave();
          this._addRing({ x: p.x, y: p.y, r: 20, maxR: 380, color: '#58f0ff', alpha: 0.78, thick: 4 });
          this._addFloatText({ x: p.x, y: p.y - 28, text: '🧲 全图磁吸！', color: '#58f0ff', size: 16, life: 1.1 }, true);
          for (const g of this.gems) g.superMagnet = true;
        } else if (pk.type === 'adrenaline') {
          sfx.playLevelUp();
          p.hp = Math.min(p.maxHp, p.hp + 32);
          p.overdriveTimer = 5.0;
          this._addFloatText({ x: p.x, y: p.y - 28, text: '💉 肾上腺素狂暴 5s！', color: '#ffd466', size: 16, life: 1.1 }, true);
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
        if (p.xp >= p.xpNeed) {
          p.xp -= p.xpNeed; p.lv += 1; p.xpNeed = Math.round(p.xpNeed * 1.4 + 12);
          this._openDraft(false); break;
        }
      }
    }
    this.gems = this.gems.filter((g) => !g.collected);

    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.93; pt.vy *= 0.93; pt.life -= dt; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    for (const a of this.arcs) a.life -= dt;
    this.arcs = this.arcs.filter((a) => a.life > 0);
    for (const hb of this.healBeams) hb.life -= dt;
    this.healBeams = this.healBeams.filter((hb) => hb.life > 0);
    for (const r of this.rings) { r.r += (r.maxR - r.r) * Math.min(1, dt * 11); r.alpha -= dt * 2.5; }
    this.rings = this.rings.filter((r) => r.alpha > 0.02);
    for (const ft of this.floatTexts) { ft.y -= dt * 36; ft.life -= dt; }
    this.floatTexts = this.floatTexts.filter((ft) => ft.life > 0);

    this._syncHud();
  }

  _hurtPlayer(dmg, isPool = false) {
    const floorHp = this.isTutorial ? Math.ceil(this.player.maxHp * 0.28) : 0;
    this.player.hp = Math.max(floorHp, this.player.hp - dmg);
    if (!isPool) this.player.invuln = 0.48;
    this.shake = isPool ? 4 : 9;
    sfx.playHurt();
    this._addRing({ x: this.player.x, y: this.player.y, r: 10, maxR: isPool ? 50 : 76, color: isPool ? '#a3e635' : '#ff3355', alpha: 0.78, thick: 3 });
    if (isPool) this._addFloatText({ x: this.player.x, y: this.player.y - this.player.r - 12, text: `☣️ -${dmg}`, color: '#a3e635', size: 13, life: 0.45 }, true);
    if (this.player.hp <= 0) this._showGameOver();
  }

  _fmtTime(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  _syncHud() {
    const p = this.player;
    const map = this._getActiveMap();
    const ch = this._getChapter();

    const xpFill = document.getElementById('hud-xp-fill');
    if (xpFill) xpFill.style.width = `${Math.min(100, (p.xp / p.xpNeed) * 100)}%`;
    const lvEl = document.getElementById('hud-lv');
    if (lvEl) lvEl.textContent = `LV ${p.lv}`;

    const hpFill = document.getElementById('hud-hp-fill');
    if (hpFill) hpFill.style.width = `${(p.hp / p.maxHp) * 100}%`;
    const hpTxt = document.getElementById('hud-hp-text');
    if (hpTxt) hpTxt.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;

    document.getElementById('hud-clock').textContent = this._fmtTime(this.elapsed);

    let waveText = '';
    if (this.isTutorial) {
      waveText = `🎓 新手训练场 · 步骤 ${Math.min(4, this.tutorial.step)} / 4`;
    } else if (this.playMode === 'campaign') {
      const rem = Math.max(0, Math.ceil(ch.bossTime - this.elapsed));
      waveText = this.campaignBossSpawned
        ? `📖 第${ch.chapterNo}章 · ⚔️ 击溃关底Boss通关！`
        : `📖 第${ch.chapterNo}章 · 关底Boss倒计时 ${rem}s`;
    } else {
      const rem = Math.max(0, Math.ceil(this.endlessNextBossTime - this.elapsed));
      waveText = `♾️ ${map.name} · 下位Boss ${rem}s`;
    }
    const tags = [
      p.isMacro && p.phagoStacks > 0 ? `🔥吞噬×${p.phagoStacks}` : '',
      p.overdriveTimer > 0 ? '💉狂暴' : '',
      p.probioticTimer > 0 ? '🧪狂热' : '',
      p.synapseTimer > 0 ? '⚡超频' : '',
      p.inMarrowWell ? '☢️造血增幅' : ''
    ].filter(Boolean).join(' · ');
    document.getElementById('hud-wave').textContent = tags ? `${waveText} · ${tags}` : waveText;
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
        document.getElementById('boss-name').textContent = `${this.activeBoss.name}${this.activeBoss.enraged ? ' [狂暴二阶段!]' : ''}`;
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
      const isCompact = this.screenW <= 680;
      const skillName = p.isMacro ? (isCompact ? '🔥 吞噬漩涡' : '🔥 溶酶体吞噬漩涡') : (isCompact ? '⚡ 清屏波' : '⚡ 细胞因子清屏波');
      pLbl.textContent = ready
        ? (isCompact ? skillName : `${skillName} [空格 / 右键]`)
        : (isCompact ? `${p.pulseCd.toFixed(1)}s` : `${skillName}充能中 (${p.pulseCd.toFixed(1)}s)`);
    }
  }

  /* ========================================================================
     Layered Dark-Field Microscopy Renderer (Clean, Crisp & Uncluttered!)
     Layer 1: Subtle Organ Backdrop + Neutral Map Mechanics
     Layer 2: Ground Pools & Telegraphs
     Layer 3: Muted Friendly Weapons & XP Gems (never blinds the player!)
     Layer 4: Unified Microscopic Specimens (Enemies, Bosses, Player)
     Layer 5: HIGH-CONTRAST DANGER LAYER ON TOP (Enemy Shots + Red Sightlines!)
     ======================================================================== */
  _render() {
    const g = ctx, w = this.w, h = this.h;
    const map = this._getActiveMap();

    g.save();
    g.scale(this.viewScale, this.viewScale);
    if (this.shake > 0.5) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);

    // 1. Calm Confocal Microscopy Backdrop
    const pulse = Math.sin(this.globalTime * 2.0) * 0.5 + 0.5;
    const [cr, cg, cb] = map.bgCenter;
    const bg = g.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, `rgb(${Math.round(cr + pulse * 8)}, ${Math.round(cg + pulse * 5)}, ${Math.round(cb + pulse * 8)})`);
    bg.addColorStop(0.58, map.bgMid);
    bg.addColorStop(1, map.bgEdge);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);

    // Subtle tissue membrane top/bottom borders
    const wt = g.createLinearGradient(0, 0, 0, 56);
    wt.addColorStop(0, `rgba(${map.wallColor}, ${0.22 + pulse * 0.08})`);
    wt.addColorStop(1, `rgba(${map.wallColor}, 0)`);
    g.fillStyle = wt; g.fillRect(0, 0, w, 56);
    const wb = g.createLinearGradient(0, h, 0, h - 56);
    wb.addColorStop(0, `rgba(${map.wallColor}, ${0.22 + pulse * 0.08})`);
    wb.addColorStop(1, `rgba(${map.wallColor}, 0)`);
    g.fillStyle = wb; g.fillRect(0, h - 56, w, 56);

    // Organ-Specific Atmospheric Texture
    if (map.id === 'artery' || map.id === 'marrow') {
      const col = map.id === 'marrow' ? '244, 63, 94' : '218, 36, 66';
      for (const rbc of this.rbcs) {
        g.save(); g.translate(rbc.x, rbc.y); g.rotate(rbc.angle);
        g.fillStyle = `rgba(${col}, ${rbc.alpha})`;
        g.beginPath(); g.ellipse(0, 0, rbc.r, rbc.r * 0.72, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    } else if (map.id === 'lung' || map.id === 'gut') {
      const sc = map.id === 'gut' ? '52, 211, 153' : '110, 238, 255';
      for (const rbc of this.rbcs) {
        g.strokeStyle = `rgba(${sc}, ${rbc.alpha * 0.8})`; g.lineWidth = 1.3;
        g.beginPath(); g.arc(rbc.x, rbc.y, rbc.r * 0.9, 0, Math.PI * 2); g.stroke();
      }
    } else if (map.id === 'liver') {
      for (const rbc of this.rbcs) {
        g.save(); g.translate(rbc.x, rbc.y); g.rotate(rbc.angle * 0.2);
        g.strokeStyle = `rgba(251, 191, 36, ${rbc.alpha * 0.75})`; g.lineWidth = 1.4;
        g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          if (i === 0) g.moveTo(Math.cos(a) * rbc.r, Math.sin(a) * rbc.r);
          else g.lineTo(Math.cos(a) * rbc.r, Math.sin(a) * rbc.r);
        }
        g.stroke(); g.restore();
      }
    } else {
      g.strokeStyle = 'rgba(194, 120, 255, 0.11)'; g.lineWidth = 1.1;
      for (let i = 0; i < this.synapses.length; i++) {
        const a = this.synapses[i], b = this.synapses[(i + 1) % this.synapses.length];
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
    }

    if (this.mode === 'title' || this.mode === 'briefing' || this.mode === 'lab' || this.mode === 'codex') {
      g.restore(); return;
    }

    // Render Neutral Dual-Use Map Features!
    this._renderNeutralMapFeatures(g, map);

    // Tutorial Step 1 Glowing Target Waypoint Ring!
    if (this.isTutorial && this.tutorial.step === 1 && this.tutorial.target) {
      const tg = this.tutorial.target;
      const pulseR = tg.r + Math.sin(this.globalTime * 5) * 6;
      g.save();
      g.fillStyle = 'rgba(61, 245, 167, 0.14)';
      g.strokeStyle = '#3df5a7';
      g.lineWidth = 3;
      g.setLineDash([10, 7]);
      g.beginPath(); g.arc(tg.x, tg.y, pulseR, 0, Math.PI * 2); g.fill(); g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#a7f3d0';
      g.font = 'bold 13px "Microsoft YaHei", sans-serif';
      g.textAlign = 'center';
      g.fillText('🎯 游进目标圈', tg.x, tg.y + 4);
      g.restore();
    }

    // 2. Ground Pools & Boss Warning Telegraphs
    for (const hp of this.hazardPools) {
      const fade = Math.min(1, hp.life * 0.7);
      g.save();
      g.fillStyle = `rgba(101, 163, 13, ${0.22 * fade})`;
      g.strokeStyle = `rgba(190, 242, 100, ${0.78 * fade})`;
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(hp.x, hp.y, hp.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }

    for (const z of this.zones) {
      const a = Math.min(0.28, z.life * 0.12);
      g.fillStyle = `rgba(56, 224, 255, ${a})`;
      g.strokeStyle = `rgba(125, 246, 255, ${a * 1.8})`; g.lineWidth = 1.8;
      g.beginPath(); g.arc(z.x, z.y, z.r, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    for (const tg of this.telegraphs) {
      const prog = 1 - tg.fuse / tg.maxFuse;
      g.save();
      g.fillStyle = `rgba(255, 45, 85, ${0.15 + prog * 0.22})`;
      g.strokeStyle = '#ff4769'; g.lineWidth = 2.5; g.setLineDash([6, 5]);
      g.beginPath(); g.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.setLineDash([]); g.strokeStyle = '#ffd466'; g.lineWidth = 2;
      g.beginPath(); g.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    // 3. Muted Friendly Weapons, Rings, Gems & Particles (Clean & Non-Blinding!)
    for (const st of this.strikes) {
      const prog = 1 - st.fuse / st.maxFuse;
      g.strokeStyle = 'rgba(88, 240, 255, 0.55)'; g.lineWidth = 1.8;
      g.beginPath(); g.arc(st.x, st.y, st.r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = `rgba(88, 240, 255, ${0.08 + prog * 0.14})`;
      g.beginPath(); g.arc(st.x, st.y, st.r * prog, 0, Math.PI * 2); g.fill();
    }

    for (const r of this.rings) {
      g.strokeStyle = r.color; g.globalAlpha = Math.max(0, r.alpha * 0.72); g.lineWidth = r.thick || 3;
      g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;

    for (const hb of this.healBeams) {
      g.strokeStyle = `rgba(56, 189, 248, ${hb.life * 2.2})`; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(hb.x1, hb.y1); g.lineTo(hb.x2, hb.y2); g.stroke();
    }

    for (const b of this.beams) {
      const a = b.life / b.maxLife;
      g.strokeStyle = b.color || '#58f0ff'; g.globalAlpha = a * 0.78; g.lineWidth = b.width * a; g.lineCap = 'round';
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = b.width * 0.36 * a;
      g.beginPath(); g.moveTo(b.x1, b.y1); g.lineTo(b.x2, b.y2); g.stroke();
    }
    g.globalAlpha = 1;

    for (const arc of this.arcs) {
      const a = arc.life / arc.maxLife;
      g.strokeStyle = `rgba(140, 226, 255, ${a * 0.85})`; g.lineWidth = 2.6;
      g.beginPath();
      for (let i = 0; i < arc.pts.length - 1; i++) {
        const p1 = arc.pts[i], p2 = arc.pts[i + 1];
        const mx = (p1.x + p2.x) / 2 + (Math.random() - 0.5) * 14;
        const my = (p1.y + p2.y) / 2 + (Math.random() - 0.5) * 14;
        if (i === 0) g.moveTo(p1.x, p1.y);
        g.lineTo(mx, my); g.lineTo(p2.x, p2.y);
      }
      g.stroke();
    }

    for (const gm of this.gems) {
      const sz = (gm.gold ? 5.8 : 4.0) + Math.sin(gm.phase) * 0.8;
      g.fillStyle = gm.gold ? '#ffd466' : '#45f5d8';
      g.beginPath();
      g.moveTo(gm.x, gm.y - sz); g.lineTo(gm.x + sz * 0.75, gm.y);
      g.lineTo(gm.x, gm.y + sz); g.lineTo(gm.x - sz * 0.75, gm.y);
      g.closePath(); g.fill();
    }

    for (const pr of this.projectiles) {
      const ang = Math.atan2(pr.vy, pr.vx);
      g.save(); g.translate(pr.x, pr.y); g.rotate(ang);
      g.strokeStyle = pr.color; g.globalAlpha = 0.82; g.lineWidth = pr.evolvedSplit ? 3.0 : 2.3; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-7, 0); g.lineTo(2, 0); g.lineTo(8, -5);
      g.moveTo(2, 0); g.lineTo(8, 5);
      g.stroke(); g.restore();
    }
    g.globalAlpha = 1;

    for (const pt of this.particles) {
      g.globalAlpha = Math.max(0, pt.life * 1.6);
      g.fillStyle = pt.color; g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;

    // Special Pickups
    for (const pk of this.pickups) {
      const bob = Math.sin(pk.phase) * 4;
      g.save(); g.translate(pk.x, pk.y + bob);
      const col = pk.type === 'chest' ? '#ffd466' : pk.type === 'magnet' ? '#58f0ff' : '#3df5a7';
      g.fillStyle = 'rgba(10, 18, 28, 0.92)'; g.strokeStyle = col; g.lineWidth = 2.4;
      g.beginPath(); g.arc(0, 0, pk.type === 'chest' ? 19 : 15, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = pk.type === 'chest' ? '17px sans-serif' : '14px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(pk.type === 'chest' ? '🎁' : pk.type === 'magnet' ? '🧲' : '💉', 0, 1);
      g.restore();
    }

    // 4. Unified Microscopic Specimens (Enemies, Orbit Guards, Player)
    for (const e of this.enemies) {
      g.save();
      g.translate(e.x, e.y);
      drawPathogenSpecimen(g, e.type, e.r, this.globalTime + e.phase * 0.25, {
        hit: e.hitFlash > 0,
        frozen: e.frozenTimer > 0,
        shielded: e.shieldTimer > 0,
        enraged: e.enraged,
        dashing: e.state === 'dashing',
        facing: e.facing,
        buffed: e.buffTimer > 0
      });
      if (!e.isBoss && e.hp < e.maxHp && e.maxHp >= 40) {
        g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(-15, -e.r - 10, 30, 3.5);
        g.fillStyle = e.color; g.fillRect(-15, -e.r - 10, 30 * (e.hp / e.maxHp), 3.5);
      }
      g.restore();
    }

    // Orbiting Guards (subtle & clean!)
    const orbLv = this.upgrades.orbit;
    if (orbLv > 0) {
      const evolved = this.evolutions.has('evo_orbit');
      const count = evolved ? 8 : (1 + orbLv);
      const radius = evolved ? 102 : (66 + orbLv * 7);
      if (evolved) {
        g.strokeStyle = 'rgba(255, 212, 102, 0.34)'; g.lineWidth = 2.2;
        g.beginPath(); g.arc(this.player.x, this.player.y, radius, 0, Math.PI * 2); g.stroke();
      }
      for (let i = 0; i < count; i++) {
        const a = this.orbitAngle + (i / count) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * radius, oy = this.player.y + Math.sin(a) * radius;
        g.fillStyle = 'rgba(255, 212, 102, 0.28)'; g.strokeStyle = 'rgba(255, 212, 102, 0.82)'; g.lineWidth = 2;
        g.beginPath(); g.arc(ox, oy, evolved ? 11 : 10, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff5cc'; g.beginPath(); g.arc(ox, oy, 3.8, 0, Math.PI * 2); g.fill();
      }
    }

    // Player Specimen
    const p = this.player;
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i], frac = i / p.trail.length;
      g.fillStyle = p.isMacro ? `rgba(255, 196, 78, ${frac * 0.14})` : `rgba(88, 240, 255, ${frac * 0.12})`;
      g.beginPath(); g.arc(t.x, t.y, p.r * frac * 0.72, 0, Math.PI * 2); g.fill();
    }
    g.save();
    g.translate(p.x, p.y);
    drawAgentSpecimen(g, this.selectedAgentId, p.r, this.globalTime, {
      flashHurt: p.invuln > 0 && Math.floor(this.globalTime * 20) % 2 === 0,
      overdrive: p.overdriveTimer > 0,
      phagoStacks: p.phagoStacks,
      chompPulse: p.chompPulse,
      showAura: p.isMacro
    });
    g.restore();

    // 5. HIGH-CONTRAST DANGER LAYER ON TOP (Always readable even in late game!)
    for (const e of this.enemies) {
      if (e.state === 'windup') {
        g.save();
        g.strokeStyle = 'rgba(0, 0, 0, 0.7)'; g.lineWidth = e.isBoss ? 7 : 5;
        g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.aimX, e.aimY); g.stroke();
        g.strokeStyle = e.type === 'sniper' ? '#ff4769' : '#ff7b29';
        g.lineWidth = e.isBoss ? 3.5 : 2.2; g.setLineDash([8, 6]);
        g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.aimX, e.aimY); g.stroke();
        g.restore();
      }
    }

    for (const es of this.enemyShots) {
      g.save();
      if (es.isSnipe) {
        const ang = Math.atan2(es.vy, es.vx);
        g.translate(es.x, es.y); g.rotate(ang);
        g.fillStyle = '#090208'; g.fillRect(-14, -4.5, 28, 9);
        g.fillStyle = es.color; g.fillRect(-12, -2.6, 24, 5.2);
        g.fillStyle = '#ffffff'; g.fillRect(-6, -1.1, 14, 2.2);
      } else {
        // Dark contrast halo + neon danger core!
        g.fillStyle = '#0a0208';
        g.beginPath(); g.arc(es.x, es.y, es.r + 2.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = es.color;
        g.beginPath(); g.arc(es.x, es.y, es.r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(es.x, es.y, es.r * 0.42, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    // Crisp Throttled Floating Numbers
    g.textAlign = 'center';
    for (const ft of this.floatTexts) {
      g.globalAlpha = Math.min(1, ft.life * 2.2);
      g.font = `900 ${ft.size}px Consolas, "Microsoft YaHei", sans-serif`;
      g.fillStyle = ft.color;
      g.fillText(ft.text, ft.x, ft.y);
    }
    g.globalAlpha = 1;

    if (p.hp / p.maxHp < 0.3) {
      const lowAlpha = 0.2 + Math.sin(this.globalTime * 8) * 0.1;
      g.strokeStyle = `rgba(255, 45, 85, ${lowAlpha})`; g.lineWidth = 20;
      g.strokeRect(0, 0, w, h);
    }

    g.restore();

    // Screen-Space Floating Touch Virtual Joystick (Never obscures the immune cell!)
    if (this.mode === 'playing' && this.joystick.active) {
      const j = this.joystick;
      g.save();
      g.fillStyle = 'rgba(88, 240, 255, 0.10)';
      g.strokeStyle = 'rgba(88, 240, 255, 0.45)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(j.ox, j.oy, 50, 0, Math.PI * 2); g.fill(); g.stroke();

      g.fillStyle = 'rgba(88, 240, 255, 0.36)';
      g.strokeStyle = '#7df6ff';
      g.lineWidth = 2.2;
      g.beginPath(); g.arc(j.cx, j.cy, 21, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }
  }

  _renderNeutralMapFeatures(g, map) {
    // 1. Lung O2 & Gut Nutrient Drops
    for (const b of this.neutralOrbs) {
      const isNut = b.kind === 'nutrient';
      g.save();
      g.fillStyle = isNut ? 'rgba(52, 211, 153, 0.24)' : 'rgba(125, 246, 255, 0.22)';
      g.strokeStyle = isNut ? '#6ee7b7' : '#9ef8ff';
      g.lineWidth = 2;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ffffff'; g.font = 'bold 9px Consolas, sans-serif'; g.textAlign = 'center';
      g.fillText(isNut ? 'NUTR' : 'O2', b.x, b.y + 3.5);
      g.restore();
    }

    // 2. Artery Dual Directional High-Pressure Streams
    if (map.id === 'artery') {
      const lanes = [{ y: this.h * 0.30, dir: 1 }, { y: this.h * 0.70, dir: -1 }];
      for (const ln of lanes) {
        g.save();
        g.fillStyle = 'rgba(255, 71, 105, 0.08)';
        g.fillRect(0, ln.y - 46, this.w, 92);
        g.strokeStyle = 'rgba(255, 130, 150, 0.26)';
        g.lineWidth = 1.5; g.setLineDash([12, 12]);
        g.beginPath(); g.moveTo(0, ln.y - 46); g.lineTo(this.w, ln.y - 46);
        g.moveTo(0, ln.y + 46); g.lineTo(this.w, ln.y + 46); g.stroke();
        g.setLineDash([]);
        // Animated directional flow chevrons!
        const offset = (this.globalTime * 95 * ln.dir) % 120;
        g.strokeStyle = 'rgba(255, 175, 188, 0.25)'; g.lineWidth = 2;
        for (let x = -120; x < this.w + 120; x += 120) {
          const cx = x + offset;
          g.beginPath();
          g.moveTo(cx - 10 * ln.dir, ln.y - 14);
          g.lineTo(cx + 8 * ln.dir, ln.y);
          g.lineTo(cx - 10 * ln.dir, ln.y + 14);
          g.stroke();
        }
        g.restore();
      }
    }

    // 3. Liver Twin Detox Springs
    if (map.id === 'liver') {
      for (const sp of this.liverSprings) {
        const prog = 1 - sp.timer / sp.maxTimer;
        g.save();
        g.fillStyle = 'rgba(251, 191, 36, 0.11)';
        g.strokeStyle = 'rgba(251, 191, 36, 0.48)'; g.lineWidth = 2;
        g.beginPath(); g.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); g.fill(); g.stroke();
        // Charge arc
        g.strokeStyle = '#fde047'; g.lineWidth = 3.5;
        g.beginPath(); g.arc(sp.x, sp.y, sp.r - 6, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(254, 240, 138, 0.72)'; g.font = 'bold 10px Consolas, sans-serif'; g.textAlign = 'center';
        g.fillText('解毒泉', sp.x, sp.y + 4);
        g.restore();
      }
    }

    // 4. Brain Synaptic Electric Nodes
    if (map.id === 'brain') {
      for (const nd of this.synapseNodes) {
        const ready = nd.cd <= 0;
        g.save();
        g.fillStyle = ready ? 'rgba(192, 132, 252, 0.22)' : 'rgba(100, 70, 140, 0.1)';
        g.strokeStyle = ready ? '#e879f9' : 'rgba(192, 132, 252, 0.3)'; g.lineWidth = 2;
        g.beginPath(); g.arc(nd.x, nd.y, nd.r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = ready ? '#ffffff' : '#9d7fc0'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center';
        g.fillText('⚡', nd.x, nd.y + 4);
        g.restore();
      }
    }

    // 5. Marrow Central Proliferation Ring
    if (map.id === 'marrow') {
      const cx = this.w / 2, cy = this.h / 2;
      g.save();
      g.fillStyle = 'rgba(255, 212, 102, 0.08)';
      g.strokeStyle = 'rgba(255, 212, 102, 0.45)'; g.lineWidth = 2.2; g.setLineDash([10, 8]);
      g.beginPath(); g.arc(cx, cy, 128, 0, Math.PI * 2); g.fill(); g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(255, 224, 130, 0.55)'; g.font = 'bold 11px Consolas, sans-serif'; g.textAlign = 'center';
      g.fillText('☢️ 造血增殖圈（敌我增幅）', cx, cy - 110);
      g.restore();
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
