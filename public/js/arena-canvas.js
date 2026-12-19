// 60FPS HTML5 Canvas Combat Stage Renderer (V4: Letter VFX x KOF/MOBA Fighting Stage)
// Renders three Hero Classes with afterimages & star-tier weapon auras, Boss with Counter-Parry window,
// KOF Hitstop & MAX Awakening, Letter-Barrage sword waves, Bilingual memory impact stamps,
// Grammar Ultimates with real English words/sentences, Honor-of-Kings Highlight Banners, and K.O. finish.

import { ELEMENT_PALETTES } from './weapons-svg.js';
import {
  drawArenaEnvironment,
  drawHeroCharacter,
  drawBossCharacter,
  computeStageScale
} from './character-renderer.js';
import {
  drawBattleFormations,
  computeFormationLayout
} from './formation-duel.js';

const BOSS_THEMES = [
  { name: '遗忘迷雾守卫', subtitle: 'Wave 1 · 初铸试炼', body: '#334155', trim: '#64748b', core: '#38bdf8', horns: '#94a3b8' },
  { name: '锈蚀暗影骑士', subtitle: 'Wave 2 · 维护警报', body: '#451a03', trim: '#b45309', core: '#f97316', horns: '#fbbf24' },
  { name: '语法赤焰魔龙', subtitle: 'Wave 3 · 封印风暴', body: '#4c0519', trim: '#be123c', core: '#f43f5e', horns: '#fda4af' },
  { name: '词魂终焉古神', subtitle: 'Wave 4 · 盲拼觉醒', body: '#3b0764', trim: '#7e22ce', core: '#c084fc', horns: '#f0abfc' }
];

const SYLLABLE_COLORS = [
  { fill: '#fafaf9', glow: '#6366f1' },
  { fill: '#fde68a', glow: '#d97706' },
  { fill: '#99f6e4', glow: '#0f766e' },
  { fill: '#ddd6fe', glow: '#7c3aed' }
];

