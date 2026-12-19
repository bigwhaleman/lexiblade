// LexiBlade V12 Phase 2B — Deterministic Daily Challenge Engine & API Client
// Pure browser / Node dual-compatible ES Module · Zero third-party dependencies

import { hydrateCompactWord, loadOfficialTextbookPack } from './vocab-loader.js';
import { TEXTBOOKS } from './textbooks.js';
import { GRAMMAR_TOPICS, getTopicsByTier } from './grammar-curriculum.js';

export const DAILY_LOCAL_STORAGE_KEY = 'lexiblade_daily_local_v1';
export const DAILY_SPEC_VERSION = 'daily-v1';
export const DAILY_MODE = 'focus';
export const DAILY_WORD_COUNT = 6;
export const DAILY_DIFFICULTY = 'knight';

const SHANGHAI_OFFSET_MS = 8 * 3600_000;
const DAY_MS = 24 * 3600_000;
const API_TIMEOUT_MS = 5000;
const VALID_WORD_RE = /^[a-z]{3,18}$/i;
const VALID_GRADES = new Set(['S+', 'S', 'A', 'B', 'C', 'D']);

export const DAILY_TEXTBOOKS = Object.freeze([
  Object.freeze({
    id: 'pep-junior',
    name: '人教版初中英语',
    shortName: '人教初中',
    badge: 'PEP Go for it!',
    grammarTier: 'junior'
  }),
  Object.freeze({
    id: 'pep-senior',
    name: '人教版高中英语',
    shortName: '人教高中',
    badge: 'NSEFC 高考',
    grammarTier: 'senior'
  }),
  Object.freeze({
    id: 'cet4',
    name: '大学英语四级',
    shortName: '四级',
    badge: 'CET-4 核心',
    grammarTier: 'college'
  }),
  Object.freeze({
    id: 'cet6',
    name: '六级 / 考研核心',
    shortName: '六级考研',
    badge: 'CET-6 & 考研',
    grammarTier: 'college'
  }),
  Object.freeze({
    id: 'ielts',
    name: '雅思 / 托福学术',
    shortName: '雅托学术',
    badge: 'IELTS 7.5+',
    grammarTier: 'ielts'
  }),
  Object.freeze({
    id: 'nce',
    name: '新概念英语',
    shortName: '新概念',
    badge: 'NCE 2 / 3',
    grammarTier: 'senior'
  })
]);

const DAILY_TEXTBOOK_MAP = new Map(DAILY_TEXTBOOKS.map(tb => [tb.id, tb]));

export function normalizeDailyTextbookId(textbookId) {
  const clean = String(textbookId || '').trim();
  return DAILY_TEXTBOOK_MAP.has(clean) ? clean : 'pep-senior';
}

export function getDailyTextbookMeta(textbookId) {
  return DAILY_TEXTBOOK_MAP.get(normalizeDailyTextbookId(textbookId)) || DAILY_TEXTBOOKS[1];
}

// ==================== UTC+8 DATE & SEED PURE FUNCTIONS ====================

function isValidDateKey(str) {
  const s = String(str || '').trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const day = Number(match[3]);
  if (m < 1 || m > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, day));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Returns the YYYY-MM-DD calendar date in Asia/Shanghai (UTC+8).
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function getShanghaiDateKey(nowMs = Date.now()) {
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const d = new Date(safeTs + SHANGHAI_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns recent UTC+8 date keys in newest-first order: [today, yesterday, ...].
 * @param {number} [days=7]
 * @param {number} [nowMs=Date.now()]
 * @returns {string[]}
 */
export function getRecentShanghaiDateKeys(days = 7, nowMs = Date.now()) {
  const count = Math.max(1, Math.min(90, Math.round(Number(days) || 7)));
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(getShanghaiDateKey(safeTs - i * DAY_MS));
  }
  return out;
}

/**
 * Returns the Unix epoch timestamp (ms) of the next UTC+8 00:00:00 rollover.
 * @param {number} [nowMs=Date.now()]
 * @returns {number}
 */
export function getNextShanghaiMidnightMs(nowMs = Date.now()) {
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const d = new Date(safeTs + SHANGHAI_OFFSET_MS);
  const nextMidnightUtc = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0, 0, 0, 0
  );
  return nextMidnightUtc - SHANGHAI_OFFSET_MS;
}

