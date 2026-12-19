// Core Vocabulary Battle Lesson Engine + Expanding Rehearsal Scheduler
// Guarantees every word undergoes scaffolded retrieval without cognitive overload:
// Expanding Rehearsal Batches -> Initial Forge Lv.1 -> Calm Maintenance Lv.2 (max 2 rusting) -> Boss Seal / Blind Recall Lv.3 -> Final Awakening

import {
  pickGrammarQuestion,
  getGrammarTierForTextbook,
  pickContextualGrammarChallenge,
  buildWordContextCloze
} from './grammar.js';

const nowMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

export const MODES = {
  focus: {
    id: 'focus',
    name: '黄金甜点局 (6分钟 · 6词)',
    shortName: '6分钟·6词',
    durationSec: 360,
    wordCount: 6,
    batchSizes: [3, 3],
    maintenanceIntervalSec: 75,
    sealIntervalSec: 45,
    bossAttackSec: 25,
    bossHpFactor: 0.72
  },
  standard: {
    id: 'standard',
    name: '标准进阶局 (10分钟 · 10词)',
    shortName: '10分钟·10词',
    durationSec: 600,
    wordCount: 10,
    batchSizes: [3, 3, 4],
    maintenanceIntervalSec: 95,
    sealIntervalSec: 48,
    bossAttackSec: 24,
    bossHpFactor: 1.0
  },
  quick: {
    id: 'quick',
    name: '碎片速战局 (3分钟 · 4词)',
    shortName: '3分钟·4词',
    durationSec: 180,
    wordCount: 4,
    batchSizes: [4],
    maintenanceIntervalSec: 38,
    sealIntervalSec: 24,
    bossAttackSec: 22,
    bossHpFactor: 0.48
  }
};

export const DIFFICULTIES = {
  apprentice: {
    id: 'apprentice',
    name: '学徒',
    bossAtkMult: 0.65,
    bossHpMult: 0.85,
    bossSpeedMult: 0.75,
    grammarTimeBonus: 10,
    focusGraceSec: 5
  },
  knight: {
    id: 'knight',
    name: '骑士',
    bossAtkMult: 1.0,
    bossHpMult: 1.0,
    bossSpeedMult: 1.0,
    grammarTimeBonus: 4,
    focusGraceSec: 3
  },
  master: {
    id: 'master',
    name: '宗师',
    bossAtkMult: 1.32,
    bossHpMult: 1.25,
    bossSpeedMult: 1.22,
    grammarTimeBonus: 0,
    focusGraceSec: 1.5
  }
};

export const HERO_CLASSES = {
  blade_master: {
    id: 'blade_master',
    name: '疾风剑圣',
    icon: '🗡️',
    color: '#38bdf8',
    role: '刺客 · 极速连斩',
    passiveName: '剑影二连斩',
    passiveDesc: '4.5秒内快拼触发残影二连击（伤害+22%，怒气+20%）'
  },
  arcane_mage: {
    id: 'arcane_mage',
    name: '星咏魔导',
    icon: '✨',
    color: '#a855f7',
    role: '法师 · 语法爆发',
    passiveName: '句法共振',
    passiveDesc: '每拼1词额外+4 SP，语法奥义威力+25%，语法思考+4秒'
  },
  aegis_knight: {
    id: 'aegis_knight',
    name: '圣辉守卫',
    icon: '🛡️',
    color: '#f59e0b',
    role: '战士 · 稳健护盾',
    passiveName: '词魂霸体',
    passiveDesc: '开局自带1层圣盾，每3连击回6%血，拼错仅减半连击不断档'
  }
};

export const SKILLS = {
  slash: {
    id: 'slash',
    kind: 'fill',
    name: '瞬息连斩',
    cost: 35,
    timeLimit: 15,
    badge: '语法填空',
    desc: '答对语法填空触发高额穿透连斩，并回复全体武器耐久 +15%'
  },
  aegis: {
    id: 'aegis',
    kind: 'fix',
    name: '句法圣盾',
    cost: 45,
    timeLimit: 18,
    badge: '语法改错',
    desc: '识别地道规范句式，立即恢复 26% 生命并展开圣盾格挡下一次 Boss 重击'
  },
  meteor: {
    id: 'meteor',
    kind: 'order',
    name: '词句天罚',
    cost: 75,
    timeLimit: 24,
    badge: '语序重组',
    desc: '拼出完整地道英语句子，召唤全屏流星天罚重创 Boss 并开启 15 秒暴走双倍伤害'
  }
};

export function computeSpellingDiff(typed, expected) {
  const exp = String(expected || '').trim().toLowerCase();
  const act = String(typed || '').trim().toLowerCase();
  const maxLen = Math.max(exp.length, act.length);
  const chars = [];
  let matchCount = 0;
  let firstDiffIndex = -1;

  for (let i = 0; i < maxLen; i++) {
    const eCh = i < exp.length ? exp[i] : '';
    const aCh = i < act.length ? act[i] : '';
    const ok = eCh !== '' && eCh === aCh;
    if (ok) {
      matchCount += 1;
    } else if (firstDiffIndex === -1) {
      firstDiffIndex = i;
    }
    chars.push({ expected: eCh, actual: aCh, ok });
  }

  return {
    expected: exp,
    typed: act,
    chars,
    matchCount,
    firstDiffIndex
  };
}

function computeBatchDistribution(totalCount, templateSizes) {
  if (totalCount <= 0) return [];
  const sizes = Array.isArray(templateSizes) && templateSizes.length > 0
    ? templateSizes.filter(n => Number.isFinite(n) && n > 0)
    : [totalCount];
  if (sizes.length === 0) return [totalCount];

  const templateSum = sizes.reduce((a, b) => a + b, 0);
  if (totalCount === templateSum) {
    return [...sizes];
  }

  if (sizes.length === 1) {
    if (totalCount <= Math.max(5, sizes[0])) return [totalCount];
    const batchCount = Math.ceil(totalCount / Math.max(3, sizes[0]));
    const base = Math.floor(totalCount / batchCount);
    const rem = totalCount % batchCount;
    return Array.from({ length: batchCount }, (_, i) => base + (i < rem ? 1 : 0));
  }

  if (totalCount <= sizes[0]) {
    return [totalCount];
  }

  if (totalCount < templateSum) {
    let acc = 0;
    let batchCount = 0;
    for (const s of sizes) {
      acc += s;
      batchCount += 1;
      if (acc >= totalCount) break;
    }
    batchCount = Math.max(1, Math.min(batchCount, totalCount));
    while (batchCount > 1 && Math.floor(totalCount / batchCount) < 2) {
      batchCount -= 1;
    }
    const base = Math.floor(totalCount / batchCount);
    const rem = totalCount % batchCount;
    return Array.from({ length: batchCount }, (_, i) => base + (i < rem ? 1 : 0));
  }

  // More words than mode template (e.g. 12-word custom deck): keep batches balanced (<= 4 per batch)
  const batchCount = Math.max(sizes.length, Math.ceil(totalCount / 4));
  const base = Math.floor(totalCount / batchCount);
  const rem = totalCount % batchCount;
  return Array.from({ length: batchCount }, (_, i) => base + (i >= batchCount - rem ? 1 : 0));
}

const MAX_CONCURRENT_RUSTING = 2;

