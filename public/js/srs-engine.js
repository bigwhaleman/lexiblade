/**
 * LexiBlade V5 — Cross-Day Ebbinghaus Forgetting Curve × Modified SM-2 SRS Engine
 * Pure native ES Module · Zero external dependencies · Deterministic `now` support
 */

export const SRS_STORAGE_KEY = 'lexiblade_srs_v1';
export const DAY_MS = 86400000;
export const STREAK_SHIELD_MAX = 3;
export const STREAK_SHIELD_MILESTONE_STEP = 3;

const STREAK_SHIELD_DEFAULT_COUNT = 1;
const MAX_PROTECTED_DATES = 60;
const ELIGIBLE_DAILY_SHIELD_GRADES = new Set(['S+', 'S', 'A']);

export const SRS_STAGE_DAYS = [0, 1, 2, 4, 7, 15, 30, 60];
export const SRS_STAGE_LABELS = [
  '新学/重练',
  '1日巩固',
  '2日强化',
  '4日跨越',
  '7日稳固',
  '15日深记',
  '30日长效',
  '60日永久铭刻'
];

const FALLBACK_WEAPON_TYPES = [
  'blade', 'staff', 'spear', 'bow', 'axe',
  'shield', 'daggers', 'scythe', 'grimoire', 'hammer'
];
const FALLBACK_ELEMENTS = ['fire', 'ice', 'lightning', 'light', 'wind', 'arcane'];
const ELEMENT_TITLES = {
  fire: '炽焰',
  ice: '寒霜',
  lightning: '雷霆',
  light: '圣光',
  wind: '疾风',
  arcane: '奥术'
};
const WEAPON_TITLES = {
  blade: '长剑',
  staff: '法杖',
  spear: '战矛',
  bow: '长弓',
  axe: '战斧',
  shield: '圣盾',
  daggers: '双刃',
  scythe: '魔镰',
  grimoire: '魔典',
  hammer: '战锤'
};

function clamp(val, min, max, fallback = min) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function round2(num) {
  return Math.round((Number(num) || 0) * 100) / 100;
}

function normalizeWordKey(word) {
  return String(word || '').trim().toLowerCase();
}