const BANNER_TONES = {
  gold: {
    bg1: 'rgba(24, 24, 27, 0.94)',
    bg2: 'rgba(146, 64, 14, 0.92)',
    border: '#f59e0b',
    title: '#fef9c3',
    sub: '#fde68a',
    glow: 'rgba(217, 119, 6, 0.36)'
  },
  crimson: {
    bg1: 'rgba(30, 12, 20, 0.94)',
    bg2: 'rgba(159, 18, 57, 0.92)',
    border: '#fb7185',
    title: '#fff1f2',
    sub: '#fecdd3',
    glow: 'rgba(190, 18, 60, 0.42)'
  },
  arcane: {
    bg1: 'rgba(24, 20, 48, 0.94)',
    bg2: 'rgba(79, 70, 229, 0.92)',
    border: '#a5b4fc',
    title: '#eef2ff',
    sub: '#c7d2fe',
    glow: 'rgba(99, 102, 241, 0.44)'
  },
  indigo: {
    bg1: 'rgba(19, 22, 38, 0.95)',
    bg2: 'rgba(67, 56, 202, 0.94)',
    border: '#c7d2fe',
    title: '#f5f3ff',
    sub: '#fde68a',
    glow: 'rgba(99, 102, 241, 0.48)'
  },
  emerald: {
    bg1: 'rgba(13, 38, 36, 0.94)',
    bg2: 'rgba(15, 118, 110, 0.92)',
    border: '#5eead4',
    title: '#f0fdfa',
    sub: '#99f6e4',
    glow: 'rgba(15, 118, 110, 0.4)'
  },
  cyan: {
    bg1: 'rgba(17, 24, 39, 0.94)',
    bg2: 'rgba(3, 105, 161, 0.92)',
    border: '#7dd3fc',
    title: '#f0f9ff',
    sub: '#bae6fd',
    glow: 'rgba(2, 132, 199, 0.4)'
  }
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function parseSyllableChunks(word = '', syllables = '') {
  const raw = String(syllables || word || '').trim();
  if (!raw) return [];
  const parts = raw.split(/[·\-•\s]+/).filter(Boolean);
  if (parts.length === 0) return [];
  return parts.map((chunk, idx) => ({
    text: chunk.toUpperCase(),
    color: SYLLABLE_COLORS[idx % SYLLABLE_COLORS.length].fill,
    glow: SYLLABLE_COLORS[idx % SYLLABLE_COLORS.length].glow
  }));
}

function flattenSyllableLetters(word = '', syllables = '') {
  const chunks = parseSyllableChunks(word, syllables);
  const letters = [];
  chunks.forEach((chunk, chunkIdx) => {
    for (const ch of chunk.text) {
      if (/[A-Z0-9']/.test(ch)) {
        letters.push({
          char: ch,
          color: chunk.color,
          glow: chunk.glow,
          chunkIdx
        });
      }
    }
  });
  return letters;
}

export class ArenaCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;

    this.state = {
      wave: 1,
      heroWeaponType: 'blade',
      heroWeaponElement: 'fire',
      heroWeaponName: '等待锻造',
      heroHasWeapon: false,
      heroShield: 0,
      bossShield: 0,
      bossCharge: 0,
      bossAlive: true,
      frenzyMode: false,
      teamMode: null,
      teammateCount: 0,
      teamMembers: null,
      // V4 combat state
      heroClass: 'blade_master',
      heroWeaponStar: 0,
      bossVulnerable: false,
      maxMode: false,
      combo: 0,
      orbitWords: [],
      // V7 Word Formation Duel state
      activeWord: '',
      activeSyllables: '',
      typedInput: '',
      hintLevel: 1,
      assistMode: 'guided',
      hintRevealedCount: 0,
      dictationMode: false,
      activeElement: 'fire',
      activeWeaponStatus: 'locked',
      // V9 Boss Syntax Barrier state
      syntaxBarrierActive: false
    };

    this.heroLunge = 0;
    this.heroHurt = 0;
    this.heroCasting = 0;
    this.bossLunge = 0;
    this.bossHurt = 0;
    this.bossKnockback = 0;
    this.formationClashBurst = 0;
    this.formationErrorRecoil = 0;
    this.syntaxBarrierAlpha = 0;
    this.syntaxBarrierShards = [];

    this.shake = 0;
    this.shakeDirX = 0;
    this.shakeDirY = 0;
    this.flashAlpha = 0;
    this.flashColor = '#fbbf24';

    // KOF Hitstop & Slow-Mo & Spotlight
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.spotlightTimer = 0;
    this.comboPop = 0;
    this._lastCombo = 0;
    this._afterimageAccum = 0;
    this._maxLetterAccum = 0;
    this._timers = new Set();

    // VFX queues
    this.particles = [];
    this.letterParticles = [];
    this.keystrokeLetters = [];
    this.forgeLetters = [];
    this.projectiles = [];
    this.letterWaves = [];
    this.slashArcs = [];
    this.screenSlashes = [];
    this.impactFlashes = [];
    this.floatTexts = [];
    this.bilingualFloats = [];
    this.ripples = [];
    this.heroAfterimages = [];
    this.cutIns = [];
    this.letterShieldAura = null;
    this.sentenceBanner = null;
    this.highlightBanner = null;
    this.koEffect = null;

    this.teammateOrbPulse = [0, 0, 0];
    this._assistLane = 0;

    this.stars = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.62,
      r: 0.7 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2
    }));

    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  _schedule(fn, ms) {
    const id = setTimeout(() => {
      this._timers.delete(id);
      fn();
    }, ms);
    this._timers.add(id);
    return id;
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(rect.width || 720));
    const h = Math.max(180, Math.floor(rect.height || 248));
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
  }

  updateState(partial) {
    if (!partial || typeof partial !== 'object') return;
    const prevCombo = this.state.combo || 0;
    Object.assign(this.state, partial);
    const nextCombo = Number(this.state.combo) || 0;
    if (nextCombo >= 2 && nextCombo !== prevCombo) {
      this.comboPop = 1.0;
    }
    this._lastCombo = nextCombo;
  }

  getBossMeta(wave = this.state.wave) {
    return BOSS_THEMES[Math.min(BOSS_THEMES.length - 1, Math.max(0, wave - 1))];
  }

  _getAnchors() {
    const w = this.w || 720;
    const h = this.h || 292;
    const floorY = h * 0.82;
    const heroBaseX = w * 0.175;
    const bossBaseX = w * 0.825;
    const scale = computeStageScale(h);
    const lungeSpanH = Math.min(72, w * 0.105);
    const lungeSpanB = Math.min(62, w * 0.09);
    const hx = heroBaseX + Math.sin(this.heroLunge * Math.PI) * lungeSpanH - this.heroHurt * 14;
    const hy = floorY;
    const bx = bossBaseX - Math.sin(this.bossLunge * Math.PI) * lungeSpanB + this.bossHurt * 12 + this.bossKnockback;
    const by = floorY;
    return { w, h, floorY, scale, heroBaseX, bossBaseX, hx, hy, bx, by };
  }

  triggerFormationBreak() {
    this.formationClashBurst = 1.0;
    this.heroCasting = 1.0;
  }

  triggerFormationRecoil() {
    this.formationErrorRecoil = 1.0;
    this.shake = Math.max(this.shake, 5.5);
    this.shakeDirX = -1;
    this.shakeDirY = 0;
  }

  /**
   * V9: Shatter Boss Syntax Barrier with faceted indigo-gold crystalline shards & shockwave.
   * Supports both (damage, label) positional arguments and ({ damage, label }) object form.
   */
  triggerSyntaxBarrierBreak(damageOrOpts = 0, labelArg = '') {
    let damage = 0;
    let label = '';
    if (damageOrOpts && typeof damageOrOpts === 'object') {
      damage = Number(damageOrOpts.damage) || 0;
      label = String(damageOrOpts.label || damageOrOpts.point || '').trim();
    } else {
      damage = Number(damageOrOpts) || 0;
      label = String(labelArg || '').trim();
    }

    const { w, h, hx, hy, bx, by, scale } = this._getAnchors();
    const barrierX = bx - 50 * scale;
    const barrierY = by - 54 * scale;

    this.state.syntaxBarrierActive = false;
    this.syntaxBarrierAlpha = 0;
    this.heroLunge = 0.95;
    this.bossHurt = 1.3;
    this.bossKnockback = Math.min(36, this.bossKnockback + 24);
    this._triggerHitstop(0.072, 13, 1, -0.2);
    this.flashAlpha = Math.max(this.flashAlpha, 0.34);
    this.flashColor = '#818cf8';

    // Faceted glass-hex shatter shards bursting outward from barrier plane
    const shardColors = ['#818cf8', '#c7d2fe', '#6366f1', '#fde68a', '#f5f3ff'];
    for (let i = 0; i < 20; i++) {
      const ang = -Math.PI * 0.65 + (i / 19) * Math.PI * 1.3 + (Math.random() - 0.5) * 0.25;
      const spd = 120 + Math.random() * 210;
      const syOff = (Math.random() - 0.5) * 76 * scale;
      this.syntaxBarrierShards.push({
        x: barrierX + (Math.random() - 0.5) * 18,
        y: barrierY + syOff,
        vx: Math.cos(ang) * spd + 40,
        vy: Math.sin(ang) * spd - 55,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        size: (6 + Math.random() * 8) * scale,
        sides: i % 3 === 0 ? 6 : 3,
        color: shardColors[i % shardColors.length],
        edge: i % 4 === 0 ? '#fde68a' : '#eef2ff',
        life: 0.65 + Math.random() * 0.38,
        maxLife: 1.03
      });
    }

    // Crisp diagonal break slash & expanding rings
    this.screenSlashes.push({
      x1: Math.max(16, hx + 28),
      y1: Math.min(h - 24, hy - 18),
      x2: Math.min(w - 16, bx + 48),
      y2: Math.max(20, by - 98 * scale),
      color: '#6366f1',
      core: '#eef2ff',
      life: 0.34,
      maxLife: 0.34,
      width: 11
    });

    this.ripples.push(
      { x: barrierX, y: barrierY, radius: 14, expandSpeed: 260, life: 0.52, maxLife: 0.52, color: '#818cf8', lineWidth: 3.4 },
      { x: barrierX, y: barrierY, radius: 8, expandSpeed: 175, life: 0.66, maxLife: 0.66, color: '#fde68a', lineWidth: 2.2 }
    );
    this.spawnBurst(barrierX, barrierY, '#6366f1', '#fde68a', 32, 260);

    const dmgRounded = Math.round(damage);
    if (dmgRounded > 0) {
      this.spawnFloatText(
        `⚡ 破壁 -${dmgRounded}`,
        Math.min(w - 76, Math.max(92, bx - 10)),
        Math.max(84, by - 76 * scale),
        '#fde68a',
        20
      );
    }
    this.triggerHighlightBanner({
      title: '⚡ SYNTAX BREAK · 句法破壁',
      subtitle: label || 'Boss 句法结界粉碎 · 12s 易伤 ×1.35',
      tone: 'indigo'
    });
  }

  _triggerHitstop(duration = 0.065, shakeAmt = 9, dirX = 1, dirY = 0) {
    this.hitstopTimer = Math.max(this.hitstopTimer, duration);
    this.shake = Math.max(this.shake, shakeAmt);
    this.shakeDirX = dirX;
    this.shakeDirY = dirY;
  }

  // ==================== NEW V4 LETTER & KOF/MOBA TRIGGERS ====================

  triggerKeystrokeLetter(char, element = 'fire', isOk = true) {
    const ch = String(char || '').trim().slice(-1).toUpperCase();
    if (!ch) return;
    const { w, h, hx, hy } = this._getAnchors();
    const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.fire;

    if (isOk) {
      this.heroCasting = Math.min(1, this.heroCasting + 0.68);
      const startX = hx + 20;
      const startY = hy - 54 + (Math.random() - 0.5) * 12;
      const targetX = w * 0.43 + (Math.random() - 0.5) * 24;
      const targetY = h * 0.45 + (Math.random() - 0.5) * 20;
      this.keystrokeLetters.push({
        char: ch,
        sx: startX,
        sy: startY,
        tx: targetX,
        ty: targetY,
        ctrlX: (startX + targetX) * 0.5,
        ctrlY: Math.min(startY, targetY) - 28 - Math.random() * 14,
        progress: 0,
        speed: 4.8,
        color: '#ffffff',
        glow: pal.primary,
        secondary: pal.secondary
      });
    } else {
      this.formationErrorRecoil = 1.0;
      // Crimson shatter spark
      const x = w * 0.43;
      const y = h * 0.46;
      this.letterParticles.push({
        char: ch,
        x,
        y,
        vx: (Math.random() - 0.5) * 110,
        vy: -80 - Math.random() * 45,
        rot: (Math.random() - 0.5) * 0.4,
        vrot: (Math.random() - 0.5) * 7,
        size: 16,
        color: '#fda4af',
        glow: '#f43f5e',
        life: 0.46,
        maxLife: 0.46,
        gravity: 340
      });
      this.spawnBurst(x, y, '#f43f5e', '#fecdd3', 10, 145);
    }
  }

  triggerForgeEffect(element = 'fire', wordLabel = '', meaning = '', syllables = '') {
    const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.fire;
    const { hx, hy, scale } = this._getAnchors();
    const targetX = hx + 26 * scale;
    const targetY = hy - 48 * scale;
    this.formationClashBurst = Math.max(this.formationClashBurst, 0.88);
    this.heroCasting = 1.0;

    this.flashAlpha = Math.max(this.flashAlpha, 0.24);
    this.flashColor = pal.secondary;
    this.shake = Math.max(this.shake, 5.5);

    const letters = flattenSyllableLetters(wordLabel, syllables);
    if (letters.length > 0) {
      letters.forEach((item, idx) => {
        const angle = (idx / letters.length) * Math.PI * 2 - Math.PI / 2;
        const radius = 64 + (idx % 2) * 16;
        this.forgeLetters.push({
          char: item.char,
          angle,
          radius,
          tx: targetX,
          ty: targetY,
          progress: 0,
          speed: 2.3 + (idx % 3) * 0.16,
          color: item.color,
          glow: pal.primary,
          size: 16
        });
      });
    }

    this.ripples.push(
      { x: targetX, y: targetY, radius: 10, expandSpeed: 145, life: 0.55, maxLife: 0.55, color: pal.primary, lineWidth: 2.8 },
      { x: targetX, y: targetY, radius: 4, expandSpeed: 98, life: 0.68, maxLife: 0.68, color: pal.secondary, lineWidth: 1.8 }
    );
    this.spawnBurst(targetX, targetY, pal.primary, pal.secondary, 30, 230);

    const displayWord = String(syllables || wordLabel || '').trim();
    if (displayWord) {
      this.bilingualFloats.push({
        x: Math.max(84, hx + 28),
        y: Math.max(48, hy - 96 * scale),
        vy: -24,
        life: 1.65,
        maxLife: 1.65,
        prefix: '⚒️ 阵铸',
        chunks: parseSyllableChunks(wordLabel, syllables),
        meaning: String(meaning || '').trim(),
        damageText: '',
        accent: pal.secondary,
        scale: 0.92
      });
    }
  }

  triggerHeroAttack({
    damage = 40,
    element = 'fire',
    label = '',
    word = '',
    syllables = '',
    meaning = '',
    isCrit = false,
    isRepair = false,
    isCounter = false,
    isDoubleStrike = false,
    combo = 0,
    heroClass = this.state.heroClass || 'blade_master'
  } = {}) {
    if (combo >= 2 && combo !== this.state.combo) {
      this.state.combo = combo;
      this.comboPop = 1.0;
    }

    const launchStrike = (isShadowSecond = false) => {
      const pal = isShadowSecond
        ? { primary: '#22d3ee', secondary: '#fde047', dark: '#0c4a6e' }
        : (ELEMENT_PALETTES[element] || ELEMENT_PALETTES.fire);
      const { hx, hy, bx, by, w } = this._getAnchors();

      this.heroLunge = isShadowSecond ? 0.88 : 1.0;

      // Immediate dash afterimages for KOF speed feel
      const cls = heroClass || this.state.heroClass || 'blade_master';
      const afterColor = isShadowSecond
        ? '#22d3ee'
        : (cls === 'arcane_mage' ? '#c084fc' : cls === 'aegis_knight' ? '#fbbf24' : '#38bdf8');
      for (let i = 0; i < 3; i++) {
        this.heroAfterimages.push({
          x: hx - i * 15,
          y: hy,
          lunge: Math.max(0, this.heroLunge - i * 0.2),
          heroClass: cls,
          color: afterColor,
          life: 0.26 - i * 0.05,
          maxLife: 0.26
        });
      }

      // Hero weapon slash arc
      this.slashArcs.push({
        x: hx + 28,
        y: hy - 48,
        radius: isCrit || isCounter ? 60 : 48,
        startAngle: isShadowSecond ? -1.45 : -1.2,
        endAngle: isShadowSecond ? 1.15 : 1.05,
        color: pal.primary,
        core: pal.secondary,
        life: 0.26,
        maxLife: 0.26,
        flip: isShadowSecond,
        lineWidth: isCrit || isCounter ? 9 : 6.5
      });

      const letters = flattenSyllableLetters(word, syllables);
      const hitX = bx - 10 + (isShadowSecond ? 10 : 0);
      const hitY = by - 54 + (isShadowSecond ? -10 : 0);

      const handleImpact = () => {
        const heavy = isCrit || isCounter || isShadowSecond;
        this.bossHurt = heavy ? 1.15 : 0.85;
        this.bossKnockback = Math.min(34, this.bossKnockback + (heavy ? 18 : 9));
        this._triggerHitstop(heavy ? 0.068 : 0.032, heavy ? 11 : 6, 1, 0);

        // Cross slash star flash at Boss
        this.impactFlashes.push({
          x: hitX,
          y: hitY,
          size: heavy ? 46 : 30,
          angle: isShadowSecond ? -0.55 : 0.48,
          color: pal.primary,
          core: '#ffffff',
          life: 0.24,
          maxLife: 0.24
        });

        this.spawnBurst(hitX, hitY, pal.primary, pal.secondary, heavy ? 32 : 18, heavy ? 280 : 195);

        // Explode the word's letters as spinning glowing particles!
        if (letters.length > 0) {
          letters.forEach((lt, idx) => {
            const spread = -Math.PI * 0.85 + (idx / Math.max(1, letters.length - 1)) * Math.PI * 1.1;
            const spd = 115 + Math.random() * 145;
            this.letterParticles.push({
              char: lt.char,
              x: hitX + (Math.random() - 0.5) * 14,
              y: hitY + (Math.random() - 0.5) * 12,
              vx: Math.cos(spread) * spd + (Math.random() - 0.5) * 45,
              vy: Math.sin(spread) * spd - 60,
              rot: (Math.random() - 0.5) * 0.4,
              vrot: (Math.random() - 0.5) * 6.5,
              size: heavy ? 17 : 14,
              color: lt.color,
              glow: pal.primary,
              life: 0.85 + Math.random() * 0.35,
              maxLife: 1.2,
              gravity: 250
            });
          });
        }

        // Bilingual memory stamp + damage text above Boss (avoid top boss-bar)
        const dmgVal = isShadowSecond ? Math.max(8, Math.round(damage * 0.22)) : Math.round(damage);
        const prefix = isShadowSecond
          ? '⚡ 残影二连 '
          : isCounter
            ? '⚡ 破招 '
            : isRepair
              ? '🔥 淬火 '
              : isCrit
                ? '💥 暴击 '
                : '';

        if (!isShadowSecond && (word || syllables)) {
          const safeX = Math.min(w - 92, Math.max(110, bx - 12));
          const safeY = Math.max(102, by - 64);
          this.bilingualFloats.push({
            x: safeX,
            y: safeY,
            vy: -22,
            life: 1.6,
            maxLife: 1.6,
            prefix: '',
            chunks: parseSyllableChunks(word, syllables),
            meaning: String(meaning || label || '').trim(),
            damageText: `${prefix}-${dmgVal}`,
            damageColor: isCounter ? '#fb7185' : isCrit ? '#fde047' : '#ffffff',
            accent: pal.secondary,
            scale: heavy ? 1.06 : 0.95
          });
        } else {
          this.spawnFloatText(
            `${prefix}-${dmgVal}`,
            Math.min(w - 64, Math.max(88, bx + (isShadowSecond ? -58 : -16))),
            Math.max(96, by - (isShadowSecond ? 14 : 38)),
            isShadowSecond ? '#67e8f9' : isCrit ? '#fde047' : '#ffffff',
            isShadowSecond ? 15.5 : isCrit ? 21 : 17
          );
          if (!isShadowSecond && label) {
            this.spawnFloatText(label, bx - 18, Math.max(94, by - 62), pal.secondary, 13);
          }
        }
      };

      if (letters.length > 0) {
        this.letterWaves.push({
          sx: hx + 32,
          sy: hy - 48,
          tx: hitX,
          ty: hitY,
          arcHeight: isShadowSecond ? -24 : (cls === 'arcane_mage' ? 42 : 24),
          progress: 0,
          speed: isCrit || isShadowSecond ? 4.9 : 4.3,
          letters,
          color: pal.primary,
          glow: pal.secondary,
          isCrit: isCrit || isCounter,
          isShadow: isShadowSecond,
          onHit: handleImpact
        });
      } else {
        // Fallback if called without word string (full backward compatibility)
        this.projectiles.push({
          x: hx + 30,
          y: hy - 46,
          tx: hitX,
          ty: hitY,
          progress: 0,
          speed: isCrit ? 4.6 : 5.2,
          color: pal.primary,
          glow: pal.secondary,
          size: isCrit ? 14 : 10,
          arcHeight: 24,
          onHit: handleImpact
        });
      }
    };

    launchStrike(false);
    if (isDoubleStrike) {
      this._schedule(() => launchStrike(true), 90);
    }
  }

  triggerCounterParry({ word = '', syllables = '', meaning = '', damage = 0, element = 'lightning' } = {}) {
    const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.lightning;
    const { w, h, hx, hy, bx, by } = this._getAnchors();

    // KOF dramatic spotlight + hitstop + knockback
    this.spotlightTimer = 0.62;
    this._triggerHitstop(0.085, 16, 1, -0.35);
    this.flashAlpha = 0.48;
    this.flashColor = '#fef08a';
    this.heroLunge = 1.0;
    this.bossHurt = 1.4;
    this.bossKnockback = 36;

    // Cross-screen lightning diagonal sword cut
    this.screenSlashes.push({
      x1: Math.max(12, hx - 40),
      y1: Math.min(h - 32, hy + 18),
      x2: Math.min(w - 12, bx + 90),
      y2: Math.max(20, by - 95),
      color: pal.primary,
      core: '#ffffff',
      life: 0.42,
      maxLife: 0.42,
      width: 14
    });
    this.screenSlashes.push({
      x1: Math.max(12, bx - 85),
      y1: Math.max(20, by - 78),
      x2: Math.min(w - 12, bx + 78),
      y2: Math.min(h - 32, by + 46),
      color: '#f43f5e',
      core: '#fef08a',
      life: 0.36,
      maxLife: 0.36,
      width: 9
    });

    // Expanding shockwave rings
    this.ripples.push(
      { x: bx, y: by - 22, radius: 14, expandSpeed: 280, life: 0.55, maxLife: 0.55, color: '#fef08a', lineWidth: 3.5 },
      { x: bx, y: by - 22, radius: 8, expandSpeed: 195, life: 0.68, maxLife: 0.68, color: '#f43f5e', lineWidth: 2.5 }
    );

    // Letter ring radial shockwave
    const letters = flattenSyllableLetters(word || 'COUNTER', syllables);
    letters.forEach((lt, idx) => {
      const ang = (idx / Math.max(1, letters.length)) * Math.PI * 2;
      const spd = 155 + (idx % 2) * 35;
      this.letterParticles.push({
        char: lt.char,
        x: bx,
        y: by - 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        rot: 0,
        vrot: (idx % 2 === 0 ? 1 : -1) * 5.2,
        size: 18,
        color: '#fef08a',
        glow: '#f43f5e',
        life: 1.05,
        maxLife: 1.05,
        gravity: 110
      });
    });

    this.spawnBurst(bx, by - 24, '#f43f5e', '#fef08a', 42, 310);

    // Bilingual Counter stamp
    if (word || damage > 0) {
      this.bilingualFloats.push({
        x: Math.min(w - 92, Math.max(110, bx - 10)),
        y: Math.max(102, by - 68),
        vy: -20,
        life: 1.75,
        maxLife: 1.75,
        prefix: '⚡ COUNTER!',
        chunks: parseSyllableChunks(word, syllables),
        meaning: String(meaning || '').trim(),
        damageText: damage > 0 ? `💥 -${Math.round(damage)}` : '',
        damageColor: '#fde047',
        accent: '#fb7185',
        scale: 1.12
      });
    }

    const sub = syllables || word
      ? `${String(syllables || word).toUpperCase()}${meaning ? ' · ' + meaning : ''}`
      : '精准打断敌方蓄力重击！';
    this.triggerHighlightBanner({
      title: 'COUNTER! 破招打断',
      subtitle: sub,
      tone: 'crimson'
    });
  }

  triggerMaxBurst({ heroClass = this.state.heroClass || 'blade_master', word = '' } = {}) {
    const { hx, hy, floorY } = this._getAnchors();
    this.flashAlpha = 0.52;
    this.flashColor = '#fbbf24';
    this._triggerHitstop(0.075, 14, 0, -1);

    // Molten gold-crimson shockwave rings at Hero's feet
    this.ripples.push(
      { x: hx, y: floorY - 6, radius: 14, expandSpeed: 310, life: 0.65, maxLife: 0.65, color: '#fbbf24', lineWidth: 4.2 },
      { x: hx, y: floorY - 6, radius: 10, expandSpeed: 225, life: 0.80, maxLife: 0.80, color: '#f43f5e', lineWidth: 3.0 },
      { x: hx, y: hy - 20, radius: 16, expandSpeed: 185, life: 0.58, maxLife: 0.58, color: '#fef08a', lineWidth: 2.2 }
    );

    // 26 English letters spiraling skyward!
    const emphasis = String(word || '').toUpperCase();
    for (let i = 0; i < 26; i++) {
      const ch = ALPHABET[i];
      const ang = (i / 26) * Math.PI * 4;
      const r = 18 + (i % 5) * 11;
      const isSpecial = emphasis.includes(ch);
      this.letterParticles.push({
        char: ch,
        x: hx + Math.cos(ang) * r,
        y: floorY - 8 - (i % 4) * 6,
        vx: Math.cos(ang) * (58 + (i % 3) * 18),
        vy: -135 - Math.random() * 145,
        rot: (Math.random() - 0.5) * 0.4,
        vrot: (i % 2 === 0 ? 1 : -1) * 3.8,
        size: isSpecial ? 19 : 13 + (i % 3) * 2,
        color: isSpecial ? '#ffffff' : (i % 2 === 0 ? '#fde047' : '#fb923c'),
        glow: i % 2 === 0 ? '#f97316' : '#f43f5e',
        life: 0.95 + Math.random() * 0.45,
        maxLife: 1.4,
        gravity: -40 // rises upward like KOF MAX flames!
      });
    }

    this.spawnBurst(hx, hy - 18, '#f97316', '#fde047', 46, 290);

    const clsLabel = heroClass === 'arcane_mage'
      ? '星咏觉醒'
      : heroClass === 'aegis_knight'
        ? '圣辉霸体'
        : '剑圣爆气';
    this.triggerHighlightBanner({
      title: '🔥 MAX 词魂爆气!',
      subtitle: word ? `${clsLabel} · ${String(word).toUpperCase()} 战意沸腾` : `${clsLabel} · 全伤害飙升 · 武器耐久冻结`,
      tone: 'gold'
    });
  }

  triggerGrammarUltimate(skillKind, value, label, extraText = '') {
    const { w, h, hx, hy, bx, by } = this._getAnchors();
    const cleanExtra = String(extraText || '').trim();

    if (skillKind === 'fix') {
      // Syntactic Aegis: Orbiting English-letter sacred shield ring around Hero + green heal ripples
      this.flashAlpha = 0.30;
      this.flashColor = '#34d399';
      this.ripples.push(
        { x: hx, y: hy - 20, radius: 14, expandSpeed: 145, life: 0.72, maxLife: 0.72, color: '#10b981', lineWidth: 3.2 },
        { x: hx, y: hy - 20, radius: 8, expandSpeed: 98, life: 0.92, maxLife: 0.92, color: '#a7f3d0', lineWidth: 2.0 }
      );
      this.spawnBurst(hx, hy - 18, '#10b981', '#a7f3d0', 34, 215);

      const shieldChars = (cleanExtra || 'SYNTAX SHIELD')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 18)
        .split('');
      this.letterShieldAura = {
        chars: shieldChars.length > 0 ? shieldChars : 'AEGIS'.split(''),
        text: cleanExtra,
        life: 3.2,
        maxLife: 3.2
      };

      this.spawnFloatText(`🛡️ ${label}`, Math.max(76, hx + 6), Math.max(96, hy - 68), '#6ee7b7', 16);
      if (cleanExtra) {
        this.spawnFloatText(cleanExtra, Math.max(88, hx + 12), Math.max(114, hy - 48), '#ecfdf5', 12.5);
      }
      return;
    }

    if (skillKind === 'fill') {
      // Instant Slash: Anime diagonal cut-in + giant English word-blade waves slashing across Boss
      this.flashAlpha = 0.40;
      this.flashColor = '#38bdf8';
      this._triggerHitstop(0.072, 13, 1, 0);
      this.heroLunge = 1.0;
      this.bossHurt = 1.25;
      this.bossKnockback = 24;

      this.cutIns.push({
        title: `⚡ ${label || '瞬息连斩'}`,
        sub: cleanExtra ? cleanExtra.toUpperCase() : 'GRAMMAR SLASH',
        color: '#0284c7',
        accent: '#67e8f9',
        life: 1.05,
        maxLife: 1.05
      });

      // Giant cross-stage diagonal slash beams
      this.screenSlashes.push(
        { x1: hx + 10, y1: hy - 10, x2: Math.min(w - 16, bx + 85), y2: Math.max(24, by - 78), color: '#38bdf8', core: '#ffffff', life: 0.36, maxLife: 0.36, width: 13 },
        { x1: Math.max(20, bx - 90), y1: Math.max(24, by - 66), x2: Math.min(w - 16, bx + 70), y2: Math.min(h - 32, by + 32), color: '#22d3ee', core: '#e0f2fe', life: 0.32, maxLife: 0.32, width: 9 }
      );

      const letters = flattenSyllableLetters(cleanExtra || 'SLASH');
      for (let waveIdx = 0; waveIdx < 2; waveIdx++) {
        this._schedule(() => {
          this.letterWaves.push({
            sx: hx + 22,
            sy: hy - 22 + (waveIdx === 0 ? -12 : 12),
            tx: bx,
            ty: by - 20 + (waveIdx === 0 ? -10 : 8),
            arcHeight: waveIdx === 0 ? 32 : -22,
            progress: 0,
            speed: 5.1,
            letters: letters.length ? letters : flattenSyllableLetters('SLASH'),
            color: '#38bdf8',
            glow: '#bae6fd',
            isCrit: true,
            onHit: waveIdx === 0 ? () => {
              this.spawnBurst(bx, by - 20, '#38bdf8', '#e0f2fe', 42, 300);
              this.spawnFloatText(`⚡ ${label} -${value}`, Math.min(w - 78, bx), Math.max(98, by - 60), '#fde047', 21);
              if (cleanExtra) {
                this.spawnFloatText(cleanExtra.toUpperCase(), Math.min(w - 78, bx), Math.max(118, by - 82), '#bae6fd', 14);
              }
            } : () => {
              this.spawnBurst(bx + 12, by - 14, '#22d3ee', '#ffffff', 22, 220);
            }
          });
        }, waveIdx * 95);
      }
      return;
    }

    // 'order' (词句天罚): Purple-gold full-screen Cut-in + sentence word-meteors raining from sky + bottom golden sentence glow
    const color = '#a855f7';
    const sec = '#f0abfc';
    this.flashAlpha = 0.46;
    this.flashColor = color;
    this._triggerHitstop(0.085, 16, 0, 1);
    this.bossHurt = 1.4;
    this.bossKnockback = 28;

    this.cutIns.push({
      title: `☄️ ${label || '词句天罚'}`,
      sub: cleanExtra ? cleanExtra : 'SYNTAX METEOR JUDGMENT',
      color: '#6b21a8',
      accent: '#fde047',
      life: 1.25,
      maxLife: 1.25
    });

    const words = cleanExtra
      ? cleanExtra.split(/\s+/).filter(Boolean).slice(0, 7)
      : ['LEXI', 'BLADE', 'POWER', 'STRIKE', 'VICTORY'];

    words.forEach((wordChunk, i) => {
      const meteorX = bx - 165 + i * (210 / Math.max(1, words.length - 1));
      this.projectiles.push({
        x: meteorX,
        y: -26 - i * 32,
        tx: bx + (Math.random() - 0.5) * 48,
        ty: by - 14 + (Math.random() - 0.5) * 26,
        progress: 0,
        speed: 2.8 + i * 0.22,
        color,
        glow: i % 2 === 0 ? '#fde047' : sec,
        size: 16,
        arcHeight: 8,
        meteorLabel: wordChunk.toUpperCase(),
        onHit: () => {
          this.shake = Math.max(this.shake, 11);
          this.bossHurt = Math.max(this.bossHurt, 0.9);
          this.spawnBurst(bx + (Math.random() - 0.5) * 32, by - 18, color, '#fde047', i === 0 ? 48 : 20, i === 0 ? 320 : 210);
          // Explode chunk letters
          for (const ch of wordChunk.toUpperCase().slice(0, 6)) {
            if (!/[A-Z0-9]/.test(ch)) continue;
            const ang = Math.random() * Math.PI * 2;
            const spd = 95 + Math.random() * 140;
            this.letterParticles.push({
              char: ch,
              x: bx,
              y: by - 20,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 65,
              rot: 0,
              vrot: (Math.random() - 0.5) * 6,
              size: 15,
              color: '#fde047',
              glow: '#a855f7',
              life: 0.9,
              maxLife: 0.9,
              gravity: 240
            });
          }
          if (i === 0) {
            this.spawnFloatText(`☄️ ${label} -${value}`, Math.min(w - 86, bx), Math.max(98, by - 64), '#fde047', 22);
          }
        }
      });
    });

    if (cleanExtra) {
      this.sentenceBanner = {
        text: cleanExtra,
        life: 2.7,
        maxLife: 2.7
      };
    }
  }

  triggerHighlightBanner({ title = '', subtitle = '', tone = 'gold' } = {}) {
    if (!title) return;
    this.highlightBanner = {
      title: String(title),
      subtitle: String(subtitle || ''),
      tone: BANNER_TONES[tone] ? tone : 'gold',
      elapsed: 0,
      enterDur: 0.22,
      holdDur: 1.50,
      exitDur: 0.35
    };
  }

  triggerKO() {
    const { bx, by } = this._getAnchors();
    this.flashAlpha = 0.85;
    this.flashColor = '#ffffff';
    this.slowMoTimer = 1.15;
    this.shake = 18;
    this.shakeDirX = 0;
    this.shakeDirY = 1;
    this.bossHurt = 1.5;
    this.bossKnockback = 44;

    this.ripples.push(
      { x: bx, y: by - 24, radius: 12, expandSpeed: 360, life: 0.85, maxLife: 0.85, color: '#ffffff', lineWidth: 5 },
      { x: bx, y: by - 24, radius: 8, expandSpeed: 240, life: 1.0, maxLife: 1.0, color: '#fbbf24', lineWidth: 3.5 }
    );
    this.spawnBurst(bx, by - 24, '#fbbf24', '#ffffff', 54, 340);

    this.koEffect = {
      elapsed: 0,
      duration: 2.2
    };
  }

  // ==================== TEAMMATE & BOSS METHODS (PRESERVED) ====================

  resolveTeammatePalette(element = 'ice') {
    if (element === 'cyan') {
      return {
        primary: '#22d3ee',
        secondary: '#cffafe',
        glow: 'rgba(34, 211, 238, 0.55)'
      };
    }
    return ELEMENT_PALETTES[element] || {
      primary: '#38bdf8',
      secondary: '#e0f2fe',
      glow: 'rgba(56, 189, 248, 0.55)'
    };
  }

  triggerTeammateAssist({ memberName = '队友', element = 'ice', damage = 0, label = '', isShield = false, isCheer = false } = {}) {
    const name = String(memberName || '队友').trim() || '队友';
    const lane = this._assistLane % 3;
    this._assistLane = (this._assistLane + 1) % 3;
    this.teammateOrbPulse[lane] = 1.0;

    const { w, h, hx, hy, bx, by } = this._getAnchors();

    if (isShield || isCheer) {
      const mainColor = isShield ? '#34d399' : '#38bdf8';
      const secColor = isShield ? '#a7f3d0' : '#fde68a';
      this.ripples.push(
        { x: hx, y: hy - 18, radius: 16, expandSpeed: 105, life: 0.68, maxLife: 0.68, color: mainColor, lineWidth: 2.6 },
        { x: hx, y: hy - 18, radius: 8, expandSpeed: 72, life: 0.88, maxLife: 0.88, color: secColor, lineWidth: 1.8 }
      );
      this.spawnBurst(hx, hy - 14, mainColor, secColor, 16, 130);
      this.flashAlpha = Math.max(this.flashAlpha, 0.14);
      this.flashColor = mainColor;

      const text = isShield
        ? `🤝 ${name} 支援圣盾!`
        : (label && label.length <= 12 ? `📣 ${name} ${label}` : `📣 ${name} 鼓舞全队!`);
      this.spawnFloatText(text, Math.max(72, hx - 4), Math.max(96, hy - 72 - lane * 14), isShield ? '#6ee7b7' : '#7dd3fc', 14);
    }

    const dmg = Math.max(0, Math.round(Number(damage) || 0));
    if (dmg > 0) {
      const pal = this.resolveTeammatePalette(element);
      const sx = Math.max(22, Math.min(w * (0.14 + lane * 0.03), hx - 54));
      const sy = h * (0.36 + lane * 0.065);
      const hitX = bx - 4 + (lane - 1) * 14;
      const hitY = by - 16 + lane * 7;

      this.projectiles.push({
        x: sx,
        y: sy,
        tx: hitX,
        ty: hitY,
        progress: 0,
        speed: 3.85,
        color: pal.primary,
        glow: pal.secondary,
        size: 7.5,
        arcHeight: 44 + lane * 10,
        isTeammate: true,
        onHit: () => {
          this.bossHurt = Math.max(this.bossHurt, 0.45);
          this.shake = Math.max(this.shake, 3);
          this.spawnBurst(hitX, hitY, pal.primary, '#cffafe', 12, 145);
          const textX = Math.min(w - 68, bx + 26 + (lane - 1) * 12);
          const textY = Math.max(96, by - 56 - lane * 15);
          this.spawnFloatText(`🤝 ${name} -${dmg}`, textX, textY, '#67e8f9', 14);
        }
      });
    }
  }

  triggerBossAttack(damage, blocked = false) {
    const { hx, hy, bx, by } = this._getAnchors();

    this.bossLunge = 1.0;
    this.projectiles.push({
      x: bx - 30,
      y: by - 52,
      tx: hx + 14,
      ty: hy - 48,
      progress: 0,
      speed: 4.5,
      color: '#f43f5e',
      glow: '#fda4af',
      size: 13,
      arcHeight: 22,
      onHit: () => {
        if (blocked) {
          this.spawnBurst(hx + 22, hy - 48, '#38bdf8', '#e0f2fe', 26, 185);
          this.ripples.push({ x: hx + 14, y: hy - 48, radius: 14, expandSpeed: 135, life: 0.5, maxLife: 0.5, color: '#38bdf8', lineWidth: 3 });
          this.spawnFloatText('🛡️ 圣盾格挡!', hx, Math.max(46, hy - 96), '#7dd3fc', 17);
        } else {
          this.heroHurt = 1.0;
          this._triggerHitstop(0.05, 10, -1, 0);
          this.spawnBurst(hx, hy - 48, '#f43f5e', '#fecdd3', 26, 205);
          this.spawnFloatText(`-${damage}`, hx, Math.max(46, hy - 92), '#fb7185', 20);
        }
      }
    });
  }

  spawnBurst(x, y, c1, c2, count = 20, speed = 200) {
    const cap = Math.max(0, 260 - this.particles.length);
    const n = Math.min(count, cap);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.25 + Math.random() * 0.75) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.42 + Math.random() * 0.45,
        maxLife: 0.87,
        size: 2.0 + Math.random() * 3.6,
        color: i % 2 === 0 ? c1 : c2
      });
    }
  }

  spawnFloatText(text, x, y, color = '#fff', size = 16) {
    this.floatTexts.push({
      text, x, y,
      vy: -40,
      life: 1.2,
      maxLife: 1.2,
      color,
      size
    });
  }

  // ==================== LOOP LIFECYCLE ====================

  start() {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    this._timers.forEach(id => clearTimeout(id));
    this._timers.clear();
    window.removeEventListener('resize', this._onResize);
  }

  // ==================== UPDATE SIMULATION ====================

  update(rawDt) {
    // Slow-motion for KO finish
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.28;
    }

    // KOF Hitstop freezes combatant motion while sparks/flashes still breathe
    let entityDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      entityDt = dt * 0.08;
    }

    this.elapsed += entityDt;

    this.heroLunge = Math.max(0, this.heroLunge - entityDt * 4.0);
    this.heroHurt = Math.max(0, this.heroHurt - entityDt * 3.6);
    this.heroCasting = Math.max(0, this.heroCasting - rawDt * 2.4);
    this.bossLunge = Math.max(0, this.bossLunge - entityDt * 3.8);
    this.bossHurt = Math.max(0, this.bossHurt - entityDt * 3.2);
    this.bossKnockback = Math.max(0, this.bossKnockback - entityDt * 68);
    this.formationClashBurst = Math.max(0, this.formationClashBurst - rawDt * 1.9);
    this.formationErrorRecoil = Math.max(0, this.formationErrorRecoil - rawDt * 2.6);
    const barrierTarget = (this.state.syntaxBarrierActive && this.state.bossAlive) ? 1 : 0;
    this.syntaxBarrierAlpha += (barrierTarget - this.syntaxBarrierAlpha) * Math.min(1, rawDt * 6.5);
    this.shake = Math.max(0, this.shake - rawDt * 28);
    this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 1.8);
    this.spotlightTimer = Math.max(0, this.spotlightTimer - rawDt);
    this.comboPop = Math.max(0, this.comboPop - rawDt * 4.5);

    // Record hero afterimages during lunge or MAX mode
    if (this.heroLunge > 0.22 || this.state.maxMode) {
      this._afterimageAccum += entityDt;
      if (this._afterimageAccum >= 0.032) {
        this._afterimageAccum = 0;
        const { hx, hy } = this._getAnchors();
        const cls = this.state.heroClass || 'blade_master';
        const col = this.state.maxMode
          ? '#fb923c'
          : cls === 'arcane_mage' ? '#c084fc' : cls === 'aegis_knight' ? '#fbbf24' : '#38bdf8';
        this.heroAfterimages.push({
          x: hx,
          y: hy,
          lunge: this.heroLunge,
          heroClass: cls,
          color: col,
          life: 0.22,
          maxLife: 0.22
        });
        if (this.heroAfterimages.length > 5) {
          this.heroAfterimages.shift();
        }
      }
    }

    // Continuous MAX mode spiraling glowing letters & embers around Hero
    if (this.state.maxMode) {
      this._maxLetterAccum += rawDt;
      if (this._maxLetterAccum >= 0.14) {
        this._maxLetterAccum = 0;
        const { hx, floorY } = this._getAnchors();
        const ch = ALPHABET[Math.floor(Math.random() * 26)];
        const side = (Math.random() - 0.5) * 44;
        this.letterParticles.push({
          char: ch,
          x: hx + side,
          y: floorY - 4,
          vx: -side * 0.4,
          vy: -72 - Math.random() * 48,
          rot: 0,
          vrot: (Math.random() - 0.5) * 2.5,
          size: 11 + Math.random() * 4,
          color: Math.random() > 0.45 ? '#fde047' : '#fb923c',
          glow: '#ef4444',
          life: 0.85,
          maxLife: 0.85,
          gravity: -25
        });
      }
    }

    for (let i = 0; i < this.teammateOrbPulse.length; i++) {
      this.teammateOrbPulse[i] = Math.max(0, this.teammateOrbPulse[i] - rawDt * 2.2);
    }

    // Update hero afterimages
    for (let i = this.heroAfterimages.length - 1; i >= 0; i--) {
      this.heroAfterimages[i].life -= rawDt;
      if (this.heroAfterimages[i].life <= 0) this.heroAfterimages.splice(i, 1);
    }

    // Update keystroke charging letters
    for (let i = this.keystrokeLetters.length - 1; i >= 0; i--) {
      const kl = this.keystrokeLetters[i];
      kl.progress += rawDt * kl.speed;
      if (kl.progress >= 1) {
        this.spawnBurst(kl.tx, kl.ty, kl.glow, kl.secondary, 5, 90);
        this.keystrokeLetters.splice(i, 1);
      }
    }

    // Update forge converging letters
    for (let i = this.forgeLetters.length - 1; i >= 0; i--) {
      const fl = this.forgeLetters[i];
      fl.progress += rawDt * fl.speed;
      if (fl.progress >= 1) {
        this.spawnBurst(fl.tx, fl.ty, fl.glow, '#ffffff', 4, 110);
        this.forgeLetters.splice(i, 1);
      }
    }

    // Update slash arcs, screen slashes, impact flashes, cut-ins
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= rawDt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.screenSlashes.length - 1; i >= 0; i--) {
      this.screenSlashes[i].life -= rawDt;
      if (this.screenSlashes[i].life <= 0) this.screenSlashes.splice(i, 1);
    }
    for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
      this.impactFlashes[i].life -= rawDt;
      if (this.impactFlashes[i].life <= 0) this.impactFlashes.splice(i, 1);
    }
    for (let i = this.cutIns.length - 1; i >= 0; i--) {
      this.cutIns[i].life -= rawDt;
      if (this.cutIns[i].life <= 0) this.cutIns.splice(i, 1);
    }
    for (let i = this.syntaxBarrierShards.length - 1; i >= 0; i--) {
      const sh = this.syntaxBarrierShards[i];
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 320 * dt;
      sh.rot += sh.vrot * dt;
      sh.life -= dt;
      if (sh.life <= 0) this.syntaxBarrierShards.splice(i, 1);
    }

    if (this.letterShieldAura) {
      this.letterShieldAura.life -= rawDt;
      if (this.letterShieldAura.life <= 0) this.letterShieldAura = null;
    }

    if (this.sentenceBanner) {
      this.sentenceBanner.life -= rawDt;
      if (this.sentenceBanner.life <= 0) this.sentenceBanner = null;
    }

    if (this.highlightBanner) {
      this.highlightBanner.elapsed += rawDt;
      const total = this.highlightBanner.enterDur + this.highlightBanner.holdDur + this.highlightBanner.exitDur;
      if (this.highlightBanner.elapsed >= total) this.highlightBanner = null;
    }

    if (this.koEffect) {
      this.koEffect.elapsed += rawDt;
      if (this.koEffect.elapsed >= this.koEffect.duration) this.koEffect = null;
    }

    // Update ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.life -= dt;
      rp.radius += rp.expandSpeed * dt;
      if (rp.life <= 0) this.ripples.splice(i, 1);
    }

    // Update letter attack waves
    for (let i = this.letterWaves.length - 1; i >= 0; i--) {
      const lw = this.letterWaves[i];
      lw.progress += entityDt * lw.speed;
      const t = Math.min(1, lw.progress);
      const cx = lw.sx + (lw.tx - lw.sx) * t;
      const cy = lw.sy + (lw.ty - lw.sy) * t - Math.sin(t * Math.PI) * lw.arcHeight;
      if (Math.random() < 0.65 && this.particles.length < 240) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 45,
          vy: (Math.random() - 0.5) * 45,
          life: 0.24,
          maxLife: 0.24,
          size: lw.isCrit ? 2.8 : 2.1,
          color: lw.glow
        });
      }
      if (lw.progress >= 1) {
        if (lw.onHit) lw.onHit();
        this.letterWaves.splice(i, 1);
      }
    }

    // Update standard / teammate / meteor projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += entityDt * p.speed;
      const t = Math.min(1, p.progress);
      const arc = p.arcHeight ?? 26;
      const cx = p.x + (p.tx - p.x) * t;
      const cy = p.y + (p.ty - p.y) * t - Math.sin(t * Math.PI) * arc;
      if (Math.random() < (p.isTeammate ? 0.55 : 0.72) && this.particles.length < 240) {
        this.particles.push({
          x: cx, y: cy,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          life: 0.25,
          maxLife: 0.25,
          size: p.isTeammate ? 2.0 : 2.6,
          color: p.glow
        });
      }
      if (p.progress >= 1) {
        if (p.onHit) p.onHit();
        this.projectiles.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Update spinning letter particles
    for (let i = this.letterParticles.length - 1; i >= 0; i--) {
      const lp = this.letterParticles[i];
      lp.x += lp.vx * dt;
      lp.y += lp.vy * dt;
      lp.vy += (lp.gravity ?? 240) * dt;
      lp.rot += lp.vrot * dt;
      lp.life -= dt;
      if (lp.life <= 0) this.letterParticles.splice(i, 1);
    }

    // Update floating texts & bilingual stamps
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.y += ft.vy * rawDt;
      ft.vy *= 0.95;
      ft.life -= rawDt;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
    for (let i = this.bilingualFloats.length - 1; i >= 0; i--) {
      const bf = this.bilingualFloats[i];
      bf.y += bf.vy * rawDt;
      bf.vy *= 0.94;
      bf.life -= rawDt;
      if (bf.life <= 0) this.bilingualFloats.splice(i, 1);
    }
  }

  // ==================== DRAWING SUBSYSTEMS ====================

  drawHeroWeapon(ctx, x, y, type, element, star = 0) {
    const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.fire;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32 + Math.sin(this.elapsed * 3.6) * 0.06 + this.heroLunge * 0.98);

    // Weapon Star-Tier Evolution Aura (1★ Cyan, 2★ Gold, 3★ Mythic Purple-Gold)
    if (star >= 1) {
      const auraColor = star >= 3 ? '#c084fc' : star === 2 ? '#fbbf24' : '#38bdf8';
      const auraSec = star >= 3 ? '#fde047' : star === 2 ? '#fef08a' : '#bae6fd';
      ctx.save();
      ctx.globalAlpha = 0.28 + 0.14 * Math.sin(this.elapsed * 6);
      const grad = ctx.createRadialGradient(0, -18, 2, 0, -18, 22 + star * 6);
      grad.addColorStop(0, auraSec);
      grad.addColorStop(0.55, auraColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -18, 22 + star * 6, 0, Math.PI * 2);
      ctx.fill();

      if (star >= 2) {
        // Orbiting star glints
        const count = star >= 3 ? 4 : 2;
        for (let i = 0; i < count; i++) {
          const ang = this.elapsed * (star >= 3 ? 3.2 : 2.1) + (i * Math.PI * 2) / count;
          const sx = Math.cos(ang) * (14 + star * 2);
          const sy = -18 + Math.sin(ang) * (18 + star * 2);
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = i % 2 === 0 ? auraSec : auraColor;
          ctx.beginPath();
          ctx.arc(sx, sy, star >= 3 ? 2.6 : 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    ctx.shadowColor = star >= 3 ? '#e879f9' : star === 2 ? '#fbbf24' : pal.primary;
    ctx.shadowBlur = 12 + star * 5;

    if (type === 'shield') {
      ctx.fillStyle = pal.primary;
      ctx.strokeStyle = star >= 2 ? '#fde047' : pal.secondary;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(16, -15);
      ctx.lineTo(14, 6);
      ctx.lineTo(0, 18);
      ctx.lineTo(-14, 6);
      ctx.lineTo(-16, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (type === 'bow') {
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -8, 22, -Math.PI * 0.6, Math.PI * 0.6);
      ctx.stroke();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-6, -28);
      ctx.lineTo(-6, 12);
      ctx.stroke();
    } else if (type === 'staff') {
      ctx.strokeStyle = '#d6b48c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -34);
      ctx.stroke();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(0, -39, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = star >= 3 ? '#fde047' : pal.primary;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (type === 'grimoire') {
      ctx.fillStyle = pal.dark;
      ctx.strokeStyle = star >= 2 ? '#fde047' : pal.secondary;
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -24, 22, 28);
      ctx.strokeRect(-10, -24, 22, 28);
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(1, -10, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Blade / Spear / Axe / Scythe / Hammer / Daggers
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -10);
      ctx.stroke();

      // Crossguard
      ctx.strokeStyle = star >= 2 ? '#fbbf24' : pal.secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, -8);
      ctx.stroke();

      ctx.fillStyle = pal.primary;
      ctx.strokeStyle = star >= 3 ? '#fef08a' : pal.secondary;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (type === 'axe' || type === 'hammer') {
        ctx.roundRect(-12, -36, 24, 17, 4);
      } else if (type === 'scythe') {
        ctx.moveTo(0, -38);
        ctx.quadraticCurveTo(28, -36, 30, -14);
        ctx.quadraticCurveTo(17, -25, 0, -25);
      } else {
        ctx.moveTo(-5.5, -8);
        ctx.lineTo(0, -47);
        ctx.lineTo(5.5, -8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular edge core
      if (type !== 'axe' && type !== 'hammer' && type !== 'scythe') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(0, -43);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawHeroSprite(ctx, x, y, heroClass, lunge, isAfterimage = false, tintColor = null) {
    ctx.save();
    ctx.translate(x, y);
    const lean = lunge * 0.22 + (heroClass === 'blade_master' ? 0.08 : 0);
    ctx.rotate(lean);

    if (isAfterimage) {
      ctx.shadowColor = tintColor || '#38bdf8';
      ctx.shadowBlur = 10;
    }

    if (heroClass === 'arcane_mage') {
      // --- 星咏魔导 (Arcane Mage) ---
      // Rotating arcane star-ring behind back
      if (!isAfterimage) {
        ctx.save();
        ctx.translate(-4, -26);
        ctx.rotate(this.elapsed * 0.9);
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.58)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e879f9';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 26, Math.sin(a) * 26, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Flowing purple-gold robe cloak
      ctx.fillStyle = isAfterimage ? tintColor : '#4c1d95';
      ctx.strokeStyle = isAfterimage ? tintColor : '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, -28);
      ctx.lineTo(-24 - Math.sin(this.elapsed * 4.5) * 3, 9);
      ctx.lineTo(14, 9);
      ctx.lineTo(11, -28);
      ctx.closePath();
      ctx.fill();
      if (!isAfterimage) ctx.stroke();

      // Inner gold rune sash
      if (!isAfterimage) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-3, -24, 6, 30);
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(0, -16, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hooded head & arcane circlet
      ctx.fillStyle = isAfterimage ? tintColor : '#3b0764';
      ctx.beginPath();
      ctx.arc(0, -43, 13.5, 0, Math.PI * 2);
      ctx.fill();
      if (!isAfterimage) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(3, -43, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e879f9';
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 8;
        ctx.fillRect(3, -45, 6, 3);
        ctx.shadowBlur = 0;
        // Pointed mage crown/tip
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-4, -55);
        ctx.lineTo(3, -63);
        ctx.lineTo(8, -53);
        ctx.closePath();
        ctx.fill();
      }
    } else if (heroClass === 'aegis_knight') {
      // --- 圣辉守卫 (Aegis Knight) ---
      // Radiant holy light wings when lunging or shielded
      if (!isAfterimage && (lunge > 0.1 || this.state.heroShield > 0 || this.state.maxMode)) {
        ctx.save();
        ctx.globalAlpha = 0.48 + 0.2 * Math.sin(this.elapsed * 7);
        ctx.fillStyle = '#fde68a';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(-10, -28);
        ctx.quadraticCurveTo(-40, -52, -46, -24);
        ctx.quadraticCurveTo(-30, -20, -10, -14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Broad royal gold-white cape
      ctx.fillStyle = isAfterimage ? tintColor : '#b45309';
      ctx.beginPath();
      ctx.moveTo(-14, -30);
      ctx.lineTo(-32 - Math.sin(this.elapsed * 3.8) * 3, 10);
      ctx.lineTo(-2, 8);
      ctx.closePath();
      ctx.fill();

      // Heavy paladin plate torso
      ctx.fillStyle = isAfterimage ? tintColor : '#f1f5f9';
      ctx.strokeStyle = isAfterimage ? tintColor : '#f59e0b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-16, -32, 32, 37, 7);
      ctx.fill();
      if (!isAfterimage) ctx.stroke();

      if (!isAfterimage) {
        // Golden pauldrons & chest crest
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(-14, -27, 7.5, 0, Math.PI * 2);
        ctx.arc(14, -27, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(6, -15);
        ctx.lineTo(0, -6);
        ctx.lineTo(-6, -15);
        ctx.closePath();
        ctx.fill();
      }

      // Knight helmet with plume
      ctx.fillStyle = isAfterimage ? tintColor : '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -45, 13.5, 0, Math.PI * 2);
      ctx.fill();
      if (!isAfterimage) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-4, -58);
        ctx.quadraticCurveTo(-18, -64, -22, -46);
        ctx.quadraticCurveTo(-11, -50, 2, -55);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(2, -48, 10, 5);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(5, -47, 5, 3);
      }
    } else {
      // --- 疾风剑圣 (Blade Master - Default) ---
      // Flowing crimson scarf ribbons
      const wave1 = Math.sin(this.elapsed * 8.5) * 5;
      const wave2 = Math.cos(this.elapsed * 7.2) * 4;
      ctx.fillStyle = isAfterimage ? tintColor : '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-8, -32);
      ctx.quadraticCurveTo(-26, -34 + wave1, -39, -22 + wave2);
      ctx.lineTo(-34, -14 + wave2);
      ctx.quadraticCurveTo(-20, -24 + wave1, -6, -24);
      ctx.closePath();
      ctx.fill();

      // Sleek dark-cobalt & crimson combat armor
      ctx.fillStyle = isAfterimage ? tintColor : '#172554';
      ctx.strokeStyle = isAfterimage ? tintColor : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-13, -31, 26, 35, 8);
      ctx.fill();
      if (!isAfterimage) ctx.stroke();

      if (!isAfterimage) {
        // Crimson diagonal slash-strap on chest
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-11, -26);
        ctx.lineTo(11, -6);
        ctx.stroke();

        // Off-hand subtle energy dagger glow
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-14, -12);
        ctx.lineTo(-24, -22);
        ctx.stroke();
      }

      // Assassin visor helmet
      ctx.fillStyle = isAfterimage ? tintColor : '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -44, 12.5, 0, Math.PI * 2);
      ctx.fill();
      if (!isAfterimage) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(1, -47, 11, 5.5);
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 7;
        ctx.fillRect(4, -46, 6, 3);
        ctx.shadowBlur = 0;
        // Crimson headband knot
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-12, -50, 23, 3.2);
      }
    }

    ctx.restore();
  }

  drawOrbitWords(ctx, hx, floorY, isFrontPass) {
    const words = Array.isArray(this.state.orbitWords) ? this.state.orbitWords.slice(0, 6) : [];
    if (words.length === 0) return;

    const rx = 56;
    const ry = 13;
    const cy = floorY - 6;

    words.forEach((item, idx) => {
      const ang = this.elapsed * 0.55 + (idx * Math.PI * 2) / words.length;
      const sinA = Math.sin(ang);
      const isFront = sinA >= 0;
      if (isFront !== isFrontPass) return;

      const x = hx + Math.cos(ang) * rx;
      const y = cy + sinA * ry;
      const depthAlpha = isFront ? 0.34 : 0.14;
      const star = Number(item.star) || 0;
      const wordText = String(item.word || '').trim().toUpperCase().slice(0, 10);
      if (!wordText) return;

      ctx.save();
      ctx.globalAlpha = depthAlpha;
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = star >= 3 ? '#e9d5ff' : star === 2 ? '#fde68a' : star === 1 ? '#7dd3fc' : '#94a3b8';
      ctx.fillText(wordText, x, y);
      ctx.restore();
    });
  }

  drawTeammateSpirits(ctx, hx, floorY) {
    let orbCount = 2;
    if (Array.isArray(this.state.teamMembers)) {
      const others = this.state.teamMembers.length > 1
        ? this.state.teamMembers.length - 1
        : this.state.teamMembers.length;
      orbCount = Math.min(3, Math.max(1, others));
    } else if (Number.isFinite(this.state.teammateCount) && this.state.teammateCount > 0) {
      orbCount = Math.min(3, Math.max(1, Math.round(this.state.teammateCount)));
    }

    const baseAnchorX = Math.max(26, Math.min(this.w * 0.145, hx - 60));
    const slots = [
      { dx: -6, dy: -74, color: '#22d3ee', core: '#e0f2fe', phase: 0.2 },
      { dx: 18, dy: -100, color: '#34d399', core: '#d1fae5', phase: 2.1 },
      { dx: -22, dy: -46, color: '#a78bfa', core: '#ede9fe', phase: 4.0 }
    ];

    for (let i = 0; i < orbCount; i++) {
      const slot = slots[i];
      const pulse = this.teammateOrbPulse[i] || 0;
      const ox = Math.max(18, baseAnchorX + slot.dx + Math.cos(this.elapsed * 1.4 + slot.phase) * 3);
      const oy = Math.max(22, floorY + slot.dy + Math.sin(this.elapsed * 2.2 + slot.phase) * 5);
      const r = 6.5 + pulse * 3.5;

      ctx.save();
      ctx.translate(ox, oy);

      const glowGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.3);
      glowGrad.addColorStop(0, slot.core);
      glowGrad.addColorStop(0.45, slot.color);
      glowGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.globalAlpha = 0.42 + pulse * 0.35;
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.48 + pulse * 0.38;
      ctx.strokeStyle = slot.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.45, r * 0.65, this.elapsed * 0.9 + slot.phase, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.88;
      ctx.fillStyle = slot.core;
      ctx.shadowColor = slot.color;
      ctx.shadowBlur = 10 + pulse * 8;
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const ang = (p * Math.PI) / 4 + this.elapsed * 0.4;
        const rad = p % 2 === 0 ? r * 0.95 : r * 0.34;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawRipples(ctx) {
    this.ripples.forEach(rp => {
      const ratio = Math.max(0, rp.life / rp.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio * 0.78;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = rp.lineWidth * (0.55 + ratio * 0.45);
      ctx.shadowColor = rp.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  drawComboHUD(ctx, w, h) {
    const combo = Number(this.state.combo) || 0;
    if (combo < 2) return;

    const popScale = 1 + Math.sin(this.comboPop * Math.PI) * 0.32;
    const isWide = w >= 660;
    const cx = isWide ? Math.min(w - 68, w * 0.90) : Math.min(w - 52, w * 0.84);
    const cy = isWide ? Math.max(42, h * 0.16) : Math.max(36, h * 0.16);

    let title = 'NICE COMBO';
    let gradTop = '#e0f2fe';
    let gradBot = '#38bdf8';
    let glow = 'rgba(56, 189, 248, 0.75)';
    if (combo >= 12) {
      title = 'GODLIKE!!!';
      gradTop = '#fef08a';
      gradBot = '#c084fc';
      glow = 'rgba(192, 132, 252, 0.85)';
    } else if (combo >= 8) {
      title = 'UNSTOPPABLE!';
      gradTop = '#fef08a';
      gradBot = '#f43f5e';
      glow = 'rgba(244, 63, 94, 0.85)';
    } else if (combo >= 5) {
      title = 'GREAT RUSH';
      gradTop = '#fef9c3';
      gradBot = '#f59e0b';
      glow = 'rgba(245, 158, 11, 0.8)';
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.transform(1, 0, -0.14, 1, 0, 0); // KOF arcade italic slant

    const numSize = isWide ? 28 : 22;
    const numGrad = ctx.createLinearGradient(0, -numSize, 0, 4);
    numGrad.addColorStop(0, gradTop);
    numGrad.addColorStop(1, gradBot);

    ctx.textAlign = 'center';
    ctx.font = `900 ${numSize}px system-ui, -apple-system, sans-serif`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(9, 14, 26, 0.92)';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
    ctx.strokeText(`${combo}`, -18, 0);
    ctx.fillStyle = numGrad;
    ctx.fillText(`${combo}`, -18, 0);

    ctx.font = `900 ${isWide ? 12.5 : 11}px system-ui, -apple-system, sans-serif`;
    ctx.strokeText('HITS!', 16, -2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HITS!', 16, -2);

    ctx.shadowBlur = 6;
    ctx.font = `800 ${isWide ? 10 : 9}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = gradTop;
    ctx.strokeText(title, 0, 14);
    ctx.fillText(title, 0, 14);

    ctx.restore();
  }

  drawHighlightBanner(ctx, w) {
    const b = this.highlightBanner;
    if (!b) return;
    const theme = BANNER_TONES[b.tone] || BANNER_TONES.gold;

    let alpha = 1;
    let slideY = 0;
    if (b.elapsed < b.enterDur) {
      const p = b.elapsed / b.enterDur;
      const ease = 1 - Math.pow(1 - p, 3);
      alpha = ease;
      slideY = (1 - ease) * -28;
    } else if (b.elapsed > b.enterDur + b.holdDur) {
      const p = (b.elapsed - b.enterDur - b.holdDur) / b.exitDur;
      alpha = Math.max(0, 1 - p);
      slideY = -p * 12;
    }

    // Top center banner now enjoys unobstructed sky since VS bars live above Canvas!
    const isWide = w >= 720;
    const boxW = isWide ? Math.min(340, Math.max(220, w * 0.36)) : Math.min(280, w - 32);
    const boxH = b.subtitle ? 42 : 32;
    const cx = w * 0.5;
    const topY = (isWide ? 10 : 8) + slideY;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, topY);

    // Tapered Honor-of-Kings hex/ribbon banner silhouette
    const hw = boxW / 2;
    const tip = 14;
    const grad = ctx.createLinearGradient(-hw, 0, hw, 0);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.25)');
    grad.addColorStop(0.14, theme.bg1);
    grad.addColorStop(0.5, theme.bg2);
    grad.addColorStop(0.86, theme.bg1);
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.25)');

    ctx.shadowColor = theme.glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-hw + tip, 0);
    ctx.lineTo(hw - tip, 0);
    ctx.lineTo(hw, boxH / 2);
    ctx.lineTo(hw - tip, boxH);
    ctx.lineTo(-hw + tip, boxH);
    ctx.lineTo(-hw, boxH / 2);
    ctx.closePath();
    ctx.fill();

    // Specular metallic top/bottom border
    ctx.shadowBlur = 0;
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Sweeping sheen highlight
    const sweepT = Math.min(1, b.elapsed / 0.85);
    if (sweepT < 1) {
      const sx = -hw + sweepT * boxW;
      ctx.save();
      ctx.clip();
      const sheen = ctx.createLinearGradient(sx - 28, 0, sx + 28, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(sx - 28, 0, 56, boxH);
      ctx.restore();
    }

    // Banner text
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.title;
    ctx.font = `900 ${isWide ? 14 : 13}px system-ui, -apple-system, sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 4;
    ctx.fillText(b.title, 0, b.subtitle ? 18 : 21, boxW - 28);

    if (b.subtitle) {
      ctx.fillStyle = theme.sub;
      ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(b.subtitle, 0, 34, boxW - 30);
    }

    ctx.restore();
  }

  drawKOOverlay(ctx, w, h) {
    const ko = this.koEffect;
    if (!ko) return;
    const t = ko.elapsed;
    const enterP = Math.min(1, t / 0.22);
    const fadeOut = t > ko.duration - 0.45 ? Math.max(0, (ko.duration - t) / 0.45) : 1;
    // Elastic slam scale: starts huge at 2.1 -> slams to 1.0
    const scale = 1 + (1 - enterP) * (1 - enterP) * 1.15;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Dramatic horizontal crimson-gold speed band behind K.O.!
    const bandY = h * 0.48;
    const bandGrad = ctx.createLinearGradient(0, bandY - 34, 0, bandY + 34);
    bandGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    bandGrad.addColorStop(0.25, 'rgba(127, 29, 29, 0.72)');
    bandGrad.addColorStop(0.5, 'rgba(180, 83, 9, 0.82)');
    bandGrad.addColorStop(0.75, 'rgba(127, 29, 29, 0.72)');
    bandGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, bandY - 36, w, 72);

    ctx.translate(w * 0.5, bandY + 12);
    ctx.scale(scale, scale);
    ctx.transform(1, 0, -0.15, 1, 0, 0);

    const fontSize = Math.min(62, Math.max(40, w * 0.08));
    const metalGrad = ctx.createLinearGradient(0, -fontSize, 0, 10);
    metalGrad.addColorStop(0, '#ffffff');
    metalGrad.addColorStop(0.32, '#fef08a');
    metalGrad.addColorStop(0.62, '#f59e0b');
    metalGrad.addColorStop(1, '#dc2626');

    ctx.textAlign = 'center';
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#090e1a';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
    ctx.shadowBlur = 24;
    ctx.strokeText('K.O.!', 0, 0);
    ctx.fillStyle = metalGrad;
    ctx.fillText('K.O.!', 0, 0);

    ctx.shadowBlur = 8;
    ctx.font = '900 12px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef9c3';
    ctx.lineWidth = 3;
    ctx.strokeText('WORD BLADE FINISH', 0, 18);
    ctx.fillText('WORD BLADE FINISH', 0, 18);

    ctx.restore();
  }

  // ==================== V9 EDITORIAL ATMOSPHERE & SYNTAX BARRIER ====================

  drawV9AtmosphereWash(ctx, w, h, floorY) {
    const isLight = typeof document === 'undefined' || document.documentElement?.dataset?.theme !== 'dark';
    ctx.save();
    if (isLight) {
      // Soften saturated sky into a calm, warm rice-paper daylight stone gallery palette
      const skyVeil = ctx.createLinearGradient(0, 0, 0, floorY);
      skyVeil.addColorStop(0, 'rgba(246, 245, 240, 0.22)');
      skyVeil.addColorStop(0.55, 'rgba(226, 232, 240, 0.16)');
      skyVeil.addColorStop(1, 'rgba(246, 245, 240, 0.24)');
      ctx.fillStyle = skyVeil;
      ctx.fillRect(0, 0, w, floorY);

      // Subtle architectural frame vignette
      const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.28, w * 0.5, h * 0.48, w * 0.68);
      edgeGrad.addColorStop(0, 'rgba(24, 24, 27, 0)');
      edgeGrad.addColorStop(1, 'rgba(24, 24, 27, 0.14)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Deepen starlight navy into Obsidian Editorial Night (#0B0D12 -> #13161F)
      const nightVeil = ctx.createLinearGradient(0, 0, 0, h);
      nightVeil.addColorStop(0, 'rgba(11, 13, 18, 0.42)');
      nightVeil.addColorStop(0.6, 'rgba(19, 22, 31, 0.24)');
      nightVeil.addColorStop(1, 'rgba(11, 13, 18, 0.38)');
      ctx.fillStyle = nightVeil;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  drawSyntaxBarrier(ctx, bx, by, scale, floorY) {
    // 1. Active Boss Syntax Barrier Hex Curtain
    if (this.syntaxBarrierAlpha > 0.02 && this.state.bossAlive) {
      const a = this.syntaxBarrierAlpha;
      const cx = bx - 50 * scale;
      const cy = Math.min(floorY - 46 * scale, by - 54 * scale);
      const shieldH = 56 * scale;
      const shieldW = 24 * scale;
      const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.028;

      ctx.save();
      ctx.globalAlpha = a;

      // Soft indigo atmospheric radiance in front of Boss
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, shieldH * 1.25);
      glow.addColorStop(0, 'rgba(129, 140, 248, 0.34)');
      glow.addColorStop(0.55, 'rgba(67, 56, 202, 0.18)');
      glow.addColorStop(1, 'rgba(67, 56, 202, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(cx, cy, shieldW * 2.1, shieldH * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main elongated hexagonal tactical barrier curtain
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      const traceHexShield = (rx, ry) => {
        ctx.beginPath();
        ctx.moveTo(0, -ry);
        ctx.lineTo(rx, -ry * 0.56);
        ctx.lineTo(rx, ry * 0.56);
        ctx.lineTo(0, ry);
        ctx.lineTo(-rx, ry * 0.56);
        ctx.lineTo(-rx, -ry * 0.56);
        ctx.closePath();
      };

      // Translucent faceted barrier fill
      const curtainGrad = ctx.createLinearGradient(-shieldW, -shieldH, shieldW, shieldH);
      curtainGrad.addColorStop(0, 'rgba(67, 56, 202, 0.34)');
      curtainGrad.addColorStop(0.5, 'rgba(129, 140, 248, 0.24)');
      curtainGrad.addColorStop(1, 'rgba(30, 27, 75, 0.42)');
      traceHexShield(shieldW, shieldH);
      ctx.fillStyle = curtainGrad;
      ctx.fill();

      // Inner subtle honeycomb/geometric lattice clipped inside shield
      ctx.save();
      traceHexShield(shieldW - 1.5, shieldH - 1.5);
      ctx.clip();
      ctx.strokeStyle = 'rgba(199, 210, 254, 0.26)';
      ctx.lineWidth = 1;
      const cellR = 11 * scale;
      for (let row = -4; row <= 4; row++) {
        for (let col = -2; col <= 2; col++) {
          const hxPos = col * cellR * 1.65 + (row % 2 === 0 ? 0 : cellR * 0.82);
          const hyPos = row * cellR * 1.35 + ((this.elapsed * 14) % (cellR * 1.35));
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (k * Math.PI) / 3;
            const px = hxPos + Math.cos(ang) * cellR * 0.72;
            const py = hyPos + Math.sin(ang) * cellR * 0.72;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      // Sweeping diagonal sheen across barrier
      const sweepY = ((this.elapsed * 64) % (shieldH * 2.8)) - shieldH * 1.4;
      const sheen = ctx.createLinearGradient(0, sweepY - 14, 0, sweepY + 14);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(224,231,255,0.28)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-shieldW - 4, sweepY - 14, shieldW * 2 + 8, 28);
      ctx.restore();

      // Crisp double editorial frame border
      traceHexShield(shieldW, shieldH);
      ctx.strokeStyle = '#a5b4fc';
      ctx.shadowColor = 'rgba(99, 102, 241, 0.72)';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.shadowBlur = 0;
      traceHexShield(shieldW * 0.78, shieldH * 0.84);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground energy anchor line
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-shieldW * 0.8, shieldH + 4);
      ctx.lineTo(shieldW * 0.8, shieldH + 4);
      ctx.stroke();

      ctx.restore();

      // Crisp floating micro-label: SYNTAX BARRIER
      const tagW = 104;
      const tagH = 18;
      const tagX = cx - tagW * 0.5;
      const tagY = Math.max(14, cy - shieldH - 22);
      ctx.fillStyle = 'rgba(24, 24, 38, 0.92)';
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, tagW, tagH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#e0e7ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SYNTAX BARRIER', cx, tagY + tagH * 0.5 + 0.5);

      ctx.restore();
    }

    // 2. Shattering crystalline hex/triangle shards
    if (this.syntaxBarrierShards.length > 0) {
      this.syntaxBarrierShards.forEach(sh => {
        const ratio = Math.max(0, sh.life / sh.maxLife);
        ctx.save();
        ctx.globalAlpha = Math.min(1, ratio * 1.25);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = sh.edge;
        ctx.lineWidth = 1.2;
        ctx.shadowColor = 'rgba(99, 102, 241, 0.65)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        for (let i = 0; i < sh.sides; i++) {
          const ang = (i * Math.PI * 2) / sh.sides;
          const rad = sh.size * (i % 2 === 0 ? 1 : 0.72);
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  // ==================== MAIN RENDER FRAME ====================

  draw() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    if (!ctx || !w || !h) return;

    const { floorY, scale, heroBaseX, bossBaseX, hx, hy, bx, by } = this._getAnchors();
    const bossTheme = this.getBossMeta();
    const isBossVulnerable = Boolean(
      this.state.bossAlive &&
      (this.state.bossVulnerable || (this.state.bossCharge >= 0.65 && this.state.bossCharge < 1))
    );

    const fmtLayout = this.state.activeWord
      ? computeFormationLayout(this.state.activeWord, this.state.activeSyllables, this.state.typedInput, {
          hintLevel: this.state.hintLevel,
          assistMode: this.state.assistMode,
          hintRevealedCount: this.state.hintRevealedCount,
          dictationMode: this.state.dictationMode,
          weaponStatus: this.state.activeWeaponStatus,
          bossCharge: this.state.bossCharge,
          bossVulnerable: isBossVulnerable,
          maxMode: this.state.maxMode
        })
      : null;
    const formationPressure = fmtLayout ? fmtLayout.progress : 0;

    ctx.save();
    if (this.shake > 0.2) {
      const jx = (Math.random() - 0.5) * this.shake + this.shakeDirX * this.shake * 0.28;
      const jy = (Math.random() - 0.5) * this.shake + this.shakeDirY * this.shake * 0.22;
      ctx.translate(jx, jy);
    }

    // 1. V7 Multi-Layer Temple Stage Environment + V9 Editorial Atmosphere Grading
    drawArenaEnvironment(
      ctx,
      w,
      h,
      floorY,
      this.elapsed,
      {
        ...this.state,
        bossVulnerable: isBossVulnerable,
        heroBaseX,
        bossBaseX
      },
      this.stars
    );
    this.drawV9AtmosphereWash(ctx, w, h, floorY);

    // Counter-Parry dramatic spotlight vignette
    if (this.spotlightTimer > 0) {
      const spAlpha = Math.min(0.52, this.spotlightTimer * 1.05);
      ctx.fillStyle = `rgba(2, 6, 23, ${spAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. V7 Live Battlefield Word Formation Duel (Central Corridor: Hero Elemental Array vs Boss Dark Array)
    if (this.state.activeWord) {
      drawBattleFormations(ctx, {
        w,
        h,
        floorY,
        hx,
        hy,
        bx,
        by,
        elapsed: this.elapsed,
        word: this.state.activeWord,
        syllables: this.state.activeSyllables,
        typed: this.state.typedInput,
        hintLevel: this.state.hintLevel,
        assistMode: this.state.assistMode,
        hintRevealedCount: this.state.hintRevealedCount,
        dictationMode: this.state.dictationMode,
        element: this.state.activeElement || this.state.heroWeaponElement || 'fire',
        weaponStatus: this.state.activeWeaponStatus || 'locked',
        bossCharge: this.state.bossCharge,
        bossVulnerable: isBossVulnerable,
        clashBurst: this.formationClashBurst,
        errorRecoil: this.formationErrorRecoil,
        maxMode: this.state.maxMode,
        wave: this.state.wave
      });
    }

    // 3. Teammate Spirits (Raid mode)
    if (this.state.teamMode === 'raid') {
      this.drawTeammateSpirits(ctx, hx, floorY);
    }

    // 4. Back pass of Orbiting Vocabulary Runes around Hero
    this.drawOrbitWords(ctx, hx, floorY, false);

    // 5. Hero Afterimages (KOF speed dash clones via lightweight character silhouette path)
    this.heroAfterimages.forEach(ai => {
      const ratio = Math.max(0, ai.life / ai.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio * 0.34;
      drawHeroCharacter(ctx, {
        x: ai.x,
        y: ai.y,
        scale,
        heroClass: ai.heroClass,
        elapsed: this.elapsed,
        lunge: ai.lunge,
        hurt: 0,
        casting: 0,
        weaponType: this.state.heroWeaponType,
        weaponElement: this.state.heroWeaponElement,
        weaponStar: 0,
        hasWeapon: false,
        heroShield: 0,
        maxMode: false,
        isAfterimage: true,
        tintColor: ai.color
      });
      ctx.restore();
    });

    // 6. V7 Articulated 2.5D Hero Main Character (with integrated detailed weapon, shield dome & MAX aura)
    ctx.save();
    if (this.heroHurt > 0.1) ctx.globalAlpha = 0.68 + 0.32 * Math.sin(this.elapsed * 40);
    drawHeroCharacter(ctx, {
      x: hx,
      y: hy,
      scale,
      heroClass: this.state.heroClass || 'blade_master',
      elapsed: this.elapsed,
      lunge: this.heroLunge,
      hurt: this.heroHurt,
      casting: this.heroCasting,
      weaponType: this.state.heroWeaponType || 'blade',
      weaponElement: this.state.heroWeaponElement || 'fire',
      weaponStar: Number(this.state.heroWeaponStar) || 0,
      hasWeapon: Boolean(this.state.heroHasWeapon),
      heroShield: Number(this.state.heroShield) || 0,
      maxMode: Boolean(this.state.maxMode),
      isAfterimage: false,
      tintColor: null
    });
    ctx.restore();

    // Orbiting Grammar-Fix Letter Shield Ring around Hero
    if (this.letterShieldAura) {
      const ls = this.letterShieldAura;
      const alpha = Math.min(1, ls.life * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(hx + 2, hy - 46 * scale);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 52 * scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ls.chars.forEach((ch, idx) => {
        const ang = this.elapsed * 2.1 + (idx * Math.PI * 2) / ls.chars.length;
        ctx.fillStyle = idx % 2 === 0 ? '#ecfdf5' : '#6ee7b7';
        ctx.fillText(ch, Math.cos(ang) * 52 * scale, Math.sin(ang) * 52 * scale);
      });
      ctx.restore();
    }

    // Front pass of Orbiting Vocabulary Runes around Hero
    this.drawOrbitWords(ctx, hx, floorY, true);

    // 7. V7 Multi-Archetype 2.5D Boss Character (Golem / Dark Knight / Dragon / Void Archon)
    if (this.state.bossAlive) {
      drawBossCharacter(ctx, {
        x: bx,
        y: by,
        scale,
        wave: this.state.wave,
        bossTheme,
        elapsed: this.elapsed,
        lunge: this.bossLunge,
        hurt: this.bossHurt,
        charge: this.state.bossCharge,
        vulnerable: isBossVulnerable,
        bossShield: Number(this.state.bossShield) || 0,
        alive: this.state.bossAlive,
        formationPressure
      });
    }

    // 7b. V9 Boss Syntax Barrier Hex Curtain & Break Shards
    this.drawSyntaxBarrier(ctx, bx, by, scale, floorY);

    // 9. Ripples
    if (this.ripples.length > 0) {
      this.drawRipples(ctx);
    }

    // 10. Keystroke Charging Letters & Forging Converging Letters
    this.keystrokeLetters.forEach(kl => {
      const t = Math.min(1, kl.progress);
      const mt = 1 - t;
      const x = mt * mt * kl.sx + 2 * mt * t * kl.ctrlX + t * t * kl.tx;
      const y = mt * mt * kl.sy + 2 * mt * t * kl.ctrlY + t * t * kl.ty;
      ctx.save();
      ctx.globalAlpha = 1 - t * 0.25;
      ctx.shadowColor = kl.glow;
      ctx.shadowBlur = 12;
      ctx.font = `900 ${Math.round(16 - t * 3)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(9, 14, 26, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(kl.char, x, y);
      ctx.fillStyle = kl.color;
      ctx.fillText(kl.char, x, y);
      ctx.restore();
    });

    this.forgeLetters.forEach(fl => {
      const t = Math.min(1, fl.progress);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const curR = fl.radius * (1 - ease);
      const curA = fl.angle + ease * 2.4;
      const x = fl.tx + Math.cos(curA) * curR;
      const y = fl.ty + Math.sin(curA) * curR;
      ctx.save();
      ctx.globalAlpha = 1 - t * 0.35;
      ctx.shadowColor = fl.glow;
      ctx.shadowBlur = 14;
      ctx.font = `900 ${Math.round(fl.size * (1.15 - t * 0.35))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(9, 14, 26, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(fl.char, x, y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.char, x, y);
      ctx.restore();
    });

    // 11. Slash Arcs & Screen-Spanning Slashes
    this.slashArcs.forEach(sa => {
      const ratio = Math.max(0, sa.life / sa.maxLife);
      ctx.save();
      ctx.translate(sa.x, sa.y);
      if (sa.flip) ctx.scale(1, -1);
      ctx.globalAlpha = ratio;
      ctx.lineCap = 'round';
      ctx.shadowColor = sa.color;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = sa.color;
      ctx.lineWidth = sa.lineWidth * ratio;
      ctx.beginPath();
      ctx.arc(0, 0, sa.radius + (1 - ratio) * 14, sa.startAngle, sa.endAngle);
      ctx.stroke();

      ctx.strokeStyle = sa.core;
      ctx.lineWidth = sa.lineWidth * 0.42 * ratio;
      ctx.beginPath();
      ctx.arc(0, 0, sa.radius + (1 - ratio) * 14, sa.startAngle + 0.15, sa.endAngle - 0.15);
      ctx.stroke();
      ctx.restore();
    });

    this.screenSlashes.forEach(ss => {
      const ratio = Math.max(0, ss.life / ss.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.lineCap = 'round';
      ctx.shadowColor = ss.color;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = ss.color;
      ctx.lineWidth = ss.width * ratio;
      ctx.beginPath();
      ctx.moveTo(ss.x1, ss.y1);
      ctx.lineTo(ss.x2, ss.y2);
      ctx.stroke();

      ctx.strokeStyle = ss.core;
      ctx.lineWidth = ss.width * 0.4 * ratio;
      ctx.beginPath();
      ctx.moveTo(ss.x1, ss.y1);
      ctx.lineTo(ss.x2, ss.y2);
      ctx.stroke();
      ctx.restore();
    });

    // 12. Letter Sword-Wave Barrages (Core Feature!)
    this.letterWaves.forEach(lw => {
      const headT = Math.min(1, lw.progress);
      const count = lw.letters.length;
      const stepLag = Math.min(0.055, 0.34 / Math.max(1, count));

      // Glowing sword-energy ribbon connecting the flying letters
      ctx.save();
      const tailT = Math.max(0, headT - stepLag * count - 0.08);
      ctx.strokeStyle = lw.color;
      ctx.lineWidth = lw.isCrit ? 11 : 7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.36;
      ctx.shadowColor = lw.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      for (let s = 0; s <= 10; s++) {
        const st = tailT + ((headT - tailT) * s) / 10;
        const rx = lw.sx + (lw.tx - lw.sx) * st;
        const ry = lw.sy + (lw.ty - lw.sy) * st - Math.sin(st * Math.PI) * lw.arcHeight;
        if (s === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();

      // Leading crescent blade tip
      const hxPos = lw.sx + (lw.tx - lw.sx) * headT;
      const hyPos = lw.sy + (lw.ty - lw.sy) * headT - Math.sin(headT * Math.PI) * lw.arcHeight;
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw.isCrit ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.arc(hxPos - 4, hyPos, lw.isCrit ? 19 : 14, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();

      // Individual syllable-colored flying letters!
      for (let idx = count - 1; idx >= 0; idx--) {
        const lt = lw.letters[idx];
        const t = headT - idx * stepLag;
        if (t < 0 || t > 1.05) continue;
        const clampedT = Math.min(1, t);
        const x = lw.sx + (lw.tx - lw.sx) * clampedT;
        const y = lw.sy + (lw.ty - lw.sy) * clampedT - Math.sin(clampedT * Math.PI) * lw.arcHeight;

        ctx.save();
        ctx.shadowColor = lw.isShadow ? '#22d3ee' : lt.glow;
        ctx.shadowBlur = lw.isCrit ? 16 : 11;
        ctx.font = `900 ${lw.isCrit ? 18 : 15}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(9, 14, 26, 0.9)';
        ctx.strokeText(lt.char, x, y);
        ctx.fillStyle = lw.isShadow ? '#cffafe' : lt.color;
        ctx.fillText(lt.char, x, y);
        ctx.restore();
      }
    });

    // 13. Standard / Teammate / Grammar Meteor Projectiles
    this.projectiles.forEach(p => {
      const t = Math.min(1, p.progress);
      const arc = p.arcHeight ?? 26;
      const cx = p.x + (p.tx - p.x) * t;
      const cy = p.y + (p.ty - p.y) * t - Math.sin(t * Math.PI) * arc;
      ctx.save();
      if (p.isTeammate) {
        const tailStart = Math.max(0, t - 0.28);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.65;
        ctx.lineCap = 'round';
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        for (let s = 0; s <= 6; s++) {
          const st = tailStart + ((t - tailStart) * s) / 6;
          const sx = p.x + (p.tx - p.x) * st;
          const sy = p.y + (p.ty - p.y) * st - Math.sin(st * Math.PI) * arc;
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.meteorLabel ? 20 : (p.isTeammate ? 14 : 18);
      ctx.fillStyle = p.glow;
      ctx.beginPath();
      ctx.arc(cx, cy, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, p.size * 0.45, 0, Math.PI * 2);
      ctx.fill();

      // Glowing word label inside Grammar Order Meteor!
      if (p.meteorLabel) {
        ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeText(p.meteorLabel, cx, cy - p.size - 7);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(p.meteorLabel, cx, cy - p.size - 7);
      }
      ctx.restore();
    });

    // 14. Impact Star Flashes
    this.impactFlashes.forEach(fl => {
      const ratio = Math.max(0, fl.life / fl.maxLife);
      ctx.save();
      ctx.translate(fl.x, fl.y);
      ctx.rotate(fl.angle);
      ctx.globalAlpha = ratio;
      ctx.fillStyle = fl.core;
      ctx.shadowColor = fl.color;
      ctx.shadowBlur = 18;
      const len = fl.size * (1.2 - ratio * 0.3);
      const thick = 4.5 * ratio;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, thick, len * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 15. Particles & Spinning Glowing Letter Particles
    this.particles.forEach(pt => {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    this.letterParticles.forEach(lp => {
      const alpha = Math.max(0, Math.min(1, (lp.life / lp.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(lp.x, lp.y);
      ctx.rotate(lp.rot);
      ctx.shadowColor = lp.glow;
      ctx.shadowBlur = 10;
      ctx.font = `900 ${Math.round(lp.size)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9, 14, 26, 0.85)';
      ctx.strokeText(lp.char, 0, 0);
      ctx.fillStyle = lp.color;
      ctx.fillText(lp.char, 0, 0);
      ctx.restore();
    });

    // 16. Bilingual Memory Stamps (Syllable-colored Word + Meaning + Damage)
    this.bilingualFloats.forEach(bf => {
      const alpha = Math.min(1, bf.life * 1.35);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(bf.x, bf.y);
      ctx.scale(bf.scale || 1, bf.scale || 1);

      // Build syllable word line with alternating colors
      const chunks = bf.chunks || [];
      ctx.font = '900 14.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'middle';

      const parts = [];
      if (bf.prefix) {
        parts.push({ text: `${bf.prefix} `, color: bf.accent || '#fde047' });
      }
      chunks.forEach((ch, idx) => {
        if (idx > 0) parts.push({ text: '·', color: '#94a3b8' });
        parts.push({ text: ch.text, color: ch.color });
      });

      const totalW = parts.reduce((acc, p) => acc + ctx.measureText(p.text).width, 0);
      let cursorX = -totalW / 2;
      ctx.textAlign = 'left';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = 'rgba(9, 14, 26, 0.92)';
      parts.forEach(p => {
        ctx.strokeText(p.text, cursorX, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, cursorX, 0);
        cursorX += ctx.measureText(p.text).width;
      });

      // Chinese Meaning subtitle right below
      if (bf.meaning) {
        ctx.textAlign = 'center';
        ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeText(bf.meaning, 0, 16);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(bf.meaning, 0, 16);
      }

      // Bold Damage Pop above the word
      if (bf.damageText) {
        ctx.textAlign = 'center';
        ctx.font = '900 18.5px system-ui, -apple-system, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeText(bf.damageText, 0, -19);
        ctx.fillStyle = bf.damageColor || '#fde047';
        ctx.fillText(bf.damageText, 0, -19);
      }
      ctx.restore();
    });

    // 17. Standard Floating Combat Texts
    this.floatTexts.forEach(ft => {
      const alpha = Math.min(1, ft.life * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${ft.size}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });

    // 18. Grammar Ultimate Anime Diagonal Cut-in Strips
    this.cutIns.forEach(ci => {
      const p = 1 - ci.life / ci.maxLife;
      const alpha = p < 0.15 ? p / 0.15 : p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
      const slideX = p < 0.15 ? (1 - p / 0.15) * -w * 0.45 : 0;

      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.translate(w * 0.5 + slideX, h * 0.46);
      ctx.rotate(-0.045);

      const bandGrad = ctx.createLinearGradient(-w * 0.6, 0, w * 0.6, 0);
      bandGrad.addColorStop(0, 'rgba(9, 14, 26, 0.1)');
      bandGrad.addColorStop(0.2, ci.color);
      bandGrad.addColorStop(0.8, ci.color);
      bandGrad.addColorStop(1, 'rgba(9, 14, 26, 0.1)');
      ctx.fillStyle = bandGrad;
      ctx.fillRect(-w * 0.6, -22, w * 1.2, 44);

      ctx.strokeStyle = ci.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.6, -22);
      ctx.lineTo(w * 0.6, -22);
      ctx.moveTo(-w * 0.6, 22);
      ctx.lineTo(w * 0.6, 22);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 17px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 6;
      ctx.fillText(ci.title, 0, -6);

      ctx.font = '800 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = ci.accent;
      ctx.fillText(ci.sub, 0, 11, w * 0.82);
      ctx.restore();
    });

    // 19. Golden English Sentence Showcase (Order Ultimate, safely above bottom ticker)
    if (this.sentenceBanner) {
      const sb = this.sentenceBanner;
      const alpha = Math.min(1, sb.life * 1.6);
      const yPos = h - 50; // Safely above the 32px bottom combat-ticker
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const txt = `✨ ${sb.text}`;
      const tw = Math.min(w - 44, ctx.measureText(txt).width + 24);
      ctx.fillStyle = 'rgba(46, 16, 101, 0.88)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.shadowColor = 'rgba(168, 85, 247, 0.65)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(w * 0.5 - tw / 2, yPos - 12, tw, 24, 999);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(txt, w * 0.5, yPos, tw - 16);
      ctx.restore();
    }

    // 20. Arcade / KOF Combo Counter
    this.drawComboHUD(ctx, w, h);

    // 21. Honor-of-Kings Highlight Banner (Top Center, non-overlapping)
    this.drawHighlightBanner(ctx, w);

    // 22. K.O.! Finish Overlay
    this.drawKOOverlay(ctx, w, h);

    // 23. Fullscreen Flash Overlay
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}