export class GameEngine {
  constructor(config, callbacks = {}) {
    this.config = config || {};
    this.cb = callbacks || {}; // { onUpdate, onEvent, onSkillOpen, onFinish }

    this.mode = MODES[this.config.mode] || MODES.focus;
    this.difficulty = DIFFICULTIES[this.config.difficulty] || DIFFICULTIES.knight;
    const validAssist = ['guided', 'standard', 'hardcore'];
    this.assistMode = validAssist.includes(this.config.assistMode) ? this.config.assistMode : 'guided';
    this.dictationMode = !!this.config.dictationMode;
    const heroClassId = (this.config.heroClass && HERO_CLASSES[this.config.heroClass])
      ? this.config.heroClass
      : 'blade_master';
    this.heroClassId = heroClassId;
    this.heroClass = HERO_CLASSES[heroClassId];
    this.unitId = String(this.config.unitId || '');
    this.stageMeta = this.config.stageMeta ? { ...this.config.stageMeta } : null;
    this.dailyChallengeMeta = this.config.dailyChallengeMeta ? { ...this.config.dailyChallengeMeta } : null;
    this.grammarTier = getGrammarTierForTextbook(this.config.textbookId);
    this.grammarAllowedKeys = this.config.grammarAllowedKeys instanceof Set
      ? new Set(this.config.grammarAllowedKeys)
      : (Array.isArray(this.config.grammarAllowedKeys) && this.config.grammarAllowedKeys.length > 0
        ? new Set(this.config.grammarAllowedKeys)
        : null);
    this.grammarFocusLabel = String(this.config.grammarFocusLabel || '');

    // Select words according to mode capacity (custom decks in standard mode may carry up to 12 words)
    const rawWords = Array.isArray(this.config.words) ? this.config.words : [];
    const wordCap = (this.config.textbookId === 'custom' && this.mode.id === 'standard')
      ? Math.max(this.mode.wordCount, Math.min(12, rawWords.length))
      : this.mode.wordCount;
    const baseWords = rawWords.slice(0, wordCap);

    // Expanding Rehearsal batch distribution
    const batchPlan = computeBatchDistribution(baseWords.length, this.mode.batchSizes);
    const batchIndices = [];
    batchPlan.forEach((count, bIdx) => {
      for (let i = 0; i < count; i++) {
        batchIndices.push(bIdx + 1);
      }
    });
    this.totalBatches = Math.max(1, batchPlan.length);
    this.unlockedBatchCount = 1;

    this.weapons = baseWords.map((w, idx) => ({
      ...w,
      word: String(w.word || '').trim().toLowerCase(),
      weaponName: w.weaponName || w.word || `武器#${idx + 1}`,
      baseAtk: Number.isFinite(w.baseAtk) ? w.baseAtk : 38,
      index: idx,
      batchIndex: batchIndices[idx] || 1,
      status: 'locked', // locked | ready | rusting | sealed
      durability: 100,
      star: 0, // 0..3
      forgedCount: 0,
      reviewCount: 0,
      blindSuccessCount: 0,
      mistakeCount: 0,
      recentStreak: 0,
      isMastered: false,
      wrongInputs: [],
      lastReviewedAt: 0,
      hintRevealedCount: 0,
      meaningPeeked: false,
      dictationPureCount: 0,
      masteryScore: 0 // 0..100
    }));

    this.totalDuration = this.mode.durationSec;
    this.timeLeft = this.totalDuration;
    this.elapsed = 0;
    this.wave = 1; // 1..4 (learning progression wave, decoupled from Boss phase)
    this.bossPhase = 1;

    this.heroMaxHp = 100;
    this.heroHp = 100;
    this.heroShield = this.heroClassId === 'aegis_knight' ? 1 : 0;
    this.sp = 15; // 0..100 grammar mana
    this.rage = 0; // 0..100 KOF MAX rage gauge
    this.maxModeTimer = 0; // 0..12s MAX awakening timer
    this.maxBurstCount = 0;
    this.counterCount = 0;
    this.fastSpellCount = 0;
    this.cleanSpellCount = 0;
    this.blindSpellCount = 0;
    this.dictationPureHits = 0;
    this.dictationPeekCount = 0;
    this.dictationTotalHits = 0;
    this.firstBloodDone = false;

    // Optional co-op team context (null in solo mode for 100% backward compatibility)
    this.teamContext = this.config.teamContext
      ? {
          ...this.config.teamContext,
          teamMode: this.config.teamContext.teamMode || 'raid',
          members: Array.isArray(this.config.teamContext.members)
            ? this.config.teamContext.members.map(m => ({ ...m }))
            : [],
          currentAccountId: this.config.teamContext.currentAccountId || ''
        }
      : null;

    const baseBossMaxHp = 920 * this.difficulty.bossHpMult * (this.mode.bossHpFactor || 1);
    const isRaidTeam = this.teamContext && this.teamContext.teamMode === 'raid';
    const raidMemberCount = isRaidTeam ? Math.max(1, this.teamContext.members.length) : 1;
    const raidHpMult = isRaidTeam
      ? 1 + Math.min(3, Math.max(0, raidMemberCount - 1)) * 0.45
      : 1;

    this.bossMaxHp = Math.round(baseBossMaxHp * raidHpMult);
    this.bossHp = this.bossMaxHp;
    this.bossShield = 0;
    this.bossCharge = 0; // 0..1
    this.bossAttackCycle = this.mode.bossAttackSec / this.difficulty.bossSpeedMult;
    this.focusGraceTimer = (this.difficulty.focusGraceSec || 0) + (this.dictationMode ? 3.5 : 0);

    this.playerDamageDealt = 0;
    this.teamDamageDealt = 0;
    this.memberContributions = {};
    this.botStates = [];

    if (this.teamContext) {
      this.teamContext.members.forEach((m, idx) => {
        if (!m || !m.accountId) return;
        this.memberContributions[m.accountId] = {
          accountId: m.accountId,
          nickname: m.nickname || '队员',
          avatar: m.avatar || (m.isBot ? '🤖' : '⚔️'),
          isBot: !!m.isBot,
          damage: 0,
          forged: 0,
          mastery: 0,
          combo: 0,
          lastAction: ''
        };

        // Strictly only spawn AI companion pacing timers for explicitly flagged isBot: true teammates
        if (m.isBot === true && m.accountId !== this.teamContext.currentAccountId) {
          this.botStates.push({
            accountId: m.accountId,
            nickname: m.nickname || `AI陪练${idx + 1}`,
            avatar: m.avatar || '🤖',
            countdown: 7 + Math.random() * 6,
            actionCount: 0,
            forgedIndices: new Set(),
            reviewCounts: new Map(),
            combo: 0
          });
        }
      });

      if (this.teamContext.currentAccountId && !this.memberContributions[this.teamContext.currentAccountId]) {
        this.memberContributions[this.teamContext.currentAccountId] = {
          accountId: this.teamContext.currentAccountId,
          nickname: '我',
          avatar: '⚔️',
          isBot: false,
          damage: 0,
          forged: 0,
          mastery: 0,
          combo: 0,
          lastAction: ''
        };
      }
    }

    this.frenzyTimer = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.score = 0;
    this.totalAttempts = 0;
    this.correctAttempts = 0;
    this.grammarAttempts = 0;
    this.grammarCorrect = 0;
    this.grammarHistory = [];
    this.usedGrammarKeys = new Set();

    // V9 Boss Syntax Barrier (句法破防结界)
    this.syntaxBarrierEnabled = this.config.syntaxBarrierEnabled !== false;
    this.syntaxBarrier = null;
    this.syntaxBreakCount = 0;
    this.syntaxBonusTimer = 0;
    this.wordsSinceBarrier = 0;
    this.barrierHpThresholdsHit = new Set();
    this.barrierCooldown = 0;
    this._syntaxBarrierSeq = 0;

    this.activeWeaponIdx = 0;
    this.activeHintLevel = this.weapons[0] ? this.computeHintLevel(this.weapons[0]) : 1;
    this.focusStartedAt = nowMs();

    this.nextMaintenanceAt = this.mode.maintenanceIntervalSec * 0.72;
    this.nextSealAt = this.totalDuration * 0.52;
    this.paused = false;
    this.activeSkillModal = null;
    this.finished = false;

    this.tickTimer = null;
  }

  start() {
    this.selectBestTarget(true);
    this.emitUpdate();
    this.tickTimer = setInterval(() => this.tick(0.25), 250);
  }

  stop() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  setPaused(p) {
    this.paused = !!p;
    this.emitUpdate();
  }

  getWaveFromElapsed() {
    const ratio = this.totalDuration > 0 ? this.elapsed / this.totalDuration : 0;
    const total = this.weapons.length;
    const forgedCount = this.weapons.filter(w => w.forgedCount > 0).length;
    const reviewedCount = this.weapons.filter(w => w.reviewCount >= 1).length;
    const allForged = total > 0 && forgedCount === total;
    const allReviewedOnce = total > 0 && reviewedCount === total;
    const avgMastery = this.getAverageMastery();

    // Wave 4: Final blind recall awakening
    if ((allForged && allReviewedOnce && avgMastery >= 62) || (allForged && ratio >= 0.72) || ratio >= 0.80) {
      return 4;
    }

    // Wave 3: Full-deck cross review & Boss Seal
    if (this.totalBatches > 1) {
      if ((allForged && this.unlockedBatchCount >= this.totalBatches) || ratio >= 0.55) {
        return 3;
      }
    } else {
      if ((allForged && reviewedCount >= Math.ceil(total / 2)) || ratio >= 0.55) {
        return 3;
      }
    }

    // Wave 2: Expanding rehearsal / first batch forged & entering maintenance
    const batch1Words = this.weapons.filter(w => w.batchIndex === 1);
    const batch1Forged = batch1Words.length > 0 && batch1Words.every(w => w.forgedCount > 0);
    if (
      this.unlockedBatchCount >= 2 ||
      batch1Forged ||
      (this.totalBatches === 1 && forgedCount >= Math.ceil(total / 2)) ||
      ratio >= 0.25
    ) {
      return 2;
    }

    return 1;
  }

  updateWave() {
    const newWave = this.getWaveFromElapsed();
    if (newWave > this.wave) {
      this.wave = newWave;
      if (this.wave === 4 && this.bossShield <= 0) {
        this.bossShield = 3; // Need 3 blind/review hits to shatter final shield
      }
      this.cb.onEvent?.({ type: 'wave_change', wave: this.wave, info: this.getWaveInfo(this.wave) });
    }
  }

  getWaveInfo(w = this.wave) {
    const total = this.weapons.length || this.mode.wordCount;
    const map = {
      1: { title: '阶段 1 · 初批锻造', desc: '先攻克首批核心词，带音标与词形编码辅助' },
      2: { title: '阶段 2 · 滚雪球扩词维护', desc: '巩固已学武器并分批解锁新词，防记忆过载' },
      3: { title: '阶段 3 · 全词交叉复习', desc: `全 ${total} 词交叉维护与 Boss 封印点名，去提示回忆` },
      4: { title: '阶段 4 · 终局盲拼觉醒', desc: '盲拼连击击破 Boss 遗忘护盾，彻底锁牢记忆' }
    };
    return map[w] || map[1];
  }

  tick(dt) {
    if (this.paused || this.activeSkillModal || this.finished) return;

    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.totalDuration - this.elapsed);

    // Frenzy, MAX Mode & Syntax Barrier timers
    if (this.frenzyTimer > 0) {
      this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    }
    if (this.maxModeTimer > 0) {
      this.maxModeTimer = Math.max(0, this.maxModeTimer - dt);
    }
    if (this.syntaxBonusTimer > 0) {
      this.syntaxBonusTimer = Math.max(0, this.syntaxBonusTimer - dt);
    }
    if ((!this.syntaxBarrier || !this.syntaxBarrier.active) && this.barrierCooldown > 0) {
      this.barrierCooldown = Math.max(0, this.barrierCooldown - dt);
    }

    // Check Wave transition (driven by learning progress + elapsed time)
    this.updateWave();

    // Gradual durability decay for forged ready weapons, strictly capped at MAX_CONCURRENT_RUSTING (2)
    // Frozen while KOF MAX Mode awakening is active!
    const forgedWeapons = this.weapons.filter(w => w.batchIndex <= this.unlockedBatchCount && w.status !== 'locked');
    if (this.maxModeTimer <= 0) {
      let rustingCount = this.weapons.filter(w => w.status === 'rusting').length;
      const readyWeapons = forgedWeapons
        .filter(w => w.status === 'ready')
        .sort((a, b) => (a.durability - b.durability) || (a.masteryScore - b.masteryScore));

      readyWeapons.forEach(w => {
        // Decay slightly faster on lower-mastery words so weak words return for review sooner
        const masteryFactor = 1.25 - (w.masteryScore / 180);
        const decayPerSec = (100 / (this.mode.maintenanceIntervalSec * 1.45)) * masteryFactor;
        const nextDur = Math.max(0, w.durability - decayPerSec * dt);

        if (rustingCount < MAX_CONCURRENT_RUSTING) {
          w.durability = nextDur;
          if (w.durability <= 32) {
            w.status = 'rusting';
            rustingCount += 1;
            this.cb.onEvent?.({ type: 'weapon_rusting', weapon: w });
          }
        } else {
          // Already at cap (2 rusting): hold durability at 34 in a calm queue to prevent red-alert panic
          w.durability = w.durability > 34 ? Math.max(34, nextDur) : w.durability;
        }
      });
    }

    // Periodic scheduled Maintenance Wave
    if (this.elapsed >= this.nextMaintenanceAt && forgedWeapons.length >= 2) {
      this.nextMaintenanceAt = this.elapsed + this.mode.maintenanceIntervalSec;
      this.triggerScheduledMaintenance();
    }

    // Wave 3/4 Boss Seal challenge (targets a ready weapon for blind recall)
    const minForSeal = Math.min(4, this.weapons.length);
    if (this.wave >= 3 && this.elapsed >= this.nextSealAt && forgedWeapons.length >= minForSeal) {
      this.nextSealAt = this.elapsed + this.mode.sealIntervalSec;
      this.triggerBossSeal();
    }