export function toLocalDateKey(ts = Date.now()) {
  const d = new Date(Number.isFinite(Number(ts)) ? Number(ts) : Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getIsoWeekKey(ts = Date.now()) {
  const src = new Date(Number.isFinite(Number(ts)) ? Number(ts) : Date.now());
  const d = new Date(Date.UTC(src.getFullYear(), src.getMonth(), src.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / DAY_MS) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function toDateKey(ts) {
  return toLocalDateKey(ts);
}

function isValidDateKey(val) {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function shiftLocalDateKey(baseTs, dayOffset) {
  const d = new Date(Number.isFinite(Number(baseTs)) ? Number(baseTs) : Date.now());
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  return toLocalDateKey(d.getTime());
}

function createDefaultShield() {
  return {
    count: STREAK_SHIELD_DEFAULT_COUNT,
    maxCount: STREAK_SHIELD_MAX,
    protectedDates: [],
    earnedMilestones: [],
    lastDailyRewardWeek: '',
    lastConsumedDate: '',
    updatedAt: 0
  };
}

function normalizeShieldMeta(raw) {
  if (!raw || typeof raw !== 'object') {
    return createDefaultShield();
  }
  const maxCount = Math.round(clamp(raw.maxCount, 1, STREAK_SHIELD_MAX, STREAK_SHIELD_MAX));
  const hasExplicitCount = raw.count !== undefined && raw.count !== null && Number.isFinite(Number(raw.count));
  const count = hasExplicitCount
    ? Math.round(clamp(raw.count, 0, maxCount, 0))
    : Math.min(STREAK_SHIELD_DEFAULT_COUNT, maxCount);

  const protectedSet = new Set();
  if (Array.isArray(raw.protectedDates)) {
    raw.protectedDates.forEach(dk => {
      if (isValidDateKey(dk)) protectedSet.add(dk);
    });
  }
  const protectedDates = Array.from(protectedSet).sort().slice(-MAX_PROTECTED_DATES);

  const milestoneSet = new Set();
  if (Array.isArray(raw.earnedMilestones)) {
    raw.earnedMilestones.forEach(m => {
      const n = Math.round(Number(m));
      if (Number.isFinite(n) && n > 0) milestoneSet.add(n);
    });
  }
  const earnedMilestones = Array.from(milestoneSet).sort((a, b) => a - b);

  const lastDailyRewardWeek = typeof raw.lastDailyRewardWeek === 'string' && /^\d{4}-W\d{2}$/.test(raw.lastDailyRewardWeek)
    ? raw.lastDailyRewardWeek
    : '';

  let lastConsumedDate = isValidDateKey(raw.lastConsumedDate) ? raw.lastConsumedDate : '';
  if (!lastConsumedDate && protectedDates.length > 0) {
    lastConsumedDate = protectedDates[protectedDates.length - 1];
  }

  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Math.round(Number(raw.updatedAt))
    : 0;

  return {
    count,
    maxCount,
    protectedDates,
    earnedMilestones,
    lastDailyRewardWeek,
    lastConsumedDate,
    updatedAt
  };
}

function formatMonthDay(ts) {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}/${day}`;
}

function startOfLocalDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function endOfLocalDay(ts) {
  const d = new Date(ts);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

function calendarDayDiff(fromTs, toTs) {
  const a = startOfLocalDay(fromTs);
  const b = startOfLocalDay(toTs);
  return Math.round((b - a) / DAY_MS);
}

function createFallbackWeaponMeta(word, zh = '核心词汇') {
  const w = normalizeWordKey(word);
  let hash = 0;
  for (let i = 0; i < w.length; i++) {
    hash = (hash * 37 + w.charCodeAt(i)) >>> 0;
  }
  const weaponType = FALLBACK_WEAPON_TYPES[hash % FALLBACK_WEAPON_TYPES.length];
  const element = FALLBACK_ELEMENTS[(hash >>> 3) % FALLBACK_ELEMENTS.length];
  const zhCore = String(zh || '词锋')
    .replace(/[（(].*?[)）]/g, '')
    .split(/[；;，,、]/)[0]
    .slice(0, 4) || '词锋';
  const weaponName = `${ELEMENT_TITLES[element]}·${zhCore}${WEAPON_TITLES[weaponType]}`;
  const baseAtk = 26 + Math.min(18, w.length * 2);
  return { weaponType, element, weaponName, baseAtk };
}

function readStorage(key) {
  try {
    if (typeof globalThis.localStorage === 'undefined') return null;
    const raw = globalThis.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof globalThis.localStorage === 'undefined') return false;
    globalThis.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Compute real-time Ebbinghaus memory retention percentage (5..100 integer).
 * R(t) = exp(-elapsedDays / S) * 100
 */
export function computeRetention(record, now = Date.now()) {
  if (!record || typeof record !== 'object') return 0;
  const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const lastReviewedAt = Number.isFinite(Number(record.lastReviewedAt))
    ? Number(record.lastReviewedAt)
    : nowTs;
  const elapsedDays = Math.max(0, (nowTs - lastReviewedAt) / DAY_MS);
  const intervalDays = Math.max(0, Number(record.intervalDays) || 0);
  const stability = Math.max(
    0.45,
    Number(record.stabilityDays) || Math.max(0.8, intervalDays * 1.15)
  );
  const rawPct = Math.exp(-elapsedDays / stability) * 100;
  return Math.round(Math.max(5, Math.min(100, rawPct)));
}

/**
 * Format a human-friendly Chinese next-review schedule label.
 */
export function formatNextReviewLabel(record, now = Date.now()) {
  if (!record || !Number.isFinite(Number(record.nextReviewAt))) return '待排期';
  const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const nextAt = Number(record.nextReviewAt);
  const diffMs = nextAt - nowTs;

  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / DAY_MS);
    if (overdueDays >= 1) return `⏰ 逾期 ${overdueDays} 天`;
    return '🔥 现已到期';
  }

  const dayDiff = calendarDayDiff(nowTs, nextAt);
  if (dayDiff <= 0) return '今天稍后';
  if (dayDiff === 1) return '明天复习';
  if (dayDiff >= 60) return `${dayDiff} 天后 · 永久铭刻`;
  if (dayDiff >= 30) return `${dayDiff} 天后 · 长效`;
  return `${dayDiff} 天后`;
}

export class SRSEngine {
  constructor(storageKey = SRS_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.records = {};
    this.meta = {
      dailyHistory: {},
      lastActiveDate: null,
      streakDays: 0,
      migratedAt: null,
      shield: createDefaultShield()
    };
    this.catalog = new Map();
    this._loaded = false;
    this._lastShieldEvent = null;
  }

  load() {
    const saved = readStorage(this.storageKey);
    if (saved && typeof saved === 'object') {
      const rawRecords = saved.records && typeof saved.records === 'object' ? saved.records : {};
      const cleaned = {};
      Object.entries(rawRecords).forEach(([k, rec]) => {
        const key = normalizeWordKey(rec?.word || k);
        if (!key || !rec || typeof rec !== 'object') return;
        cleaned[key] = this._normalizeRecord(rec, key);
      });
      this.records = cleaned;

      const rawMeta = saved.meta && typeof saved.meta === 'object' ? saved.meta : {};
      this.meta = {
        dailyHistory: rawMeta.dailyHistory && typeof rawMeta.dailyHistory === 'object'
          ? { ...rawMeta.dailyHistory }
          : {},
        lastActiveDate: typeof rawMeta.lastActiveDate === 'string' ? rawMeta.lastActiveDate : null,
        streakDays: Math.max(0, Number(rawMeta.streakDays) || 0),
        migratedAt: Number.isFinite(Number(rawMeta.migratedAt)) ? Number(rawMeta.migratedAt) : null,
        shield: normalizeShieldMeta(rawMeta.shield)
      };
    } else {
      this.records = {};
      this.meta = {
        dailyHistory: {},
        lastActiveDate: null,
        streakDays: 0,
        migratedAt: null,
        shield: createDefaultShield()
      };
    }
    this._loaded = true;
    return this;
  }

  save() {
    const payload = {
      version: 1,
      records: this.records,
      meta: this.meta
    };
    return writeStorage(this.storageKey, payload);
  }

  reloadFromStorage() {
    try {
      this.load();
    } catch {
      // Keep current in-memory state if storage read fails unexpectedly
    }
    return this;
  }

  _ensureLoaded() {
    if (!this._loaded) this.load();
  }

  _indexTextbooks(textbooks = []) {
    if (!Array.isArray(textbooks)) return;
    textbooks.forEach(tb => {
      if (!tb || !Array.isArray(tb.units)) return;
      const textbookId = String(tb.id || '');
      const textbookName = String(tb.name || '');
      tb.units.forEach(unit => {
        if (!unit || !Array.isArray(unit.words)) return;
        const unitName = String(unit.title || unit.name || '');
        unit.words.forEach(w => {
          const key = normalizeWordKey(w?.word);
          if (!key) return;
          if (!this.catalog.has(key)) {
            this.catalog.set(key, {
              ...w,
              word: key,
              textbookId,
              textbookName,
              unitName
            });
          }
        });
      });
    });
  }

  _normalizeRecord(raw, keyOverride = '', fallbackNow = Date.now()) {
    const word = normalizeWordKey(keyOverride || raw?.word);
    const catalogHit = this.catalog.get(word) || {};
    const zh = String(raw?.zh || catalogHit.zh || '核心词汇').trim();
    const fb = createFallbackWeaponMeta(word, zh);
    const stage = Math.round(clamp(raw?.stage, 0, SRS_STAGE_DAYS.length - 1, 0));
    const easeFactor = round2(clamp(raw?.easeFactor, 1.3, 2.8, 2.5));
    const defaultInterval = stage === 0 ? 0.25 : SRS_STAGE_DAYS[stage];
    const intervalDays = round2(clamp(raw?.intervalDays, 0.25, 180, defaultInterval));
    const stabilityDays = round2(
      clamp(raw?.stabilityDays, 0.45, 365, Math.max(0.6, intervalDays * 1.15))
    );
    const lastReviewedAt = Number.isFinite(Number(raw?.lastReviewedAt))
      ? Number(raw.lastReviewedAt)
      : fallbackNow;
    const nextReviewAt = Number.isFinite(Number(raw?.nextReviewAt))
      ? Number(raw.nextReviewAt)
      : lastReviewedAt + Math.round(intervalDays * DAY_MS);
    const createdAt = Number.isFinite(Number(raw?.createdAt))
      ? Number(raw.createdAt)
      : lastReviewedAt;

    return {
      word,
      zh,
      pos: String(raw?.pos || catalogHit.pos || 'n./v.'),
      phonetic: String(raw?.phonetic || catalogHit.phonetic || ''),
      syllables: String(raw?.syllables || catalogHit.syllables || word),
      tip: String(raw?.tip || catalogHit.tip || `按音节拆读记忆：${raw?.syllables || catalogHit.syllables || word}`),
      example: String(raw?.example || catalogHit.example || `Master "${word}" to sharpen your blade.`),
      exampleZh: String(raw?.exampleZh || catalogHit.exampleZh || `掌握 ${word}（${zh}）以强化记忆。`),
      weaponType: String(raw?.weaponType || catalogHit.weaponType || fb.weaponType),
      weaponName: String(raw?.weaponName || catalogHit.weaponName || fb.weaponName),
      element: String(raw?.element || catalogHit.element || fb.element),
      baseAtk: Number.isFinite(Number(raw?.baseAtk))
        ? Number(raw.baseAtk)
        : (Number.isFinite(Number(catalogHit.baseAtk)) ? Number(catalogHit.baseAtk) : fb.baseAtk),
      textbookId: String(raw?.textbookId || catalogHit.textbookId || ''),
      textbookName: String(raw?.textbookName || catalogHit.textbookName || ''),
      unitName: String(raw?.unitName || catalogHit.unitName || ''),
      stage,
      easeFactor,
      intervalDays,
      stabilityDays,
      reps: Math.max(0, Math.round(Number(raw?.reps) || 0)),
      lapses: Math.max(0, Math.round(Number(raw?.lapses) || 0)),
      lastQuality: Math.round(clamp(raw?.lastQuality, 1, 5, stage > 0 ? 4 : 1)),
      lastMastery: Math.round(clamp(raw?.lastMastery, 0, 100, stage > 0 ? 80 : 40)),
      lastReviewedAt,
      nextReviewAt,
      createdAt
    };
  }

  _enrichRecordView(record, now = Date.now()) {
    const retention = computeRetention(record, now);
    const diffMs = record.nextReviewAt - now;
    const isDue = diffMs <= 0;
    const overdueDays = isDue ? Math.max(0, Math.abs(diffMs) / DAY_MS) : 0;
    return {
      ...record,
      retention,
      isDue,
      overdueDays: round2(overdueDays),
      stageLabel: SRS_STAGE_LABELS[record.stage] || SRS_STAGE_LABELS[0],
      nextLabel: formatNextReviewLabel(record, now)
    };
  }

  _ensureShield() {
    if (!this.meta || typeof this.meta !== 'object') {
      this.meta = {
        dailyHistory: {},
        lastActiveDate: null,
        streakDays: 0,
        migratedAt: null,
        shield: createDefaultShield()
      };
    }
    if (!this.meta.shield || typeof this.meta.shield !== 'object') {
      this.meta.shield = createDefaultShield();
    } else {
      this.meta.shield = normalizeShieldMeta(this.meta.shield);
    }
    return this.meta.shield;
  }

  _getRealActiveDates() {
    const activeDates = new Set();
    Object.entries(this.meta.dailyHistory || {}).forEach(([dateKey, val]) => {
      if (!isValidDateKey(dateKey)) return;
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        activeDates.add(dateKey);
      } else if (val && typeof val === 'object') {
        const hasPos = Object.values(val).some(v => typeof v === 'number' && Number.isFinite(v) && v > 0);
        if (hasPos) activeDates.add(dateKey);
      }
    });
    Object.values(this.records).forEach(r => {
      if (Number.isFinite(Number(r?.lastReviewedAt)) && ((Number(r.reps) || 0) > 0 || (Number(r.lapses) || 0) > 0)) {
        activeDates.add(toLocalDateKey(r.lastReviewedAt));
      }
    });
    return activeDates;
  }

  _hasRealActivityInChain(startOffset, nowTs, realActiveDates, effectiveDates) {
    let offset = startOffset;
    let steps = 0;
    while (steps < 3650) {
      const dk = shiftLocalDateKey(nowTs, offset);
      if (!effectiveDates.has(dk)) break;
      if (realActiveDates.has(dk)) return true;
      offset -= 1;
      steps += 1;
    }
    return false;
  }

  _recordDailyActivity(now, countIncrement) {
    if (countIncrement <= 0) return;
    const key = toLocalDateKey(now);
    if (!this.meta.dailyHistory || typeof this.meta.dailyHistory !== 'object') {
      this.meta.dailyHistory = {};
    }
    const prevVal = this.meta.dailyHistory[key];
    if (prevVal && typeof prevVal === 'object') {
      this.meta.dailyHistory[key] = {
        ...prevVal,
        reviewed: (Number(prevVal.reviewed) || 0) + countIncrement
      };
    } else {
      this.meta.dailyHistory[key] = (Number(prevVal) || 0) + countIncrement;
    }
    this.meta.lastActiveDate = key;
    this.meta.streakDays = this._computeStreakDays(now);
  }

  _computeStreakDays(now = Date.now()) {
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const realActiveDates = this._getRealActiveDates();
    if (realActiveDates.size === 0) return 0;

    const shield = this._ensureShield();
    const effectiveDates = new Set([...realActiveDates, ...shield.protectedDates]);

    let offset = 0;
    if (!effectiveDates.has(shiftLocalDateKey(nowTs, 0))) {
      // Allow active streak if yesterday had activity or shield protection
      offset = -1;
      if (!effectiveDates.has(shiftLocalDateKey(nowTs, -1))) return 0;
    }

    let streak = 0;
    let hasRealActivity = false;
    while (streak < 3650) {
      const dk = shiftLocalDateKey(nowTs, offset);
      if (!effectiveDates.has(dk)) break;
      if (realActiveDates.has(dk)) hasRealActivity = true;
      streak += 1;
      offset -= 1;
    }

    return hasRealActivity ? streak : 0;
  }

  /**
   * Automatically consume Streak Shield(s) to bridge a 1-day or 2-day gap ending at yesterday.
   * Idempotent on the same day; never wastes shields if count < gap length or gap >= 3 days.
   */
  applyStreakShieldIfNeeded(now = Date.now()) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const shield = this._ensureShield();
    const realActiveDates = this._getRealActiveDates();

    if (realActiveDates.size === 0) {
      return {
        applied: false,
        consumedDates: [],
        reason: 'no_activity',
        streakDays: 0,
        shieldCount: shield.count
      };
    }

    const effectiveDates = new Set([...realActiveDates, ...shield.protectedDates]);
    const d1 = shiftLocalDateKey(nowTs, -1); // yesterday
    const d2 = shiftLocalDateKey(nowTs, -2); // day before yesterday
    const d3 = shiftLocalDateKey(nowTs, -3); // 3 days ago

    if (effectiveDates.has(d1)) {
      const streakDays = this._computeStreakDays(nowTs);
      return {
        applied: false,
        consumedDates: [],
        reason: 'no_gap',
        streakDays,
        shieldCount: shield.count
      };
    }

    let missingDates = [];
    if (effectiveDates.has(d2) && this._hasRealActivityInChain(-2, nowTs, realActiveDates, effectiveDates)) {
      missingDates = [d1];
    } else if (
      !effectiveDates.has(d2) &&
      effectiveDates.has(d3) &&
      this._hasRealActivityInChain(-3, nowTs, realActiveDates, effectiveDates)
    ) {
      missingDates = [d2, d1];
    } else {
      return {
        applied: false,
        consumedDates: [],
        reason: 'gap_too_large',
        streakDays: this._computeStreakDays(nowTs),
        shieldCount: shield.count
      };
    }

    if (shield.count < missingDates.length) {
      return {
        applied: false,
        consumedDates: [],
        reason: 'insufficient_shields',
        missingCount: missingDates.length,
        streakDays: this._computeStreakDays(nowTs),
        shieldCount: shield.count
      };
    }

    shield.count -= missingDates.length;
    shield.protectedDates = Array.from(new Set([...shield.protectedDates, ...missingDates]))
      .sort()
      .slice(-MAX_PROTECTED_DATES);
    shield.lastConsumedDate = missingDates[missingDates.length - 1];
    shield.updatedAt = nowTs;

    const streakDays = this._computeStreakDays(nowTs);
    this.meta.streakDays = streakDays;
    this._lastShieldEvent = {
      type: 'consumed',
      consumedDates: [...missingDates],
      delta: -missingDates.length,
      streakDays,
      shieldCount: shield.count,
      shieldMax: shield.maxCount,
      at: nowTs
    };
    this.save();

    return {
      applied: true,
      consumedDates: [...missingDates],
      streakDays,
      shieldCount: shield.count
    };
  }

  _checkStreakMilestone(nowTs, consumedBefore = []) {
    const shield = this._ensureShield();
    const streak = Math.max(0, Number(this.meta.streakDays) || 0);
    if (streak < STREAK_SHIELD_MILESTONE_STEP) return null;

    const milestone = Math.floor(streak / STREAK_SHIELD_MILESTONE_STEP) * STREAK_SHIELD_MILESTONE_STEP;
    if (milestone < STREAK_SHIELD_MILESTONE_STEP || shield.earnedMilestones.includes(milestone)) {
      return null;
    }

    shield.earnedMilestones = Array.from(new Set([...shield.earnedMilestones, milestone])).sort((a, b) => a - b);
    const awarded = shield.count < shield.maxCount;
    if (awarded) {
      shield.count += 1;
    }
    shield.updatedAt = nowTs;

    const evt = {
      type: 'milestone',
      milestone,
      awarded,
      delta: awarded ? 1 : 0,
      streakDays: streak,
      shieldCount: shield.count,
      shieldMax: shield.maxCount,
      consumedBefore: Array.isArray(consumedBefore) ? [...consumedBefore] : [],
      at: nowTs
    };
    this._lastShieldEvent = evt;
    return evt;
  }

  /**
   * Award +1 Streak Shield once per ISO week when completing Daily Challenge with grade >= A.
   */
  awardDailyChallengeShield({ dateKey = '', grade = '', now = Date.now() } = {}) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const shield = this._ensureShield();
    const normGrade = String(grade || '').trim().toUpperCase();

    if (!ELIGIBLE_DAILY_SHIELD_GRADES.has(normGrade)) {
      return {
        awarded: false,
        reason: 'grade_below_a',
        shieldCount: shield.count,
        shieldMax: shield.maxCount
      };
    }

    const weekKey = getIsoWeekKey(nowTs);
    if (shield.lastDailyRewardWeek === weekKey) {
      return {
        awarded: false,
        reason: 'already_claimed_this_week',
        weekKey,
        shieldCount: shield.count,
        shieldMax: shield.maxCount
      };
    }

    if (shield.count >= shield.maxCount) {
      return {
        awarded: false,
        reason: 'shield_full',
        weekKey,
        shieldCount: shield.count,
        shieldMax: shield.maxCount
      };
    }

    shield.count += 1;
    shield.lastDailyRewardWeek = weekKey;
    shield.updatedAt = nowTs;
    this._lastShieldEvent = {
      type: 'daily_challenge_weekly',
      dateKey: String(dateKey || toLocalDateKey(nowTs)),
      weekKey,
      grade: normGrade,
      awarded: true,
      delta: 1,
      shieldCount: shield.count,
      shieldMax: shield.maxCount,
      at: nowTs
    };
    this.save();

    return {
      awarded: true,
      reason: 'daily_challenge_weekly',
      weekKey,
      shieldCount: shield.count,
      shieldMax: shield.maxCount
    };
  }

  getLastShieldEvent() {
    return this._lastShieldEvent ? { ...this._lastShieldEvent } : null;
  }

  /**
   * Initialize SRS store and migrate legacy mastered/mistakes data seamlessly when storage is empty.
   */
  init({ textbooks = [], legacyMastered = [], legacyMistakes = {}, now = Date.now() } = {}) {
    this._indexTextbooks(textbooks);
    this.load();

    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    let migratedCount = 0;

    if (Object.keys(this.records).length === 0) {
      const masteredList = legacyMastered instanceof Set
        ? Array.from(legacyMastered)
        : (Array.isArray(legacyMastered) ? legacyMastered : []);

      masteredList.forEach(item => {
        const key = normalizeWordKey(typeof item === 'string' ? item : item?.word);
        if (!key) return;
        const catalogHit = this.catalog.get(key) || {};
        const src = typeof item === 'object' && item ? item : {};
        this.records[key] = this._normalizeRecord(
          {
            ...catalogHit,
            ...src,
            word: key,
            stage: 1,
            easeFactor: 2.5,
            intervalDays: 1,
            stabilityDays: 1.2,
            reps: 1,
            lapses: 0,
            lastQuality: 4,
            lastMastery: 85,
            lastReviewedAt: nowTs,
            nextReviewAt: nowTs + DAY_MS,
            createdAt: nowTs
          },
          key,
          nowTs
        );
        migratedCount += 1;
      });

      const mistakeEntries = Array.isArray(legacyMistakes)
        ? legacyMistakes
        : (legacyMistakes && typeof legacyMistakes === 'object' ? Object.values(legacyMistakes) : []);

      mistakeEntries.forEach(item => {
        const key = normalizeWordKey(typeof item === 'string' ? item : item?.word);
        if (!key) return;
        const catalogHit = this.catalog.get(key) || {};
        const src = typeof item === 'object' && item ? item : {};
        const existed = !!this.records[key];
        const wrongCount = Math.max(1, Number(src.wrongCount) || 1);
        const reviewedTs = Number.isFinite(Number(src.updatedAt))
          ? Math.min(nowTs, Number(src.updatedAt))
          : (nowTs - 6 * 3600000);

        this.records[key] = this._normalizeRecord(
          {
            ...catalogHit,
            ...src,
            word: key,
            stage: 0,
            easeFactor: 2.2,
            intervalDays: 0.25,
            stabilityDays: 0.6,
            reps: 0,
            lapses: wrongCount,
            lastQuality: 1,
            lastMastery: 40,
            lastReviewedAt: reviewedTs,
            nextReviewAt: nowTs,
            createdAt: reviewedTs
          },
          key,
          nowTs
        );
        if (!existed) migratedCount += 1;
      });

      if (migratedCount > 0) {
        this.meta.migratedAt = nowTs;
        this.save();
      }
    } else if (this.catalog.size > 0) {
      // Backfill missing metadata from textbooks without changing SRS scheduling
      let patched = false;
      Object.entries(this.records).forEach(([key, rec]) => {
        const hit = this.catalog.get(key);
        if (!hit) return;
        const fields = ['zh', 'pos', 'phonetic', 'syllables', 'tip', 'example', 'exampleZh', 'weaponType', 'weaponName', 'element', 'textbookId', 'textbookName', 'unitName'];
        fields.forEach(f => {
          if ((!rec[f] || rec[f] === '核心词汇') && hit[f]) {
            rec[f] = hit[f];
            patched = true;
          }
        });
      });
      if (patched) this.save();
    }

    return {
      migratedCount,
      totalTracked: Object.keys(this.records).length,
      summary: this.getSummary(nowTs)
    };
  }

  /**
   * Record battle report into SRS schedules and return per-word schedule deltas.
   */
  recordBattle(report, now = Date.now()) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const weapons = Array.isArray(report?.weapons) ? report.weapons : [];
    const deltas = [];
    const processedWords = new Set();

    const hasActivity = weapons.some(w =>
      w && typeof w === 'object' &&
      normalizeWordKey(w.word) &&
      ((Number(w.forgedCount) || 0) > 0 || (Number(w.mistakeCount) || 0) > 0 || (Number(w.reviewCount) || 0) > 0)
    );

    this._lastShieldEvent = null;
    const shieldApplyRes = hasActivity
      ? this.applyStreakShieldIfNeeded(nowTs)
      : { applied: false, consumedDates: [] };

    const isSrsBattle = !report?.textbookId || report.textbookId === 'srs-review' || report.textbookId === 'mistakes';

    weapons.forEach(w => {
      if (!w || typeof w !== 'object') return;
      const forgedCount = Number(w.forgedCount) || 0;
      const mistakeCount = Number(w.mistakeCount) || 0;
      const reviewCount = Number(w.reviewCount) || 0;
      if (!(forgedCount > 0 || mistakeCount > 0 || reviewCount > 0)) return;

      const key = normalizeWordKey(w.word);
      if (!key || processedWords.has(key)) return;
      processedWords.add(key);

      const masteryScore = Math.round(clamp(w.masteryScore, 0, 100, 0));
      const blindSuccessCount = Number(w.blindSuccessCount) || 0;
      const recentStreak = Number(w.recentStreak) || 0;

      // Map in-battle performance to quality score q (1..5)
      let quality = 1;
      if (masteryScore >= 85 && mistakeCount === 0 && blindSuccessCount > 0) {
        quality = 5;
      } else if (masteryScore >= 75 && mistakeCount === 0) {
        quality = 4;
      } else if (masteryScore >= 60 && (mistakeCount <= 1 || recentStreak >= 2)) {
        quality = 3;
      } else if (mistakeCount >= 2 || masteryScore < 60) {
        quality = 1;
      } else {
        quality = 2;
      }

      const existing = this.records[key];
      const catalogHit = this.catalog.get(key) || {};
      const prevStage = existing ? clamp(existing.stage, 0, SRS_STAGE_DAYS.length - 1, 0) : 0;
      const prevEf = existing ? clamp(existing.easeFactor, 1.3, 2.8, 2.5) : 2.5;
      let reps = existing ? (Number(existing.reps) || 0) : 0;
      let lapses = existing ? (Number(existing.lapses) || 0) : 0;

      let nextStage = prevStage;
      let easeFactor = prevEf;
      let intervalDays = 1;
      let stabilityDays = 1.0;

      if (quality <= 2) {
        lapses += 1;
        nextStage = 0;
        easeFactor = round2(Math.max(1.3, prevEf - 0.2));
        intervalDays = 0.25; // 6 hours later / next-day top priority
        stabilityDays = 0.6;
      } else if (quality === 3) {
        nextStage = Math.max(1, prevStage);
        easeFactor = round2(Math.max(1.3, prevEf - 0.08));
        intervalDays = SRS_STAGE_DAYS[nextStage];
        stabilityDays = round2(Math.max(1.0, intervalDays * 1.15));
      } else {
        // quality >= 4
        reps += 1;
        nextStage = Math.min(SRS_STAGE_DAYS.length - 1, prevStage + 1);
        intervalDays = SRS_STAGE_DAYS[nextStage];
        if (quality === 5) {
          easeFactor = round2(Math.min(2.8, prevEf + 0.12));
          stabilityDays = round2(Math.max(1.4, intervalDays * 1.45));
        } else {
          easeFactor = round2(clamp(prevEf, 1.3, 2.8, 2.5));
          stabilityDays = round2(Math.max(1.15, intervalDays * 1.2));
        }
      }

      const nextReviewAt = nowTs + Math.round(intervalDays * DAY_MS);

      const merged = this._normalizeRecord(
        {
          ...catalogHit,
          ...existing,
          word: key,
          zh: w.zh || existing?.zh || catalogHit.zh,
          pos: w.pos || existing?.pos || catalogHit.pos,
          phonetic: w.phonetic || existing?.phonetic || catalogHit.phonetic,
          syllables: w.syllables || existing?.syllables || catalogHit.syllables,
          tip: w.tip || existing?.tip || catalogHit.tip,
          example: w.example || existing?.example || catalogHit.example,
          exampleZh: w.exampleZh || existing?.exampleZh || catalogHit.exampleZh,
          weaponType: w.weaponType || existing?.weaponType || catalogHit.weaponType,
          weaponName: w.weaponName || existing?.weaponName || catalogHit.weaponName,
          element: w.element || existing?.element || catalogHit.element,
          baseAtk: Number.isFinite(Number(w.baseAtk)) ? Number(w.baseAtk) : existing?.baseAtk,
          textbookId: w.textbookId || (!isSrsBattle ? report?.textbookId : '') || existing?.textbookId || catalogHit.textbookId || '',
          textbookName: w.textbookName || (!isSrsBattle ? report?.textbookName : '') || existing?.textbookName || catalogHit.textbookName || '',
          unitName: w.unitName || (!isSrsBattle ? report?.unitName : '') || existing?.unitName || catalogHit.unitName || '',
          stage: nextStage,
          easeFactor,
          intervalDays,
          stabilityDays,
          reps,
          lapses,
          lastQuality: quality,
          lastMastery: masteryScore,
          lastReviewedAt: nowTs,
          nextReviewAt,
          createdAt: existing?.createdAt || nowTs
        },
        key,
        nowTs
      );

      this.records[key] = merged;

      deltas.push({
        word: merged.word,
        zh: merged.zh,
        prevStage,
        nextStage,
        intervalDays,
        stageLabel: SRS_STAGE_LABELS[nextStage],
        nextLabel: formatNextReviewLabel(merged, nowTs),
        quality,
        masteryScore,
        retentionNow: computeRetention(merged, nowTs),
        isLapse: quality <= 2
      });
    });

    if (deltas.length > 0) {
      this._recordDailyActivity(nowTs, deltas.length);
      this._checkStreakMilestone(nowTs, shieldApplyRes.consumedDates);
      this.save();
    }

    return deltas;
  }

  getRecord(word) {
    this._ensureLoaded();
    const key = normalizeWordKey(word);
    return key && this.records[key] ? { ...this.records[key] } : null;
  }

  getAllWords(now = Date.now(), { textbookId = 'all' } = {}) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return Object.values(this.records)
      .filter(r => textbookId === 'all' || !textbookId || r.textbookId === textbookId)
      .map(r => this._enrichRecordView(r, nowTs))
      .sort((a, b) => {
        if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
        if (a.retention !== b.retention) return a.retention - b.retention;
        return a.nextReviewAt - b.nextReviewAt;
      });
  }

  getDueWords(now = Date.now(), { textbookId = 'all' } = {}) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return Object.values(this.records)
      .filter(r => r.nextReviewAt <= nowTs && (textbookId === 'all' || !textbookId || r.textbookId === textbookId))
      .map(r => this._enrichRecordView(r, nowTs))
      .sort((a, b) => {
        if (a.retention !== b.retention) return a.retention - b.retention;
        if (a.nextReviewAt !== b.nextReviewAt) return a.nextReviewAt - b.nextReviewAt;
        return b.lapses - a.lapses;
      });
  }

  getUpcomingWords(withinDays = 7, now = Date.now(), { textbookId = 'all' } = {}) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const horizonTs = nowTs + Math.max(0, Number(withinDays) || 7) * DAY_MS;
    return Object.values(this.records)
      .filter(r =>
        r.nextReviewAt > nowTs &&
        r.nextReviewAt <= horizonTs &&
        (textbookId === 'all' || !textbookId || r.textbookId === textbookId)
      )
      .map(r => this._enrichRecordView(r, nowTs))
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt || a.retention - b.retention);
  }

  getStreakStatus(now = Date.now()) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const shield = this._ensureShield();
    const realActiveDates = this._getRealActiveDates();
    const protectedSet = new Set(shield.protectedDates);
    const todayKey = toLocalDateKey(nowTs);
    const studiedToday = realActiveDates.has(todayKey);
    const streakDays = this._computeStreakDays(nowTs);
    const atRiskToday = !studiedToday && streakDays > 0;

    const step = STREAK_SHIELD_MILESTONE_STEP;
    const nextMilestoneTarget = (Math.floor(streakDays / step) + 1) * step;
    const nextMilestoneDays = Math.max(1, nextMilestoneTarget - streakDays);

    const last7Days = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = new Date(nowTs);
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + offset);
      const dk = toLocalDateKey(d.getTime());
      const isToday = offset === 0;
      const label = isToday ? '今' : formatMonthDay(d.getTime());
      let status = 'missed';
      if (realActiveDates.has(dk)) {
        status = 'studied';
      } else if (protectedSet.has(dk)) {
        status = 'shielded';
      } else if (isToday) {
        status = 'today_pending';
      }
      last7Days.push({
        dateKey: dk,
        label,
        status,
        isToday
      });
    }

    return {
      streakDays,
      shieldCount: shield.count,
      shieldMax: shield.maxCount,
      studiedToday,
      atRiskToday,
      protectedDates: [...shield.protectedDates],
      lastConsumedDate: shield.lastConsumedDate || '',
      nextMilestoneTarget,
      nextMilestoneDays,
      last7Days
    };
  }

  getSummary(now = Date.now()) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const all = Object.values(this.records);
    const totalTracked = all.length;
    const todayEnd = endOfLocalDay(nowTs);
    const todayKey = toLocalDateKey(nowTs);

    let dueCount = 0;
    let dueTodayCount = 0;
    let urgentCount = 0;
    let stableCount = 0;
    let permanentCount = 0;
    let retentionSum = 0;
    let reviewedRecordsToday = 0;
    let nextDueAt = null;

    all.forEach(r => {
      const ret = computeRetention(r, nowTs);
      retentionSum += ret;

      if (r.nextReviewAt <= nowTs) {
        dueCount += 1;
        if (ret < 60 || r.stage === 0 || (nowTs - r.nextReviewAt) >= DAY_MS) {
          urgentCount += 1;
        }
      } else if (nextDueAt === null || r.nextReviewAt < nextDueAt) {
        nextDueAt = r.nextReviewAt;
      }

      if (r.nextReviewAt <= todayEnd) {
        dueTodayCount += 1;
      }

      if (r.stage >= 4) stableCount += 1;
      if (r.stage >= 6) permanentCount += 1;

      if (toLocalDateKey(r.lastReviewedAt) === todayKey && (r.reps > 0 || r.lapses > 0)) {
        reviewedRecordsToday += 1;
      }
    });

    const avgRetention = totalTracked > 0 ? Math.round(retentionSum / totalTracked) : 0;
    const rawHistoryToday = this.meta.dailyHistory?.[todayKey];
    const historyToday = typeof rawHistoryToday === 'number'
      ? rawHistoryToday
      : (rawHistoryToday && typeof rawHistoryToday === 'object'
        ? (Number(rawHistoryToday.reviewed) || Number(rawHistoryToday.forged) || 0)
        : 0);
    const reviewedTodayCount = Math.max(historyToday, reviewedRecordsToday);
    const streakStatus = this.getStreakStatus(nowTs);
    const streakDays = streakStatus.streakDays;
    const nextDueLabel = nextDueAt !== null
      ? formatNextReviewLabel({ nextReviewAt: nextDueAt }, nowTs)
      : '';

    return {
      totalTracked,
      dueCount,
      dueTodayCount,
      urgentCount,
      stableCount,
      permanentCount,
      avgRetention,
      streakDays,
      reviewedTodayCount,
      nextDueAt,
      nextDueLabel,
      shieldCount: streakStatus.shieldCount,
      shieldMax: streakStatus.shieldMax,
      atRiskToday: streakStatus.atRiskToday,
      studiedToday: streakStatus.studiedToday,
      streakStatus
    };
  }

  getOverview(now = Date.now()) {
    return this.getSummary(now);
  }

  getForecast7Days(now = Date.now()) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const all = Object.values(this.records);
    const day0Start = startOfLocalDay(nowTs);
    const buckets = [];

    for (let offset = 0; offset < 7; offset++) {
      const dayStart = day0Start + offset * DAY_MS;
      const dayEnd = dayStart + DAY_MS - 1;
      let count = 0;

      if (offset === 0) {
        // Today includes overdue + due now + scheduled later today
        for (const r of all) {
          if (r.nextReviewAt <= dayEnd) count += 1;
        }
      } else {
        for (const r of all) {
          if (r.nextReviewAt >= dayStart && r.nextReviewAt <= dayEnd) count += 1;
        }
      }

      const label = offset === 0 ? '今天' : (offset === 1 ? '明天' : `+${offset}天`);
      buckets.push({
        dayOffset: offset,
        label,
        dateStr: formatMonthDay(dayStart),
        count,
        isToday: offset === 0
      });
    }

    return buckets;
  }

  /**
   * Generate SVG plotting datasets (0..30 days) comparing:
   * 1. `unreviewed`: Classic Ebbinghaus forgetting decay without spaced repetition
   * 2. `withSrs`: LexiBlade sawtooth retention curve with review boosts at days 1, 2, 4, 7, 15, 30
   */
  getRetentionCurveData(now = Date.now()) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const summary = this.getSummary(nowTs);

    // 1. Unreviewed classic Ebbinghaus decay curve (0..30 days)
    const sampleDays = [
      0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15, 18, 21, 24, 27, 30
    ];
    const unreviewed = sampleDays.map(day => {
      const retention = day === 0
        ? 100
        : Math.round(18 + 82 * Math.exp(-Math.pow(day / 1.25, 0.72)));
      return { day, retention };
    });

    // 2. Spaced-repetition sawtooth curve across key review checkpoints
    const segments = [
      { start: 0, end: 1, peak: 100, stability: 2.6, nextPeak: 97, label: '1日巩固' },
      { start: 1, end: 2, peak: 97, stability: 4.5, nextPeak: 98, label: '2日强化' },
      { start: 2, end: 4, peak: 98, stability: 9.2, nextPeak: 98, label: '4日跨越' },
      { start: 4, end: 7, peak: 98, stability: 16.5, nextPeak: 99, label: '7日稳固' },
      { start: 7, end: 15, peak: 99, stability: 38.0, nextPeak: 99, label: '15日深记' },
      { start: 15, end: 30, peak: 99, stability: 85.0, nextPeak: 100, label: '30日长效' }
    ];

    const withSrs = [{ day: 0, retention: 100, isReviewNode: false }];
    const reviewNodes = [];

    segments.forEach(seg => {
      const span = seg.end - seg.start;
      const steps = span <= 1 ? 2 : (span <= 3 ? 3 : 4);
      for (let i = 1; i <= steps; i++) {
        const dt = (span * i) / steps;
        const day = round2(seg.start + dt);
        const ret = Math.round(Math.max(40, Math.min(100, seg.peak * Math.exp(-dt / seg.stability))));
        const isEnd = i === steps;
        withSrs.push({
          day,
          retention: ret,
          isPreReview: isEnd,
          isReviewNode: false
        });
        if (isEnd) {
          withSrs.push({
            day: seg.end,
            retention: seg.nextPeak,
            isReviewNode: true,
            label: seg.label
          });
          reviewNodes.push({
            day: seg.end,
            label: `${seg.end}日`,
            stageLabel: seg.label,
            preRetention: ret,
            postRetention: seg.nextPeak
          });
        }
      }
    });

    return {
      maxDays: 30,
      unreviewed,
      withSrs,
      reviewNodes,
      userAvgRetention: summary.totalTracked > 0 ? summary.avgRetention : null,
      totalTracked: summary.totalTracked,
      dueCount: summary.dueCount
    };
  }

  /**
   * Build a battle-ready review deck.
   * Prioritizes dueWords; if fewer than 4 and includeUpcoming is true, supplements with soonest/weakest tracked words
   * up to Math.min(limit, totalTracked). Returns `{ words, dueIncluded, upcomingIncluded, totalTracked, shortfall }`.
   */
  buildReviewDeck({ limit = 6, includeUpcoming = true, textbookId = 'all', now = Date.now() } = {}) {
    this._ensureLoaded();
    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const cap = Math.max(1, Math.min(12, Math.round(Number(limit) || 6)));
    const allFiltered = this.getAllWords(nowTs, { textbookId });
    const dueWords = this.getDueWords(nowTs, { textbookId });

    const selected = dueWords.slice(0, cap);
    const dueIncluded = selected.length;
    const usedKeys = new Set(selected.map(w => w.word));
    let upcomingIncluded = 0;

    if (selected.length < Math.min(4, cap) && includeUpcoming) {
      const targetSize = Math.min(cap, allFiltered.length);
      const candidates = allFiltered
        .filter(r => !usedKeys.has(r.word))
        .sort((a, b) => {
          // Prioritize words with lowest retention and soonest review window
          const scoreA = a.retention + Math.min(30, Math.max(0, (a.nextReviewAt - nowTs) / DAY_MS) * 2.5);
          const scoreB = b.retention + Math.min(30, Math.max(0, (b.nextReviewAt - nowTs) / DAY_MS) * 2.5);
          if (Math.abs(scoreA - scoreB) > 0.5) return scoreA - scoreB;
          return a.nextReviewAt - b.nextReviewAt;
        });

      for (const item of candidates) {
        if (selected.length >= targetSize) break;
        selected.push(item);
        usedKeys.add(item.word);
        upcomingIncluded += 1;
      }
    }

    const words = selected.map(r => ({
      word: r.word,
      zh: r.zh,
      pos: r.pos,
      phonetic: r.phonetic,
      syllables: r.syllables,
      tip: r.tip,
      example: r.example,
      exampleZh: r.exampleZh,
      weaponType: r.weaponType,
      weaponName: r.weaponName,
      element: r.element,
      baseAtk: r.baseAtk,
      textbookId: r.textbookId,
      textbookName: r.textbookName,
      unitName: r.unitName,
      srsStage: r.stage,
      srsRetention: r.retention,
      srsNextLabel: r.nextLabel
    }));

    const minRecommended = Math.min(4, cap);
    const shortfall = Math.max(0, minRecommended - words.length);

    return {
      words,
      dueIncluded,
      upcomingIncluded,
      totalTracked: allFiltered.length,
      shortfall
    };
  }

  /**
   * Manually promote a word directly to stage 6 (30-day long-term memory).
   */
  markWordMastered(word, now = Date.now()) {
    this._ensureLoaded();
    const key = normalizeWordKey(word);
    const rec = key ? this.records[key] : null;
    if (!rec) return null;

    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    rec.stage = 6;
    rec.intervalDays = SRS_STAGE_DAYS[6]; // 30
    rec.stabilityDays = round2(rec.intervalDays * 1.45);
    rec.easeFactor = round2(Math.max(rec.easeFactor || 2.5, 2.6));
    rec.reps = Math.max(1, (Number(rec.reps) || 0) + 1);
    rec.lastQuality = 5;
    rec.lastMastery = Math.max(Number(rec.lastMastery) || 0, 95);
    rec.lastReviewedAt = nowTs;
    rec.nextReviewAt = nowTs + SRS_STAGE_DAYS[6] * DAY_MS;

    this.save();
    return this._enrichRecordView(rec, nowTs);
  }

  /**
   * Reset a word's schedule to stage 0 and immediately due for active re-practice.
   */
  resetWordSchedule(word, now = Date.now()) {
    this._ensureLoaded();
    const key = normalizeWordKey(word);
    const rec = key ? this.records[key] : null;
    if (!rec) return null;

    const nowTs = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    rec.stage = 0;
    rec.intervalDays = 0.25;
    rec.stabilityDays = 0.6;
    rec.lastQuality = 1;
    // Shift lastReviewedAt back by 12h so live retention visually reflects urgent review need
    rec.lastReviewedAt = Math.min(Number(rec.lastReviewedAt) || nowTs, nowTs - 12 * 3600000);
    rec.nextReviewAt = nowTs;

    this.save();
    return this._enrichRecordView(rec, nowTs);
  }

  clearAll() {
    this.records = {};
    this.meta = {
      dailyHistory: {},
      lastActiveDate: null,
      streakDays: 0,
      migratedAt: null,
      shield: createDefaultShield()
    };
    this._lastShieldEvent = null;
    this._loaded = true;
    this.save();
  }
}

export const srsStore = new SRSEngine();