/**
 * Builds the canonical site-wide daily challenge seed string.
 * @param {string} dateKey
 * @param {string} textbookId
 * @returns {string}
 */
export function buildDailySeed(dateKey, textbookId) {
  const safeDate = isValidDateKey(dateKey) ? String(dateKey).trim() : getShanghaiDateKey();
  const safeTb = normalizeDailyTextbookId(textbookId);
  return `lb-daily-v1:${safeDate}:${safeTb}`;
}

/**
 * 32-bit FNV-1a hash returning an unsigned 32-bit integer.
 * @param {string} str
 * @returns {number}
 */
export function hashStringFnv1a(str) {
  const input = String(str ?? '');
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG seeded from a string (via FNV-1a) or uint32.
 * @param {string|number} seedStr
 * @returns {() => number}
 */
export function createSeededRng(seedStr) {
  let state = typeof seedStr === 'number'
    ? (seedStr >>> 0)
    : hashStringFnv1a(String(seedStr ?? ''));
  if (state === 0) state = 0x6d2b79f5;

  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ==================== DETERMINISTIC WORD & GRAMMAR ENGINE ====================

function extractWordCandidate(raw) {
  if (Array.isArray(raw)) {
    const word = String(raw[0] || '').trim().toLowerCase();
    return word ? { key: word, raw, isTuple: true } : null;
  }
  if (raw && typeof raw === 'object') {
    const word = String(raw.word || '').trim().toLowerCase();
    return word ? { key: word, raw, isTuple: false } : null;
  }
  if (typeof raw === 'string') {
    const word = raw.trim().toLowerCase();
    return word ? { key: word, raw: { word, zh: '核心词汇' }, isTuple: false } : null;
  }
  return null;
}

function candidateRichnessScore(cand) {
  if (!cand || cand.isTuple) return 0;
  const obj = cand.raw;
  let score = 2;
  const ex = String(obj.example || '');
  if (
    ex &&
    !ex.startsWith('Use the expression ') &&
    !ex.startsWith('Common collocation:') &&
    !ex.startsWith('Recall "') &&
    !ex.startsWith('Master the word ')
  ) {
    score += 4;
  }
  if (obj.weaponName) score += 1;
  if (obj.phonetic) score += 1;
  if (obj.phraseEn) score += 1;
  return score;
}

function extractZhText(cand) {
  if (!cand) return '';
  if (cand.isTuple) return String(cand.raw[3] || '');
  return String(cand.raw?.zh || '');
}

/**
 * Deterministically picks `count` battle-ready word objects from `rawWords`.
 * Order-independent: deduplicates by lowercase word and canonically sorts
 * before running Fisher-Yates with `createSeededRng(seed)`.
 *
 * @param {{ seed?: string, rawWords: Array, count?: number }} params
 * @returns {Array<Object>}
 */
export function pickDailyWordsDeterministic({ seed, rawWords, count = DAILY_WORD_COUNT } = {}) {
  const targetCount = Math.max(1, Math.min(20, Math.round(Number(count) || DAILY_WORD_COUNT)));
  const list = Array.isArray(rawWords) ? rawWords : [];
  const dedup = new Map();

  for (let i = 0; i < list.length; i++) {
    const cand = extractWordCandidate(list[i]);
    if (!cand || !VALID_WORD_RE.test(cand.key)) continue;

    const existing = dedup.get(cand.key);
    if (!existing) {
      dedup.set(cand.key, cand);
    } else {
      const nextRich = candidateRichnessScore(cand);
      const prevRich = candidateRichnessScore(existing);
      if (
        nextRich > prevRich ||
        (nextRich === prevRich && extractZhText(cand) < extractZhText(existing))
      ) {
        dedup.set(cand.key, cand);
      }
    }
  }

  // Canonical ASCII lexicographical sort ensures 100% input-order independence
  const pool = Array.from(dedup.values()).sort((a, b) =>
    a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)
  );

  if (pool.length === 0) return [];

  const safeSeed = String(seed || buildDailySeed(getShanghaiDateKey(), 'pep-senior'));
  const rng = createSeededRng(safeSeed);

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const picked = pool.slice(0, targetCount);
  return picked.map((cand, idx) => {
    const hydrated = hydrateCompactWord(cand.raw, idx);
    return { ...hydrated, word: cand.key };
  });
}

/**
 * Computes a deterministic compact signature for a picked word deck (e.g. `w8a1b2c3d`).
 * @param {Array} words
 * @returns {string}
 */
export function computeWordsSignature(words) {
  const list = Array.isArray(words) ? words : [];
  const normalized = list
    .map(item => {
      if (typeof item === 'string') return item.trim().toLowerCase();
      if (Array.isArray(item)) return String(item[0] || '').trim().toLowerCase();
      return String(item?.word || '').trim().toLowerCase();
    })
    .filter(Boolean);
  const hashHex = hashStringFnv1a(normalized.join(',')).toString(16).padStart(8, '0');
  return `w${hashHex}`;
}

/**
 * Deterministically picks 1 recommended grammar topic for the given date & textbook.
 * Pure data function — zero DOM dependencies.
 * @param {string} dateKey
 * @param {string} textbookId
 * @returns {{ id: string, title: string, tier: string, subtitle: string, tag: string, quickHint: string }}
 */
export function getDailyGrammarTopic(dateKey, textbookId) {
  const safeTb = normalizeDailyTextbookId(textbookId);
  const meta = getDailyTextbookMeta(safeTb);
  const tier = meta.grammarTier || 'senior';
  const tierTopics = getTopicsByTier(tier);
  const candidates = tierTopics.length > 0 ? tierTopics : GRAMMAR_TOPICS;

  const seed = `${buildDailySeed(dateKey, safeTb)}:grammar`;
  const idx = candidates.length > 0 ? (hashStringFnv1a(seed) % candidates.length) : 0;
  const topic = candidates[idx] || GRAMMAR_TOPICS[0];

  return {
    id: topic?.id || 'senior-clauses',
    title: topic?.title || '核心语法实战',
    tier: topic?.tier || tier,
    subtitle: topic?.subtitle || '',
    tag: topic?.tag || '今日推荐',
    quickHint: topic?.quickHint || ''
  };
}

/**
 * Builds clean, restrained Chinese share text for a completed daily challenge.
 */
export function buildDailyShareText({
  dateKey,
  textbookName,
  grade,
  score,
  accuracy,
  avgMastery,
  rank,
  totalEntries,
  beatPercent,
  streakDays,
  shieldCount
} = {}) {
  const safeDate = isValidDateKey(dateKey) ? dateKey : getShanghaiDateKey();
  const safeTbName = String(textbookName || '人教版高中英语').trim();
  const safeGrade = String(grade || 'A').trim();
  const safeScore = Math.max(0, Math.round(Number(score) || 0)).toLocaleString('en-US');
  const safeAcc = Math.max(0, Math.min(100, Math.round(Number(accuracy) || 0)));
  const safeMastery = Math.max(0, Math.min(100, Math.round(Number(avgMastery) || 0)));

  const lines = [
    `【词锋 LexiBlade · 每日同卷挑战赛】${safeDate}`,
    `教材：${safeTbName}（全站 6 词同卷）`,
    `战绩：评级 ${safeGrade} · 战分 ${safeScore} · 正确率 ${safeAcc}% · 记忆度 ${safeMastery}%`
  ];

  const rankNum = Number(rank);
  const totalNum = Number(totalEntries);
  if (Number.isFinite(rankNum) && rankNum > 0 && Number.isFinite(totalNum) && totalNum > 0) {
    const beatNum = Number.isFinite(Number(beatPercent))
      ? Math.max(0, Math.min(100, Math.round(Number(beatPercent))))
      : (totalNum <= 1 ? 100 : Math.round(((totalNum - rankNum) / (totalNum - 1)) * 100));
    lines.push(`日榜：第 ${rankNum} / ${totalNum} 名（超越 ${beatNum}% 词匠）`);
  } else {
    lines.push('打卡：已完成今日同卷挑战（本地已留档）');
  }

  const streakNum = Number(streakDays);
  const shieldNum = Number(shieldCount);
  if (Number.isFinite(streakNum) && streakNum > 0) {
    const shieldPart = Number.isFinite(shieldNum) && shieldNum >= 0
      ? ` · 连胜护盾 ${Math.min(3, Math.round(shieldNum))}/3`
      : '';
    lines.push(`连胜：连续 ${Math.round(streakNum)} 天${shieldPart}`);
  }

  lines.push('来同一张卷子比一比拼写锋芒！');
  return lines.join('\n');
}

// ==================== LOCAL STORAGE & MERGE ENGINE ====================

function getLocalStorageSafe() {
  try {
    const store = globalThis?.localStorage;
    if (store && typeof store.getItem === 'function' && typeof store.setItem === 'function') {
      return store;
    }
  } catch {
    // Ignore restricted environments (SSR / Node / Safari private mode)
  }
  return null;
}

function clampInt(val, min, max, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function isBetterDailyEntry(next, prev) {
  if (!prev) return true;
  if (next.score !== prev.score) return next.score > prev.score;
  if (next.avgMastery !== prev.avgMastery) return next.avgMastery > prev.avgMastery;
  if (next.accuracy !== prev.accuracy) return next.accuracy > prev.accuracy;
  if (next.durationSec !== prev.durationSec) return next.durationSec < prev.durationSec;
  return false;
}

function normalizeLocalEntry(raw, fallbackDateKey = '') {
  if (!raw || typeof raw !== 'object') return null;
  const dateKey = isValidDateKey(raw.dateKey || raw.date_key)
    ? String(raw.dateKey || raw.date_key).trim()
    : (isValidDateKey(fallbackDateKey) ? fallbackDateKey : '');
  if (!dateKey) return null;

  const textbookId = normalizeDailyTextbookId(raw.textbookId || raw.textbook_id);
  const rawGrade = String(raw.grade || 'A').trim().toUpperCase();
  const grade = VALID_GRADES.has(rawGrade) ? rawGrade : 'A';
  const rawGr = raw.grammarRate ?? raw.grammar_rate;
  const grammarRate = (rawGr === null || rawGr === undefined || rawGr === '' || Number.isNaN(Number(rawGr)))
    ? null
    : clampInt(rawGr, 0, 100, 0);
  const wordsSig = String(raw.wordsSig ?? raw.wordsSignature ?? raw.words_sig ?? '').trim().slice(0, 64);

  return {
    dateKey,
    textbookId,
    seed: String(raw.seed || buildDailySeed(dateKey, textbookId)).trim(),
    wordsSig,
    grade,
    score: clampInt(raw.score, 0, 200_000, 0),
    avgMastery: clampInt(raw.avgMastery ?? raw.masteryAvg ?? raw.avg_mastery, 0, 100, 0),
    accuracy: clampInt(raw.accuracy, 0, 100, 0),
    grammarRate,
    maxCombo: clampInt(raw.maxCombo ?? raw.max_combo, 0, 1000, 0),
    wordsForged: clampInt(raw.wordsForged ?? raw.words_forged, 0, 20, 0),
    durationSec: clampInt(raw.durationSec ?? raw.duration_sec, 3, 3600, 60),
    attempts: clampInt(raw.attempts, 1, 100_000, 1),
    completedAt: clampInt(raw.completedAt ?? raw.completed_at, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    synced: Boolean(raw.synced)
  };
}

function normalizeDailyStoreObj(raw) {
  const bestByKey = {};
  const src = raw && typeof raw === 'object' && raw.bestByKey && typeof raw.bestByKey === 'object'
    ? raw.bestByKey
    : {};

  for (const [k, val] of Object.entries(src)) {
    const keyParts = String(k).split(':');
    const inferredDate = keyParts[0] || '';
    const inferredTb = keyParts[1] || '';
    const entry = normalizeLocalEntry(
      val && typeof val === 'object' ? { textbookId: inferredTb, ...val } : null,
      inferredDate
    );
    if (!entry) continue;
    const canonicalKey = `${entry.dateKey}:${entry.textbookId}`;
    bestByKey[canonicalKey] = entry;
  }

  return {
    version: 1,
    bestByKey
  };
}

function writeLocalDailyStore(storeObj) {
  const ls = getLocalStorageSafe();
  if (!ls) return false;
  try {
    ls.setItem(DAILY_LOCAL_STORAGE_KEY, JSON.stringify(storeObj));
    return true;
  } catch {
    return false;
  }
}

export function readLocalDailyStore() {
  const ls = getLocalStorageSafe();
  if (!ls) return { version: 1, bestByKey: {} };
  try {
    const raw = ls.getItem(DAILY_LOCAL_STORAGE_KEY);
    if (!raw) return { version: 1, bestByKey: {} };
    return normalizeDailyStoreObj(JSON.parse(raw));
  } catch {
    return { version: 1, bestByKey: {} };
  }
}

/**
 * Pure merge of two local daily challenge stores (for cloud sync).
 * Keeps the better score per `${dateKey}:${textbookId}` and the maximum attempts.
 */
export function mergeDailyLocalStores(localData, remoteData) {
  const a = normalizeDailyStoreObj(localData);
  const b = normalizeDailyStoreObj(remoteData);
  const keys = new Set([...Object.keys(a.bestByKey), ...Object.keys(b.bestByKey)]);
  const merged = {};

  for (const key of keys) {
    const ea = a.bestByKey[key];
    const eb = b.bestByKey[key];
    if (ea && !eb) {
      merged[key] = { ...ea };
    } else if (!ea && eb) {
      merged[key] = { ...eb };
    } else if (ea && eb) {
      const aBetter = isBetterDailyEntry(ea, eb);
      const bBetter = isBetterDailyEntry(eb, ea);
      let winner;
      if (aBetter) {
        winner = ea;
      } else if (bBetter) {
        winner = eb;
      } else {
        winner = (eb.completedAt || 0) > (ea.completedAt || 0) ? eb : ea;
      }
      const attempts = Math.max(ea.attempts || 1, eb.attempts || 1);
      const synced = (aBetter || bBetter)
        ? Boolean(winner.synced)
        : Boolean(ea.synced || eb.synced);
      merged[key] = {
        ...winner,
        wordsSig: winner.wordsSig || ea.wordsSig || eb.wordsSig || '',
        attempts,
        synced
      };
    }
  }

  // Keep up to 365 most recent keys to prevent unbounded growth
  const allEntries = Object.entries(merged);
  if (allEntries.length > 365) {
    allEntries.sort((x, y) => (x[1].dateKey < y[1].dateKey ? 1 : -1));
    const pruned = {};
    for (let i = 0; i < 365; i++) {
      pruned[allEntries[i][0]] = allEntries[i][1];
    }
    return { version: 1, bestByKey: pruned };
  }

  return { version: 1, bestByKey: merged };
}

/**
 * Persists a completed daily run into localStorage, keeping the best score per day+textbook.
 * @param {Object} rawEntry
 * @param {{ syncFromServer?: boolean }} [opts]
 * @returns {{ isNewBest: boolean, entry: Object|null }}
 */
export function saveLocalDailyEntry(rawEntry, opts = {}) {
  const normalized = normalizeLocalEntry(rawEntry, getShanghaiDateKey());
  if (!normalized) {
    return { isNewBest: false, entry: null };
  }

  const store = readLocalDailyStore();
  const key = `${normalized.dateKey}:${normalized.textbookId}`;
  const prev = store.bestByKey[key] || null;
  let isNewBest = false;
  let saved;

  if (!prev) {
    isNewBest = true;
    saved = { ...normalized };
  } else if (opts.syncFromServer) {
    const nextBetter = isBetterDailyEntry(normalized, prev);
    isNewBest = nextBetter;
    const base = nextBetter ? normalized : prev;
    saved = {
      ...base,
      wordsSig: base.wordsSig || prev.wordsSig || normalized.wordsSig || '',
      attempts: Math.max(prev.attempts || 1, normalized.attempts || 1),
      synced: Boolean(normalized.synced || prev.synced)
    };
  } else {
    const nextAttempts = Math.max(1, prev.attempts || 1) + 1;
    if (isBetterDailyEntry(normalized, prev)) {
      isNewBest = true;
      saved = {
        ...normalized,
        attempts: Math.max(nextAttempts, normalized.attempts || 1),
        synced: Boolean(normalized.synced)
      };
    } else {
      isNewBest = false;
      saved = {
        ...prev,
        attempts: nextAttempts,
        synced: Boolean(prev.synced)
      };
    }
  }

  store.bestByKey[key] = saved;
  writeLocalDailyStore(store);
  return { isNewBest, entry: saved };
}

export function getLocalDailyBest(dateKey, textbookId) {
  const safeDate = isValidDateKey(dateKey) ? String(dateKey).trim() : getShanghaiDateKey();
  const safeTb = normalizeDailyTextbookId(textbookId);
  const store = readLocalDailyStore();
  return store.bestByKey[`${safeDate}:${safeTb}`] || null;
}

export function getLocalDailyHistory(days = 14, nowMs = Date.now()) {
  const count = Math.max(1, Math.min(90, Math.round(Number(days) || 14)));
  const recent = getRecentShanghaiDateKeys(count, nowMs);
  const minDateKey = recent[recent.length - 1] || getShanghaiDateKey(nowMs);
  const store = readLocalDailyStore();

  return Object.values(store.bestByKey)
    .filter(item => item && item.dateKey >= minDateKey)
    .sort((a, b) => {
      if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? 1 : -1;
      return (b.score || 0) - (a.score || 0);
    });
}

// ==================== DECK LOADER & API CLIENT ====================

function collectCuratedWords(textbookId, textbooksCatalog) {
  const catalog = Array.isArray(textbooksCatalog) && textbooksCatalog.length > 0
    ? textbooksCatalog
    : TEXTBOOKS;
  const tb = catalog.find(t => t && t.id === textbookId);
  if (!tb || !Array.isArray(tb.units)) return [];
  const words = [];
  for (let i = 0; i < tb.units.length; i++) {
    const unit = tb.units[i];
    if (unit && Array.isArray(unit.words)) {
      for (let j = 0; j < unit.words.length; j++) {
        words.push(unit.words[j]);
      }
    }
  }
  return words;
}

function collectPackWords(pack) {
  if (!pack || typeof pack !== 'object') return [];
  const words = [];
  if (Array.isArray(pack.units)) {
    for (let i = 0; i < pack.units.length; i++) {
      const unit = pack.units[i];
      if (unit && Array.isArray(unit.words)) {
        for (let j = 0; j < unit.words.length; j++) {
          words.push(unit.words[j]);
        }
      }
    }
  } else if (Array.isArray(pack.volumes)) {
    for (let i = 0; i < pack.volumes.length; i++) {
      const vol = pack.volumes[i];
      if (vol && Array.isArray(vol.words)) {
        for (let j = 0; j < vol.words.length; j++) {
          words.push(vol.words[j]);
        }
      }
    }
  }
  return words;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = API_TIMEOUT_MS) {
  if (typeof fetch !== 'function') {
    throw new Error('FETCH_UNAVAILABLE');
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  if (controller) {
    timer = setTimeout(() => {
      try { controller.abort(); } catch { /* ignore */ }
    }, timeoutMs);
  }
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options,
      signal: controller ? controller.signal : undefined
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, ok: res.ok, data: json };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/**
 * Loads the deterministic 6-word daily challenge deck for `textbookId` and `dateKey`.
 * Prefers the full official vocabulary pack merged with curated textbook words,
 * falling back gracefully to built-in curated words when offline or in Node.
 */
export async function loadDailyChallengeDeck({
  textbookId = 'pep-senior',
  dateKey,
  textbooksCatalog
} = {}) {
  const safeTb = normalizeDailyTextbookId(textbookId);
  const safeDate = isValidDateKey(dateKey) ? String(dateKey).trim() : getShanghaiDateKey();
  const seed = buildDailySeed(safeDate, safeTb);
  const meta = getDailyTextbookMeta(safeTb);

  const curatedWords = collectCuratedWords(safeTb, textbooksCatalog);
  let packWords = [];
  let source = 'curated-fallback';

  try {
    const pack = await Promise.race([
      loadOfficialTextbookPack(safeTb),
      new Promise((_, reject) => setTimeout(() => reject(new Error('PACK_TIMEOUT')), API_TIMEOUT_MS))
    ]);
    packWords = collectPackWords(pack);
    if (packWords.length > 0) {
      source = 'official-pack';
    }
  } catch {
    // Graceful offline / Node fallback to curated textbook vocabulary
    packWords = [];
  }

  const combined = [...curatedWords, ...packWords];
  const words = pickDailyWordsDeterministic({
    seed,
    rawWords: combined,
    count: DAILY_WORD_COUNT
  });
  const wordsSignature = computeWordsSignature(words);
  const grammarTopic = getDailyGrammarTopic(safeDate, safeTb);

  return {
    dateKey: safeDate,
    textbookId: safeTb,
    textbookName: meta.name,
    seed,
    specVersion: DAILY_SPEC_VERSION,
    mode: DAILY_MODE,
    wordCount: DAILY_WORD_COUNT,
    difficulty: DAILY_DIFFICULTY,
    words,
    wordsSignature,
    grammarTopic,
    source
  };
}

/**
 * Fetches today's (or a recent date's) daily challenge summary from the server,
 * gracefully degrading to local cache when offline.
 */
export async function fetchDailyToday({
  textbookId = 'pep-senior',
  accountId = '',
  dateKey = ''
} = {}) {
  const safeTb = normalizeDailyTextbookId(textbookId);
  const todayKey = getShanghaiDateKey();
  const safeDate = isValidDateKey(dateKey) ? String(dateKey).trim() : todayKey;
  const seed = buildDailySeed(safeDate, safeTb);
  const localBest = getLocalDailyBest(safeDate, safeTb);

  const params = new URLSearchParams({ textbookId: safeTb });
  if (accountId) params.set('accountId', String(accountId).trim());
  if (dateKey && isValidDateKey(dateKey)) params.set('date', String(dateKey).trim());

  try {
    const res = await fetchJsonWithTimeout(`/api/daily/today?${params.toString()}`, { method: 'GET' });
    if (res.ok && res.data && res.data.ok) {
      const data = res.data;
      if (data.myBest) {
        saveLocalDailyEntry({ ...data.myBest, synced: true }, { syncFromServer: true });
      }
      return {
        ...data,
        offline: false,
        myBest: data.myBest || localBest || null
      };
    }
  } catch {
    // Offline fallback below
  }

  return {
    ok: false,
    offline: true,
    dateKey: safeDate,
    todayKey,
    isToday: safeDate === todayKey,
    textbookId: safeTb,
    seed,
    specVersion: DAILY_SPEC_VERSION,
    mode: DAILY_MODE,
    wordCount: DAILY_WORD_COUNT,
    difficulty: DAILY_DIFFICULTY,
    resetAtMs: getNextShanghaiMidnightMs(),
    participantCount: localBest ? 1 : 0,
    totalEntries: localBest ? 1 : 0,
    myBest: localBest,
    myRank: null,
    beatPercent: null,
    topEntries: []
  };
}

/**
 * Saves daily challenge result locally first, then submits to `/api/daily/submit`.
 * Never throws; returns offline success payload if network is unavailable.
 */
export async function submitDailyResult(payload = {}) {
  const safeTb = normalizeDailyTextbookId(payload.textbookId ?? payload.textbook_id);
  const safeDate = isValidDateKey(payload.dateKey ?? payload.date_key)
    ? String(payload.dateKey ?? payload.date_key).trim()
    : getShanghaiDateKey();
  const seed = String(payload.seed || buildDailySeed(safeDate, safeTb));
  const wordsSig = String(payload.wordsSignature ?? payload.wordsSig ?? '').trim();

  const localResult = saveLocalDailyEntry({
    ...payload,
    dateKey: safeDate,
    textbookId: safeTb,
    seed,
    wordsSig,
    completedAt: Date.now(),
    synced: false
  });

  const body = {
    dateKey: safeDate,
    textbookId: safeTb,
    seed,
    wordsSignature: wordsSig,
    score: payload.score,
    grade: payload.grade,
    avgMastery: payload.avgMastery ?? payload.masteryAvg,
    accuracy: payload.accuracy,
    grammarRate: payload.grammarRate ?? null,
    maxCombo: payload.maxCombo,
    wordsForged: payload.wordsForged,
    durationSec: payload.durationSec,
    nickname: payload.nickname,
    avatar: payload.avatar,
    accountId: payload.accountId,
    displayAccount: payload.displayAccount
  };

  try {
    const res = await fetchJsonWithTimeout('/api/daily/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.ok && res.data && res.data.ok) {
      const serverEntry = res.data.entry || localResult.entry;
      if (serverEntry) {
        saveLocalDailyEntry({ ...serverEntry, synced: true }, { syncFromServer: true });
      }
      return {
        ok: true,
        offline: false,
        isNewBest: Boolean(res.data.isNewBest),
        entry: serverEntry,
        rank: res.data.rank ?? null,
        totalEntries: res.data.totalEntries ?? null,
        beatPercent: res.data.beatPercent ?? null
      };
    }
  } catch {
    // Offline fallback below
  }

  return {
    ok: true,
    offline: true,
    isNewBest: Boolean(localResult.isNewBest),
    entry: localResult.entry,
    rank: null,
    totalEntries: null,
    beatPercent: null
  };
}

/**
 * Fetches the daily challenge leaderboard for a textbook & date.
 * Gracefully degrades to offline empty list + local best when network fails.
 */
export async function fetchDailyLeaderboard({
  textbookId = 'pep-senior',
  dateKey = '',
  limit = 50,
  accountId = ''
} = {}) {
  const safeTb = normalizeDailyTextbookId(textbookId);
  const todayKey = getShanghaiDateKey();
  const safeDate = isValidDateKey(dateKey) ? String(dateKey).trim() : todayKey;
  const seed = buildDailySeed(safeDate, safeTb);
  const localBest = getLocalDailyBest(safeDate, safeTb);

  const params = new URLSearchParams({
    textbookId: safeTb,
    limit: String(clampInt(limit, 1, 200, 50))
  });
  if (dateKey && isValidDateKey(dateKey)) params.set('date', String(dateKey).trim());
  if (accountId) params.set('accountId', String(accountId).trim());

  try {
    const res = await fetchJsonWithTimeout(`/api/daily/leaderboard?${params.toString()}`, { method: 'GET' });
    if (res.ok && res.data && res.data.ok) {
      const data = res.data;
      if (data.myBest) {
        saveLocalDailyEntry({ ...data.myBest, synced: true }, { syncFromServer: true });
      }
      return {
        ...data,
        offline: false
      };
    }
  } catch {
    // Offline fallback below
  }

  return {
    ok: false,
    offline: true,
    dateKey: safeDate,
    todayKey,
    isToday: safeDate === todayKey,
    textbookId: safeTb,
    seed,
    totalEntries: localBest ? 1 : 0,
    items: [],
    myBest: localBest,
    myRank: null,
    beatPercent: null
  };
}

/**
 * Fetches the current participant's recent daily challenge check-in history.
 * Falls back to local storage history when offline.
 */
export async function fetchDailyHistory({
  accountId = '',
  days = 14
} = {}) {
  const safeDays = clampInt(days, 1, 90, 14);
  const todayKey = getShanghaiDateKey();

  const params = new URLSearchParams({ days: String(safeDays) });
  if (accountId) params.set('accountId', String(accountId).trim());

  try {
    const res = await fetchJsonWithTimeout(`/api/daily/history?${params.toString()}`, { method: 'GET' });
    if (res.ok && res.data && res.data.ok) {
      return {
        ...res.data,
        offline: false
      };
    }
  } catch {
    // Offline fallback below
  }

  return {
    ok: false,
    offline: true,
    todayKey,
    days: safeDays,
    items: getLocalDailyHistory(safeDays)
  };
}