    // Boss attack charge bar (paused during focusGraceTimer; slowed to 60% while Syntax Barrier is active)
    const barrierChargeMult = (this.syntaxBarrier && this.syntaxBarrier.active) ? 0.6 : 1.0;
    if (this.focusGraceTimer > 0) {
      const graceUsed = Math.min(this.focusGraceTimer, dt);
      this.focusGraceTimer = Math.max(0, this.focusGraceTimer - graceUsed);
      const remDt = dt - graceUsed;
      if (remDt > 0) {
        this.bossCharge += (remDt / this.bossAttackCycle) * barrierChargeMult;
      }
    } else {
      this.bossCharge += (dt / this.bossAttackCycle) * barrierChargeMult;
    }

    if (this.bossCharge >= 1) {
      this.bossCharge = 0;
      this.executeBossAttack();
    }

    // AI study companion pacing (strictly only for members explicitly marked isBot: true)
    if (this.botStates.length > 0 && !this.finished) {
      this.updateAiTeammates(dt);
      if (this.finished) return;
    }

    // End condition: time up
    if (this.timeLeft <= 0) {
      this.finishBattle('time_complete');
      return;
    }

    this.emitUpdate();
  }

  triggerScheduledMaintenance() {
    const currentRusting = this.weapons.filter(w => w.status === 'rusting').length;
    const slotsAvailable = Math.max(0, MAX_CONCURRENT_RUSTING - currentRusting);
    if (slotsAvailable === 0) return;

    const candidates = this.weapons
      .filter(w => w.batchIndex <= this.unlockedBatchCount && w.status === 'ready')
      .sort((a, b) => (a.masteryScore - b.masteryScore) || (a.lastReviewedAt - b.lastReviewedAt));

    if (candidates.length === 0) return;
    const count = Math.min(slotsAvailable, candidates.length);
    const chosen = candidates.slice(0, count);
    chosen.forEach(w => {
      w.status = 'rusting';
      w.durability = Math.min(w.durability, 25);
    });
    this.cb.onEvent?.({
      type: 'maintenance_wave',
      weapons: chosen,
      message: `⏰ 定时复习维护！${chosen.map(c => c.weaponName).join('、')} 耐久告急，快重新输入单词名重铸！`
    });
  }

  triggerBossSeal() {
    // Keep at most 1 sealed weapon on screen at a time to preserve calm focus
    if (this.weapons.some(w => w.status === 'sealed')) return;
    const readyOnes = this.weapons
      .filter(w => w.batchIndex <= this.unlockedBatchCount && w.status === 'ready')
      .sort((a, b) => a.blindSuccessCount - b.blindSuccessCount || a.masteryScore - b.masteryScore);
    if (readyOnes.length === 0) return;
    const target = readyOnes[0];
    target.status = 'sealed';
    this.cb.onEvent?.({
      type: 'weapon_sealed',
      weapon: target,
      message: `🔮 Boss 封印了【${target.weaponName}】！听音或看释义盲拼即可解封并造成双倍反击！`
    });
  }

  executeBossAttack() {
    const rustCount = this.weapons.filter(w => w.status === 'rusting' || w.status === 'sealed').length;
    const baseDmg = Math.round((8 + this.wave * 2.5 + rustCount * 1.4) * this.difficulty.bossAtkMult);

    if (this.heroShield > 0) {
      this.heroShield -= 1;
      this.cb.onEvent?.({ type: 'boss_attack', damage: 0, blocked: true });
      return;
    }

    this.heroHp = Math.max(10, this.heroHp - baseDmg);
    // Keep lesson uninterrupted via Soul Resilience second-wind revival
    if (this.heroHp <= 10) {
      this.heroHp = 45;
      this.combo = 0;
      this.cb.onEvent?.({
        type: 'second_wind',
        damage: baseDmg,
        message: '💫 词魂护体触发！血量回升至 45%，快使用【句法圣盾】或连击重铸稳住战局！'
      });
    } else {
      this.cb.onEvent?.({ type: 'boss_attack', damage: baseDmg, blocked: false });
    }
  }

  computeHintLevel(w) {
    if (!w) return 1;
    if (this.dictationMode) return 3;
    if (this.assistMode === 'hardcore') return 3;
    if (w.status === 'locked') return 1; // Initial forge: Lv.1 full/guided or standard scaffold
    if (w.status === 'sealed' || this.wave === 4 || w.reviewCount >= 2) return 3; // Blind recall
    return 2; // Maintenance review: Lv.2 meaning + phonetic + length boxes
  }

  selectWeapon(idx, speak = true) {
    if (idx < 0 || idx >= this.weapons.length) return;
    const prevIdx = this.activeWeaponIdx;
    const w = this.weapons[idx];

    // If the learner manually clicks a weapon from a future batch, advance unlockedBatchCount seamlessly
    if (w.batchIndex > this.unlockedBatchCount) {
      const prevBatch = this.unlockedBatchCount;
      this.unlockedBatchCount = Math.min(this.totalBatches, w.batchIndex);
      const newlyUnlocked = this.weapons.filter(
        x => x.batchIndex > prevBatch && x.batchIndex <= this.unlockedBatchCount
      );
      this.cb.onEvent?.({
        type: 'batch_unlocked',
        batch: this.unlockedBatchCount,
        totalBatches: this.totalBatches,
        words: newlyUnlocked,
        message: `🔓 已提前解锁至第 ${this.unlockedBatchCount}/${this.totalBatches} 批词库（${newlyUnlocked.map(x => x.weaponName).join('、')}）！`
      });
    }

    if (idx !== prevIdx && this.weapons[prevIdx]) {
      this.weapons[prevIdx].meaningPeeked = false;
    }
    this.activeWeaponIdx = idx;
    w.hintRevealedCount = 0;
    w.meaningPeeked = false;
    this.activeHintLevel = this.computeHintLevel(w);
    this.focusStartedAt = nowMs();

    // Pause Boss charge briefly when focusing a locked word or switching target word
    // Dictation mode adds +3.5s listening grace so learners can hear & replay safely
    if (idx !== prevIdx || w.status === 'locked') {
      this.focusGraceTimer = (this.difficulty.focusGraceSec || 0) + (this.dictationMode ? 3.5 : 0);
    }

    if (speak) {
      this.cb.onEvent?.({ type: 'focus_weapon', weapon: w, hintLevel: this.activeHintLevel });
    }
    this.emitUpdate();
  }

  selectBestTarget(speak = true) {
    if (this.weapons.length === 0) return;

    // Prioritize strictly within unlocked batches (Expanding Rehearsal)
    const unlockedPool = this.weapons.filter(w => w.batchIndex <= this.unlockedBatchCount);
    const pool = unlockedPool.length > 0 ? unlockedPool : this.weapons;

    // Priority: 1. Sealed weapon  2. Rusting weapon  3. Locked weapon in unlocked batches  4. Least-reviewed / lowest-mastery ready weapon
    const sealed = pool.find(w => w.status === 'sealed');
    if (sealed) return this.selectWeapon(sealed.index, speak);

    const rusting = pool
      .filter(w => w.status === 'rusting')
      .sort((a, b) => (a.durability - b.durability) || (a.lastReviewedAt - b.lastReviewedAt))[0];
    if (rusting) return this.selectWeapon(rusting.index, speak);

    const locked = pool.find(w => w.status === 'locked');
    if (locked) return this.selectWeapon(locked.index, speak);

    // All unlocked weapons are forged & ready: prefer unreviewed words first, then lowest mastery / oldest review
    const others = pool.filter(w => w.index !== this.activeWeaponIdx);
    const candidates = others.length > 0 ? others : pool;
    const nextReady = [...candidates].sort((a, b) => {
      const aUnrev = a.reviewCount === 0 ? 0 : 1;
      const bUnrev = b.reviewCount === 0 ? 0 : 1;
      if (aUnrev !== bUnrev) return aUnrev - bUnrev;
      if (a.masteryScore !== b.masteryScore) return a.masteryScore - b.masteryScore;
      return a.lastReviewedAt - b.lastReviewedAt;
    })[0];

    return this.selectWeapon(nextReady.index, speak);
  }

  checkBatchProgression(justCompletedIdx = -1) {
    if (this.unlockedBatchCount >= this.totalBatches) return false;

    const unlockedWeapons = this.weapons.filter(w => w.batchIndex <= this.unlockedBatchCount);
    if (unlockedWeapons.length === 0) return false;

    const allUnlockedForged = unlockedWeapons.every(w => w.forgedCount >= 1);
    if (!allUnlockedForged) return false;

    const currentBatchWords = this.weapons.filter(w => w.batchIndex === this.unlockedBatchCount);
    if (currentBatchWords.length === 0) return false;

    const requiredReviews = Math.ceil(currentBatchWords.length * 0.67);
    const reviewedInBatch = currentBatchWords.filter(w => w.reviewCount >= 1).length;

    if (reviewedInBatch >= requiredReviews) {
      this.unlockedBatchCount = Math.min(this.totalBatches, this.unlockedBatchCount + 1);
      const newlyUnlocked = this.weapons.filter(w => w.batchIndex === this.unlockedBatchCount);
      this.cb.onEvent?.({
        type: 'batch_unlocked',
        batch: this.unlockedBatchCount,
        totalBatches: this.totalBatches,
        words: newlyUnlocked,
        message: `🚀 第 ${this.unlockedBatchCount}/${this.totalBatches} 批新武器解锁（${newlyUnlocked.map(w => w.weaponName).join('、')}）！滚雪球扩词开启！`
      });
      return true;
    }

    // Schedule gentle consolidation review for unreviewed words in the latest batch (strictly obeying max 2 rusting cap)
    const currentRusting = this.weapons.filter(w => w.status === 'rusting').length;
    const slotsAvailable = Math.max(0, MAX_CONCURRENT_RUSTING - currentRusting);
    if (slotsAvailable > 0) {
      const needConsolidation = currentBatchWords
        .filter(w => w.reviewCount === 0 && w.status === 'ready')
        .sort((a, b) => {
          const aJust = a.index === justCompletedIdx ? 1 : 0;
          const bJust = b.index === justCompletedIdx ? 1 : 0;
          if (aJust !== bJust) return aJust - bJust;
          return a.lastReviewedAt - b.lastReviewedAt;
        });

      const remainingNeeded = Math.max(1, requiredReviews - reviewedInBatch);
      const toRust = needConsolidation.slice(0, Math.min(slotsAvailable, remainingNeeded));
      toRust.forEach(w => {
        w.status = 'rusting';
        w.durability = Math.min(w.durability, 28);
      });
    }

    return false;
  }

  revealMicroHint() {
    const w = this.weapons[this.activeWeaponIdx];
    if (!w) return;
    w.hintRevealedCount = Math.min(Math.max(0, w.word.length - 1), w.hintRevealedCount + 2);
    this.emitUpdate();
  }

  revealMeaningPeek() {
    if (!this.dictationMode || this.finished || this.paused) return false;
    const w = this.weapons[this.activeWeaponIdx];
    if (!w) return false;
    if (!w.meaningPeeked) {
      w.meaningPeeked = true;
      this.dictationPeekCount += 1;
    }
    this.cb.onEvent?.({ type: 'dictation_peek', weapon: w });
    this.emitUpdate();
    return true;
  }

  recalcMastery(w) {
    // Mastery 0..100 with fair recovery: consecutive clean recalls offset earlier slip-ups
    const forgePts = w.forgedCount > 0 ? 30 : 0;
    const reviewPts = Math.min(35, w.reviewCount * 18);
    const blindPts = Math.min(35, w.blindSuccessCount * 20);
    const effectiveMistakes = Math.max(0, w.mistakeCount - Math.floor((w.recentStreak || 0) / 2));
    const penalty = Math.min(25, effectiveMistakes * 6);

    w.masteryScore = Math.max(0, Math.min(100, forgePts + reviewPts + blindPts - penalty));
    w.isMastered = w.masteryScore >= 80 && (w.mistakeCount === 0 || (w.recentStreak || 0) >= 2);

    if (w.masteryScore >= 85) w.star = 3;
    else if (w.masteryScore >= 55) w.star = 2;
    else if (w.forgedCount > 0) w.star = 1;
    else w.star = 0;
  }

  canDefeatBoss() {
    if (this.weapons.length === 0) return false;
    const allForged = this.weapons.every(x => x.forgedCount > 0);
    const allReviewedOnce = this.weapons.every(x => x.reviewCount >= 1);
    const avgMastery = this.getAverageMastery();
    return allForged && allReviewedOnce && (avgMastery >= 78 || this.elapsed >= this.totalDuration * 0.72);
  }

  isBossVulnerable() {
    return this.bossCharge >= 0.65 && this.bossCharge < 1;
  }

  canActivateMaxMode() {
    return this.rage >= 100 && this.maxModeTimer <= 0 && !this.finished && !this.paused && !this.activeSkillModal;
  }

  activateMaxMode() {
    if (!this.canActivateMaxMode()) return false;
    this.rage = 0;
    this.maxModeTimer = 12;
    this.heroHp = Math.min(this.heroMaxHp, this.heroHp + 8);
    this.maxBurstCount += 1;
    this.score += 240;

    const activeW = this.weapons[this.activeWeaponIdx] || this.weapons[0];
    this.cb.onEvent?.({
      type: 'max_mode_activated',
      heroClass: this.heroClassId,
      duration: 12,
      word: activeW ? activeW.word : '',
      maxBurstCount: this.maxBurstCount
    });
    this.emitHighlightBanner(
      '🔥 MAX 词魂爆气！',
      '全攻 ×1.6 · 武器耐久冻结 12 秒',
      'gold',
      3
    );
    this.emitUpdate();
    return true;
  }

  emitHighlightBanner(title, subtitle = '', tone = 'gold', tier = 1) {
    this.cb.onEvent?.({
      type: 'highlight_banner',
      title,
      subtitle,
      tone,
      tier
    });
  }

  tryTriggerFirstBlood(subtitle = '') {
    if (this.firstBloodDone) return false;
    this.firstBloodDone = true;
    this.emitHighlightBanner('FIRST BLOOD · 首锋破晓', subtitle, 'crimson', 2);
    return true;
  }

  checkComboHighlight() {
    const milestones = {
      3: { title: 'TRIPLE BLADE · 三连斩词', subtitle: '节奏起飞 · 连击伤害飙升', tone: 'cyan', tier: 1 },
      5: { title: 'KILLING SPREE · 锋芒毕露', subtitle: '五连斩达成 · 暴击手感火热', tone: 'gold', tier: 2 },
      8: { title: 'UNSTOPPABLE · 势不可挡', subtitle: '八连斩词 · 无人能挡的词锋', tone: 'crimson', tier: 3 },
      10: { title: 'LEGENDARY · 词魂超神', subtitle: '十连超神 · 记词如行云流水', tone: 'arcane', tier: 4 },
      15: { title: 'GODLIKE · 词锋传说', subtitle: '十五连传说 · 掌控全场节奏', tone: 'gold', tier: 5 }
    };
    const m = milestones[this.combo];
    if (m) {
      this.emitHighlightBanner(m.title, m.subtitle, m.tone, m.tier);
    }
  }

  handleBossZeroHp(source = 'spell') {
    if (this.canDefeatBoss()) {
      this.cb.onEvent?.({ type: 'ko_finish', source });
      this.finishBattle('boss_defeated');
      return true;
    }

    // Decoupled Boss evolution: Boss revives into next phase without forcing learning wave to 4
    this.bossPhase += 1;
    this.barrierHpThresholdsHit.clear();
    const phaseScale = Math.max(0.65, 0.82 - (this.bossPhase - 2) * 0.04);
    this.bossMaxHp = Math.max(220, Math.round(this.bossMaxHp * phaseScale));
    this.bossHp = this.bossMaxHp;
    if (this.wave === 4 && this.bossShield <= 0) {
      this.bossShield = 3;
    }
    this.score += 500;

    const prefix = source === 'grammar'
      ? '⚡ 语法奥义击溃 Boss 护体！'
      : (source === 'team' ? '🔥 小队合力击溃 Boss！' : '🔥 Boss 被击溃并重塑形态！');
    this.cb.onEvent?.({
      type: 'boss_evolved',
      bossPhase: this.bossPhase,
      wave: this.wave,
      info: this.getWaveInfo(this.wave),
      message: `${prefix}Boss 进化至第 ${this.bossPhase} 形态，继续完成全词巩固与复习彻底封印它！`
    });
    this.tryTriggerFirstBlood('首次击破 Boss 形态！');
    return false;
  }

  submitSpelling(rawInput) {
    if (this.finished || this.paused || this.activeSkillModal) return null;
    const w = this.weapons[this.activeWeaponIdx];
    if (!w) return null;

    const typed = String(rawInput || '').trim().toLowerCase();
    if (!typed) return null;

    this.totalAttempts += 1;

    if (typed !== w.word) {
      const diff = computeSpellingDiff(typed, w.word);
      w.mistakeCount += 1;
      w.recentStreak = 0;
      if (w.wrongInputs.length < 6 && !w.wrongInputs.includes(typed)) {
        w.wrongInputs.push(typed);
      }
      // Aegis Knight passive: only halves combo on spelling mistake instead of resetting to 0
      if (this.heroClassId === 'aegis_knight') {
        this.combo = Math.floor(this.combo / 2);
      } else {
        this.combo = 0;
      }
      this.bossCharge = Math.min(0.95, this.bossCharge + 0.12);
      this.recalcMastery(w);
      this.syncPlayerContributionMeta();
      this.cb.onEvent?.({
        type: 'spell_wrong',
        weapon: w,
        typed,
        diff,
        dictationMode: this.dictationMode
      });
      this.emitUpdate();
      return { ok: false, expected: w.word, diff, dictationMode: this.dictationMode };
    }

    // Correct spelling!
    this.correctAttempts += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const responseMs = Math.max(400, nowMs() - this.focusStartedAt);
    const prevStatus = w.status;
    const isClean = w.hintRevealedCount === 0;
    const wasMeaningPeeked = !!w.meaningPeeked;
    const isPureDictation = this.dictationMode && !wasMeaningPeeked && isClean;
    const wasBlind = this.activeHintLevel >= 3 && isClean;
    const isFastSpell = responseMs < 4500;
    const isDoubleStrike = this.heroClassId === 'blade_master' && isFastSpell;
    const isCounter = this.isBossVulnerable();

    if (this.dictationMode) {
      this.dictationTotalHits += 1;
      if (isPureDictation) {
        this.dictationPureHits += 1;
        w.dictationPureCount = (w.dictationPureCount || 0) + 1;
      }
    }

    if (isClean) {
      w.recentStreak += 1;
      this.cleanSpellCount += 1;
    }
    if (wasBlind) {
      this.blindSpellCount += 1;
    }
    if (isFastSpell) {
      this.fastSpellCount += 1;
    }

    w.hintRevealedCount = 0;
    w.meaningPeeked = false;
    w.lastReviewedAt = this.elapsed;
    w.durability = 100;
    w.status = 'ready';

    let actionType = 'attack';
    let dmgMult = 1.0;
    let spGain = 12;
    let label = `${w.weaponName} 斩击!`;

    if (prevStatus === 'locked') {
      actionType = 'forge';
      w.forgedCount += 1;
      if (wasBlind) w.blindSuccessCount += 1;
      dmgMult = 1.35;
      spGain = 16;
      label = `初铸首击 · ${w.word}`;
    } else if (prevStatus === 'rusting') {
      actionType = 'repair';
      w.reviewCount += 1;
      if (wasBlind) w.blindSuccessCount += 1;
      dmgMult = 1.85;
      spGain = 22;
      label = `淬火重铸 · ${w.word}`;
      this.heroHp = Math.min(this.heroMaxHp, this.heroHp + 5);
    } else if (prevStatus === 'sealed') {
      actionType = 'unseal';
      w.reviewCount += 1;
      if (wasBlind) w.blindSuccessCount += 1;
      dmgMult = 2.15;
      spGain = 26;
      label = `破封反击 · ${w.word}`;
      this.heroHp = Math.min(this.heroMaxHp, this.heroHp + 8);
    } else {
      w.reviewCount += 1;
      if (wasBlind) w.blindSuccessCount += 1;
      dmgMult = wasBlind ? 1.5 : 1.05;
      spGain = wasBlind ? 16 : 11;
      label = wasBlind ? `词魂盲拼 · ${w.word}` : `连携攻击 · ${w.word}`;
    }

    // Class passives: Arcane Mage (+4 SP per word), Aegis Knight (every 3 combo heal 6% HP)
    if (this.heroClassId === 'arcane_mage') {
      spGain += 4;
    }
    if (this.heroClassId === 'aegis_knight' && this.combo > 0 && this.combo % 3 === 0) {
      this.heroHp = Math.min(this.heroMaxHp, this.heroHp + Math.round(this.heroMaxHp * 0.06));
    }

    // Speed + Combo + Frenzy/MAX + Blade Master Double Strike + KOF Counter-Parry + V9 Syntax Bonus/Barrier
    const speedBonus = isFastSpell ? 1.15 : 1.0;
    const doubleStrikeBonus = isDoubleStrike ? 1.22 : 1.0;
    const comboBonus = 1 + Math.min(0.6, this.combo * 0.05);
    const frenzyBonus = this.frenzyTimer > 0 ? 1.8 : 1.0;
    const maxModeBonus = this.maxModeTimer > 0 ? 1.6 : 1.0;
    // Soft cap when grammar frenzy and MAX mode stack simultaneously
    const burstBonus = Math.min(2.45, frenzyBonus * maxModeBonus);
    const counterBonus = isCounter ? 1.55 : 1.0;
    const dictationBonus = isPureDictation ? 1.25 : 1.0;
    const syntaxBonus = this.syntaxBonusTimer > 0 ? 1.35 : 1.0;

    let damage = Math.round(w.baseAtk * dmgMult * speedBonus * doubleStrikeBonus * comboBonus * burstBonus * counterBonus * dictationBonus * syntaxBonus);
    let brokeBossShield = false;
    if (this.bossShield > 0) {
      if (wasBlind || prevStatus === 'sealed' || prevStatus === 'rusting') {
        this.bossShield = Math.max(0, this.bossShield - 1);
        label = `✨ 破盾成功! (剩余 ${this.bossShield})`;
        brokeBossShield = true;
      } else {
        damage = Math.round(damage * 0.55);
      }
    }

    const barrierActive = !!(this.syntaxBarrier && this.syntaxBarrier.active);
    let barrierMitigated = false;
    let barrierMessage = '';
    if (barrierActive) {
      damage = Math.max(1, Math.round(damage * (this.syntaxBarrier.dmgReduction ?? 0.35)));
      barrierMitigated = true;
      barrierMessage = '⚡ Boss 展开句法结界！纯拼伤害降至 35%，快答主控区句法题破防！';
      label = `🛡️ 结界减伤 · ${w.word}`;
    } else {
      this.wordsSinceBarrier += 1;
    }

    // KOF Rage gauge gain
    let rageGain = wasBlind ? 22 : 15;
    if (prevStatus === 'rusting' || prevStatus === 'sealed') {
      rageGain += 6;
    }
    if (isPureDictation) {
      rageGain += 8;
    }
    if (isCounter) {
      this.bossCharge = 0;
      this.counterCount += 1;
      rageGain += 22;
      spGain += 10;
      this.score += 180;
      label = `COUNTER! 破招 · ${w.word}`;
    }
    if (isPureDictation && !isCounter && !brokeBossShield) {
      label = `🎧 听音贯耳 · ${w.word}`;
    }
    if (isDoubleStrike) {
      rageGain = Math.round(rageGain * 1.2);
    }

    this.bossHp = Math.max(0, this.bossHp - damage);
    this.sp = Math.min(100, this.sp + spGain);
    this.rage = Math.min(100, this.rage + rageGain);
    this.score += Math.round(damage * (wasBlind ? 1.4 : 1.0) + this.combo * 15) + (isPureDictation ? 65 : 0);
    this.recalcMastery(w);

    const forgedCount = this.weapons.filter(x => x.forgedCount > 0).length;
    const avgMastery = this.getAverageMastery();
    this.recordPlayerContribution(damage, forgedCount, avgMastery, label);

    const isCrit = actionType === 'repair' || actionType === 'unseal' || this.frenzyTimer > 0 || this.maxModeTimer > 0 || isCounter || isDoubleStrike || this.combo >= 5;
    this.cb.onEvent?.({
      type: 'spell_success',
      actionType,
      weapon: w,
      word: w.word,
      syllables: w.syllables || w.word,
      meaning: w.zh || '',
      damage,
      isCrit,
      isCounter,
      isDoubleStrike,
      isPureDictation,
      dictationMode: this.dictationMode,
      heroClass: this.heroClassId,
      wasBlind,
      barrierMitigated,
      barrierMessage,
      syntaxBonusActive: this.syntaxBonusTimer > 0,
      label,
      forgedCount,
      avgMastery,
      combo: this.combo,
      rage: this.rage
    });

    // MOBA & KOF highlights: First Blood (batch 1 forged / first counter), Combo Streak, Counter-Parry
    if (!this.firstBloodDone && prevStatus === 'locked') {
      const batch1Words = this.weapons.filter(x => x.batchIndex === 1);
      if (batch1Words.length > 0 && batch1Words.every(x => x.forgedCount > 0)) {
        this.tryTriggerFirstBlood('首批核心武器全员开锋！');
      }
    }
    this.checkComboHighlight();

    if (isCounter) {
      this.cb.onEvent?.({
        type: 'counter_parry',
        source: 'spell',
        weapon: w,
        word: w.word,
        syllables: w.syllables || w.word,
        meaning: w.zh || '',
        damage,
        element: w.element || 'lightning'
      });
      this.tryTriggerFirstBlood('首次破招打断 Boss 蓄力！');
      this.emitHighlightBanner(
        'SHUT DOWN · 完美破招！',
        `${w.word.toUpperCase()} 打断 Boss 蓄力重击 (+55%伤害)`,
        'crimson',
        3
      );
    }

    // Boss defeat / phase evolution check (strictly requires full forge + full review + mastery/time gate)
    if (this.bossHp <= 0) {
      if (this.handleBossZeroHp('spell')) {
        return { ok: true, actionType, damage, isCounter, isDoubleStrike, isPureDictation };
      }
    }

    // Advance Expanding Rehearsal batches & learning wave
    const batchUnlocked = this.checkBatchProgression(w.index);
    this.updateWave();

    this.selectBestTarget(true);

    // V9 Boss Syntax Barrier trigger check (after target focus so contextual challenge matches active word)
    if (this.checkSyntaxBarrierTriggers({ batchUnlocked, forgedCount })) {
      this.emitUpdate();
    }

    return { ok: true, actionType, damage, isCounter, isDoubleStrike, isPureDictation, barrierMitigated };
  }

  getSyntaxBarrierSnapshot() {
    if (!this.syntaxBarrier) return null;
    return {
      ...this.syntaxBarrier,
      challenge: this.syntaxBarrier.challenge ? { ...this.syntaxBarrier.challenge } : null
    };
  }

  tryTriggerSyntaxBarrier(triggerReason = 'word_streak_3', preferredKind = null) {
    if (!this.syntaxBarrierEnabled) return false;
    if (this.finished || this.paused || this.activeSkillModal) return false;
    if (this.syntaxBarrier && this.syntaxBarrier.active) return false;
    if (this.barrierCooldown > 0) return false;

    const activeWeapon = this.weapons[this.activeWeaponIdx] || this.weapons[0] || null;
    const challenge = pickContextualGrammarChallenge(
      this.grammarTier,
      activeWeapon,
      this.usedGrammarKeys,
      preferredKind,
      { allowedKeys: this.grammarAllowedKeys }
    );

    this._syntaxBarrierSeq += 1;
    this.syntaxBarrier = {
      active: true,
      id: this._syntaxBarrierSeq,
      triggerReason,
      challenge,
      dmgReduction: 0.35,
      openedAt: nowMs(),
      resolved: null
    };
    this.wordsSinceBarrier = 0;

    this.cb.onEvent?.({
      type: 'syntax_barrier_open',
      barrier: this.getSyntaxBarrierSnapshot(),
      triggerReason,
      message: '⚡ Boss 展开句法结界！纯拼伤害降至 35%，快答主控区句法题破防！'
    });
    return true;
  }

  checkSyntaxBarrierTriggers({ batchUnlocked = false, forgedCount = 0 } = {}) {
    if (!this.syntaxBarrierEnabled) return false;
    if (this.finished || this.paused || this.activeSkillModal) return false;
    if (this.syntaxBarrier && this.syntaxBarrier.active) return false;
    if (this.barrierCooldown > 0) return false;

    const hpRatio = this.bossMaxHp > 0 ? this.bossHp / this.bossMaxHp : 1;

    if (hpRatio <= 0.30 && !this.barrierHpThresholdsHit.has('30')) {
      if (this.tryTriggerSyntaxBarrier('boss_hp_30')) {
        this.barrierHpThresholdsHit.add('30');
        return true;
      }
    }

    if (hpRatio <= 0.65 && !this.barrierHpThresholdsHit.has('65')) {
      if (this.tryTriggerSyntaxBarrier('boss_hp_65')) {
        this.barrierHpThresholdsHit.add('65');
        return true;
      }
    }

    if (batchUnlocked) {
      if (this.tryTriggerSyntaxBarrier('batch_unlocked')) {
        return true;
      }
    }

    if (this.wordsSinceBarrier >= 3 && forgedCount >= 2) {
      if (this.tryTriggerSyntaxBarrier('word_streak_3')) {
        return true;
      }
    }

    return false;
  }

  answerSyntaxBarrier(answerPayload) {
    if (!this.syntaxBarrier || !this.syntaxBarrier.active || this.finished) return null;
    const barrier = this.syntaxBarrier;
    const q = barrier.challenge || {};

    let isCorrect = false;
    let userAnswerSummary = '';
    let correctText = '';

    if (q.skillKind === 'order') {
      correctText = Array.isArray(q.chunks) ? q.chunks.join(' ') : '';
      const rawSubmitted = Array.isArray(answerPayload)
        ? answerPayload.join(' ')
        : String(answerPayload ?? '');
      const normalizeSentence = (s) => String(s || '').trim().replace(/\s+/g, ' ');
      userAnswerSummary = normalizeSentence(rawSubmitted);
      isCorrect = userAnswerSummary.length > 0 &&
        userAnswerSummary.toLowerCase() === normalizeSentence(correctText).toLowerCase();
    } else {
      const opts = Array.isArray(q.options) ? q.options : [];
      correctText = typeof q.answer === 'number' && opts[q.answer] !== undefined ? opts[q.answer] : '';
      if (typeof answerPayload === 'number') {
        isCorrect = answerPayload === q.answer;
        userAnswerSummary = opts[answerPayload] !== undefined ? opts[answerPayload] : String(answerPayload);
      } else if (typeof answerPayload === 'string') {
        const trimmed = answerPayload.trim();
        if (/^[0-3]$/.test(trimmed)) {
          const parsedIdx = Number(trimmed);
          isCorrect = parsedIdx === q.answer;
          userAnswerSummary = opts[parsedIdx] !== undefined ? opts[parsedIdx] : trimmed;
        } else {
          userAnswerSummary = trimmed;
          isCorrect = trimmed.length > 0 && trimmed.toLowerCase() === String(correctText).trim().toLowerCase();
        }
      }
    }

    this.grammarAttempts += 1;
    this.grammarHistory.push({
      skillName: '句法破壁',
      point: q.point || '句法实战',
      prompt: q.prompt || q.zh || '',
      explanation: q.explanation || '',
      isCorrect,
      userAnswerSummary,
      correctText,
      source: 'syntax_barrier',
      key: q.key || null,
      topicId: q.topicId || null,
      tier: q.tier || this.grammarTier,
      quickHint: q.quickHint || '',
      question: { ...q }
    });

    this.syntaxBarrier = null;
    this.wordsSinceBarrier = 0;

    if (isCorrect) {
      this.grammarCorrect += 1;
      this.syntaxBreakCount += 1;
      this.syntaxBonusTimer = 12;
      this.barrierCooldown = 22;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);

      const isCounter = this.isBossVulnerable();
      const mageMult = this.heroClassId === 'arcane_mage' ? 1.25 : 1.0;
      const damage = Math.round(175 * (1 + this.wave * 0.14) * mageMult);

      this.bossHp = Math.max(0, this.bossHp - damage);
      if (this.bossShield > 0) {
        this.bossShield = Math.max(0, this.bossShield - 1);
      }
      this.bossCharge = 0;

      if (isCounter) {
        this.counterCount += 1;
        this.score += 180;
        this.sp = Math.min(100, this.sp + 10);
      }

      // Restore all forged weapons durability +15%
      this.weapons.forEach(w => {
        if (w.status !== 'locked') {
          w.durability = Math.min(100, w.durability + 15);
        }
      });

      this.heroHp = Math.min(this.heroMaxHp, this.heroHp + 8);
      if (this.heroClassId === 'aegis_knight' && this.combo > 0 && this.combo % 3 === 0) {
        this.heroHp = Math.min(this.heroMaxHp, this.heroHp + Math.round(this.heroMaxHp * 0.06));
      }
      this.rage = Math.min(100, this.rage + 16);
      this.sp = Math.min(100, this.sp + 12);
      this.score += 280;

      const label = isCounter ? '⚡ 句法破壁 · 破招重击!' : '⚡ 句法破壁 · 易伤 ×1.35!';
      const forgedCount = this.weapons.filter(x => x.forgedCount > 0).length;
      const avgMastery = this.getAverageMastery();
      this.recordPlayerContribution(damage, forgedCount, avgMastery, label);

      this.cb.onEvent?.({
        type: 'syntax_barrier_break',
        damage,
        question: q,
        tier: this.grammarTier,
        correctText,
        label,
        isCounter,
        combo: this.combo,
        rage: this.rage,
        sp: this.sp,
        syntaxBreakCount: this.syntaxBreakCount,
        syntaxBonusTimer: this.syntaxBonusTimer,
        heroClass: this.heroClassId,
        forgedCount,
        avgMastery
      });

      this.emitHighlightBanner(
        'SYNTAX BREAK · 句法破壁！',
        `穿透重击 -${damage} · Boss 陷入 12 秒易伤 ×1.35`,
        'arcane',
        2
      );
      this.checkComboHighlight();

      if (isCounter) {
        this.cb.onEvent?.({
          type: 'counter_parry',
          source: 'grammar',
          word: correctText || 'SYNTAX BREAK',
          syllables: '句法破壁',
          meaning: q.point || '句法破防',
          damage,
          element: 'arcane'
        });
        this.tryTriggerFirstBlood('首次句法破壁打断 Boss 蓄力！');
      }

      if (this.bossHp <= 0) {
        if (this.handleBossZeroHp('grammar')) {
          return {
            isCorrect: true,
            damage,
            question: q,
            correctText,
            isCounter,
            defeated: true,
            syntaxBreakCount: this.syntaxBreakCount,
            syntaxBonusTimer: this.syntaxBonusTimer
          };
        }
      }

      this.emitUpdate();
      return {
        isCorrect: true,
        damage,
        question: q,
        correctText,
        isCounter,
        defeated: false,
        syntaxBreakCount: this.syntaxBreakCount,
        syntaxBonusTimer: this.syntaxBonusTimer
      };
    }

    // Wrong answer: dispel barrier so player is never locked out, log into grammarHistory
    this.barrierCooldown = 16;
    this.cb.onEvent?.({
      type: 'syntax_barrier_miss',
      question: q,
      tier: this.grammarTier,
      correctText,
      userAnswerSummary,
      message: `🛡️ 句法结界已消散（正确答案：${correctText}），已收入战后语法复盘！`
    });
    this.emitUpdate();
    return {
      isCorrect: false,
      damage: 0,
      question: q,
      correctText
    };
  }

  dismissSyntaxBarrier() {
    if (!this.syntaxBarrier || !this.syntaxBarrier.active) return false;
    const barrier = this.syntaxBarrier;
    this.syntaxBarrier = null;
    this.wordsSinceBarrier = 0;
    this.barrierCooldown = 15;
    this.cb.onEvent?.({
      type: 'syntax_barrier_dismissed',
      question: barrier.challenge,
      cooldown: 15,
      message: '已暂缓句法破壁（15 秒后可再战），错失本次破防重击与 12 秒易伤机会。'
    });
    this.emitUpdate();
    return true;
  }

  getReadyGrammarSkill() {
    if (this.activeSkillModal || this.finished || this.paused || this.sp < 35) return null;
    const priority = [
      { id: 'meteor', keyHint: 'Alt+3' },
      { id: 'aegis', keyHint: 'Alt+2' },
      { id: 'slash', keyHint: 'Alt+1' }
    ];
    for (const item of priority) {
      const sk = SKILLS[item.id];
      if (sk && this.sp >= sk.cost) {
        return {
          id: sk.id,
          name: sk.name,
          cost: sk.cost,
          badge: sk.badge,
          keyHint: item.keyHint
        };
      }
    }
    return null;
  }

  canCastSkill(skillId) {
    const sk = SKILLS[skillId];
    return !!sk && this.sp >= sk.cost && !this.activeSkillModal && !this.finished && !this.paused;
  }

  openGrammarSkill(skillId) {
    if (!this.canCastSkill(skillId)) return false;
    const sk = SKILLS[skillId];
    const question = pickGrammarQuestion(
      this.grammarTier,
      sk.kind,
      this.usedGrammarKeys,
      { allowedKeys: this.grammarAllowedKeys }
    );
    const mageTimeBonus = this.heroClassId === 'arcane_mage' ? 4 : 0;
    const timeLimit = sk.timeLimit + (this.difficulty.grammarTimeBonus || 0) + mageTimeBonus + (this.config.relaxedGrammar ? 15 : 0);
    this.activeSkillModal = {
      skill: sk,
      question,
      openedAt: nowMs(),
      timeLimit
    };
    this.cb.onSkillOpen?.(this.activeSkillModal);
    this.emitUpdate();
    return true;
  }

  resolveGrammarSkill(isCorrect, userAnswerSummary = '') {
    if (!this.activeSkillModal) return null;
    const { skill, question } = this.activeSkillModal;
    this.activeSkillModal = null;

    this.grammarAttempts += 1;
    this.grammarHistory.push({
      skillName: skill.name,
      point: question.point,
      prompt: question.prompt || question.zh,
      explanation: question.explanation,
      isCorrect,
      userAnswerSummary,
      source: 'grammar_skill',
      key: question.key || null,
      topicId: question.topicId || null,
      tier: question.tier || this.grammarTier,
      quickHint: question.quickHint || '',
      question: { ...question }
    });

    if (isCorrect) {
      this.grammarCorrect += 1;
      this.sp = Math.max(0, this.sp - skill.cost);
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);

      const isCounter = this.isBossVulnerable();
      const magePowerMult = this.heroClassId === 'arcane_mage' ? 1.25 : 1.0;
      const maxModeMult = this.maxModeTimer > 0 ? 1.6 : 1.0;
      const counterDmgMult = isCounter ? 1.55 : 1.0;

      // Aegis Knight passive: every 3 combo heal 6% HP
      if (this.heroClassId === 'aegis_knight' && this.combo > 0 && this.combo % 3 === 0) {
        this.heroHp = Math.min(this.heroMaxHp, this.heroHp + Math.round(this.heroMaxHp * 0.06));
      }

      const extraText = skill.kind === 'order'
        ? (Array.isArray(question.chunks) ? question.chunks.join(' ') : '')
        : (Array.isArray(question.options) && typeof question.answer === 'number'
          ? (question.options[question.answer] || '')
          : '');

      let value = 0;
      let damage = 0;
      let label = skill.name;

      if (skill.id === 'slash') {
        value = Math.round(135 * (1 + this.wave * 0.12) * magePowerMult * maxModeMult * counterDmgMult);
        damage = value;
        this.bossHp = Math.max(0, this.bossHp - damage);
        this.weapons.forEach(w => {
          if (w.status !== 'locked') {
            w.durability = Math.min(100, w.durability + 18);
          }
        });
        this.score += 360;
        if (isCounter) label = `${skill.name} · 破招连斩!`;
      } else if (skill.id === 'aegis') {
        value = Math.round(this.heroMaxHp * 0.26 * magePowerMult);
        this.heroHp = Math.min(this.heroMaxHp, this.heroHp + value);
        const maxShield = this.teamContext ? 3 : 2;
        this.heroShield = Math.min(maxShield, this.heroShield + 1);
        if (isCounter) {
          this.bossCharge = 0;
          damage = Math.round(85 * magePowerMult * maxModeMult);
          this.bossHp = Math.max(0, this.bossHp - damage);
          label = `句法圣盾 · 破招反震 -${damage}`;
        } else {
          this.bossCharge = Math.max(0, this.bossCharge - 0.35);
          damage = 0;
          label = `句法圣盾 +${value}HP`;
        }
        this.score += 320;
      } else if (skill.id === 'meteor') {
        value = Math.round(250 * (1 + this.wave * 0.15) * magePowerMult * maxModeMult * counterDmgMult);
        damage = value;
        this.bossHp = Math.max(0, this.bossHp - damage);
        if (this.bossShield > 0) this.bossShield = Math.max(0, this.bossShield - 2);
        this.frenzyTimer = 15;
        label = isCounter ? '词句天罚 · 破招暴走!' : '词句天罚·暴走!';
        this.score += 680;
      }

      if (isCounter) {
        this.bossCharge = 0;
        this.counterCount += 1;
        this.sp = Math.min(100, this.sp + 10);
        this.score += 180;
      }
      const rageGain = 18 + (isCounter ? 22 : 0);
      this.rage = Math.min(100, this.rage + rageGain);

      const forgedCount = this.weapons.filter(x => x.forgedCount > 0).length;
      const avgMastery = this.getAverageMastery();
      this.recordPlayerContribution(damage, forgedCount, avgMastery, label);

      this.cb.onEvent?.({
        type: 'grammar_success',
        skill,
        question,
        tier: this.grammarTier,
        value,
        damage,
        label,
        isCounter,
        extraText,
        heroClass: this.heroClassId,
        forgedCount,
        avgMastery,
        combo: this.combo,
        rage: this.rage
      });

      this.checkComboHighlight();

      if (isCounter) {
        this.cb.onEvent?.({
          type: 'counter_parry',
          source: 'grammar',
          skill,
          word: extraText || skill.name,
          syllables: skill.name,
          meaning: question.point || skill.badge,
          damage,
          element: skill.id === 'aegis' ? 'wind' : (skill.id === 'meteor' ? 'arcane' : 'lightning')
        });
        this.tryTriggerFirstBlood('首次破招打断 Boss 蓄力！');
        this.emitHighlightBanner(
          'SHUT DOWN · 完美破招！',
          `${skill.name} 打断 Boss 蓄力重击`,
          'crimson',
          3
        );
      }

      if (this.bossHp <= 0) {
        if (this.handleBossZeroHp('grammar')) {
          return { isCorrect: true, question, isCounter, extraText, damage };
        }
      }
    } else {
      // Partial SP consumed, mild consolation feedback + grammar explanation
      this.sp = Math.max(0, this.sp - Math.round(skill.cost * 0.45));
      this.cb.onEvent?.({
        type: 'grammar_fail',
        skill,
        question,
        tier: this.grammarTier
      });
    }

    this.emitUpdate();
    return { isCorrect, question };
  }

  getAverageMastery() {
    if (this.weapons.length === 0) return 0;
    const sum = this.weapons.reduce((acc, w) => acc + w.masteryScore, 0);
    return Math.round(sum / this.weapons.length);
  }

  ensureContributionEntry(accountId, meta = {}) {
    if (!accountId) return null;
    if (!this.memberContributions[accountId]) {
      const known = this.teamContext?.members?.find(m => m.accountId === accountId);
      this.memberContributions[accountId] = {
        accountId,
        nickname: meta.nickname || known?.nickname || '队员',
        avatar: meta.avatar || known?.avatar || (meta.isBot || known?.isBot ? '🤖' : '⚔️'),
        isBot: typeof meta.isBot === 'boolean' ? meta.isBot : !!known?.isBot,
        damage: 0,
        forged: 0,
        mastery: 0,
        combo: 0,
        lastAction: ''
      };
    }
    return this.memberContributions[accountId];
  }

  syncPlayerContributionMeta() {
    if (!this.teamContext || !this.teamContext.currentAccountId) return;
    const entry = this.ensureContributionEntry(this.teamContext.currentAccountId);
    if (!entry) return;
    entry.forged = this.weapons.filter(x => x.forgedCount > 0).length;
    entry.mastery = this.getAverageMastery();
    entry.combo = this.combo;
  }

  recordPlayerContribution(damage, forgedCount, avgMastery, lastAction = '') {
    const dmg = Math.max(0, Math.round(Number(damage) || 0));
    this.playerDamageDealt += dmg;
    this.teamDamageDealt += dmg;
    if (!this.teamContext || !this.teamContext.currentAccountId) return;
    const entry = this.ensureContributionEntry(this.teamContext.currentAccountId);
    if (!entry) return;
    entry.damage += dmg;
    entry.forged = forgedCount;
    entry.mastery = avgMastery;
    entry.combo = this.combo;
    if (lastAction) entry.lastAction = lastAction;
  }

  computeBotMastery(bot) {
    const total = this.weapons.length || 1;
    let sum = 0;
    bot.forgedIndices.forEach((idx) => {
      const revs = bot.reviewCounts.get(idx) || 0;
      sum += Math.min(100, 35 + revs * 24);
    });
    return Math.min(100, Math.round(sum / total));
  }

  updateAiTeammates(dt) {
    if (!this.teamContext || this.botStates.length === 0) return;
    for (const bot of this.botStates) {
      if (this.finished) break;
      bot.countdown -= dt;
      if (bot.countdown > 0) continue;

      // Next independent action in 7~13 seconds
      bot.countdown = 7 + Math.random() * 6;
      bot.actionCount += 1;

      if (bot.actionCount % 4 === 0) {
        bot.combo += 1;
        this.applyTeammateAction({
          accountId: bot.accountId,
          nickname: bot.nickname,
          avatar: bot.avatar,
          isBot: true,
          type: 'grammar',
          word: '',
          damage: 0,
          shieldGrant: 1,
          healGrant: 6,
          forged: bot.forgedIndices.size,
          mastery: this.computeBotMastery(bot),
          combo: bot.combo,
          label: '句法圣盾支援 (+1盾 +6HP)',
          element: 'wind'
        });
        continue;
      }

      if (this.weapons.length === 0) continue;
      const unforged = this.weapons.filter(w => !bot.forgedIndices.has(w.index));
      const pool = unforged.length > 0 ? unforged : this.weapons;
      const w = pool[Math.floor(Math.random() * pool.length)];
      if (!w) continue;

      const isFirstForge = !bot.forgedIndices.has(w.index);
      bot.forgedIndices.add(w.index);
      if (!isFirstForge) {
        bot.reviewCounts.set(w.index, (bot.reviewCounts.get(w.index) || 0) + 1);
      }
      bot.combo += 1;

      const baseAtk = Number.isFinite(w.baseAtk) ? w.baseAtk : 36;
      const mult = isFirstForge ? 0.95 : 1.12;
      const jitter = 0.9 + Math.random() * 0.25;
      const damage = Math.max(18, Math.round(baseAtk * mult * jitter));

      this.applyTeammateAction({
        accountId: bot.accountId,
        nickname: bot.nickname,
        avatar: bot.avatar,
        isBot: true,
        type: isFirstForge ? 'forge' : 'repair',
        word: w.word,
        damage,
        shieldGrant: 0,
        healGrant: 0,
        forged: bot.forgedIndices.size,
        mastery: this.computeBotMastery(bot),
        combo: bot.combo,
        label: isFirstForge ? `协同初铸 · ${w.word}` : `协同连斩 · ${w.word}`,
        element: w.element || 'cyan'
      });
    }
  }

  applyTeammateAction(action) {
    if (this.finished || !action || typeof action !== 'object') return null;

    const accountId = action.accountId || action.nickname || 'teammate';
    const knownMember = this.teamContext?.members?.find(m => m.accountId === accountId);
    const nickname = action.nickname || knownMember?.nickname || '队友';
    const avatar = action.avatar || knownMember?.avatar || (action.isBot ? '🤖' : '⚔️');
    const isBot = typeof action.isBot === 'boolean' ? action.isBot : !!knownMember?.isBot;
    const type = action.type || 'attack';
    const word = action.word || '';
    const damage = Math.max(0, Math.round(Number(action.damage) || 0));
    const shieldGrant = Math.max(0, Math.round(Number(action.shieldGrant) || 0));
    const healGrant = Math.max(0, Math.round(Number(action.healGrant) || 0));
    const element = action.element || 'cyan';
    const label = action.label || (word ? `${nickname} · ${word}` : '');

    const isRaid = this.teamContext?.teamMode === 'raid';
    const forgedCount = this.weapons.filter(x => x.forgedCount > 0).length;

    if (shieldGrant > 0) {
      this.heroShield = Math.min(3, this.heroShield + shieldGrant);
    }
    if (healGrant > 0) {
      this.heroHp = Math.min(this.heroMaxHp, this.heroHp + healGrant);
    }

    if (damage > 0) {
      this.teamDamageDealt += damage;
      if (isRaid && this.bossHp > 0) {
        if (forgedCount === 0) {
          // Never let teammates finish or evolve Boss before the player forges at least 1 word
          this.bossHp = Math.max(1, this.bossHp - damage);
        } else {
          this.bossHp = Math.max(0, this.bossHp - damage);
        }
      }
    }

    const entry = this.ensureContributionEntry(accountId, { nickname, avatar, isBot });
    if (entry) {
      entry.nickname = nickname;
      entry.avatar = avatar;
      entry.isBot = isBot;
      if (damage > 0) entry.damage += damage;
      if (Number.isFinite(action.forged)) {
        entry.forged = Math.max(entry.forged, Math.round(action.forged));
      }
      if (Number.isFinite(action.mastery)) {
        entry.mastery = Math.max(0, Math.min(100, Math.round(action.mastery)));
      }
      if (Number.isFinite(action.combo)) {
        entry.combo = Math.max(0, Math.round(action.combo));
      }
      entry.lastAction = label || (word ? `${type}:${word}` : type);
    }

    const normalizedAction = {
      ...action,
      accountId,
      nickname,
      avatar,
      isBot,
      type,
      word,
      damage,
      shieldGrant,
      healGrant,
      element,
      label
    };

    this.cb.onEvent?.({
      type: 'teammate_action',
      action: normalizedAction
    });

    // Raid Boss evolution / co-op defeat check
    if (isRaid && damage > 0 && this.bossHp <= 0 && forgedCount > 0) {
      if (this.handleBossZeroHp('team')) {
        return { ok: true, defeated: true, action: normalizedAction };
      }
    }

    this.emitUpdate();
    return { ok: true, defeated: false, action: normalizedAction };
  }

  getTeamContextSnapshot() {
    if (!this.teamContext) return null;
    return {
      ...this.teamContext,
      members: this.teamContext.members.map(m => ({ ...m }))
    };
  }

  getMemberContributionsSnapshot() {
    const out = {};
    for (const [key, val] of Object.entries(this.memberContributions)) {
      out[key] = { ...val };
    }
    return out;
  }

  finishBattle(reason = 'time_complete') {
    if (this.finished) return null;
    this.finished = true;
    this.stop();
    this.syncPlayerContributionMeta();

    const clamp100 = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

    const avgMastery = this.getAverageMastery();
    const accuracy = this.totalAttempts > 0 ? Math.round((this.correctAttempts / this.totalAttempts) * 100) : 0;
    const grammarRate = this.grammarAttempts > 0
      ? Math.round((this.grammarCorrect / this.grammarAttempts) * 100)
      : null;
    const wordsForged = this.weapons.filter(w => w.forgedCount > 0).length;

    let grade = 'C';
    if (avgMastery >= 88 && accuracy >= 88) grade = 'S+';
    else if (avgMastery >= 78 && accuracy >= 80) grade = 'S';
    else if (avgMastery >= 62) grade = 'A';
    else if (avgMastery >= 42) grade = 'B';

    // 5-Dimension Ability Radar (0..100 integers)
    const masteryDim = clamp100(avgMastery);
    const accuracyDim = clamp100(accuracy);

    let blindDim = 0;
    if (this.correctAttempts > 0) {
      const cleanRatio = this.cleanSpellCount / this.correctAttempts;
      const blindWordsRatio = this.weapons.length > 0
        ? this.weapons.filter(w => w.blindSuccessCount > 0).length / this.weapons.length
        : 0;
      const blindAttemptRatio = this.blindSpellCount / this.correctAttempts;
      blindDim = clamp100(cleanRatio * 45 + Math.max(blindWordsRatio, Math.min(1, blindAttemptRatio * 1.6)) * 55);
    }

    const dictationStats = {
      enabled: this.dictationMode,
      pureAudioHits: this.dictationPureHits,
      totalHits: this.dictationTotalHits,
      peekCount: this.dictationPeekCount,
      pureRate: this.dictationTotalHits > 0
        ? Math.round((this.dictationPureHits / this.dictationTotalHits) * 100)
        : 0
    };

    if (this.dictationMode && this.dictationPureHits >= 3) {
      blindDim = Math.min(100, blindDim + Math.min(14, this.dictationPureHits * 2));
    }

    let grammarDim = 28;
    let grammarEngagementTip = '本局未触发句法破壁/奥义，下局答题破防可大幅提升句法实战力';
    if (this.grammarAttempts > 0) {
      const gAcc = (this.grammarCorrect / this.grammarAttempts) * 100;
      grammarDim = clamp100(gAcc * 0.8 + Math.min(20, this.grammarCorrect * 7));
      grammarEngagementTip = '';
    }

    let reactionDim = 0;
    if (this.correctAttempts > 0) {
      const fastRatio = this.fastSpellCount / this.correctAttempts;
      const counterPts = Math.min(26, this.counterCount * 13);
      const comboPts = Math.min(20, this.maxCombo * 2);
      const maxBurstPts = Math.min(8, this.maxBurstCount * 4);
      reactionDim = clamp100(18 + fastRatio * 36 + counterPts + comboPts + maxBurstPts);
    }

    const radar = {
      mastery: masteryDim,
      accuracy: accuracyDim,
      blind: blindDim,
      grammar: grammarDim,
      reaction: reactionDim
    };

    const dualMasteryBonus = (this.grammarAttempts >= 2 && grammarRate !== null && grammarRate >= 75) ? 0.4 : 0;
    const isSyntaxBreakExpert =
      this.syntaxBarrierEnabled &&
      this.syntaxBreakCount >= 2 &&
      grammarRate !== null &&
      grammarRate >= 75;
    const syntaxHonorBadge = isSyntaxBreakExpert ? '句法破壁专家' : '';

    // Honor-of-Kings style MVP score (6.0 ~ 16.0, 1 decimal string) & dynamic title
    const weightedRadar =
      radar.mastery * 0.30 +
      radar.accuracy * 0.25 +
      radar.blind * 0.18 +
      radar.grammar * 0.12 +
      radar.reaction * 0.15;
    const featBonus =
      (reason === 'boss_defeated' ? 0.8 : 0) +
      Math.min(0.8, this.counterCount * 0.35) +
      Math.min(0.6, this.maxBurstCount * 0.3) +
      (this.maxCombo >= 10 ? 0.5 : (this.maxCombo >= 5 ? 0.25 : 0)) +
      dualMasteryBonus;
    const mvpNum = Math.max(6.0, Math.min(16.0, 6.0 + (weightedRadar / 100) * 8.2 + featBonus));
    const mvpScore = mvpNum.toFixed(1);

    let mvpTitle = '词魂新星';
    if (mvpNum >= 14.2 && avgMastery >= 88) {
      const classMvp = this.heroClassId === 'blade_master'
        ? '超神剑圣 · MVP'
        : (this.heroClassId === 'arcane_mage' ? '星咏法神 · MVP' : '不朽圣盾 · MVP');
      mvpTitle = isSyntaxBreakExpert ? `${classMvp} · 句法破壁专家` : classMvp;
    } else if (isSyntaxBreakExpert) {
      mvpTitle = mvpNum >= 13.0 ? '句法破壁专家 · MVP' : '句法破壁专家';
    } else if (this.dictationMode && dictationStats.pureRate >= 80 && mvpNum >= 12.2) {
      mvpTitle = mvpNum >= 13.0 ? '听音斩魂师 · MVP' : '顺风耳词匠';
    } else if (mvpNum >= 13.0) {
      mvpTitle = '金牌词匠 · MVP';
    } else if (this.counterCount >= 2 && radar.reaction >= 75) {
      mvpTitle = '破招大师';
    } else if (this.grammarCorrect >= 2 && radar.grammar >= 82) {
      mvpTitle = '句法宗师';
    } else if (radar.blind >= 80) {
      mvpTitle = '盲拼战神';
    } else if (radar.accuracy >= 90 && avgMastery >= 70) {
      mvpTitle = '精准锋刃';
    } else if (mvpNum >= 10.5) {
      mvpTitle = '词锋先锋';
    }

    const report = {
      reason,
      grade,
      score: this.score,
      avgMastery,
      accuracy,
      grammarRate,
      grammarAttempts: this.grammarAttempts,
      grammarCorrect: this.grammarCorrect,
      grammarTier: this.grammarTier,
      grammarFocusLabel: this.grammarFocusLabel,
      syntaxBreakCount: this.syntaxBreakCount,
      syntaxBarrierEnabled: this.syntaxBarrierEnabled,
      grammarEngagementTip,
      syntaxHonorBadge,
      maxCombo: this.maxCombo,
      wordsForged,
      totalWords: this.weapons.length,
      durationSec: Math.max(1, Math.round(this.elapsed)),
      textbookId: this.config.textbookId,
      textbookName: this.config.textbookName,
      unitId: this.unitId,
      unitName: this.config.unitName,
      stageMeta: this.stageMeta ? { ...this.stageMeta } : null,
      dailyChallengeMeta: this.dailyChallengeMeta ? { ...this.dailyChallengeMeta } : null,
      mode: this.mode.id,
      modeName: this.mode.name,
      dictationMode: this.dictationMode,
      dictationStats,
      heroClass: {
        id: this.heroClass.id,
        name: this.heroClass.name,
        role: this.heroClass.role,
        icon: this.heroClass.icon,
        color: this.heroClass.color,
        passiveName: this.heroClass.passiveName
      },
      counterCount: this.counterCount,
      maxBurstCount: this.maxBurstCount,
      fastSpellCount: this.fastSpellCount,
      radar,
      mvpScore,
      mvpTitle,
      weapons: this.weapons.map(w => ({ ...w })),
      grammarHistory: [...this.grammarHistory],
      teamContext: this.getTeamContextSnapshot(),
      playerDamageDealt: this.playerDamageDealt,
      teamDamageDealt: this.teamDamageDealt,
      memberContributions: this.getMemberContributionsSnapshot()
    };

    this.cb.onFinish?.(report);
    return report;
  }

  getSnapshot() {
    const activeWeapon = this.weapons[this.activeWeaponIdx] || this.weapons[0];
    const hideClozeZh = this.dictationMode && !(activeWeapon && activeWeapon.meaningPeeked);
    const rawCloze = activeWeapon ? buildWordContextCloze(activeWeapon) : null;
    const activeContextCloze = rawCloze
      ? {
          ...rawCloze,
          zh: hideClozeZh ? '' : rawCloze.zh,
          zhHidden: hideClozeZh
        }
      : null;

    return {
      elapsed: this.elapsed,
      timeLeft: this.timeLeft,
      totalDuration: this.totalDuration,
      mode: this.mode,
      difficulty: this.difficulty,
      unitId: this.unitId,
      stageMeta: this.stageMeta ? { ...this.stageMeta } : null,
      heroClass: { ...this.heroClass },
      heroClassId: this.heroClassId,
      wave: this.wave,
      waveInfo: this.getWaveInfo(this.wave),
      bossPhase: this.bossPhase,
      unlockedBatchCount: this.unlockedBatchCount,
      totalBatches: this.totalBatches,
      relaxedGrammar: !!this.config.relaxedGrammar,
      grammarTier: this.grammarTier,
      grammarFocusLabel: this.grammarFocusLabel,
      grammarAttempts: this.grammarAttempts,
      grammarCorrect: this.grammarCorrect,
      syntaxBarrierEnabled: this.syntaxBarrierEnabled,
      syntaxBarrier: this.getSyntaxBarrierSnapshot(),
      syntaxBreakCount: this.syntaxBreakCount,
      syntaxBonusTimer: this.syntaxBonusTimer,
      activeContextCloze,
      readyGrammarSkill: this.getReadyGrammarSkill(),
      heroHp: this.heroHp,
      heroMaxHp: this.heroMaxHp,
      heroShield: this.heroShield,
      sp: this.sp,
      rage: this.rage,
      maxModeTimer: this.maxModeTimer,
      canMaxBurst: this.canActivateMaxMode(),
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossShield: this.bossShield,
      bossCharge: this.bossCharge,
      bossVulnerable: this.isBossVulnerable(),
      counterCount: this.counterCount,
      maxBurstCount: this.maxBurstCount,
      fastSpellCount: this.fastSpellCount,
      focusGraceTimer: this.focusGraceTimer,
      frenzyTimer: this.frenzyTimer,
      combo: this.combo,
      maxCombo: this.maxCombo,
      score: this.score,
      avgMastery: this.getAverageMastery(),
      forgedCount: this.weapons.filter(w => w.forgedCount > 0).length,
      totalWords: this.weapons.length,
      weapons: this.weapons,
      activeWeaponIdx: this.activeWeaponIdx,
      activeWeapon,
      activeHintLevel: this.activeHintLevel,
      assistMode: this.assistMode,
      dictationMode: this.dictationMode,
      activeMeaningPeeked: !!(activeWeapon && activeWeapon.meaningPeeked),
      dictationStats: {
        enabled: this.dictationMode,
        pureAudioHits: this.dictationPureHits,
        totalHits: this.dictationTotalHits,
        peekCount: this.dictationPeekCount,
        pureRate: this.dictationTotalHits > 0
          ? Math.round((this.dictationPureHits / this.dictationTotalHits) * 100)
          : 0
      },
      paused: this.paused,
      finished: this.finished,
      skills: SKILLS,
      teamContext: this.getTeamContextSnapshot(),
      playerDamageDealt: this.playerDamageDealt,
      teamDamageDealt: this.teamDamageDealt,
      memberContributions: this.getMemberContributionsSnapshot()
    };
  }

  emitUpdate() {
    this.cb.onUpdate?.(this.getSnapshot());
  }
}
